"""T-192: branded auth email content (plain text + HTML)."""
import pytest

from app.core.config import settings
from app.services.mail import build_auth_mail


@pytest.fixture(autouse=True)
def site(monkeypatch):
    monkeypatch.setattr(settings, "FRONTEND_URL", "https://smartdoc.example.test/")
    monkeypatch.setattr(settings, "MAIL_FROM", "SmartDoc <no-reply@example.test>")


@pytest.mark.parametrize("purpose,subject,button,safety", [
    ("verify", "Verifikasi email akun SmartDoc Anda", "Verifikasi email", "Akun tidak akan aktif tanpa verifikasi."),
    ("reset", "Atur ulang password SmartDoc", "Atur ulang password", "Password Anda tidak akan berubah."),
])
def test_subject_parts_and_content(purpose, subject, button, safety):
    url = f"https://smartdoc.example.test/auth/x?token=abc{purpose}"
    message = build_auth_mail("user@example.test", purpose, url)
    assert message["Subject"] == subject and message["From"] == "SmartDoc <no-reply@example.test>"
    assert message.get_content_type() == "multipart/alternative"
    text = message.get_body(("plain",)).get_content()
    html = message.get_body(("html",)).get_content()
    for body in (text, html):
        assert url in body and button in body and safety in body
        assert "30 menit" in body and "Mohon tidak membalas email ini." in body
        assert "https://smartdoc.example.test" in body
    assert f'href="{url}"' in html and "background:#000000" in html


def test_html_escapes_url_and_has_no_external_assets_or_script():
    url = 'https://smartdoc.example.test/auth/reset-password?token=a"b<c>&d=1'
    html = build_auth_mail("user@example.test", "reset", url).get_body(("html",)).get_content()
    assert 'token=a&quot;b&lt;c&gt;&amp;d=1' in html
    assert 'a"b<c>' not in html
    lowered = html.lower()
    assert "<script" not in lowered and "<img" not in lowered and "@import" not in lowered


def test_unknown_purpose_is_rejected():
    with pytest.raises(KeyError):
        build_auth_mail("user@example.test", "other", "https://example.test")
