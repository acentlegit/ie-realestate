"""
SendGrid email service. Uses env: SENDGRID_API_KEY, SENDGRID_FROM_EMAIL (e.g. noreply@acentle.com).
Do not put API keys in code; set them in .env or deployment environment.
"""
import os
from typing import Optional

# Use certifi's CA bundle so HTTPS works on macOS/Conda (avoids SSL: CERTIFICATE_VERIFY_FAILED)
try:
    import certifi
    os.environ.setdefault("SSL_CERT_FILE", certifi.where())
    os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())
except ImportError:
    pass

SENDGRID_API_KEY = os.environ.get("SENDGRID_API_KEY", "").strip()
SENDGRID_FROM_EMAIL = os.environ.get("SENDGRID_FROM_EMAIL", os.environ.get("FROM_EMAIL", "noreply@acentle.com")).strip()
SENDGRID_FROM_NAME = os.environ.get("SENDGRID_FROM_NAME", "Acentle No-Reply")


def is_configured() -> bool:
    return bool(SENDGRID_API_KEY)


def debug_info() -> dict:
    """Safe info for debugging (no key value)."""
    k = SENDGRID_API_KEY
    if not k:
        return {"configured": False, "key_length": 0}
    return {
        "configured": True,
        "key_length": len(k),
        "key_preview": f"{k[:3]}...{k[-2:]}" if len(k) > 5 else "***",
    }


def send_email(
    to_email: str,
    subject: str,
    html_content: Optional[str] = None,
    text_content: Optional[str] = None,
    from_email: Optional[str] = None,
    from_name: Optional[str] = None,
) -> tuple[bool, Optional[str]]:
    """
    Send one email via SendGrid. Returns (success, error_message).
    """
    if not SENDGRID_API_KEY:
        return False, "SENDGRID_API_KEY not set"
    to_email = (to_email or "").strip()
    if not to_email or "@" not in to_email:
        return False, "Invalid 'to' email"
    from_addr = (from_email or SENDGRID_FROM_EMAIL).strip()
    from_display = (from_name or SENDGRID_FROM_NAME).strip()
    text_body = (text_content or "").strip()
    html_body = (html_content or "").strip()
    if not text_body and not html_body:
        text_body = "(No content)"
    try:
        from sendgrid import SendGridAPIClient
        from sendgrid.helpers.mail import Mail, Email, To, Content
        message = Mail(
            from_email=Email(from_addr, from_display),
            to_emails=To(to_email),
            subject=subject or "Message from Acentle",
            plain_text_content=Content("text/plain", text_body or "(No plain text)"),
        )
        if html_body:
            message.add_content(Content("text/html", html_body))
        sg = SendGridAPIClient(SENDGRID_API_KEY)
        sg.send(message)
        return True, None
    except Exception as e:
        return False, str(e)
