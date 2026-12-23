from django.db import models as m

from config.base import Entity, money, price


class Document(Entity):
    def __str__(self):
        return self.key

    class Kind(m.TextChoices):
        RECEIPT = "receipt"
        SALE = "sale"
        RETURN = "return"
        TRANSFER = "transfer"
        RESERVE = "reserve"
        RELEASE = "release"
        CANCEL = "cancel"
        EXPENSE = "expense"

    kind = m.CharField(max_length=16, choices=Kind)
    key = m.CharField(max_length=200, unique=True)
    fingerprint = m.CharField(max_length=64)
    effective_at = m.DateTimeField(db_index=True)
    supplier = m.ForeignKey("catalog.Supplier", null=True, on_delete=m.PROTECT)
    cabinet = m.ForeignKey("catalog.Cabinet", null=True, on_delete=m.PROTECT)
    original = m.ForeignKey("self", null=True, on_delete=m.PROTECT)
    actor = m.CharField(max_length=120)
    reason = m.TextField(blank=True)

    class Meta:
        constraints = [
            m.UniqueConstraint(
                fields=["original"], condition=m.Q(kind="cancel"), name="single_storno"
            )
        ]


class Line(Entity):
    document = m.ForeignKey(Document, related_name="lines", on_delete=m.PROTECT)
    variant = m.ForeignKey("catalog.Variant", on_delete=m.PROTECT)
    listing = m.ForeignKey("catalog.Listing", null=True, on_delete=m.PROTECT)
    warehouse = m.ForeignKey("catalog.Warehouse", on_delete=m.PROTECT)
    quantity = m.PositiveIntegerField()
    unit_price = price(default=0)
    original = m.ForeignKey("self", null=True, on_delete=m.PROTECT)

    class Meta:
        constraints = [
            m.CheckConstraint(
                condition=m.Q(quantity__gt=0, unit_price__gte=0),
                name="valid_document_line",
            )
        ]


class Movement(Entity):
    line = m.ForeignKey(Line, on_delete=m.PROTECT)
    warehouse = m.ForeignKey("catalog.Warehouse", on_delete=m.PROTECT)
    delta = m.IntegerField()
    reserved = m.IntegerField(default=0)
    reversal_of = m.OneToOneField("self", null=True, on_delete=m.PROTECT)

    class Meta:
        constraints = [
            m.CheckConstraint(
                condition=~m.Q(delta=0, reserved=0), name="nonempty_movement"
            )
        ]


class Revision(Entity):
    variant = m.ForeignKey("catalog.Variant", on_delete=m.PROTECT)
    trigger = m.ForeignKey(Document, on_delete=m.PROTECT)


class Lot(Entity):
    revision = m.ForeignKey(Revision, on_delete=m.PROTECT)
    receipt = m.ForeignKey(Line, on_delete=m.PROTECT)
    arrival = m.ForeignKey(Movement, on_delete=m.PROTECT)
    quantity = m.PositiveIntegerField()
    remaining = m.PositiveIntegerField()
    unit_cost = price()

    class Meta:
        constraints = [
            m.CheckConstraint(
                condition=m.Q(remaining__lte=m.F("quantity"), unit_cost__gte=0),
                name="valid_lot",
            )
        ]


class Allocation(Entity):
    lot = m.ForeignKey(Lot, on_delete=m.PROTECT)
    issue = m.ForeignKey(Movement, on_delete=m.PROTECT)
    quantity = m.PositiveIntegerField()
    cost = price()
    posted = money()


class Balance(m.Model):
    variant = m.ForeignKey("catalog.Variant", on_delete=m.PROTECT)
    warehouse = m.ForeignKey("catalog.Warehouse", on_delete=m.PROTECT)
    revision = m.ForeignKey(Revision, on_delete=m.PROTECT)
    quantity = m.PositiveIntegerField()
    reserved = m.PositiveIntegerField()
    value = money()

    class Meta:
        unique_together = (("variant", "warehouse"),)
        constraints = [
            m.CheckConstraint(
                condition=m.Q(reserved__lte=m.F("quantity"), value__gte=0),
                name="valid_balance",
            )
        ]
