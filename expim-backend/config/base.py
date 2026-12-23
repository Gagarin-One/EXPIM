import uuid

from django.db import models


class Entity(models.Model):
    public_id = models.UUIDField(default=uuid.uuid7, unique=True, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        abstract = True


def money(**kwargs):
    return models.DecimalField(max_digits=19, decimal_places=2, **kwargs)


def price(**kwargs):
    return models.DecimalField(max_digits=19, decimal_places=6, **kwargs)
