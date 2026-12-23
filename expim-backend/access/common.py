import hashlib
import json
import re

from django.core.exceptions import ValidationError as DjangoError
from django.db import IntegrityError, connection, transaction
from drf_spectacular.utils import OpenApiParameter
from rest_framework import serializers
from rest_framework.exceptions import APIException
from rest_framework.permissions import SAFE_METHODS, BasePermission
from rest_framework.renderers import JSONRenderer
from rest_framework.response import Response
from rest_framework.views import exception_handler

from .models import RequestKey

KEY = OpenApiParameter("Idempotency-Key", str, OpenApiParameter.HEADER, required=True)


class Conflict(APIException):
    status_code = 409
    default_code = "conflict"
    default_detail = "Операция конфликтует с существующими данными."


class Capability(BasePermission):
    def has_permission(self, request, view):
        code = view.read_perm if request.method in SAFE_METHODS else view.write_perm
        return bool(
            code
            and request.user.is_authenticated
            and request.user.has_perm("access." + code)
        )


def errors(exc, context):
    if isinstance(exc, DjangoError):
        exc = serializers.ValidationError(exc.messages)
    if isinstance(exc, IntegrityError):
        exc = Conflict()
    response = exception_handler(exc, context)
    if response is not None:
        data = response.data
        detail = data.get("detail", data) if isinstance(data, dict) else data
        code = getattr(detail, "code", getattr(exc, "default_code", "error"))
        response.data = {"error": {"code": code, "detail": detail}}
    return response


class Strict(serializers.Serializer):
    def to_internal_value(self, data):
        if isinstance(data, dict) and (unknown := set(data) - set(self.fields)):
            raise serializers.ValidationError(
                {key: "Неизвестное поле" for key in unknown}
            )
        return super().to_internal_value(data)


@transaction.atomic
def once(request, operation):
    key = request.headers.get("Idempotency-Key", "")
    if not re.fullmatch(r"[a-zA-Z0-9._:-]{1,100}", key):
        raise serializers.ValidationError(
            {"Idempotency-Key": "Требуется ключ операции"}
        )
    signature = hashlib.sha256(
        json.dumps(
            [request.method, request.path, request.data], sort_keys=True
        ).encode()
    ).hexdigest()
    with connection.cursor() as cur:
        cur.execute(
            "SELECT pg_advisory_xact_lock(1903,hashtext(%s))",
            [f"{request.user.pk}:{key}"],
        )
    old = RequestKey.objects.filter(user=request.user, key=key).first()
    if old:
        if old.fingerprint != signature:
            raise Conflict("Ключ уже использован для другой операции.")
        return Response(old.result, status=old.status)
    response = operation(f"api:{request.user.pk}:{key}")
    RequestKey.objects.create(
        user=request.user,
        key=key,
        fingerprint=signature,
        result=json.loads(JSONRenderer().render(response.data))
        if response.data is not None
        else None,
        status=response.status_code,
    )
    return response


class PublicRelation(serializers.SlugRelatedField):
    def __init__(self, model, **kwargs):
        super().__init__(slug_field="public_id", queryset=model.objects.all(), **kwargs)

    def to_internal_value(self, data):
        return super().to_internal_value(serializers.UUIDField().run_validation(data))
