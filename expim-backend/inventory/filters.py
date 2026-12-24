from django_filters import rest_framework as filters
from rest_framework.filters import OrderingFilter, SearchFilter

from .models import Movement


class DocumentFilters(filters.FilterSet):
    start = filters.IsoDateTimeFilter(field_name="effective_at", lookup_expr="gte")
    end = filters.IsoDateTimeFilter(field_name="effective_at", lookup_expr="lte")
    sku = filters.CharFilter(field_name="lines__variant__sku")
    warehouse = filters.UUIDFilter(field_name="lines__warehouse__public_id")
    market = filters.CharFilter(field_name="cabinet__market")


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


class StockSearch(SearchFilter):
    def get_search_terms(self, request):
        term = request.query_params.get("search", "").strip()
        return [term] if term else []


STOCK_FILTERS = [filters.DjangoFilterBackend, StockSearch, OrderingFilter]


class LotFilters(filters.FilterSet):
    warehouse = filters.UUIDFilter(field_name="arrival__warehouse__public_id")
    sku = filters.CharFilter(field_name="receipt__variant__sku")


class HoldFilters(filters.FilterSet):
    warehouse = filters.UUIDFilter(field_name="warehouse__public_id")
    sku = filters.CharFilter(field_name="variant__sku")
