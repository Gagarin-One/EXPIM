from django.contrib import admin

from finance.admin import AuditAdmin

from .models import Allocation, Balance, Document, Line, Lot, Movement, Revision


@admin.register(Document)
class DocumentAdmin(AuditAdmin):
    list_display = ("public_id", "kind", "key", "effective_at", "actor")
    list_filter = ("kind",)
    search_fields = ("key",)


@admin.register(Balance)
class BalanceAdmin(AuditAdmin):
    list_display = ("variant", "warehouse", "quantity", "reserved", "value")


admin.site.register([Line, Movement, Revision, Lot, Allocation], AuditAdmin)
