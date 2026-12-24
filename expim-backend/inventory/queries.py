from django.db.models import F, OuterRef, Q, Subquery, Sum
from django.db.models.functions import Coalesce

from .models import Document, Line, Lot


def stock_totals(rows):
    result = rows.aggregate(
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
    return result


def current_lots():
    return (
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


def active_holds():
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
    return (
        Line.objects.filter(document__kind=Document.Kind.RESERVE)
        .exclude(document_id__in=cancelled)
        .annotate(remaining=F("quantity") - Coalesce(Subquery(consumed), 0))
        .filter(remaining__gt=0)
        .select_related("variant__product", "warehouse", "document")
        .order_by("document__effective_at", "id")
    )
