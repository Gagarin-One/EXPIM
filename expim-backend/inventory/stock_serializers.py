from rest_framework import serializers as s

from finance.ledger import ZONE

from .models import Balance, Line, Lot, Movement


class Stock(s.ModelSerializer):
    product_id = s.UUIDField(source="variant.product.public_id", read_only=True)
    product_name = s.CharField(source="variant.product.name")
    kind = s.CharField(source="warehouse.kind")
    warehouse_code = s.CharField(source="warehouse.code")
    sku = s.CharField(source="variant.sku")
    variant = s.UUIDField(source="variant.public_id")
    warehouse = s.UUIDField(source="warehouse.public_id")
    available = s.SerializerMethodField()

    class Meta:
        model = Balance
        fields = (
            "product_id",
            "product_name",
            "kind",
            "variant",
            "sku",
            "warehouse",
            "warehouse_code",
            "quantity",
            "reserved",
            "available",
            "value",
        )

    def get_available(self, obj) -> int:
        return (
            obj.quantity - obj.reserved
            if obj.warehouse.kind in ("own", "marketplace")
            else 0
        )

    def to_representation(self, instance):
        result = super().to_representation(instance)
        if not self.context["request"].user.has_perm("access.financial"):
            result.pop("value", None)
        return result


class Move(s.ModelSerializer):
    warehouse_code = s.CharField(source="warehouse.code")
    product_id = s.UUIDField(source="line.variant.product.public_id", read_only=True)
    product_name = s.CharField(source="line.variant.product.name")
    document = s.UUIDField(source="line.document.public_id")
    sku = s.CharField(source="line.variant.sku")
    warehouse = s.UUIDField(source="warehouse.public_id")
    kind = s.CharField(source="line.document.kind")
    at = s.DateTimeField(source="line.document.effective_at", default_timezone=ZONE)

    class Meta:
        model = Movement
        fields = (
            "warehouse_code",
            "product_id",
            "product_name",
            "public_id",
            "document",
            "sku",
            "warehouse",
            "kind",
            "at",
            "delta",
            "reserved",
        )


class StockSummary(s.Serializer):
    quantity = s.IntegerField()
    reserved = s.IntegerField()
    available = s.IntegerField()
    value = s.CharField(required=False)


class PurchasePrice(s.ModelSerializer):
    sku = s.CharField(source="variant.sku")
    warehouse = s.CharField(source="warehouse.code")
    at = s.DateTimeField(source="document.effective_at", default_timezone=ZONE)

    class Meta:
        model = Line
        fields = ("public_id", "sku", "warehouse", "at", "quantity", "unit_price")


class LayerView(s.ModelSerializer):
    sku = s.CharField(source="receipt.variant.sku")
    product_id = s.UUIDField(source="receipt.variant.product.public_id", read_only=True)
    product_name = s.CharField(source="receipt.variant.product.name")
    warehouse_code = s.CharField(source="arrival.warehouse.code")
    received = s.DateTimeField(source="receipt.document.effective_at")
    arrived = s.DateTimeField(source="arrival.line.document.effective_at")
    receipt_id = s.UUIDField(source="receipt.document.public_id")
    unit_cost = s.DecimalField(max_digits=19, decimal_places=6, required=False)

    class Meta:
        model = Lot
        fields = (
            "public_id",
            "sku",
            "product_id",
            "product_name",
            "warehouse_code",
            "received",
            "arrived",
            "receipt_id",
            "remaining",
            "quantity",
            "unit_cost",
        )

    def get_fields(self):
        fields = super().get_fields()
        request = self.context.get("request")
        if (
            request
            and not getattr(self.context.get("view"), "swagger_fake_view", False)
            and not request.user.has_perm("access.financial")
        ):
            fields.pop("unit_cost", None)
        return fields


class HoldView(s.ModelSerializer):
    variant = s.UUIDField(source="variant.public_id")
    sku = s.CharField(source="variant.sku")
    product_id = s.UUIDField(source="variant.product.public_id", read_only=True)
    product_name = s.CharField(source="variant.product.name")
    warehouse_code = s.CharField(source="warehouse.code")
    warehouse = s.UUIDField(source="warehouse.public_id")
    at = s.DateTimeField(source="document.effective_at")
    remaining = s.IntegerField()

    class Meta:
        model = Line
        fields = (
            "public_id",
            "sku",
            "product_id",
            "product_name",
            "warehouse_code",
            "warehouse",
            "at",
            "variant",
            "quantity",
            "remaining",
        )
