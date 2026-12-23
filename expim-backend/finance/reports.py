from calendar import monthrange
from collections import defaultdict
from datetime import date
from decimal import Decimal
from pathlib import Path

from django.db import connection, transaction

from .ledger import rub

SQL = Path(__file__).with_name("profit.sql").read_text()


def metrics(values):
    revenue = -values["revenue"] or Decimal("0.00")
    profit = revenue - values["cogs"] - values["expense"]
    return {
        "revenue": str(rub(revenue)),
        "cogs": str(rub(values["cogs"])),
        "expenses": str(rub(values["expense"])),
        "profit": str(rub(profit)),
        "margin": str(rub(100 * profit / revenue)) if revenue else None,
    }


def trend(daily, start, end):
    """Use inclusive calendar buckets and keep gaps visible."""
    if not daily:
        return []
    first = date.fromisoformat(min(daily)) if start == date.min else start
    last = date.fromisoformat(max(daily)) if end == date.max else end
    span = (last - first).days
    if span < 120:
        return []
    yearly = span > 3652
    groups: defaultdict[str, defaultdict[str, Decimal]] = defaultdict(
        lambda: defaultdict(Decimal)
    )
    size = 4 if yearly else 7
    for day, amounts in daily.items():
        for key, amount in amounts.items():
            groups[day[:size]][key] += amount
    result = []
    cursor = first
    while cursor <= last:
        month = 12 if yearly else cursor.month
        until = min(last, date(cursor.year, month, monthrange(cursor.year, month)[1]))
        result.append(
            {
                "start": cursor.isoformat(),
                "end": until.isoformat(),
                "unit": "year" if yearly else "month",
                **metrics(groups[cursor.isoformat()[:size]]),
            }
        )
        if until == last:
            break
        cursor = date.fromordinal(until.toordinal() + 1)
    return result


@transaction.atomic
def report(
    start=date.min,
    end=date.max,
    market_filter=None,
    sku_filter=None,
    *,
    dashboard=False,
    page=1,
):
    if start > end:
        raise ValueError("Invalid period")
    if isinstance(sku_filter, str):
        sku_filter = [sku_filter]
    daily: defaultdict[str, defaultdict[str, Decimal]] = defaultdict(
        lambda: defaultdict(Decimal)
    )
    lines: defaultdict[tuple, defaultdict[str, Decimal]] = defaultdict(
        lambda: defaultdict(Decimal)
    )
    by_id: defaultdict[tuple, defaultdict[str, Decimal]] = defaultdict(
        lambda: defaultdict(Decimal)
    )
    total: defaultdict[str, Decimal] = defaultdict(Decimal)
    costs: defaultdict[str, Decimal] = defaultdict(Decimal)
    dimensions: dict[str, defaultdict[str, defaultdict[str, Decimal]]] = {
        key: defaultdict(lambda: defaultdict(Decimal))
        for key in ("sku", "products", "markets")
    }
    with connection.cursor() as cur:
        cur.execute(
            SQL,
            [
                dashboard,
                start,
                end,
                market_filter,
                market_filter,
                sku_filter,
                sku_filter,
                sku_filter,
                sku_filter,
                end,
            ],
        )
        for (
            sku,
            product,
            market,
            category,
            title,
            day,
            line,
            kind,
            qty,
            product_id,
            net,
        ) in cur:
            if category == "stock":
                stock = net
                continue
            if dashboard:
                by_id[(str(product_id), product)][category] += net
                daily[day.isoformat()][category] += net
                lines[(day.isoformat(), str(line), sku, product, kind, qty, market)][
                    category
                ] += net
            if category == "expense":
                costs[title] += net
            total[category] += net
            for key, label in zip(dimensions, (sku, product, market), strict=True):
                dimensions[key][label][category] += net
    extra = {}
    if dashboard:
        keys = sorted((k for k, v in lines.items() if any(v.values())), reverse=True)
        extra = {
            "product_rows": [
                {"id": k[0], "name": k[1], **metrics(v)} for k, v in by_id.items()
            ],
            "trend": trend(daily, start, end),
            "daily": {k: metrics(daily[k]) for k in sorted(daily)},
            "operation_count": len(keys),
            "operations": [
                {
                    "date": key[0],
                    "line": key[1],
                    "sku": key[2],
                    "product": key[3],
                    "kind": key[4],
                    "quantity": key[5],
                    "market": key[6],
                    **metrics(lines[key]),
                }
                for key in keys[(page - 1) * 25 : page * 25]
            ],
        }
    return {
        **extra,
        **metrics(total),
        "costs": {k: str(rub(v)) for k, v in sorted(costs.items()) if v},
        "stock": str(rub(stock)),
        **{
            key: {label: metrics(data) for label, data in group.items()}
            for key, group in dimensions.items()
        },
    }


def statement(current, start, end, market, skus):
    """Compare equal inclusive windows without changing close snapshots."""
    days = (end - start).days + 1
    previous = {}
    bounds = {}
    if 0 < days < start.toordinal() and end != date.max:
        first = date.fromordinal(start.toordinal() - days)
        last = date.fromordinal(start.toordinal() - 1)
        previous = report(first, last, market, skus)
        bounds = {"start": first.isoformat(), "end": last.isoformat()}

    rows = []

    def add(code, name):
        def amount(data):
            if code == "gross":
                return str(Decimal(data["revenue"]) - Decimal(data["cogs"]))
            if code == "detail":
                return data["costs"].get(name, "0.00")
            return data[code]

        value = amount(current)
        prior = amount(previous) if previous.get("sku") else None
        delta = (
            str(Decimal(value) - Decimal(prior))
            if value is not None and prior is not None
            else None
        )
        rows.append(
            {
                "code": code,
                "name": name,
                "current": value,
                "previous": prior,
                "delta": delta,
            }
        )

    add("revenue", "Выручка")
    add("cogs", "Себестоимость")
    add("gross", "Валовая прибыль")
    add("expenses", "Расходы")
    for title in sorted(current["costs"].keys() | previous.get("costs", {}).keys()):
        add("detail", title)
    add("profit", "Прибыль")
    add("margin", "Маржа")
    return {"rows": rows, "start": bounds.get("start"), "end": bounds.get("end")}
