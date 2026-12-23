from django.conf import settings
from django.contrib.auth.models import Group, Permission, User
from django.contrib.contenttypes.models import ContentType
from django.db import transaction

from .models import Profile

ROLES = {
    "owner": "catalog_read catalog_write purchases sales stock_read stock_write financial manage_people assign_privileged sync audit",
    "admin": "manage_people sync audit",
    "finance": "catalog_read purchases sales stock_read financial",
    "manager": "catalog_read catalog_write purchases sales stock_read stock_write",
    "warehouse": "catalog_read stock_read stock_write",
}
DEMO = ("owner", "finance", "warehouse")


@transaction.atomic
def provision():
    content = ContentType.objects.get_for_model(Profile)
    for role, rights in ROLES.items():
        group, created = Group.objects.get_or_create(name=role)
        if created:
            permissions = list(
                Permission.objects.filter(
                    content_type=content, codename__in=rights.split()
                )
            )
            if len(permissions) != len(rights.split()):
                raise RuntimeError("Run migrations before provisioning")
            group.permissions.set(permissions)
        if (
            role in DEMO
            and settings.EXPIM_DEMO
            and not Profile.objects.filter(demo_role=role).exists()
        ):
            user = User.objects.create_user(username=f"demo_{role}", password=None)
            user.groups.add(group)
            Profile.objects.create(user=user, demo_role=role)
