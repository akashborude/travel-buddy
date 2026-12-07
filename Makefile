.PHONY: setup api web test seed photos admin fix-coords
setup:
	cd backend && python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt && cp -n .env.example .env || true
	cd backend && .venv/bin/python -m alembic upgrade head && .venv/bin/python -m scripts.seed
	cd frontend && npm install
api:
	cd backend && .venv/bin/python -m alembic upgrade head && .venv/bin/python -m uvicorn app.main:app --reload --port 8000
web:
	cd frontend && npm run dev
test:
	cd backend && .venv/bin/ruff check . && .venv/bin/pytest -q
	cd frontend && npm run typecheck && npm run build
seed:
	cd backend && .venv/bin/python -m scripts.seed
photos:
	cd frontend && node scripts/make-seed-photos.mjs
	cd backend && .venv/bin/python -m scripts.seed --photos
admin:
	cd backend && .venv/bin/python -m scripts.create_admin

fix-coords:
	cd backend && .venv/bin/python -m scripts.fix_coordinates
