from django.contrib.auth.models import Group, User
from django.contrib.auth.password_validation import validate_password
from django.contrib.sessions.models import Session
from django.db import transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import generics
from rest_framework import serializers as s
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from .common import Capability, Conflict, Strict
from .models import Audit, Profile
from .roles import ROLES


class Person(s.ModelSerializer):
    username = s.CharField(source="user.username")
    active = s.BooleanField(source="user.is_active")
    roles: s.SlugRelatedField = s.SlugRelatedField(
        source="user.groups", many=True, read_only=True, slug_field="name"
    )

    class Meta:
        model = Profile
        fields = ("public_id", "username", "active", "roles")


class NewPerson(Strict):
    username = s.CharField(
        max_length=150, validators=User._meta.get_field("username").validators
    )
    password = s.CharField(max_length=512, trim_whitespace=False, write_only=True)
    role = s.ChoiceField(choices=list(ROLES))


class EditPerson(Strict):
    active = s.BooleanField(required=False)
    role = s.ChoiceField(choices=list(ROLES), required=False)


def guard(request, roles):
    if Profile.objects.filter(user=request.user, demo_role__isnull=False).exists():
        raise PermissionDenied("Демопрофиль не может управлять пользователями.")
    if not request.user.has_perm("access.assign_privileged") and not set(roles) <= {
        "warehouse",
        "manager",
    }:
        raise PermissionDenied()


class People(generics.ListAPIView):
    permission_classes = [Capability]
    read_perm = write_perm = "manage_people"
    serializer_class = Person
    queryset = (
        Profile.objects.select_related("user")
        .prefetch_related("user__groups")
        .order_by("user__username")
    )
    search_fields = ["user__username"]
    ordering_fields = ["created_at", "user__username"]

    @extend_schema(request=NewPerson, responses={201: Person})
    @transaction.atomic
    def post(self, request):
        data = NewPerson(data=request.data)
        data.is_valid(raise_exception=True)
        info = data.validated_data
        guard(request, [info["role"]])
        user = User(username=info["username"])
        validate_password(info["password"], user)
        user.set_password(info["password"])
        user.save()
        user.groups.set([Group.objects.get(name=info["role"])])
        profile = Profile.objects.create(user=user)
        return Response(Person(profile).data, status=201)


class Edit(generics.GenericAPIView):
    permission_classes = [Capability]
    write_perm = read_perm = "manage_people"
    serializer_class = Person

    @extend_schema(request=EditPerson, responses=Person)
    @transaction.atomic
    def patch(self, request, public_id):
        profile = get_object_or_404(
            Profile.objects.select_related("user").select_for_update(),
            public_id=public_id,
        )
        user = profile.user
        if (
            user == request.user
            or profile.demo_role
            or user.is_staff
            or user.is_superuser
            or user.user_permissions.exists()
        ):
            raise PermissionDenied()
        data = EditPerson(data=request.data)
        data.is_valid(raise_exception=True)
        info = data.validated_data
        if not info:
            raise Conflict("Не указаны изменения.")
        guard(
            request,
            [
                *user.groups.values_list("name", flat=True),
                *([info["role"]] if "role" in info else []),
            ],
        )
        if "role" in info:
            user.groups.set([Group.objects.get(name=info["role"])])
        if "active" in info:
            user.is_active = info["active"]
            user.save(update_fields=["is_active"])
        Session.objects.filter(loginsession__user=user).delete()
        return Response(Person(profile).data)


class Event(s.ModelSerializer):
    class Meta:
        model = Audit
        fields = ("public_id", "created_at", "actor", "action", "status", "target")


class Events(generics.ListAPIView):
    permission_classes = [Capability]
    read_perm = write_perm = "audit"
    serializer_class = Event
    queryset = Audit.objects.all()
    filterset_fields = ["actor", "status"]
    ordering_fields = ["created_at", "status"]
