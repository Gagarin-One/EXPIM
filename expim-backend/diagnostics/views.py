from django.conf import settings
from django.db import DatabaseError, connection
from drf_spectacular.utils import extend_schema
from redis import Redis, RedisError
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response


class Health(serializers.Serializer):
    postgres = serializers.BooleanField()
    redis = serializers.BooleanField()


@extend_schema(responses={200: Health, 503: Health})
@api_view(["GET"])
@permission_classes([AllowAny])
def health(request: Request) -> Response:
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            db = cursor.fetchone() == (1,)
    except DatabaseError:
        db = False
    try:
        with Redis.from_url(
            settings.CELERY_BROKER_URL, socket_connect_timeout=1, socket_timeout=1
        ) as broker:
            cache = bool(broker.ping())
    except RedisError:
        cache = False
    return Response(
        {"postgres": db, "redis": cache}, status=200 if db and cache else 503
    )
