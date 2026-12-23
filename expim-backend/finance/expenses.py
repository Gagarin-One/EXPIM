from django.db import transaction

from inventory.models import Document
from inventory.services import decimal, record

from .ledger import distribute, period_lock
from .models import ExpenseAllocation, SharedExpense


@transaction.atomic
def allocate(key, at, account, amount, sales, actor):
    """Split one expense within one cabinet. Stable line IDs break ties."""
    period_lock()
    sales = sorted(sales, key=lambda line: (line.variant_id, line.pk))
    if (
        not sales
        or len({line.pk for line in sales}) != len(sales)
        or len({line.document.cabinet_id for line in sales}) != 1
        or any(line.document.kind != Document.Kind.SALE for line in sales)
    ):
        raise ValueError("Expected distinct sales in a single cabinet")
    total = decimal(amount, 2)
    if not total:
        raise ValueError("Positive amount required")
    expense, created = SharedExpense.objects.get_or_create(
        key=key, defaults={"amount": total, "account": account, "date_time": at}
    )
    if not created:
        if (
            expense.amount != total
            or expense.date_time != at
            or expense.account != account
            or set(expense.expenseallocation_set.values_list("sale_id", flat=True))
            != {line.pk for line in sales}
        ):
            raise ValueError("Idempotency conflict")
        return expense
    shares = distribute(total, [line.quantity * line.unit_price for line in sales])
    for sale, share in zip(sales, shares, strict=True):
        doc = None
        if share:
            doc = record(
                "expense",
                at=at,
                variant=sale.variant,
                warehouse=sale.warehouse,
                quantity=1,
                expenses={account.code: share},
                original=sale,
                actor=actor,
                key=f"shared:{key}:{sale.pk}",
            )
        ExpenseAllocation.objects.create(
            expense=expense, sale=sale, amount=share, document=doc
        )
    return expense
