"""Current warehouse projections. Historical FIFO revisions are never mixed."""

from rest_framework import mixins, viewsets

from access.common import Capability

from .filters import STOCK_FILTERS, HoldFilters, LotFilters
from .queries import active_holds, current_lots
from .stock_serializers import HoldView, LayerView


class ReadStock(mixins.ListModelMixin, viewsets.GenericViewSet):
    permission_classes = (Capability,)
    read_perm = "stock_read"
    filter_backends = STOCK_FILTERS


class Layers(ReadStock):
    serializer_class = LayerView
    search_fields = ("receipt__variant__sku", "receipt__variant__product__name")
    filterset_class = LotFilters
    queryset = current_lots()


class Holds(ReadStock):
    serializer_class = HoldView
    search_fields = ("variant__sku", "variant__product__name")
    filterset_class = HoldFilters
    queryset = active_holds()
