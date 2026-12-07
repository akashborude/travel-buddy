"""TravelBuddy API entrypoint."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy import text

from app.api import admin, admin_growth, coupons, instagram, leads, orders, public, reviews, webhooks
from app.core.config import settings
from app.core.db import Base, SessionLocal, engine
from app.core.ratelimit import limiter
from app.services import storage

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("travelbuddy")


@asynccontextmanager
async def lifespan(_: FastAPI):
    if settings.is_production and settings.SECRET_KEY.startswith("dev-only"):
        raise RuntimeError("SECRET_KEY must be set in production")
    if settings.is_production and storage.storage_mode() == "local":
        log.warning("CLOUDINARY_* is not configured - photos will be stored on this server's disk and "
                    "are LOST on redeploy. Configure Cloudinary for production.")
    if settings.AUTO_CREATE_TABLES:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        log.info("Tables ensured (AUTO_CREATE_TABLES=true)")
    yield
    await engine.dispose()


app = FastAPI(
    title="TravelBuddy API",
    version="1.1.0",
    lifespan=lifespan,
    docs_url=None if settings.is_production else "/api/docs",
    redoc_url=None,
    openapi_url=None if settings.is_production else "/api/openapi.json",
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)
app.add_middleware(GZipMiddleware, minimum_size=1024)
app.add_middleware(
    CORSMiddleware, allow_origins=settings.cors_origins, allow_credentials=True,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"], allow_headers=["Content-Type", "Authorization"],
)


@app.middleware("http")
async def prevent_api_caching(request: Request, call_next):
    response = await call_next(request)
    if request.url.path == "/api" or request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.exception_handler(RequestValidationError)
async def validation_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Return friendly messages the UI can show directly."""
    errors = []
    for err in exc.errors():
        loc = ".".join(str(p) for p in err.get("loc", []) if p not in ("body", "query", "path"))
        msg = str(err.get("msg", "Invalid value")).removeprefix("Value error, ")
        errors.append({"field": loc, "message": msg})
    first = errors[0]["message"] if errors else "Invalid request"
    return JSONResponse(status_code=422, content={"detail": first, "errors": errors})


@app.get("/api/health", tags=["health"])
async def health() -> dict:
    db_ok = True
    try:
        async with SessionLocal() as session:
            await session.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001 - health check must never raise
        db_ok = False
    return {"status": "ok" if db_ok else "degraded", "db": db_ok, "env": settings.ENV, "storage": storage.storage_mode()}


app.include_router(coupons.router, prefix="/api")
app.include_router(instagram.router, prefix="/api")
app.include_router(reviews.router, prefix="/api")
app.include_router(leads.router, prefix="/api")
app.include_router(admin_growth.router, prefix="/api")
app.include_router(public.router, prefix="/api")
app.include_router(orders.router, prefix="/api")
app.include_router(admin.auth_router, prefix="/api")
app.include_router(admin.router, prefix="/api")

# Serve locally-stored photos at /media/... (only used when Cloudinary is not configured).
settings.local_media_path.mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=settings.local_media_path), name="media")

app.include_router(webhooks.router, prefix="/api")
