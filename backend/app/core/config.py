"""Application settings, loaded from environment variables (or a local .env file)."""

from functools import lru_cache
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # --- Core -------------------------------------------------------------
    ENV: str = "development"  # development | production | test
    DATABASE_URL: str = "sqlite+aiosqlite:///./travelbuddy.db"
    SECRET_KEY: str = "dev-only-secret-change-me-0123456789abcdef"
    ACCESS_TOKEN_MINUTES: int = 720
    AUTO_CREATE_TABLES: bool = False  # only for local quick-starts/tests; production uses Alembic

    # --- Web --------------------------------------------------------------
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = "http://localhost:5173"
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: str = "lax"  # lax when frontend proxies /api (recommended); none for cross-site

    # --- Business ---------------------------------------------------------
    BUSINESS_NAME: str = "TravelBuddy Tours & Treks"
    BUSINESS_PHONE: str = "919588622011"  # WhatsApp number, country code, digits only
    BUSINESS_EMAIL: str = ""
    IG_MAX_POSTS: int = 90
    IG_USERNAME: str = "travelbuddy.pune"
    IG_CACHE_PATH: str = "instagram_cache.json"
    UPI_ID: str = "travelbuddy@upi"
    UPI_PAYEE_NAME: str = "TravelBuddy Tours and Treks"
    SEAT_HOLD_MINUTES: int = 30
    MAX_PAX_PER_BOOKING: int = 20
    GOOGLE_RATING: float = 4.9
    GOOGLE_REVIEWS: int = 510

    # --- Email (Brevo transactional API, free 300/day) ---------------------
    BREVO_API_KEY: str = ""
    EMAIL_FROM: str = "bookings@example.com"
    EMAIL_FROM_NAME: str = "TravelBuddy"
    ADMIN_NOTIFY_EMAIL: str = ""

    # --- Photos -----------------------------------------------------------
    # Cloudinary is used when all three values are set (required for production).
    # Otherwise photos are saved to LOCAL_MEDIA_DIR so uploads work on day one.
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    LOCAL_MEDIA_DIR: str = "media"
    MAX_UPLOAD_MB: int = 10
    MAX_PROOF_UPLOAD_MB: int = 4  # stays under proxy body limits

    # --- Spam protection (Cloudflare Turnstile, free) -----------------------
    TURNSTILE_SECRET_KEY: str = ""

    @property
    def is_production(self) -> bool:
        return self.ENV == "production"

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def cloudinary_enabled(self) -> bool:
        return bool(self.CLOUDINARY_CLOUD_NAME and self.CLOUDINARY_API_KEY and self.CLOUDINARY_API_SECRET)

    @property
    def storage_mode(self) -> str:
        return "cloudinary" if self.cloudinary_enabled else "local"

    @property
    def local_media_path(self) -> Path:
        p = Path(self.LOCAL_MEDIA_DIR)
        return p if p.is_absolute() else BACKEND_DIR / p

    @property
    def async_database_url(self) -> str:
        return normalize_database_url(self.DATABASE_URL)


def normalize_database_url(url: str) -> str:
    """Accept Neon/Supabase/Render style `postgres://...?sslmode=require` URLs and convert them for asyncpg."""
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    if url.startswith("postgresql://"):
        url = "postgresql+asyncpg://" + url[len("postgresql://"):]
    if not url.startswith("postgresql+asyncpg://"):
        return url

    parts = urlsplit(url)
    params = dict(parse_qsl(parts.query))
    sslmode = params.pop("sslmode", None)
    params.pop("channel_binding", None)  # not supported by asyncpg
    if sslmode and sslmode != "disable" and "ssl" not in params:
        params["ssl"] = "require"
    return urlunsplit((parts.scheme, parts.netloc, parts.path, urlencode(params), parts.fragment))


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
