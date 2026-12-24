from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, viewsets
from rest_framework import serializers as s
from rest_framework.decorators import action
from rest_framework.response import Response

from access.common import KEY, Capability, Conflict, once
from finance.ledger import rub

from .document_serializers import (
    Cancel,
    DocumentView,
    Expense,
    Receipt,
    Reserve,
    Return,
    Sale,
    Transfer,
)
from .filters import STOCK_FILTERS, DocumentFilters, MoveFilters, PriceFilters
from .models import Balance, Document, Line, Movement
from .queries import stock_totals
from .services import record_operation
from .stock_serializers import Move, PurchasePrice, Stock, StockSummary

K = Document.Kind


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
            try:
                doc = record_operation(
                    self.kind,
                    key=key,
                    actor=request.user.username,
                    **payload.validated_data,
                )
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


class ArticleScope(mixins.ListModelMixin, viewsets.GenericViewSet):
    def get_queryset(self):
        rows = super().get_queryset()
        skus = self.request.query_params.getlist("article")
        if len(skus) > 100:
            raise s.ValidationError("Выберите до 100 артикулов")
        return rows.filter(variant__sku__in=skus) if skus else rows


ARTICLES = OpenApiParameter("article", str, many=True, style="form", explode=True)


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
        result = stock_totals(self.filter_queryset(self.get_queryset()))
        if not request.user.has_perm("access.financial"):
            result.pop("value")
        else:
            result["value"] = str(rub(result["value"]))
        return Response(result)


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
