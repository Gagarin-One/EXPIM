from finance.ledger import post, reverse_document, rub
from finance.models import Account

from .models import Document, Movement

K = Document.Kind


def post_movements(doc, line, *, destination, charges):
    """Write stock movements and their journal entries in the caller's transaction."""
    kind = doc.kind
    warehouse, quantity, original, price = (
        line.warehouse,
        line.quantity,
        line.original,
        line.unit_price,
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
