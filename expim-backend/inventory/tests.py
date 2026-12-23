from decimal import Decimal
from unittest.mock import patch

import pytest
from django.db import IntegrityError, connection, transaction
from django.db.models import Sum

from catalog.models import Listing, Variant, Warehouse
from finance.ledger import close, distribute
from finance.models import Account, Entry, Posting
from finance.reports import report
from integrations.demo import december, load, purchases

from .models import Allocation, Balance, Document, Movement
from .services import record

pytestmark = pytest.mark.django_db


@pytest.fixture
def base():
    purchases()
    return {
        "variant": Variant.objects.get(sku="A"),
        "warehouse": Warehouse.objects.get(code="DEMO"),
    }


@pytest.fixture
def demo(base):
    def rows(url, **kwargs):
        from httpx import Request, Response

        items = (
            [
                (5, "Ozon-A", 2, "1500", "300", "100", "150"),
                (7, "Ozon-B", 2, "1200", "240", "120", "80"),
            ]
            if "/ozon/" in url
            else [(6, "WB-A", 1, "1500", "150", "50", "100")]
        )
        return Response(
            200,
            request=Request("GET", url),
            json={
                "sales": [
                    {
                        "id": str(day),
                        "at": december(day).isoformat(),
                        "sku": sku,
                        "qty": qty,
                        "price": price,
                        "expenses": {"5200": c, "5300": l, "5400": a},
                    }
                    for day, sku, qty, price, c, l, a in items
                ]
            },
        )

    with patch("integrations.demo.httpx.get", side_effect=rows):
        load()
        load()
    return base


def test_totals_and_fifo(demo):
    result = report()
    assert [
        result[k] for k in ("revenue", "cogs", "expenses", "profit", "margin", "stock")
    ] == ["6900.00", "4000.00", "1290.00", "1610.00", "23.33", "2800.00"]
    assert result["costs"] == {
        "Комиссия": "690.00",
        "Логистика": "270.00",
        "Реклама": "330.00",
    }
    assert result["markets"]["Ozon"]["profit"] == "1410.00"
    assert result["markets"]["WB"]["profit"] == "200.00"
    assert result["sku"]["A"]["profit"] == "850.00"
    balance = Balance.objects.get(**demo)
    assert (balance.quantity, balance.value) == (1, 1000)
    assert list(
        Allocation.objects.filter(
            lot__revision=balance.revision,
            issue__line__document__effective_at=december(5),
        )
        .order_by("pk")
        .values_list("posted", flat=True)
    ) == [800, 1000]
    for side in [True, False]:
        assert (
            Posting.objects.filter(debit=side).aggregate(Sum("amount"))["amount__sum"]
            == 18990
        )
    with connection.cursor() as cur:
        cur.execute("SET CONSTRAINTS ALL IMMEDIATE")


def test_period(demo):
    day = december(6).date()
    r = report(day, day)
    assert r["costs"]["Логистика"] == "50.00"
    assert (r["profit"], r["stock"], r["cogs"]) == ("200.00", "4000.00", "1000.00")


def test_backdate_and_reverse(demo):
    old = report()
    data = dict(key="late", at=december(2), unit_price="900", quantity=1, **demo)
    doc = record("receipt", **data)
    assert record("receipt", **data) == doc
    assert report()["profit"] == "1710.00"
    assert report()["stock"] == "3800.00"
    record(
        "cancel",
        key="undo",
        at=december(9),
        original=doc.lines.get(),
        quantity=1,
        reason="wrong",
        **demo,
    )
    assert report() == old


def test_return(demo):
    sale = Document.objects.get(kind="sale", effective_at=december(5)).lines.get()
    q = Warehouse.objects.create(code="Q", kind="quarantine")
    for n, cost in enumerate([1000, 1800]):
        record(
            "return",
            key=f"return:{n}",
            at=december(9),
            variant=sale.variant,
            warehouse=q,
            original=sale,
            quantity=1,
        )
        assert Balance.objects.get(warehouse=q).value == cost
    with pytest.raises(ValueError, match="Excess"):
        record(
            "return",
            key="too many",
            at=december(10),
            variant=sale.variant,
            warehouse=q,
            original=sale,
            quantity=1,
        )


def test_reserve_and_deficit(base):
    reservation = record("reserve", key="hold", at=december(4), quantity=3, **base)
    with pytest.raises(ValueError, match="Insufficient"):
        record(
            "sale",
            key="fail",
            at=december(5),
            quantity=2,
            listing=Listing.objects.get(external_id="Ozon-A"),
            **base,
        )
    assert not Document.objects.filter(key="fail").exists()
    record(
        "release",
        key="free",
        at=december(5),
        original=reservation.lines.get(),
        quantity=3,
        **base,
    )
    assert Balance.objects.get(**base).reserved == 0


def test_transfer(base):
    transit = Warehouse.objects.create(code="T", kind="transit")
    dest = Warehouse.objects.create(code="D")
    record(
        "transfer", key="ship", destination=transit, quantity=2, at=december(5), **base
    )
    assert Balance.objects.get(warehouse=transit).value == 1800
    record(
        "transfer",
        key="receive",
        destination=dest,
        quantity=2,
        at=december(6),
        variant=base["variant"],
        warehouse=transit,
    )
    assert Balance.objects.get(warehouse=dest).value == 1800
    assert report()["stock"] == "6800.00"


def test_custom_expense_and_close(demo):
    account = Account.objects.create(
        code="5550",
        title="Упаковка",
        category="expense",
        parent=Account.objects.get(code="5000"),
    )
    sale = Document.objects.get(kind="sale", effective_at=december(5)).lines.get()
    record(
        "expense",
        at=december(6),
        key="pack",
        expenses={account.code: "50"},
        quantity=1,
        original=sale,
        **demo,
    )
    assert report()["profit"] == "1560.00"
    snapshot = close(december(7).date(), "test")
    with pytest.raises(ValueError, match="Closed"):
        record(
            "receipt", key="blocked", at=december(2), quantity=1, unit_price=500, **demo
        )
    assert report() == snapshot.snapshot


def test_db_guards(base):
    with pytest.raises(IntegrityError), transaction.atomic():
        Movement.objects.all().update(delta=4)
    line = Document.objects.get(key="demo:receipt:1").lines.get()
    with pytest.raises(IntegrityError, match="Unbalanced"), transaction.atomic():
        entry = Entry.objects.create(
            key="bad", line=line, document=line.document, date=december(1).date()
        )
        for debit, amount in [(True, Decimal("1.00")), (False, Decimal("0.99"))]:
            Posting.objects.create(
                entry=entry,
                debit=debit,
                account=Account.objects.get(code="1200"),
                amount=amount,
            )
        with connection.cursor() as cur:
            cur.execute("SET CONSTRAINTS ALL IMMEDIATE")


def test_split():
    assert distribute(Decimal(100), [1, 1, 1]) == [
        Decimal("33.34"),
        Decimal("33.33"),
        Decimal("33.33"),
    ]


def test_import_change_expense(demo):
    from integrations.demo import ingest
    from integrations.models import ImportRecord, SyncRun
    from inventory.models import Revision

    initial = Revision.objects.count()
    source = ImportRecord.objects.get(external_id="5")
    data = source.payload
    data["expenses"]["5200"] = "325"
    run = SyncRun.objects.create(cabinet=source.cabinet)
    ingest(run, [data])
    assert Revision.objects.count() == initial
    assert report()["profit"] == "1585.00"
    data["qty"] = 1
    ingest(run, [data])
    assert report()["revenue"] == "5400.00"
    assert report()["stock"] == "3800.00"


def test_idempotency_and_conflict(base):
    kwargs = {"at": december(9), "key": "unique", "quantity": 1, **base}
    record("receipt", unit_price="100", **kwargs)
    with pytest.raises(ValueError, match="conflict"):
        record("receipt", unit_price="200", **kwargs)
    assert Document.objects.filter(key="unique").count() == 1


def test_rounding(base):
    site = Warehouse.objects.create(code="test-rounding")
    listing = Listing.objects.get(external_id="Ozon-A")
    listing.cabinet.warehouses.add(site)
    record(
        "receipt",
        key="fraction",
        warehouse=site,
        variant=base["variant"],
        quantity=3,
        unit_price="0.333333",
        at=december(5),
    )
    for n in range(3):
        record(
            "sale",
            key=f"sale-{n}",
            warehouse=site,
            variant=base["variant"],
            listing=listing,
            quantity=1,
            unit_price="2",
            at=december(6),
        )
    assert report()["cogs"] == "1.00"
    assert Balance.objects.get(warehouse=site).value == 0


@pytest.mark.django_db(transaction=True, serialized_rollback=True)
def test_race():
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier

    from django.db import connections

    purchases()
    listing = Listing.objects.get(external_id="Ozon-A")
    site = Warehouse.objects.get(code="DEMO")
    barrier = Barrier(2)

    def buy(n):
        try:
            barrier.wait(timeout=10)
            record(
                "sale",
                key=f"race-{n}",
                at=december(2),
                warehouse=site,
                variant=listing.variant,
                quantity=1,
                unit_price="1200",
                listing=listing,
            )
            return True
        except ValueError as exc:
            assert "Insufficient" in str(exc)
            return False
        finally:
            connections.close_all()

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sum(pool.map(buy, range(2))) == 1
    assert Document.objects.filter(kind="sale").count() == 1


def test_wrong_sku(base):
    other = Variant.objects.create(sku="A-L", product=base["variant"].product)
    other_listing = Listing.objects.create(
        variant=other,
        cabinet=Listing.objects.get(external_id="Ozon-A").cabinet,
        external_id="Ozon-A-L",
    )
    with pytest.raises(ValueError, match="Insufficient"):
        record(
            "sale",
            key="wrong",
            variant=other,
            quantity=1,
            at=december(3),
            warehouse=base["warehouse"],
            listing=other_listing,
        )
    assert Balance.objects.get(**base).quantity == 4


def test_db_period(base):
    close(december(7).date(), "test")
    with pytest.raises(IntegrityError, match="Closed period"), transaction.atomic():
        Document.objects.create(
            kind="receipt",
            key="bypass",
            actor="test",
            effective_at=december(1),
            fingerprint="abc",
        )


def test_api_summary(demo, client):
    from django.contrib.auth.models import User

    from access.roles import provision

    provision()
    client.force_login(User.objects.get(username="demo_finance"))
    variants = client.get("/api/v1/variants/", {"search": "Ozon-B"}).json()["results"]
    assert [v["sku"] for v in variants] == ["B"]
    assert any(l["external_id"] == "Ozon-B" for l in variants[0]["listings"])
    assert client.get("/api/v1/products/", {"variant__sku": "B"}).json()["count"] == 1
    response = client.get(
        "/api/v1/reports/profit/", {"from": "2025-12-06", "to": "2025-12-06"}
    )
    assert response.json()["profit"] == "200.00"
    assert response.json()["operation_count"] == 2
    url = "/api/v1/reports/profit/"
    buckets = client.get(url, {"from": "2025-01-02", "to": "2025-12-06"}).json()[
        "trend"
    ]
    assert len(buckets) == 12 and buckets[0]["start"] == "2025-01-02"
    assert buckets[0]["revenue"] == "0.00"
    assert buckets[-1]["end"] == "2025-12-06" and buckets[-1]["profit"] == "850.00"
    comparison = client.get(
        url, {"compare": "true", "from": "2025-12-07", "to": "2025-12-07"}
    ).json()["statement"]
    assert comparison["start"] == comparison["end"] == "2025-12-06"
    rows = {r["code"]: r for r in comparison["rows"]}
    assert rows["profit"]["delta"] == "560.00"
    assert rows["gross"]["current"] == "1200.00"
    assert rows["margin"]["delta"] == "18.34"
    assert client.get(url, {"compare": "true"}).json()["statement"]["start"] is None
    summary = client.get("/api/v1/reports/profit/").json()
    assert summary["operation_count"] == len(summary["operations"]) == 6
    assert sum(Decimal(r["profit"]) for r in summary["operations"]) == Decimal(1610)
    assert client.get("/api/v1/reports/profit/", {"page": 2}).json()["operations"] == []
    query = {
        "line__variant__product__public_id": demo["variant"].product.public_id,
        "line__document__cabinet__market": "Ozon",
        "start": "2025-12-05",
        "end": "2025-12-05",
    }
    for metric, count in (("profit", 5), ("revenue", 1), ("cogs", 1), ("expense", 3)):
        result = client.get("/api/v1/finance/", dict(query, metric=metric)).json()
        assert result["count"] == count
        assert all(
            row["sku"] == "A" and row["market"] == "Ozon" for row in result["results"]
        )
    commission = client.get("/api/v1/finance/", dict(query, expense="Комиссия")).json()
    assert commission["count"] == 1
    assert {
        p["amount"]
        for p in commission["results"][0]["postings"]
        if p["category"] == "expense"
    } == {"300.00"}
    assert client.get("/api/v1/finance/", {"metric": "unknown"}).status_code == 400
    for operation in summary["operations"]:
        rows = client.get(
            "/api/v1/finance/", {"line__public_id": operation["line"]}
        ).json()["results"]
        assert rows
        for row in rows:
            assert row["market"] == operation["market"]
            assert row["source_kind"] == operation["kind"]
            assert row["sale"]
            if operation["kind"] == "expense":
                assert row["source_document"] != row["sale"]
            else:
                assert row["source_document"] == row["sale"]
    empty = client.get("/api/v1/reports/profit/", {"to": "2025-12-04"}).json()
    assert empty["operation_count"] == 0 and empty["stock"] == "6800.00"
    assert client.get("/api/v1/reports/profit/", {"to": "garbage"}).status_code == 400


def test_shared_expense(demo):
    from finance.expenses import allocate
    from inventory.models import Line

    sales = list(
        Line.objects.filter(document__kind="sale", document__cabinet__market="Ozon")
    )
    account = Account.objects.get(code="5400")
    item = allocate("ad", december(8), account, "100", sales, "test")
    assert allocate("ad", december(8), account, "100", sales[::-1], "test") == item
    assert sorted(item.expenseallocation_set.values_list("amount", flat=True)) == [
        Decimal("44.44"),
        Decimal("55.56"),
    ]
    assert report()["profit"] == "1510.00"
    assert report()["markets"]["WB"]["profit"] == "200.00"


def test_reconcile(demo):
    from integrations.models import Outbox
    from integrations.tasks import reconcile

    Balance.objects.filter(**demo).update(value="999.99")
    with pytest.raises(ValueError, match="reconcile"):
        reconcile()
    assert Outbox.objects.filter(processed_at=None).exists()
    Balance.objects.filter(**demo).update(value="1000.00")
    assert reconcile() > 0
    assert reconcile() == 0


def test_market_dashboard(demo):
    ozon = report(market_filter="Ozon", sku_filter=["A", "B"], dashboard=True)
    assert ozon["profit"] == "1410.00"
    assert ozon["operation_count"] == 4
    assert sorted(r["kind"] for r in ozon["operations"]) == [
        "expense",
        "expense",
        "sale",
        "sale",
    ]
    assert sum(Decimal(r["profit"]) for r in ozon["operations"]) == Decimal(1410)
    assert ozon["sku"]["A"]["profit"] == "650.00"
    assert ozon["sku"]["B"]["profit"] == "760.00"
    assert ozon["daily"]["2025-12-05"]["cogs"] == "1800.00"
    assert sum(Decimal(r["profit"]) for r in ozon["daily"].values()) == Decimal(
        ozon["profit"]
    )
    assert (
        report(market_filter="WB", sku_filter=["B"], dashboard=True)["operations"] == []
    )


def test_product_channel_reconciliation(demo):
    result = report(sku_filter=["A"], dashboard=True)
    assert result["profit"] == "850.00"
    assert result["product_rows"][0]["id"] == str(demo["variant"].product.public_id)
    assert {r["market"] for r in result["operations"]} == {"Ozon", "WB"}
    assert result["stock"] == "1000.00"
