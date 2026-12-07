import logging

from app.core.growth_settings import growth_settings
from app.services.payments.youpi import YoupiProvider

log = logging.getLogger("travelbuddy.payments")
_override: YoupiProvider | None = None


def active_provider_name() -> str:
    if growth_settings.PAYMENT_PROVIDER == "youpi" and not growth_settings.youpi_configured:
        log.error("PAYMENT_PROVIDER=youpi but YOUPI_* settings are incomplete - using manual UPI")
    return growth_settings.active_provider


def get_youpi() -> YoupiProvider:
    return _override or YoupiProvider()


def set_youpi_for_tests(p: YoupiProvider | None) -> None:
    global _override
    _override = p
