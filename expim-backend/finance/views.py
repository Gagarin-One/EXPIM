from datetime import date

from django.db.models import F, Sum, Window
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import generics, viewsets
from rest_framework import serializers as s
from rest_framework.response import Response
from rest_framework.views import APIView

from access.common import KEY, Capability, Conflict, Strict, once
from catalog.models import Product
from inventory.models import Allocation

from .ledger import close
from .models import Account, Entry, PeriodClose, Posting
from .reports import report, statement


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


class Financial(APIView):
    permission_classes = (Capability,)
    read_perm = write_perm = "financial"


class Summary(Financial):
    @extend_schema(
        parameters=[
            OpenApiParameter("from", date),
            OpenApiParameter("to", date),
            OpenApiParameter("market", str),
            OpenApiParameter("product", str),
            OpenApiParameter("sku", str, many=True, style="form", explode=True),
            OpenApiParameter("page", int),
            OpenApiParameter("compare", bool),
        ],
        responses=Profit,
    )
    def get(self, request):
        q = request.query_params
        skus = q.getlist("sku")
        if len(skus) > 100 or any(not sku or len(sku) > 120 for sku in skus):
            raise s.ValidationError("Выберите до 100 артикулов")
        product = q.get("product")
        selected = skus or None
        if product is not None:
            uid = s.UUIDField().run_validation(product)
            variants = get_object_or_404(Product, public_id=uid).variant_set.all()
            if skus:
                variants = variants.filter(sku__in=skus)
            selected = list(variants.values_list("sku", flat=True))
        page = s.IntegerField(min_value=1, max_value=1000000).run_validation(
            q.get("page", 1)
        )
        try:
            start = date.fromisoformat(q.get("from", "0001-01-01"))
            end = date.fromisoformat(q.get("to", "9999-12-31"))
            compare = s.BooleanField().run_validation(q.get("compare", False))
            result = report(
                start, end, q.get("market"), selected, dashboard=True, page=page
            )
            if compare:
                result["statement"] = statement(
                    result, start, end, q.get("market"), selected
                )
            return Response(result)
        except ValueError as exc:
            raise s.ValidationError("Некорректный период") from exc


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


class Accounts(Financial, generics.ListAPIView):
    serializer_class = AccountView
    queryset = Account.objects.select_related("parent").order_by("code")
    filterset_fields = ("category", "active")
    ordering_fields = ("code", "title")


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


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("start", date),
            OpenApiParameter("end", date),
            OpenApiParameter("account", str),
            OpenApiParameter("metric", str),
            OpenApiParameter("expense", str),
            OpenApiParameter("sku", str, many=True, style="form", explode=True),
        ]
    )
)
class Journal(Financial, viewsets.ReadOnlyModelViewSet):
    lookup_field = "public_id"
    queryset = (
        Entry.objects.select_related(
            "document",
            "line__variant",
            "line__document__cabinet",
            "line__document__original",
        )
        .prefetch_related("postings__account")
        .order_by("-date", "-pk")
    )

    def get_queryset(self):
        rows = super().get_queryset()
        q = self.request.query_params
        start = s.DateField().run_validation(q.get("start", "0001-01-01"))
        end = s.DateField().run_validation(q.get("end", "9999-12-31"))
        if start > end:
            raise s.ValidationError("Некорректный период")
        rows = rows.filter(date__range=(start, end))
        skus = q.getlist("sku")
        if len(skus) > 100:
            raise s.ValidationError("Выберите до 100 артикулов")
        if skus:
            rows = rows.filter(line__variant__sku__in=skus)
        if "metric" in q:
            categories = ("revenue", "cogs", "expense")
            metric = s.ChoiceField(
                choices=(*categories, "profit", "gross")
            ).run_validation(q["metric"])
            selected = (
                categories
                if metric == "profit"
                else categories[:2]
                if metric == "gross"
                else (metric,)
            )
            rows = rows.filter(
                pk__in=Posting.objects.filter(account__category__in=selected).values(
                    "entry_id"
                )
            )
        if q.get("expense"):
            rows = rows.filter(
                pk__in=Posting.objects.filter(
                    account__category="expense", account__title=q["expense"]
                ).values("entry_id")
            )
        if q.get("account"):
            rows = rows.filter(
                pk__in=Posting.objects.filter(account__code=q["account"]).values(
                    "entry_id"
                )
            )
        return rows

    serializer_class = JournalView
    filterset_fields = (
        "date",
        "document__public_id",
        "line__variant__sku",
        "line__variant__product__public_id",
        "line__document__cabinet__market",
        "line__public_id",
        "document__cabinet__market",
    )
    ordering_fields = ("date", "created_at")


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


class Fifo(Financial, generics.ListAPIView):
    serializer_class = Cost
    queryset = (
        Allocation.objects.filter(
            lot__revision=F("issue__warehouse__balance__revision"),
            issue__line__variant=F("issue__warehouse__balance__variant"),
        )
        .annotate(line_cost=Window(Sum("posted"), partition_by=[F("issue__line_id")]))
        .select_related("issue__line", "lot__receipt__document")
        .order_by("id")
    )
    filterset_fields = ("issue__line__public_id", "issue__line__variant__sku")
    ordering_fields = ("created_at",)


class CloseRequest(Strict):
    through = s.DateField()


class Closed(s.ModelSerializer):
    class Meta:
        model = PeriodClose
        fields = ("public_id", "through", "snapshot", "actor", "created_at")


class Periods(Financial, generics.ListAPIView):
    queryset = PeriodClose.objects.order_by("-through")
    serializer_class = Closed
    ordering_fields = ("through",)

    @extend_schema(parameters=[KEY], request=CloseRequest, responses={201: Closed})
    def post(self, request):
        def run(key):
            data = CloseRequest(data=request.data)
            data.is_valid(raise_exception=True)
            try:
                result = close(data.validated_data["through"], request.user.username)
            except ValueError as exc:
                raise Conflict(str(exc)) from exc
            return Response(Closed(result).data, status=201)

        return once(request, run)
