"""Reproduce the full history of one locked SKU, including transfers between sites."""

from collections import defaultdict, deque
from dataclasses import dataclass
from decimal import Decimal

from django.db.models import Sum

from finance.ledger import post, rub
from finance.models import Posting

from .models import Allocation, Balance, Document, Lot, Movement, Revision

K = Document.Kind


@dataclass
class Layer:
    lot: Lot
    value: Decimal

    def take(self, quantity):
        n = min(self.lot.remaining, quantity)
        amount = (
            self.value
            if n == self.lot.remaining
            else min(self.value, rub(self.lot.unit_cost * n))
        )
        self.lot.remaining -= n
        self.value -= amount
        return n, amount


def booked_amounts(variant):
    rows = (
        Posting.objects.filter(
            entry__line__variant=variant, account__code__in=["5100", "1210"]
        )
        .values("entry__line_id", "account__code", "debit")
        .annotate(total=Sum("amount"))
    )
    amounts: defaultdict[tuple[int, str], Decimal] = defaultdict(Decimal)
    for row in rows:
        amounts[row["entry__line_id"], row["account__code"]] += (
            row["total"] if row["debit"] else -row["total"]
        )
    return amounts


def adjust(booked, revision, line, code, stock, expected):
    actual = booked[line.pk, code]
    delta = expected - actual
    if delta:
        post(
            line.document,
            line,
            f"valuation:{revision.pk}:{line.pk}",
            code,
            stock,
            delta,
            revision,
        )


def rebuild(variant, trigger):
    revision = Revision.objects.create(variant=variant, trigger=trigger)
    booked = booked_amounts(variant)
    cancelled = Document.objects.filter(kind=K.CANCEL).values("original_id")
    moves = (
        Movement.objects.filter(line__variant=variant)
        .exclude(line__document_id__in=cancelled)
        .exclude(line__document__kind=K.CANCEL)
        .select_related("line__document", "warehouse", "line__original")
        .order_by("line__document__effective_at", "line__document_id", "id")
    )
    layers: defaultdict[int, deque[Layer]] = defaultdict(deque)
    reserved: defaultdict[int, int] = defaultdict(int)
    reservations: defaultdict[int, int] = defaultdict(int)
    quantities: defaultdict[int, int] = defaultdict(int)
    issued = defaultdict(list)
    lots = []
    allocations = []
    for move in moves:
        line = move.line
        site = move.warehouse_id
        kind = line.document.kind
        if move.reserved:
            reservation = line.original_id or line.pk
            reservations[reservation] += move.reserved
            reserved[site] += move.reserved
            if reservations[reservation] < 0:
                raise ValueError("Reservation exhausted")
        quantities[site] += move.delta
        if quantities[site] < reserved[site]:
            raise ValueError("Insufficient stock")
        if not move.delta:
            continue
        if move.delta < 0:
            needed = -move.delta
            total = Decimal(0)
            while needed:
                layer = layers[site][0]
                n, amount = layer.take(needed)
                total += amount
                needed -= n
                allocations.append(
                    Allocation(
                        lot=layer.lot,
                        issue=move,
                        quantity=n,
                        cost=layer.lot.unit_cost * n,
                        posted=amount,
                    )
                )
                issued[line.pk].append((layer.lot.receipt, n, amount))
                if not layer.lot.remaining:
                    layers[site].popleft()
            if kind == K.SALE:
                adjust(booked, revision, line, "5100", "1200", total)
            elif move.warehouse.kind == "transit":
                adjust(booked, revision, line, "1210", "1200", -total)
            continue
        if kind == K.RECEIPT:
            parts = [(line, line.quantity, rub(line.quantity * line.unit_price))]
        elif kind == K.TRANSFER:
            parts = issued.pop(line.pk)
            if move.warehouse.kind == "transit":
                adjust(booked, revision, line, "1210", "1200", sum(x[2] for x in parts))
        elif kind == K.RETURN:
            parts = []
            needed = move.delta
            if line.original_id is None:
                raise ValueError("Missing sale")
            source = issued[line.original_id]
            while needed:
                if not source:
                    raise ValueError("Excess return")
                receipt, available, value = source[-1]
                n = min(needed, available)
                amount = (
                    value if n == available else min(value, rub(n * receipt.unit_price))
                )
                parts.append((receipt, n, amount))
                needed -= n
                if n == available:
                    source.pop()
                else:
                    source[-1] = (receipt, available - n, value - amount)
            adjust(booked, revision, line, "5100", "1200", -sum(x[2] for x in parts))
        else:
            raise ValueError("Unknown arrival")
        for receipt, n, value in parts:
            lot = Lot(
                revision=revision,
                arrival=move,
                receipt=receipt,
                quantity=n,
                remaining=n,
                unit_cost=receipt.unit_price,
            )
            lots.append(lot)
            layers[site].append(Layer(lot, value))
    Lot.objects.bulk_create(lots)
    Allocation.objects.bulk_create(allocations)
    Balance.objects.filter(variant=variant).delete()
    Balance.objects.bulk_create(
        [
            Balance(
                variant=variant,
                warehouse_id=site,
                revision=revision,
                quantity=qty,
                reserved=reserved[site],
                value=sum(layer.value for layer in layers[site]),
            )
            for site, qty in quantities.items()
        ]
    )
    return revision
