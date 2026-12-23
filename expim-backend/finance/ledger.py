from decimal import ROUND_DOWN, ROUND_HALF_UP, Decimal
from zoneinfo import ZoneInfo

from django.db import connection, transaction

from .models import Account, Entry, PeriodClose, Posting

ZONE = ZoneInfo("Europe/Moscow")
CENT = Decimal("0.01")


def rub(value):
    return Decimal(value).quantize(CENT, rounding=ROUND_HALF_UP)


def distribute(total, weights):
    if (
        not weights
        or min(weights) < 0
        or not sum(weights)
        or total < 0
        or total != rub(total)
    ):
        raise ValueError("Invalid allocation")
    shares = [Decimal(total) * weight / sum(weights) for weight in weights]
    result = [x.quantize(CENT, rounding=ROUND_DOWN) for x in shares]
    order = sorted(
        range(len(weights)), key=lambda i: shares[i] - result[i], reverse=True
    )
    for i in order[: int((total - sum(result)) / CENT)]:
        result[i] += CENT
    return result


def day(document):
    return document.effective_at.astimezone(ZONE).date()


def post(document, line, key, debit, credit, amount, revision=None, reverse=None):
    if not amount:
        return
    if amount != rub(amount) or debit == credit:
        raise ValueError("Invalid journal pair")
    if amount < 0:
        amount, debit, credit = -amount, credit, debit
    accounts = {
        a.code: a
        for a in Account.objects.filter(
            code__in=[debit, credit], active=True, group=False
        )
    }
    if len(accounts) != 2:
        raise ValueError("Unknown or inactive account")
    entry = Entry.objects.create(
        document=document,
        line=line,
        date=day(document),
        key=key,
        revision=revision,
        reversal_of=reverse,
    )
    Posting.objects.bulk_create(
        [
            Posting(entry=entry, account=accounts[code], debit=side, amount=amount)
            for code, side in [(debit, True), (credit, False)]
        ]
    )


def reverse_document(cancel, source):
    for entry in source.entry_set.prefetch_related("postings__account"):
        pair = sorted(entry.postings.all(), key=lambda p: p.debit)
        post(
            cancel,
            entry.line,
            f"reverse:{entry.pk}",
            pair[0].account.code,
            pair[1].account.code,
            pair[0].amount,
            reverse=entry,
        )


def period_lock(exclusive=False):
    with connection.cursor() as cur:
        if exclusive:
            cur.execute("SELECT pg_advisory_xact_lock(174502)")
        else:
            cur.execute("SELECT pg_advisory_xact_lock_shared(174502)")


@transaction.atomic
def close(through, actor):
    from .reports import report

    period_lock(True)
    if PeriodClose.objects.filter(through__gte=through).exists():
        raise ValueError("Period already closed")
    return PeriodClose.objects.create(
        through=through, actor=actor, snapshot=report(end=through)
    )
