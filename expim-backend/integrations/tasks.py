from decimal import Decimal

from celery import shared_task
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from finance.ledger import period_lock
from finance.reports import report
from inventory.models import Balance

from .models import Outbox


@shared_task(name="integrations.reconcile", acks_late=True)
@transaction.atomic
def reconcile():
    """Coalesce pending events and compare financial inventory with warehouse balances."""
    if not Outbox.objects.filter(processed_at=None).exists():
        return 0
    period_lock(exclusive=True)
    value = Balance.objects.aggregate(stock=Sum("value"))["stock"] or Decimal(0)
    if value != Decimal(report()["stock"]):
        raise ValueError("Stock and ledger do not reconcile")
    return Outbox.objects.filter(processed_at=None).update(processed_at=timezone.now())


@shared_task(name="integrations.sync_demo")
def sync_demo():
    from django.conf import settings

    from .demo import load

    if settings.EXPIM_DEMO:
        load()
