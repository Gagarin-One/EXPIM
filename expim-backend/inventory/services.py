import hashlib
import json
from decimal import Decimal

from django.db import connection, transaction
from django.utils.timezone import is_naive

from catalog.models import Variant
from finance.ledger import day, period_lock
from finance.models import PeriodClose
from integrations.models import Outbox

from .fifo import rebuild
from .models import Document, Line
from .posting import post_movements
from .rules import resolve_source, validate_operation

K = Document.Kind


def decimal(value, scale):
    if isinstance(value, float):
        raise TypeError("Use decimal strings")
    result = Decimal(value)
    if (
        not result.is_finite()
        or result < 0
        or result != result.quantize(Decimal(1).scaleb(-scale))
    ):
        raise ValueError("Invalid precision")
    return result


@transaction.atomic
def record(
    kind,
    *,
    key,
    at,
    variant,
    warehouse,
    quantity,
    unit_price="0",
    listing=None,
    destination=None,
    original=None,
    expenses=None,
    supplier=None,
    actor="operator",
    reason="",
):
    kind = K(kind)
    if not key or is_naive(at) or type(quantity) is not int or quantity <= 0:
        raise ValueError("Invalid document")
    price = decimal(unit_price, 6 if kind == K.RECEIPT else 2)
    charges = {code: decimal(value, 2) for code, value in (expenses or {}).items()}
    payload = [
        kind,
        at.timestamp(),
        variant.pk,
        warehouse.pk,
        quantity,
        str(price.normalize()),
        getattr(listing, "pk", None),
        getattr(destination, "pk", None),
        getattr(original, "pk", None),
        charges,
        getattr(supplier, "pk", None),
        reason,
    ]
    fingerprint = hashlib.sha256(
        json.dumps(payload, default=str, sort_keys=True).encode()
    ).hexdigest()
    period_lock()
    with connection.cursor() as cur:
        cur.execute("SELECT pg_advisory_xact_lock(1902,hashtext(%s))", [key])
    previous = Document.objects.filter(key=key).first()
    if previous:
        if previous.fingerprint != fingerprint:
            raise ValueError("Idempotency conflict")
        return previous
    Variant.objects.select_for_update().get(pk=variant.pk)
    at, warehouse, listing, price = resolve_source(
        kind,
        original=original,
        variant=variant,
        at=at,
        warehouse=warehouse,
        listing=listing,
        price=price,
        quantity=quantity,
        reason=reason,
    )
    validate_operation(
        kind,
        variant=variant,
        listing=listing,
        warehouse=warehouse,
        destination=destination,
        charges=charges,
    )
    doc = Document(
        kind=kind,
        key=key,
        effective_at=at,
        actor=actor,
        reason=reason,
        fingerprint=fingerprint,
        original=original.document if original else None,
        cabinet=listing.cabinet if listing else None,
        supplier=supplier,
    )
    if PeriodClose.objects.filter(through__gte=day(doc)).exists():
        raise ValueError("Closed period")
    doc.save()
    line = Line.objects.create(
        document=doc,
        variant=variant,
        warehouse=warehouse,
        quantity=quantity,
        unit_price=price,
        listing=listing,
        original=original,
    )

    post_movements(doc, line, destination=destination, charges=charges)
    if kind != K.EXPENSE and not (
        kind == K.CANCEL and original.document.kind == K.EXPENSE
    ):
        rebuild(variant, doc)
    Outbox.objects.create(document=doc)
    return doc


def record_operation(kind, *, key, actor, **data):
    if kind == K.SALE:
        data["variant"] = data["listing"].variant
    if kind in (K.RETURN, K.CANCEL, K.EXPENSE, K.RELEASE):
        source = data["original"]
        data["variant"] = source.variant
        if kind in (K.EXPENSE, K.CANCEL):
            data["warehouse"] = source.warehouse
            data["quantity"] = source.quantity
    return record(kind, key=key, actor=actor, **data)
