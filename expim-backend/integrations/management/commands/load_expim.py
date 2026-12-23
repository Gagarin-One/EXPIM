import json

from django.core.management.base import BaseCommand

from finance.reports import report
from integrations.demo import load


class Command(BaseCommand):
    help = "Load local EXPIM purchases and import WireMock sales"

    def handle(self, *args, **options):
        load()
        self.stdout.write(json.dumps(report(), ensure_ascii=False))
