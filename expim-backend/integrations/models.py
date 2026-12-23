from django.db import models as m

from config.base import Entity


class SyncRun(Entity):
    cabinet = m.ForeignKey("catalog.Cabinet", on_delete=m.PROTECT)
    cursor = m.CharField(max_length=255, blank=True)
    status = m.CharField(max_length=32, default="started")
    error = m.TextField(blank=True)


class ImportRecord(Entity):
    run = m.ForeignKey(SyncRun, on_delete=m.PROTECT)
    cabinet = m.ForeignKey("catalog.Cabinet", on_delete=m.PROTECT)
    external_id = m.CharField(max_length=160)
    version = m.PositiveIntegerField()
    payload = m.JSONField()
    checksum = m.CharField(max_length=64)
    document = m.ForeignKey("inventory.Document", null=True, on_delete=m.PROTECT)

    class Meta:
        unique_together = (("cabinet", "external_id", "version"),)


class Outbox(Entity):
    document = m.OneToOneField("inventory.Document", on_delete=m.PROTECT)
    processed_at = m.DateTimeField(null=True)
