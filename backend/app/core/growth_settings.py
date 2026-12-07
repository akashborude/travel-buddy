"""v1.2 settings. MERGE NOTE: fields may be merged into app/core/config.Settings; keep names identical."""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class GrowthSettings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Coupons
    SEED_DEFAULT_COUPONS: bool = True

    # Leads
    LEAD_RETENTION_DAYS: int = 365

    # Payments: "manual" (UPI QR + UTR + admin confirm) or "youpi" (self-hosted YouPI-PG)
    PAYMENT_PROVIDER: str = "manual"
    YOUPI_BASE_URL: str = ""
    YOUPI_API_KEY: str = ""
    YOUPI_MERCHANT_ID: str = ""
    YOUPI_WEBHOOK_SECRET: str = ""
    YOUPI_TIMEOUT_SECONDS: float = 10.0
    # Verified against pinned upstream source; see docs/YOUPI_INTEGRATION.md.
    YOUPI_CREATE_PATH: str = "/api/v1/payments"
    YOUPI_STATUS_PATH: str = "/api/v1/payments/{ref}"
    YOUPI_SIGNATURE_HEADER: str = "X-Gateway-Signature-V2"
    YOUPI_TIMESTAMP_HEADER: str = "X-Gateway-Timestamp"
    YOUPI_WEBHOOK_TOLERANCE_SECONDS: int = 300
    YOUPI_RECONCILE_INTERVAL_SECONDS: int = 15

    @property
    def youpi_configured(self) -> bool:
        return bool(self.YOUPI_BASE_URL and self.YOUPI_MERCHANT_ID and self.YOUPI_API_KEY and self.YOUPI_WEBHOOK_SECRET)

    @property
    def active_provider(self) -> str:
        """Falls back to manual when youpi is selected but not fully configured (never crash)."""
        if self.PAYMENT_PROVIDER == "youpi" and self.youpi_configured:
            return "youpi"
        return "manual"


@lru_cache
def get_growth_settings() -> GrowthSettings:
    return GrowthSettings()


growth_settings = get_growth_settings()
