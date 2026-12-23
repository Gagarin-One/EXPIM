from unittest.mock import patch

import pytest
from django.db import OperationalError
from redis import RedisError


@pytest.mark.parametrize("failure,expected", [(None, 200), ("redis", 503), ("db", 503)])
def test_health(client, failure, expected):
    with (
        patch("diagnostics.views.connection") as db,
        patch("diagnostics.views.Redis") as redis,
    ):
        ping = redis.from_url.return_value.__enter__.return_value.ping
        db.cursor.return_value.__enter__.return_value.fetchone.return_value = (1,)
        if failure == "db":
            db.cursor.side_effect = OperationalError("private")
        if failure == "redis":
            ping.side_effect = RedisError("private")
        response = client.get("/api/v1/health/")
        assert response.status_code == expected
        assert response.json() == {
            "postgres": failure != "db",
            "redis": failure != "redis",
        }
