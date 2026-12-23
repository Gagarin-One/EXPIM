from django.core.management.base import BaseCommand

from access.roles import provision


class Command(BaseCommand):
    help = "Bootstrap role groups and, only in local demo, three passwordless profiles"

    def handle(self, *args, **options):
        provision()
