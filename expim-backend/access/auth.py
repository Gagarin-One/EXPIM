from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.contrib.sessions.models import Session
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from drf_spectacular.utils import extend_schema
from rest_framework import serializers as s
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .common import Strict
from .models import LoginSession, Profile
from .roles import DEMO


class Identity(s.Serializer):
    username = s.CharField()
    roles = s.ListField(child=s.CharField())
    permissions = s.ListField(child=s.CharField())
    csrf = s.CharField()
    demo = s.BooleanField()


class Token(s.Serializer):
    authenticated = s.BooleanField()
    csrf = s.CharField()
    demo = s.BooleanField()


class Credentials(Strict):
    username = s.CharField(max_length=150)
    password = s.CharField(trim_whitespace=False, max_length=512, write_only=True)


class DemoChoice(Strict):
    role = s.ChoiceField(choices=DEMO)


class PasswordChange(Strict):
    current = s.CharField(trim_whitespace=False, write_only=True, max_length=512)
    password = s.CharField(trim_whitespace=False, write_only=True, max_length=512)


class BrowserSession(s.Serializer):
    public_id = s.UUIDField()
    created_at = s.DateTimeField()
    current = s.BooleanField()


def identity(request):
    user = request.user
    return Response(
        {
            "username": user.username,
            "roles": list(user.groups.values_list("name", flat=True)),
            "permissions": sorted(
                p for p in user.get_all_permissions() if p.startswith("access.")
            ),
            "csrf": get_token(request._request),
            "demo": Profile.objects.filter(user=user, demo_role__isnull=False).exists(),
        }
    )


def track(request):
    if not request.session.session_key:
        request.session.create()
    LoginSession.objects.get_or_create(
        user=request.user, session_id=request.session.session_key
    )


class Csrf(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses=Token)
    def get(self, request):
        return Response(
            {
                "csrf": get_token(request._request),
                "demo": settings.EXPIM_DEMO,
                "authenticated": request.user.is_authenticated,
            }
        )


@method_decorator(csrf_protect, name="dispatch")
class SignIn(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=Credentials, responses=Identity)
    def post(self, request):
        data = Credentials(data=request.data)
        data.is_valid(raise_exception=True)
        user = authenticate(request._request, **data.validated_data)
        if not user:
            raise PermissionDenied("Неверное имя пользователя или пароль.")
        login(request._request, user)
        request.user = user
        track(request)
        return identity(request)


@method_decorator(csrf_protect, name="dispatch")
class DemoSignIn(APIView):
    permission_classes = [AllowAny]

    @extend_schema(request=DemoChoice, responses=Identity)
    def post(self, request):
        if not settings.EXPIM_DEMO:
            raise NotFound()
        data = DemoChoice(data=request.data)
        data.is_valid(raise_exception=True)
        role = data.validated_data["role"]
        user = get_object_or_404(
            Profile.objects.select_related("user"),
            demo_role=role,
            user__is_active=True,
            user__is_staff=False,
            user__is_superuser=False,
        ).user
        if user.has_usable_password() or list(
            user.groups.values_list("name", flat=True)
        ) != [role]:
            raise PermissionDenied()
        login(
            request._request, user, backend="django.contrib.auth.backends.ModelBackend"
        )
        request.user = user
        track(request)
        return identity(request)


class Me(APIView):
    @extend_schema(responses=Identity)
    def get(self, request):
        return identity(request)


class SignOut(APIView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        logout(request._request)
        return Response(status=204)


class Password(APIView):
    @extend_schema(request=PasswordChange, responses={204: None})
    def post(self, request):
        data = PasswordChange(data=request.data)
        data.is_valid(raise_exception=True)
        user = request.user
        if not user.has_usable_password() or not user.check_password(
            data.validated_data["current"]
        ):
            raise PermissionDenied()
        password = data.validated_data["password"]
        validate_password(password, user)
        user.set_password(password)
        user.save(update_fields=["password"])
        update_session_auth_hash(request._request, user)
        Session.objects.filter(loginsession__user=user).exclude(
            pk=request.session.session_key
        ).delete()
        track(request)
        return Response(status=204)


class Sessions(APIView):
    @extend_schema(responses=BrowserSession(many=True))
    def get(self, request):
        return Response(
            [
                {
                    "public_id": row.public_id,
                    "created_at": row.created_at,
                    "current": row.session_id == request.session.session_key,
                }
                for row in LoginSession.objects.filter(
                    user=request.user, session__expire_date__gt=timezone.now()
                ).order_by("-created_at")
            ]
        )


class Revoke(APIView):
    @extend_schema(responses={204: None})
    def delete(self, request, public_id):
        row = get_object_or_404(LoginSession, user=request.user, public_id=public_id)
        if row.session_id == request.session.session_key:
            logout(request._request)
        else:
            row.session.delete()
        return Response(status=204)
