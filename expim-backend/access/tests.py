import pytest
from django.contrib.auth.models import Group, User
from django.test import Client

from catalog.models import Listing, Variant, Warehouse
from integrations.demo import purchases
from inventory.models import Document

from .models import Audit, Profile
from .roles import provision

pytestmark = pytest.mark.django_db
ROOT = "/api/v1/"
SECRET = "Not-for-use-58201!"


@pytest.fixture(autouse=True)
def setup(settings):
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
    provision()
    purchases()


def member(role):
    user = User.objects.create_user(username="staff_" + role, password=SECRET)
    user.groups.add(Group.objects.get(name=role))
    return Profile.objects.create(user=user)


def browser():
    client = Client(enforce_csrf_checks=True)
    response = client.get(ROOT + "auth/csrf/")
    return client, response.json()["csrf"]


def post(client, path, body, csrf, **headers):
    return client.post(
        ROOT + path,
        body,
        content_type="application/json",
        HTTP_X_CSRFTOKEN=csrf,
        **headers,
    )


def login(user):
    client, csrf = browser()
    response = post(
        client, "auth/login/", {"username": user.username, "password": SECRET}, csrf
    )
    assert response.status_code == 200, response.content
    return client, response.json()["csrf"]


def test_csrf_logout(settings):
    client, token = browser()
    demo = {"role": "owner"}
    assert client.get(ROOT + "reports/profit/").status_code == 403
    assert post(client, "auth/demo/", demo, "").status_code == 403
    assert post(client, "auth/login/", {}, "").status_code == 403
    assert post(client, "auth/demo/", {"role": "admin"}, token).status_code == 400
    assert (
        post(client, "auth/demo/", dict(demo, username="admin"), token).status_code
        == 400
    )
    response = post(client, "auth/demo/", demo, token)
    assert response.status_code == 200, response.content
    assert response.cookies["sessionid"]["httponly"]
    assert response.cookies["sessionid"]["samesite"] == "Lax"
    assert post(client, "products/", {"name": "new"}, "").status_code == 403
    assert post(client, "auth/logout/", {}, response.json()["csrf"]).status_code == 204
    assert client.get(ROOT + "auth/me/").status_code == 403
    settings.EXPIM_DEMO = False
    client, token = browser()
    assert post(client, "auth/demo/", demo, token).status_code == 404


@pytest.mark.parametrize(
    ("role", "allowed"),
    [
        (
            "owner",
            "products receipts sales inventory finance reports/profit audit integrations users inventory/transfers",
        ),
        ("admin", "audit integrations users"),
        ("manager", "products receipts sales inventory inventory/transfers"),
        ("warehouse", "products inventory inventory/transfers"),
        ("finance", "products receipts sales inventory finance reports/profit"),
    ],
)
def test_matrix(role, allowed):
    client, _ = login(member(role).user)
    for route in [
        "products",
        "receipts",
        "sales",
        "inventory",
        "finance",
        "reports/profit",
        "audit",
        "integrations",
        "users",
        "inventory/transfers",
    ]:
        response = client.get(ROOT + route + "/")
        assert response.status_code == (200 if route in allowed.split() else 403), (
            route,
            response.content,
        )
    if role != "admin":
        row = client.get(ROOT + "inventory/").json()["results"][0]
        assert row["warehouse_code"]
        assert ("value" in row) == (role in ["owner", "finance"])


def test_transactions_and_filters():
    client, csrf = login(member("owner").user)
    variant = Variant.objects.get(sku="A")
    site = Warehouse.objects.get(code="DEMO")
    data = {
        "variant": str(variant.public_id),
        "warehouse": str(site.public_id),
        "quantity": 1,
        "unit_price": "1000.000000",
    }
    assert post(client, "receipts/", data, csrf).status_code == 400

    def create(route, payload, key):
        return post(client, route, payload, csrf, HTTP_IDEMPOTENCY_KEY=key)

    first = create("receipts/", data, "r1")
    assert first.status_code == 201, first.content
    assert create("receipts/", data, "r1").json() == first.json()
    assert create("receipts/", data | {"quantity": 2}, "r1").status_code == 409
    listing = Listing.objects.get(external_id="Ozon-A")
    sale = {
        "listing": str(listing.public_id),
        "warehouse": str(site.public_id),
        "quantity": 2,
        "unit_price": "1500.00",
        "expenses": {"5200": "300"},
    }
    created = create("sales/", sale, "s1")
    assert created.status_code == 201, created.content
    sale_line = created.json()["lines"][0]
    assert sale_line["warehouse_code"] == "DEMO"
    assert sale_line["external_id"] == "Ozon-A"
    assert sale_line["amount"] == "3000.00"
    assert client.get(ROOT + "sales/", {"search": "Ozon-A"}).json()["count"] == 1
    assert client.get(ROOT + "sales/", {"search": "WB-A"}).json()["count"] == 0
    line = sale_line["public_id"]
    fifo = client.get(ROOT + "finance/fifo/", {"issue__line__public_id": line}).json()[
        "results"
    ]
    assert [r["posted"] for r in fifo] == ["800.00", "1000.00"]
    assert all(r["received_at"] for r in fifo)
    assert {r["line_cost"] for r in fifo} == {"1800.00"}
    assert (
        client.get(ROOT + "finance/fifo/", {"issue__line__public_id": line}).json()[
            "count"
        ]
        == 2
    )
    assert client.get(ROOT + "finance/", {"line__public_id": line}).json()["count"] == 3
    assert (
        client.get(ROOT + "reports/profit/?market=Ozon&sku=A").json()["profit"]
        == "900.00"
    )
    assert client.get(ROOT + "reports/profit/?market=WB").json()["profit"] == "0.00"
    assert client.get(ROOT + "sales/?page_size=1&sku=A").json()["count"] == 1
    assert create("sales/", sale | {"quantity": 500}, "s2").status_code == 409
    assert Document.objects.filter(kind="sale").count() == 1
    quarantine = Warehouse.objects.create(code="Q", kind="quarantine")
    assert (
        create(
            "returns/",
            {"original": line, "quantity": 1, "warehouse": str(quarantine.public_id)},
            "ret",
        ).status_code
        == 201
    )
    assert (
        create(
            "finance/expenses/", {"original": line, "expenses": {"5300": "50"}}, "cost"
        ).status_code
        == 201
    )
    assert client.get(ROOT + "reports/profit/").json()["profit"] == "350.00"


def test_admin_boundaries():
    admin = member("admin")
    privileged = member("finance")
    user = member("manager")
    client, csrf = login(admin.user)

    def change(profile, info):
        return client.patch(
            ROOT + f"users/{profile.public_id}/",
            info,
            content_type="application/json",
            HTTP_X_CSRFTOKEN=csrf,
        )

    assert change(user, {"role": "owner"}).status_code == 403
    assert change(admin, {"role": "finance"}).status_code == 403
    assert change(privileged, {"active": False}).status_code == 403
    assert change(user, {"is_staff": True}).status_code == 400
    old, _ = login(user.user)
    assert change(user, {"role": "warehouse"}).status_code == 200
    assert old.get(ROOT + "auth/me/").status_code == 403
    assert Audit.objects.filter(status=403).exists()
    assert SECRET not in client.get(ROOT + "audit/").content.decode()


def test_session_and_password():
    user = member("manager").user
    first, csrf = login(user)
    second, _ = login(user)
    sessions = first.get(ROOT + "auth/sessions/").json()
    other = next(item for item in sessions if not item["current"])
    assert (
        first.delete(
            ROOT + "auth/sessions/" + other["public_id"] + "/", HTTP_X_CSRFTOKEN=csrf
        ).status_code
        == 204
    )
    assert second.get(ROOT + "auth/me/").status_code == 403
    assert (
        post(
            first, "auth/password/", {"current": SECRET, "password": "123"}, csrf
        ).status_code
        == 400
    )
    assert (
        post(
            first,
            "auth/password/",
            {"current": SECRET, "password": SECRET + "abc"},
            csrf,
        ).status_code
        == 204
    )
    assert first.get(ROOT + "auth/me/").status_code == 200


def test_attempt_limit():
    client, token = browser()
    user = member("finance").user
    for _ in range(5):
        post(
            client,
            "auth/login/",
            {"username": user.username, "password": "incorrect"},
            token,
        )
    assert (
        post(
            client,
            "auth/login/",
            {"username": user.username, "password": SECRET},
            token,
        ).status_code
        == 429
    )


def test_product_scope_and_price_permissions():
    client, _ = login(member("owner").user)
    a = Variant.objects.get(sku="A").product
    b = Variant.objects.get(sku="B").product
    b.name = a.name
    b.save()
    product = str(a.public_id)
    row = client.get(ROOT + "products/" + product + "/").json()
    assert row["articles"][0]["sku"] == "A"
    assert (
        client.get(ROOT + "purchase-prices/", {"product": product}).json()["count"] == 2
    )
    assert client.get(ROOT + "purchase-prices/").status_code == 400
    assert (
        client.get(ROOT + "reports/profit/", {"product": product}).json()["stock"]
        == "3800.00"
    )
    assert (
        client.get(ROOT + "reports/profit/", {"product": product, "sku": "B"}).json()[
            "stock"
        ]
        == "0.00"
    )
    warehouse, _ = login(member("warehouse").user)
    assert (
        warehouse.get(ROOT + "purchase-prices/", {"product": product}).status_code
        == 403
    )
    rows = warehouse.get(
        ROOT + "inventory/", {"variant__product__public_id": product}
    ).json()["results"]
    assert [r["sku"] for r in rows] == ["A"]
    assert "value" not in rows[0]


def test_warehouse_layers_holds_and_release():
    client, csrf = login(member("warehouse").user)
    variant = Variant.objects.get(sku="A")
    site = Warehouse.objects.get(code="DEMO")
    other = Warehouse.objects.create(code="SECOND", kind="own")
    params = {
        "variant": str(variant.public_id),
        "warehouse": str(site.public_id),
        "quantity": 3,
    }

    def send(route, data, key):
        return post(
            client, "inventory/" + route + "/", data, csrf, HTTP_IDEMPOTENCY_KEY=key
        )

    hold = send("reservations", params, "reserve")
    assert hold.status_code == 201
    assert client.get(ROOT + "inventory/summary/", {"search": "Товар А"}).json() == {
        "quantity": 4,
        "reserved": 3,
        "available": 1,
    }
    original = hold.json()["lines"][0]["public_id"]
    assert (
        send(
            "transfers", params | {"destination": str(other.public_id)}, "blocked"
        ).status_code
        == 409
    )
    release = {"original": original, "warehouse": params["warehouse"], "quantity": 2}
    assert send("releases", release, "part").status_code == 201
    assert client.get(ROOT + "inventory/holds/").json()["results"][0]["remaining"] == 1
    assert send("releases", release, "too-many").status_code == 409
    assert (
        send(
            "transfers", params | {"destination": str(other.public_id)}, "transfer"
        ).status_code
        == 201
    )
    lots = client.get(ROOT + "inventory/lots/", {"sku": "A"}).json()["results"]
    assert sum(lot["remaining"] for lot in lots) == 4
    assert all("unit_cost" not in lot for lot in lots)
    assert send("releases", release | {"quantity": 1}, "rest").status_code == 201
    assert client.get(ROOT + "inventory/holds/").json()["count"] == 0
    finance, _ = login(member("finance").user)
    rows = finance.get(
        ROOT + "inventory/lots/", {"warehouse": str(other.public_id)}
    ).json()["results"]
    assert [r["remaining"] for r in rows] == [1, 2]
    assert rows[0]["unit_cost"] == "800.000000"
    assert (
        finance.get(ROOT + "inventory/movements/", {"kind": "transfer"}).json()["count"]
        == 2
    )


def test_journal_filters():
    client, _ = login(member("owner").user)
    url = ROOT + "finance/"
    assert (
        client.get(url, {"start": "2025-12-02", "end": "2025-12-01"}).status_code == 400
    )
    row = client.get(url).json()["results"][0]
    query = {
        "start": row["date"],
        "end": row["date"],
        "account": row["postings"][0]["code"],
        "sku": [row["sku"], "missing"],
    }
    assert row in client.get(url, query).json()["results"]
    assert client.get(url, dict(query, account="missing")).json()["count"] == 0
    assert client.get(url, dict(query, expense="missing")).json()["count"] == 0
    assert login(member("admin").user)[0].get(url).status_code == 403
