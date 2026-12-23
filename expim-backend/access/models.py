from django.contrib.auth.models import User
from django.contrib.sessions.models import Session
from django.db import models

from config.base import Entity


class Profile(Entity):
    user = models.OneToOneField(User, on_delete=models.CASCADE)
    demo_role = models.CharField(max_length=32, null=True, unique=True)

    class Meta:
        permissions = [
            (code, code)
            for code in (
                "catalog_read",
                "catalog_write",
                "purchases",
                "sales",
                "stock_read",
                "stock_write",
                "financial",
                "manage_people",
                "assign_privileged",
                "sync",
                "audit",
            )
        ]


class LoginSession(Entity):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    session = models.OneToOneField(Session, on_delete=models.CASCADE)


class Audit(Entity):
    actor = models.CharField(max_length=150)
    action = models.CharField(max_length=160)
    target = models.CharField(max_length=150, blank=True)
    status = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ("-id",)


class RequestKey(Entity):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    key = models.CharField(max_length=100)
    fingerprint = models.CharField(max_length=64)
    status = models.PositiveSmallIntegerField()
    result = models.JSONField(null=True)

    class Meta:
        unique_together = (("user", "key"),)
