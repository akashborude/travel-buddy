#!/bin/sh
# Production entrypoint (Render, or Docker if you choose to use it): migrate, bootstrap admin, serve.
set -e
echo "Running database migrations..."
python -m alembic upgrade head
python -m scripts.create_admin --if-missing
if [ "${SEED_DEFAULT_COUPONS:-true}" = "true" ]; then python -m scripts.seed_coupons; fi
exec python -m uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers --forwarded-allow-ips="*" --no-server-header
