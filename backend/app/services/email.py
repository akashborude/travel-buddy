"""Transactional email through Brevo's HTTP API (free: 300 emails/day).

HTTP is used instead of SMTP because free hosts such as Render block SMTP ports.
When BREVO_API_KEY is empty, emails are only logged (handy for local development).
"""

import html
import logging

import httpx

from app.core.config import settings

log = logging.getLogger("travelbuddy.email")
BREVO_URL = "https://api.brevo.com/v3/smtp/email"


async def send_email(to_email: str, to_name: str, subject: str, html_body: str) -> bool:
    if not to_email:
        return False
    if not settings.BREVO_API_KEY:
        log.info("[email:dev] to=%s subject=%s", to_email, subject)
        return True
    payload = {
        "sender": {"email": settings.EMAIL_FROM, "name": settings.EMAIL_FROM_NAME},
        "to": [{"email": to_email, "name": to_name or to_email}],
        "subject": subject,
        "htmlContent": html_body,
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            r = await client.post(BREVO_URL, json=payload, headers={"api-key": settings.BREVO_API_KEY})
        if r.status_code >= 300:
            log.error("Brevo error %s: %s", r.status_code, r.text[:300])
            return False
        return True
    except httpx.HTTPError as exc:  # never break a booking because email failed
        log.error("Brevo request failed: %s", exc)
        return False


def _layout(title: str, body: str) -> str:
    return f"""<!doctype html><html><body style="margin:0;background:#F5EEDC;font-family:Arial,sans-serif;color:#1C1A16">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FBF7EE;border:1px solid #D9C9A3;border-radius:16px">
<tr><td style="background:#1F4D3A;color:#F5B700;padding:20px 24px;border-radius:16px 16px 0 0;font-size:22px;font-weight:bold">
{html.escape(settings.BUSINESS_NAME)}</td></tr>
<tr><td style="padding:24px"><h2 style="margin:0 0 12px;color:#1F4D3A">{html.escape(title)}</h2>{body}</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:#6B6355;border-top:1px solid #D9C9A3">
Questions? WhatsApp us at +{html.escape(settings.BUSINESS_PHONE)}. See you in the Sahyadri!</td></tr>
</table></td></tr></table></body></html>"""


def _items_table(items: list[dict]) -> str:
    rows = "".join(
        f"<tr><td style='padding:6px 0'>{html.escape(i['trek_title'])}<br><small>{i['dates']}</small></td>"
        f"<td align='right'>{i['pax']} x Rs {i['unit_price']:,}</td></tr>"
        for i in items
    )
    discount = sum(i.get("discount", 0) for i in items)
    if discount:
        subtotal = sum(i['pax'] * i['unit_price'] for i in items)
        code = html.escape(str(next((i.get('coupon_code') for i in items if i.get('coupon_code')), '')))
        rows += f"<tr><td>Subtotal: Rs {subtotal:,}<br>Coupon {code}</td><td align='right'>-Rs {discount:,}</td></tr>"
    return f"<table width='100%' style='font-size:14px;border-collapse:collapse'>{rows}</table>"


def payment_received_email(name: str, code: str, amount: int, items: list[dict], link: str) -> tuple[str, str]:
    body = (
        f"<p>Hi {html.escape(name)},</p><p>We have received your payment details for booking "
        f"<b>{html.escape(code)}</b> (Rs {amount:,}). Our team is verifying it and you'll get a confirmation shortly.</p>"
        f"{_items_table(items)}<p><a href='{html.escape(link)}' style='background:#F5B700;color:#1C1A16;padding:10px 16px;"
        f"border-radius:8px;text-decoration:none;font-weight:bold'>View my booking</a></p>"
    )
    return f"Payment received - {code}", _layout("Payment received", body)


def booking_confirmed_email(name: str, code: str, amount: int, items: list[dict], link: str) -> tuple[str, str]:
    body = (
        f"<p>Hi {html.escape(name)},</p><p>Your booking <b>{html.escape(code)}</b> is <b style='color:#1F4D3A'>CONFIRMED</b>. "
        f"Total paid: Rs {amount:,}.</p>{_items_table(items)}"
        "<p>Carry: 2L water, snacks, raincoat/poncho, trekking shoes, ID proof and a small backpack.</p>"
        f"<p><a href='{html.escape(link)}' style='background:#F5B700;color:#1C1A16;padding:10px 16px;border-radius:8px;"
        "text-decoration:none;font-weight:bold'>View my ticket</a></p>"
    )
    return f"Adventure confirmed! {code}", _layout("Adventure confirmed!", body)


def booking_rejected_email(name: str, code: str, reason: str, link: str) -> tuple[str, str]:
    body = (
        f"<p>Hi {html.escape(name)},</p><p>We couldn't verify the payment for booking <b>{html.escape(code)}</b>.</p>"
        f"<p>{html.escape(reason or 'Please contact us on WhatsApp and we will sort it out.')}</p>"
        f"<p><a href='{html.escape(link)}'>View booking</a></p>"
    )
    return f"Booking update - {code}", _layout("We need your help", body)


def admin_new_payment_email(code: str, amount: int, utr: str, customer: str) -> tuple[str, str]:
    body = (
        f"<p>New payment to verify: <b>{html.escape(code)}</b></p><p>Customer: {html.escape(customer)}<br>"
        f"Amount: Rs {amount:,}<br>UTR: <b>{html.escape(utr)}</b></p>"
        f"<p><a href='{html.escape(settings.FRONTEND_URL.rstrip('/'))}/admin/payments'>Open admin panel</a></p>"
    )
    return f"Verify payment {code} - Rs {amount:,}", _layout("Payment to verify", body)
