from django.contrib.auth.models import User
from rest_framework import serializers as s

from .common import Strict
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


class Event(s.ModelSerializer):
    class Meta:
        model = Audit
        fields = ("public_id", "created_at", "actor", "action", "status", "target")
