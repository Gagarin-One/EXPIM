from rest_framework import serializers as s

from .models import Posting


def filter_journal(rows, q):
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
        metric = s.ChoiceField(choices=(*categories, "profit", "gross")).run_validation(
            q["metric"]
        )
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
            pk__in=Posting.objects.filter(account__code=q["account"]).values("entry_id")
        )
    return rows
