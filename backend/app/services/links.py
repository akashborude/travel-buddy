"""UPI payment URIs and WhatsApp click-to-chat links (both free)."""

from urllib.parse import quote, urlencode

from app.core.config import settings


def upi_uri(amount: int, order_code: str) -> str:
    params = {
        "pa": settings.UPI_ID,
        "pn": settings.UPI_PAYEE_NAME,
        "am": f"{amount:.2f}",
        "cu": "INR",
        "tn": f"TravelBuddy {order_code}",
    }
    return "upi://pay?" + urlencode(params, quote_via=quote)


def whatsapp_url(phone_10_digits: str, message: str) -> str:
    return f"https://wa.me/91{phone_10_digits}?text={quote(message)}"


def booking_url(public_token: str) -> str:
    return f"{settings.FRONTEND_URL.rstrip('/')}/booking/{public_token}"


def mask_phone(phone: str) -> str:
    return f"{phone[:2]}******{phone[-2:]}" if len(phone) >= 4 else phone
