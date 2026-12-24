from rest_framework import serializers as s

from access.common import Strict
from inventory.models import Allocation

from .models import Account, Entry, PeriodClose, Posting


class Metrics(s.Serializer):
    revenue = s.CharField()
    cogs = s.CharField()
    expenses = s.CharField()
    profit = s.CharField()
    margin = s.CharField(allow_null=True)


class ProductRow(Metrics):
    id = s.UUIDField()
    name = s.CharField()


class Operation(Metrics):
    market = s.CharField(allow_null=True)
    date = s.DateField()
    line = s.UUIDField()
    sku = s.CharField()
    product = s.CharField()
    kind = s.CharField()
    quantity = s.IntegerField()


class StatementRow(s.Serializer):
    code = s.CharField()
    name = s.CharField()
    current = s.CharField(allow_null=True)
    previous = s.CharField(allow_null=True)
    delta = s.CharField(allow_null=True)


class Statement(s.Serializer):
    start = s.DateField(allow_null=True)
    end = s.DateField(allow_null=True)
    rows = StatementRow(many=True)


class TrendBucket(Metrics):
    start = s.DateField()
    end = s.DateField()
    unit = s.CharField()


class Profit(Metrics):
    trend = TrendBucket(many=True)
    statement = Statement(required=False)
    product_rows = ProductRow(many=True)
    daily = s.DictField(child=Metrics())
    operation_count = s.IntegerField()
    operations = Operation(many=True)
    costs = s.DictField(child=s.CharField())
    stock = s.CharField()
    sku = s.DictField(child=Metrics())
    products = s.DictField(child=Metrics())
    markets = s.DictField(child=Metrics())


class AccountView(s.ModelSerializer):
    parent_code = s.CharField(source="parent.code", allow_null=True)

    class Meta:
        model = Account
        fields = (
            "public_id",
            "code",
            "title",
            "category",
            "parent_code",
            "group",
            "active",
        )


class Amount(s.ModelSerializer):
    category = s.CharField(source="account.category")
    code = s.CharField(source="account.code")
    title = s.CharField(source="account.title")

    class Meta:
        model = Posting
        fields = ("code", "title", "category", "debit", "amount")


class JournalView(s.ModelSerializer):
    market = s.CharField(source="line.document.cabinet.market", allow_null=True)
    source_document = s.UUIDField(source="line.document.public_id")
    source_kind = s.CharField(source="line.document.kind")
    sale = s.SerializerMethodField()

    def get_sale(self, obj) -> str | None:
        doc = obj.line.document
        if doc.kind == "sale":
            return str(doc.public_id)
        if doc.original and doc.original.kind == "sale":
            return str(doc.original.public_id)
        return None

    sku = s.CharField(source="line.variant.sku")
    document = s.UUIDField(source="document.public_id")
    line = s.UUIDField(source="line.public_id")
    postings = Amount(many=True)

    class Meta:
        model = Entry
        fields = (
            "public_id",
            "date",
            "document",
            "line",
            "sku",
            "market",
            "source_document",
            "source_kind",
            "sale",
            "postings",
            "created_at",
        )


class Cost(s.ModelSerializer):
    line_cost = s.DecimalField(max_digits=30, decimal_places=2, read_only=True)
    received_at = s.DateTimeField(source="lot.receipt.document.effective_at")
    unit_cost = s.DecimalField(source="lot.unit_cost", max_digits=19, decimal_places=6)
    line = s.UUIDField(source="issue.line.public_id")
    receipt = s.UUIDField(source="lot.receipt.document.public_id")

    class Meta:
        model = Allocation
        fields = (
            "public_id",
            "line",
            "receipt",
            "received_at",
            "line_cost",
            "unit_cost",
            "quantity",
            "cost",
            "posted",
        )


class CloseRequest(Strict):
    through = s.DateField()


class Closed(s.ModelSerializer):
    class Meta:
        model = PeriodClose
        fields = ("public_id", "through", "snapshot", "actor", "created_at")
