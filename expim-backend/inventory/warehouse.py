"""Current warehouse projections. Historical FIFO revisions are never mixed."""

from django.db.models import F, OuterRef, Subquery, Sum
from django.db.models.functions import Coalesce
from django_filters import rest_framework as filters
from rest_framework import mixins, viewsets
from rest_framework import serializers as s
from rest_framework.filters import OrderingFilter, SearchFilter

from access.common import Capability

from .models import Document, Line, Lot


class StockSearch(SearchFilter):
    def get_search_terms(self, request):
        term = request.query_params.get("search", "").strip()
        return [term] if term else []


STOCK_FILTERS = [filters.DjangoFilterBackend, StockSearch, OrderingFilter]


class ReadStock(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = (Capability,)
    read_perm = "stock_read"
    filter_backends = STOCK_FILTERS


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


class LotFilters(filters.FilterSet):
    warehouse = filters.UUIDFilter(field_name="arrival__warehouse__public_id")
    sku = filters.CharFilter(field_name="receipt__variant__sku")


class Layers(ReadStock):
    serializer_class = LayerView
    search_fields = ("receipt__variant__sku", "receipt__variant__product__name")
    filterset_class = LotFilters
    queryset = (
        Lot.objects.filter(
            remaining__gt=0, revision__balance__warehouse=F("arrival__warehouse")
        )
        .select_related(
            "receipt__variant__product",
            "receipt__document",
            "arrival__warehouse",
            "arrival__line__document",
        )
        .order_by(
            "receipt__variant__sku",
            "arrival__warehouse__code",
            "arrival__line__document__effective_at",
            "arrival__line__document_id",
            "id",
        )
    )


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


class HoldFilters(filters.FilterSet):
    warehouse = filters.UUIDFilter(field_name="warehouse__public_id")
    sku = filters.CharFilter(field_name="variant__sku")


class Holds(ReadStock):
    serializer_class = HoldView
    search_fields = ("variant__sku", "variant__product__name")
    filterset_class = HoldFilters
    cancelled = Document.objects.filter(
        kind=Document.Kind.CANCEL, original__isnull=False
    ).values("original_id")
    consumed = (
        Line.objects.filter(
            original=OuterRef("pk"),
            document__kind__in=[Document.Kind.SALE, Document.Kind.RELEASE],
        )
        .exclude(document_id__in=cancelled)
        .values("original")
        .annotate(total=Sum("quantity"))
        .values("total")
    )
    queryset = (
        Line.objects.filter(document__kind=Document.Kind.RESERVE)
        .exclude(document_id__in=cancelled)
        .annotate(remaining=F("quantity") - Coalesce(Subquery(consumed), 0))
        .filter(remaining__gt=0)
        .select_related("variant__product", "warehouse", "document")
        .order_by("document__effective_at", "id")
    )
