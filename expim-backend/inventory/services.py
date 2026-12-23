import hashlib
import json
from decimal import Decimal

from django.db import connection, transaction
from django.utils.timezone import is_naive

from catalog.models import Variant
from finance.ledger import day, period_lock, post, reverse_document, rub
from finance.models import Account, PeriodClose
from integrations.models import Outbox

from .fifo import rebuild
from .models import Document, Line, Movement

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
    if original and (
        original.variant_id != variant.pk
        or original.document.effective_at > at
        or Document.objects.filter(kind=K.CANCEL, original=original.document).exists()
    ):
        raise ValueError("Invalid source")
    if kind in (K.RETURN, K.EXPENSE):
        if not original or original.document.kind != K.SALE:
            raise ValueError("Sale required")
        listing = original.listing
        if kind == K.RETURN:
            if warehouse.kind != "quarantine":
                raise ValueError("Return requires quarantine")
            price = original.unit_price
    elif kind == K.RELEASE or (kind == K.SALE and original):
        if (
            not original
            or original.document.kind != K.RESERVE
            or original.warehouse_id != warehouse.pk
        ):
            raise ValueError("Invalid reservation")
    elif kind == K.CANCEL:
        if (
            not original
            or original.document.kind == K.CANCEL
            or not reason
            or quantity != original.quantity
            or original.document.lines.count() != 1
        ):
            raise ValueError("Invalid cancellation")
        if (
            Line.objects.filter(original=original)
            .exclude(document__kind=K.CANCEL)
            .exclude(
                document_id__in=Document.objects.filter(kind=K.CANCEL).values(
                    "original_id"
                )
            )
            .exists()
        ):
            raise ValueError("Reverse dependent documents first")
        listing = original.listing
        warehouse = original.warehouse
        at = original.document.effective_at
    elif original:
        raise ValueError("Unexpected link")
    if kind == K.SALE and (
        not listing
        or listing.variant_id != variant.pk
        or not listing.cabinet.warehouses.filter(pk=warehouse.pk).exists()
    ):
        raise ValueError("Unknown listing or warehouse")
    if kind in (K.SALE, K.RESERVE, K.RECEIPT) and warehouse.kind not in (
        "own",
        "marketplace",
    ):
        raise ValueError("Stock unavailable")
    if kind == K.TRANSFER and (
        not destination
        or destination == warehouse
        or destination.kind == warehouse.kind == "transit"
    ):
        raise ValueError("Invalid transfer")
    if (charges and kind not in (K.SALE, K.EXPENSE)) or (
        kind == K.EXPENSE and not charges
    ):
        raise ValueError("Invalid expenses")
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

    def move(site, delta, reserved=0, reverse=None):
        Movement.objects.create(
            line=line,
            warehouse=site,
            delta=delta,
            reserved=reserved,
            reversal_of=reverse,
        )

    amount = rub(price * quantity)
    if kind == K.RECEIPT:
        move(warehouse, quantity)
        post(doc, line, f"in:{doc.pk}", "1200", "2100", amount)
    elif kind == K.SALE:
        move(warehouse, -quantity, -quantity if original else 0)
        post(doc, line, f"sale:{doc.pk}", "1300", "4100", amount)
    elif kind == K.TRANSFER:
        move(warehouse, -quantity)
        move(destination, quantity)
    elif kind == K.RETURN:
        move(warehouse, quantity)
        post(doc, line, f"refund:{doc.pk}", "4200", "1300", amount)
    elif kind in (K.RESERVE, K.RELEASE):
        move(warehouse, 0, quantity if kind == K.RESERVE else -quantity)
    elif kind == K.CANCEL:
        for movement in original.movement_set.all():
            move(movement.warehouse, -movement.delta, -movement.reserved, movement)
        reverse_document(doc, original.document)
    for code, value in charges.items():
        if not Account.objects.filter(
            code=code, category="expense", active=True, group=False
        ).exists():
            raise ValueError("Invalid expense account")
        post(doc, line, f"expense:{doc.pk}:{code}", code, "1300", value)
    if kind != K.EXPENSE and not (
        kind == K.CANCEL and original.document.kind == K.EXPENSE
    ):
        rebuild(variant, doc)
    Outbox.objects.create(document=doc)
    return doc
