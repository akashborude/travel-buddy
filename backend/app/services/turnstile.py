"""Cloudflare Turnstile verification (free CAPTCHA). Skipped when no secret is configured."""

import httpx

from app.core.config import settings

VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"


async def verify_turnstile(token: str, remote_ip: str | None) -> bool:
    if not settings.TURNSTILE_SECRET_KEY:
        return True
    if not token:
        return False
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.post(VERIFY_URL, data={
                "secret": settings.TURNSTILE_SECRET_KEY, "response": token, "remoteip": remote_ip or "",
            })
        return bool(r.json().get("success"))
    except (httpx.HTTPError, ValueError):
        return False
