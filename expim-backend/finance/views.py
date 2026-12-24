from datetime import date

from django.db.models import F, Sum, Window
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import generics, viewsets
from rest_framework import serializers as s
from rest_framework.response import Response
from rest_framework.views import APIView

from access.common import KEY, Capability, Conflict, once
from catalog.models import Product
from inventory.models import Allocation

from .filters import filter_journal
from .ledger import close
from .models import Account, Entry, PeriodClose
from .reports import report, statement
from .serializers import AccountView, Closed, CloseRequest, Cost, JournalView, Profit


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


class Accounts(Financial, generics.ListAPIView):
    serializer_class = AccountView
    queryset = Account.objects.select_related("parent").order_by("code")
    filterset_fields = ("category", "active")
    ordering_fields = ("code", "title")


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
        return filter_journal(super().get_queryset(), self.request.query_params)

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
