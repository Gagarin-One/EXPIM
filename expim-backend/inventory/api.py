from django.db.models import F, Q, Sum
from django.utils import timezone
from django_filters import rest_framework as filters
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework import serializers as s
from rest_framework.decorators import action
from rest_framework.response import Response

from access.common import KEY, Capability, Conflict, PublicRelation, Strict, once
from catalog.models import Listing, Supplier, Variant, Warehouse
from finance.ledger import ZONE, rub

from .models import Balance, Document, Line, Movement
from .services import record
from .warehouse import STOCK_FILTERS

K = Document.Kind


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


class DocumentFilters(filters.FilterSet):
    start = filters.IsoDateTimeFilter(field_name="effective_at", lookup_expr="gte")
    end = filters.IsoDateTimeFilter(field_name="effective_at", lookup_expr="lte")
    sku = filters.CharFilter(field_name="lines__variant__sku")
    warehouse = filters.UUIDFilter(field_name="lines__warehouse__public_id")
    market = filters.CharFilter(field_name="cabinet__market")


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("article", str, many=True, style="form", explode=True)
        ]
    )
)
class Operations(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    kind: str
    lookup_field = "public_id"
    lookup_value_regex = "[0-9a-f-]{36}"
    permission_classes = (Capability,)
    read_perm = write_perm = "stock_write"
    input_class: type[s.Serializer]
    serializer_class = DocumentView
    queryset = Document.objects.select_related("cabinet", "supplier").prefetch_related(
        "lines__warehouse",
        "lines__variant__product",
        "lines__original",
        "lines__listing",
    )
    search_fields = (
        "lines__variant__sku",
        "lines__variant__product__name",
        "lines__listing__external_id",
        "supplier__name",
    )
    filterset_class = DocumentFilters
    ordering_fields = ("effective_at", "created_at")
    ordering = ("-effective_at", "-pk")

    def get_queryset(self):
        rows = super().get_queryset().filter(kind=self.kind)
        articles = self.request.query_params.getlist("article")
        if len(articles) > 100:
            raise s.ValidationError("Выберите до 100 артикулов")
        return (
            rows.filter(lines__variant__sku__in=articles).distinct()
            if articles
            else rows
        )

    def get_serializer_class(self):
        if self.action == "create":
            return self.input_class
        return DocumentView

    @extend_schema(parameters=[KEY], responses={201: DocumentView})
    def create(self, request, *args, **kwargs):
        def run(key):
            payload = self.get_serializer(data=request.data)
            payload.is_valid(raise_exception=True)
            data = payload.validated_data
            if self.kind == K.SALE:
                data["variant"] = data["listing"].variant
            if self.kind in (K.RETURN, K.CANCEL, K.EXPENSE, K.RELEASE):
                source = data["original"]
                data["variant"] = source.variant
                if self.kind in (K.EXPENSE, K.CANCEL):
                    data["warehouse"] = source.warehouse
                    data["quantity"] = source.quantity
            try:
                doc = record(self.kind, key=key, actor=request.user.username, **data)
            except ValueError as exc:
                raise Conflict(str(exc)) from exc
            return Response(DocumentView(doc).data, status=201)

        return once(request, run)


class Receipts(Operations):
    kind = K.RECEIPT
    input_class = Receipt
    read_perm = write_perm = "purchases"


class Sales(Operations):
    kind = K.SALE
    input_class = Sale
    read_perm = write_perm = "sales"


class Returns(Operations):
    kind = K.RETURN
    input_class = Return
    read_perm = write_perm = "sales"


class Transfers(Operations):
    kind = K.TRANSFER
    input_class = Transfer


class Reserves(Operations):
    kind = K.RESERVE
    input_class = Reserve


class Releases(Operations):
    kind = K.RELEASE
    input_class = Return


class Cancellations(Operations):
    kind = K.CANCEL
    input_class = Cancel
    read_perm = write_perm = "financial"


class Expenses(Operations):
    kind = K.EXPENSE
    input_class = Expense
    read_perm = write_perm = "financial"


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


class ArticleScope(mixins.ListModelMixin, viewsets.GenericViewSet):
    def get_queryset(self):
        rows = super().get_queryset()
        skus = self.request.query_params.getlist("article")
        if len(skus) > 100:
            raise s.ValidationError("Выберите до 100 артикулов")
        return rows.filter(variant__sku__in=skus) if skus else rows


ARTICLES = OpenApiParameter("article", str, many=True, style="form", explode=True)


class StockSummary(s.Serializer):
    quantity = s.IntegerField()
    reserved = s.IntegerField()
    available = s.IntegerField()
    value = s.CharField(required=False)


@extend_schema_view(list=extend_schema(parameters=[ARTICLES]))
class Stocks(ArticleScope):
    filter_backends = STOCK_FILTERS
    read_perm = write_perm = "stock_read"
    permission_classes = (Capability,)
    queryset = Balance.objects.select_related("warehouse", "variant__product").order_by(
        "pk"
    )
    serializer_class = Stock
    search_fields = ("variant__sku", "variant__product__name")
    filterset_fields = (
        "warehouse__public_id",
        "variant__sku",
        "variant__product__public_id",
    )
    ordering_fields = ("quantity", "reserved", "variant__sku")

    @extend_schema(
        responses=StockSummary,
        parameters=[
            OpenApiParameter("warehouse__public_id", str),
            OpenApiParameter("search", str),
            ARTICLES,
        ],
    )
    @action(detail=False, methods=["get"], pagination_class=None)
    def summary(self, request):
        result = self.filter_queryset(self.get_queryset()).aggregate(
            total_qty=Sum("quantity", default=0),
            total_reserved=Sum("reserved", default=0),
            available=Sum(
                F("quantity") - F("reserved"),
                filter=Q(warehouse__kind__in=["own", "marketplace"]),
                default=0,
            ),
            value=Sum("value", default=0),
        )
        result["quantity"] = result.pop("total_qty")
        result["reserved"] = result.pop("total_reserved")
        if not request.user.has_perm("access.financial"):
            result.pop("value")
        else:
            result["value"] = str(rub(result["value"]))
        return Response(result)


class MoveFilters(filters.FilterSet):
    start = filters.IsoDateTimeFilter(
        field_name="line__document__effective_at", lookup_expr="gte"
    )
    end = filters.IsoDateTimeFilter(
        field_name="line__document__effective_at", lookup_expr="lte"
    )
    kind = filters.CharFilter(field_name="line__document__kind")

    class Meta:
        model = Movement
        fields = (
            "warehouse__public_id",
            "line__variant__sku",
            "line__document__public_id",
        )


class Moves(mixins.ListModelMixin, viewsets.GenericViewSet):
    filter_backends = STOCK_FILTERS
    read_perm = write_perm = "stock_read"
    permission_classes = (Capability,)
    queryset = Movement.objects.select_related(
        "warehouse", "line__document", "line__variant__product"
    ).order_by("-line__document__effective_at", "-id")
    serializer_class = Move
    filterset_class = MoveFilters
    search_fields = ("line__variant__sku", "line__variant__product__name")
    ordering_fields = ("created_at", "line__document__effective_at")


class PurchasePrice(s.ModelSerializer):
    sku = s.CharField(source="variant.sku")
    warehouse = s.CharField(source="warehouse.code")
    at = s.DateTimeField(source="document.effective_at", default_timezone=ZONE)

    class Meta:
        model = Line
        fields = ("public_id", "sku", "warehouse", "at", "quantity", "unit_price")


class PriceFilters(filters.FilterSet):
    product = filters.UUIDFilter(
        field_name="variant__product__public_id", required=True
    )
    sku = filters.CharFilter(field_name="variant__sku")
    start = filters.IsoDateTimeFilter(
        field_name="document__effective_at", lookup_expr="gte"
    )
    end = filters.IsoDateTimeFilter(
        field_name="document__effective_at", lookup_expr="lte"
    )


@extend_schema_view(list=extend_schema(parameters=[ARTICLES]))
class PurchasePrices(ArticleScope):
    permission_classes = (Capability,)
    read_perm = write_perm = "purchases"
    serializer_class = PurchasePrice
    filterset_class = PriceFilters
    queryset = (
        Line.objects.filter(document__kind=K.RECEIPT)
        .exclude(
            document_id__in=Document.objects.filter(
                kind=K.CANCEL, original__isnull=False
            ).values("original_id")
        )
        .select_related("document", "variant", "warehouse")
        .order_by("-document__effective_at", "-pk")
    )
