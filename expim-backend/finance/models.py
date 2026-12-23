from django.db import models as m

from config.base import Entity, money


class Account(Entity):
    def __str__(self):
        return self.code

    code = m.CharField(max_length=32, unique=True)
    title = m.CharField(max_length=150)
    parent = m.ForeignKey("self", blank=True, null=True, on_delete=m.PROTECT)
    group = m.BooleanField(default=False)
    active = m.BooleanField(default=True)
    category = m.CharField(
        max_length=20,
        choices=[
            (s, s)
            for s in ("asset", "liability", "equity", "revenue", "cogs", "expense")
        ],
    )


class Entry(Entity):
    def __str__(self):
        return self.key

    document = m.ForeignKey("inventory.Document", on_delete=m.PROTECT)
    line = m.ForeignKey("inventory.Line", on_delete=m.PROTECT)
    key = m.CharField(max_length=200, unique=True)
    date = m.DateField(db_index=True)
    reversal_of = m.OneToOneField("self", null=True, on_delete=m.PROTECT)
    revision = m.ForeignKey("inventory.Revision", null=True, on_delete=m.PROTECT)


class Posting(m.Model):
    entry = m.ForeignKey(Entry, on_delete=m.PROTECT, related_name="postings")
    account = m.ForeignKey(Account, on_delete=m.PROTECT)
    debit = m.BooleanField()
    amount = money()

    class Meta:
        constraints = [
            m.CheckConstraint(condition=m.Q(amount__gt=0), name="positive_amount")
        ]


class PeriodClose(Entity):
    through = m.DateField(unique=True)
    snapshot = m.JSONField()
    actor = m.CharField(max_length=120)


class Adjustment(Entity):
    document = m.ForeignKey("inventory.Document", on_delete=m.PROTECT)
    period = m.ForeignKey(PeriodClose, on_delete=m.PROTECT)
    version = m.PositiveIntegerField()
    detail = m.JSONField()

    class Meta:
        unique_together = (("period", "version"),)


class SharedExpense(Entity):
    key = m.CharField(max_length=100, unique=True)
    date_time = m.DateTimeField()
    amount = money()
    account = m.ForeignKey(Account, on_delete=m.PROTECT)


class ExpenseAllocation(Entity):
    expense = m.ForeignKey(SharedExpense, on_delete=m.PROTECT)
    sale = m.ForeignKey("inventory.Line", on_delete=m.PROTECT)
    document = m.OneToOneField("inventory.Document", null=True, on_delete=m.PROTECT)
    amount = money()

    class Meta:
        unique_together = (("expense", "sale"),)
        constraints = [
            m.CheckConstraint(condition=m.Q(amount__gte=0), name="positive_share")
        ]
