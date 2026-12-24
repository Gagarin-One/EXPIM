from django.utils import timezone
from rest_framework import serializers as s

from access.common import PublicRelation, Strict
from catalog.models import Listing, Supplier, Variant, Warehouse
from finance.ledger import rub

from .models import Document, Line


class LineView(s.ModelSerializer):
    product_id = s.UUIDField(source="variant.product.public_id", read_only=True)
    product_name = s.CharField(source="variant.product.name")
    warehouse_code = s.CharField(source="warehouse.code")
    external_id = s.CharField(source="listing.external_id", allow_null=True)
    amount = s.SerializerMethodField()

    def get_amount(self, obj) -> str:
        return str(rub(obj.unit_price * obj.quantity))

    variant = s.UUIDField(source="variant.public_id")
    sku = s.CharField(source="variant.sku")
    warehouse = s.UUIDField(source="warehouse.public_id")
    listing = s.UUIDField(source="listing.public_id", allow_null=True)
    original = s.UUIDField(source="original.public_id", allow_null=True)

    class Meta:
        model = Line
        fields = (
            "public_id",
            "product_id",
            "product_name",
            "warehouse_code",
            "external_id",
            "amount",
            "variant",
            "sku",
            "warehouse",
            "listing",
            "quantity",
            "unit_price",
            "original",
        )


class DocumentView(s.ModelSerializer):
    supplier_name = s.CharField(source="supplier.name", allow_null=True)
    lines = LineView(many=True)
    market = s.CharField(source="cabinet.market", allow_null=True)

    class Meta:
        model = Document
        fields = (
            "public_id",
            "kind",
            "effective_at",
            "market",
            "supplier_name",
            "lines",
            "created_at",
        )


class Write(Strict):
    at = s.DateTimeField(default=timezone.now)
    quantity = s.IntegerField(min_value=1, max_value=1000000000)
    warehouse = PublicRelation(Warehouse)


class Receipt(Write):
    variant = PublicRelation(Variant)
    unit_price = s.DecimalField(max_digits=19, decimal_places=6, min_value=0)
    supplier = PublicRelation(Supplier, required=False)


class Sale(Write):
    listing = PublicRelation(Listing)
    unit_price = s.DecimalField(max_digits=19, decimal_places=2, min_value=0)
    expenses = s.DictField(
        child=s.DecimalField(max_digits=19, decimal_places=2, min_value=0),
        required=False,
    )
    original = PublicRelation(Line, required=False)


class Return(Write):
    original = PublicRelation(Line)


class Reserve(Write):
    variant = PublicRelation(Variant)


class Transfer(Reserve):
    destination = PublicRelation(Warehouse)


class Cancel(Strict):
    original = PublicRelation(Line)
    reason = s.CharField(max_length=400)
    at = s.DateTimeField(default=timezone.now)


class Expense(Strict):
    original = PublicRelation(Line)
    expenses = s.DictField(
        child=s.DecimalField(max_digits=19, decimal_places=2, min_value=0),
        allow_empty=False,
    )
    at = s.DateTimeField(default=timezone.now)
