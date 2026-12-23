from django.contrib import admin

from .models import Account, Adjustment, Entry, PeriodClose, Posting


@admin.register(Account)
class AccountAdmin(admin.ModelAdmin):
    list_display = ("code", "title", "category", "group", "active")
    ordering = ("code",)

    def get_readonly_fields(self, request, obj=None):
        return ("code", "parent", "category", "group") if obj else ()

    def has_delete_permission(self, request, obj=None):
        return False


class AuditAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Entry)
class JournalAdmin(AuditAdmin):
    list_display = ("public_id", "date", "document", "key")
    list_filter = ("date",)


@admin.register(Posting)
class PostingAdmin(AuditAdmin):
    list_display = ("entry", "account", "debit", "amount")


admin.site.register([PeriodClose, Adjustment], AuditAdmin)
