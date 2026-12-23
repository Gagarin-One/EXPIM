from django.db import models as m

from config.base import Entity


class Category(Entity):
    def __str__(self):
        return self.name

    name = m.CharField(max_length=150)
    parent = m.ForeignKey("self", blank=True, null=True, on_delete=m.PROTECT)


class Brand(Entity):
    def __str__(self):
        return self.name

    name = m.CharField(max_length=150, unique=True)


class Product(Entity):
    def __str__(self):
        return self.name

    name = m.CharField(max_length=255)
    category = m.ForeignKey(Category, blank=True, null=True, on_delete=m.PROTECT)
    brand = m.ForeignKey(Brand, blank=True, null=True, on_delete=m.PROTECT)


class Variant(Entity):
    def __str__(self):
        return self.sku

    product = m.ForeignKey(Product, on_delete=m.PROTECT)
    sku = m.CharField(max_length=120, unique=True)


class Barcode(Entity):
    variant = m.ForeignKey(Variant, on_delete=m.PROTECT)
    code = m.CharField(max_length=80, unique=True)


class Attribute(Entity):
    name = m.CharField(max_length=100, unique=True)


class AttributeValue(Entity):
    variant = m.ForeignKey(Variant, on_delete=m.PROTECT)
    attribute = m.ForeignKey(Attribute, on_delete=m.PROTECT)
    value = m.CharField(max_length=255)

    class Meta:
        unique_together = (("variant", "attribute"),)


class Warehouse(Entity):
    def __str__(self):
        return self.code

    code = m.CharField(max_length=80, unique=True)
    kind = m.CharField(
        max_length=20,
        choices=[(s, s) for s in ("own", "marketplace", "transit", "quarantine")],
        default="own",
    )


class Cabinet(Entity):
    def __str__(self):
        return self.market

    market = m.CharField(max_length=32)
    code = m.CharField(max_length=100)
    warehouses = m.ManyToManyField(Warehouse)

    class Meta:
        unique_together = (("market", "code"),)


class Listing(Entity):
    def __str__(self):
        return self.external_id

    cabinet = m.ForeignKey(Cabinet, on_delete=m.PROTECT)
    variant = m.ForeignKey(Variant, on_delete=m.PROTECT)
    external_id = m.CharField(max_length=128)
    id_type = m.CharField(max_length=32, default="sku")

    class Meta:
        unique_together = (("cabinet", "id_type", "external_id"),)


class Supplier(Entity):
    def __str__(self):
        return self.name

    name = m.CharField(max_length=255)
