#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
address=$(docker compose port gateway 8080)
base="http://$address"
echo "Проверка EXPIM · $base"
fetch() {
  tries=0
  until response=$(curl -fs --max-time 6 "$base$1"); do
    tries=$((tries+1))
    if [ "$tries" -ge 15 ]; then
      echo "Не удалось получить $base$1" >&2
      return 1
    fi
    sleep 2
  done
  printf '%s\n' "$response"
}
fetch /api/v1/health/
fetch / | grep -q 'API, PostgreSQL и Redis доступны'
docker compose exec -T api python manage.py migrate --check
docker compose exec -T api python manage.py shell -c '
from diagnostics.tasks import probe
result = probe.apply_async(queue="maintenance").get(timeout=20)
assert result == ["ozon", "wb"], result
print(result)
'
test "$(curl -sS -o /dev/null -w "%{http_code}" "$base/api/v1/reports/profit/")" = 403
fetch /api/v1/auth/csrf/ | grep -q "csrf"
fetch /api/v1/docs/ >/dev/null
fetch /static/admin/css/base.css >/dev/null
echo "EXPIM OK"
