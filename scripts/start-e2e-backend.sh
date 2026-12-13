#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

export DJANGO_SECRET_KEY="evently-e2e-local-only-not-for-production-2026"
export DJANGO_DEBUG=True
export DJANGO_ALLOWED_HOSTS="localhost,127.0.0.1"

export POSTGRES_DB=evently_e2e
export POSTGRES_USER=evently_e2e
export POSTGRES_PASSWORD=evently_e2e_local_only
export POSTGRES_HOST=127.0.0.1
export POSTGRES_PORT=5433
export POSTGRES_SSLMODE=disable

export CORS_ALLOWED_ORIGINS="http://127.0.0.1:5174"
export CSRF_TRUSTED_ORIGINS="http://127.0.0.1:5174"

export DJANGO_HSTS_SECONDS=0
export DJANGO_TRUST_PROXY_HEADERS=False
export DJANGO_NUM_PROXIES=0

# Avoid authentication throttling interfering with E2E workflows.
# Actual rate-limit behavior is covered by backend tests.
export AUTH_LOGIN_RATE=1000/min
export AUTH_REGISTER_RATE=1000/min
export AUTH_REFRESH_RATE=1000/min

docker compose \
    -p evently-e2e \
    -f "$ROOT_DIR/compose.e2e.yaml" \
    up -d --wait

cd "$ROOT_DIR/backend"

# Fail before migrations or data writes if isolation is incorrect.
uv run python manage.py shell -c '
from django.db import connection

settings = connection.settings_dict

assert settings["NAME"] == "evently_e2e"
assert settings["USER"] == "evently_e2e"
assert str(settings["PORT"]) == "5433"
assert settings["HOST"] == "127.0.0.1"

with connection.cursor() as cursor:
    cursor.execute("SELECT current_database(), current_user")
    database, user = cursor.fetchone()

assert database == "evently_e2e"
assert user == "evently_e2e"

print("PASS: Connected to isolated E2E database.")
'

uv run python manage.py migrate --noinput

uv run python manage.py shell < "$ROOT_DIR/scripts/seed-e2e.py"

exec uv run python manage.py runserver \
    127.0.0.1:8001 --noreload
