#!/bin/sh
set -eu
export DJANGO_SECRET_KEY=local-tests-only POSTGRES_PASSWORD=local-tests-only EXPIM_DEMO=1
uv sync --locked
uv run ruff check .
uv run ruff format --check .
uv run mypy config access diagnostics finance integrations catalog inventory
uv run python manage.py check
uv run python manage.py spectacular --validate --fail-on-warn --file /dev/null
# Run migrations and tests against an isolated, disposable database.
db=$(docker run --rm -d -e POSTGRES_USER=expim -e POSTGRES_PASSWORD -p 127.0.0.1::5432 postgres:19)
trap 'docker stop "$db" >/dev/null' EXIT
export POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=$(docker port "$db" 5432/tcp | cut -d: -f2)
export POSTGRES_PORT
tries=0
until docker exec "$db" pg_isready -h 127.0.0.1 -U expim >/dev/null; do
    tries=$((tries+1))
    [ "$tries" -lt 30 ] || exit 1
    sleep 1
done
uv run python manage.py makemigrations --check --dry-run
uv run python manage.py migrate --noinput
uv run pytest -q
