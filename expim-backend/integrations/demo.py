"""Only purchases are seeded locally. Sales are delivered through HTTP."""

import hashlib
import json
from datetime import datetime

import httpx
from django.conf import settings
from django.db import transaction

from catalog.models import Cabinet, Listing, Product, Variant, Warehouse
from finance.ledger import ZONE
from inventory.models import Document
from inventory.services import record

from .models import ImportRecord, SyncRun


def december(day):
    return datetime(2025, 12, day, 12, tzinfo=ZONE)


@transaction.atomic
def purchases():
    warehouse, _ = Warehouse.objects.get_or_create(code="DEMO")
    for day, sku, name, qty, cost in [
        (1, "A", "Товар А", 1, "800"),
        (3, "A", "Товар А", 3, "1000"),
        (4, "B", "Товар Б", 5, "600"),
    ]:
        variant = Variant.objects.filter(sku=sku).first()
        if not variant:
            variant = Variant.objects.create(
                sku=sku, product=Product.objects.create(name=name)
            )
        elif variant.product.name != name:
            raise ValueError("SKU already in use")
        record(
            "receipt",
            key=f"demo:receipt:{day}",
            at=december(day),
            warehouse=warehouse,
            variant=variant,
            quantity=qty,
            unit_price=cost,
            actor="demo",
        )
        for market in ("Ozon", "WB"):
            cabinet, _ = Cabinet.objects.get_or_create(market=market, code="demo")
            cabinet.warehouses.add(warehouse)
            Listing.objects.get_or_create(
                cabinet=cabinet, external_id=f"{market}-{sku}", variant=variant
            )


def reverse(line, key):
    record(
        "cancel",
        key=key,
        at=line.document.effective_at,
        variant=line.variant,
        warehouse=line.warehouse,
        quantity=line.quantity,
        original=line,
        actor="import",
        reason="Revised sale",
    )


@transaction.atomic
def ingest(run, rows):
    cabinet = Cabinet.objects.select_for_update().get(pk=run.cabinet_id)
    warehouse = cabinet.warehouses.get(code="DEMO")
    for row in rows:
        digest = hashlib.sha256(json.dumps(row, sort_keys=True).encode()).hexdigest()
        listing = cabinet.listing_set.get(external_id=row["sku"], id_type="sku")
        previous = (
            ImportRecord.objects.filter(cabinet=cabinet, external_id=row["id"])
            .order_by("-version")
            .first()
        )
        if previous and previous.checksum == digest:
            continue
        version = previous.version + 1 if previous else 1
        key = f"import:{cabinet.pk}:{row['id']}:{version}"
        doc = None
        if previous:
            if previous.document is None:
                raise ValueError("Unresolved record")
            old = previous.document.lines.get()
            charges = Document.objects.filter(
                kind="expense", original=previous.document, actor="import"
            ).exclude(
                pk__in=Document.objects.filter(kind="cancel").values("original_id")
            )
            for charge in charges:
                reverse(charge.lines.get(), key + ":charge:" + str(charge.pk))
            if all(
                row[field] == previous.payload[field]
                for field in ("sku", "qty", "price", "at")
            ):
                doc = previous.document
            else:
                reverse(old, key + ":reverse")
        if doc is None:
            doc = record(
                "sale",
                key=key,
                at=datetime.fromisoformat(row["at"]),
                listing=listing,
                variant=listing.variant,
                warehouse=warehouse,
                quantity=row["qty"],
                unit_price=row["price"],
                actor="import",
            )
        if row["expenses"]:
            record(
                "expense",
                key=key + ":charges",
                at=doc.effective_at,
                original=doc.lines.get(),
                variant=listing.variant,
                warehouse=warehouse,
                quantity=1,
                expenses=row["expenses"],
                actor="import",
            )
        ImportRecord.objects.create(
            cabinet=cabinet,
            external_id=row["id"],
            run=run,
            document=doc,
            version=version,
            payload=row,
            checksum=digest,
        )
    run.status = "completed"
    run.save(update_fields=["status"])


def load():
    purchases()
    for cabinet in Cabinet.objects.filter(
        code="demo", market__in=["Ozon", "WB"]
    ).order_by("market"):
        run = SyncRun.objects.create(cabinet=cabinet)
        try:
            response = httpx.get(
                f"{settings.MARKETPLACE_URL}/{cabinet.market.lower()}/sales", timeout=5
            )
            response.raise_for_status()
            ingest(run, response.json()["sales"])
        except Exception as exc:
            run.status = "failed"
            run.error = type(exc).__name__
            run.save(update_fields=["status", "error"])
            raise
