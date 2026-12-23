from django.contrib import admin

from finance.admin import AuditAdmin

from .models import ImportRecord, Outbox, SyncRun


@admin.register(SyncRun)
class RunAdmin(AuditAdmin):
    list_display = ("cabinet", "status", "created_at", "error")


admin.site.register([ImportRecord, Outbox], AuditAdmin)
