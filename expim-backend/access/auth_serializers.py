from rest_framework import serializers as s

from .common import Strict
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
