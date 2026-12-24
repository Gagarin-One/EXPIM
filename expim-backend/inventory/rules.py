from .models import Document, Line

K = Document.Kind


def resolve_source(
    kind, *, original, variant, at, warehouse, listing, price, quantity, reason
):
    """Validate linked documents under the variant lock and derive posting values."""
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
    return at, warehouse, listing, price


def validate_operation(kind, *, variant, listing, warehouse, destination, charges):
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
