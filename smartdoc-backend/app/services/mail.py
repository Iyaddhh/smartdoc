"""Auth email delivery: local outbox for development, authenticated SMTP relay otherwise (T-191)."""
import smtplib
import ssl
import uuid
from pathlib import Path
from email.message import EmailMessage
from app.core.config import settings
from app.services.mail_templates import CONTENT, render_html, render_text


def build_auth_mail(email: str, purpose: str, url: str) -> EmailMessage:
    """T-192: purpose is "verify" or "reset"; plain text plus branded HTML alternative."""
    content = CONTENT[purpose]
    site_url = settings.FRONTEND_URL.rstrip("/")
    message = EmailMessage()
    message["From"] = settings.MAIL_FROM
    message["To"] = email
    message["Subject"] = content.subject
    message.set_content(render_text(content, url, site_url))
    message.add_alternative(render_html(content, url, site_url), subtype="html")
    return message


def _send_smtp(message: EmailMessage) -> None:
    timeout = settings.SMTP_TIMEOUT_SECONDS
    context = ssl.create_default_context()
    if settings.SMTP_SECURITY == "ssl":
        client = smtplib.SMTP_SSL(settings.SMTP_HOST, settings.SMTP_PORT, timeout=timeout, context=context)
    else:
        client = smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=timeout)
    with client as smtp:
        if settings.SMTP_SECURITY == "starttls":
            smtp.ehlo()
            smtp.starttls(context=context)
            smtp.ehlo()
        if settings.SMTP_USERNAME:
            smtp.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
        smtp.send_message(message)


def send_auth_mail(email: str, purpose: str, url: str):
    message = build_auth_mail(email, purpose, url)
    if settings.MAIL_TRANSPORT == "local":
        if settings.APP_ENV.lower() != "development":
            raise RuntimeError("Kotak email lokal hanya tersedia di environment development.")
        outbox = Path(settings.STORAGE_PATH).resolve().parent / ".local-mail"
        outbox.mkdir(parents=True, exist_ok=True)
        target = outbox / f"{uuid.uuid4().hex}.eml"
        target.write_bytes(message.as_bytes())
        return
    _send_smtp(message)
