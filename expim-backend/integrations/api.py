from django.conf import settings
from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework import serializers as s
from rest_framework.exceptions import NotFound
from rest_framework.response import Response

from access.common import KEY, Capability, once

from .models import SyncRun
from .tasks import sync_demo


class Run(s.ModelSerializer):
    market = s.CharField(source="cabinet.market")

    class Meta:
        model = SyncRun
        fields = ("public_id", "market", "created_at", "status", "error")


class Accepted(s.Serializer):
    task = s.UUIDField()


class Runs(generics.ListAPIView):
    read_perm = write_perm = "sync"
    permission_classes = (Capability,)
    serializer_class = Run
    queryset = SyncRun.objects.select_related("cabinet").order_by("-created_at")
    filterset_fields = ("status", "cabinet__market")
    ordering_fields = ("created_at", "status")

    @extend_schema(request=None, parameters=[KEY], responses={202: Accepted})
    def post(self, request):
        if not settings.EXPIM_DEMO:
            raise NotFound()

        def run(key):
            from uuid import uuid4

            task_id = str(uuid4())
            transaction.on_commit(
                lambda: sync_demo.apply_async(task_id=task_id, queue="integrations")
            )
            return Response({"task": task_id}, status=202)

        return once(request, run)
