"""T-191: authenticated SMTP relay (Brevo) with a fake SMTP client; no real mail is sent."""
import pytest

import app.services.mail as mail
from app.core.config import settings


class FakeSMTP:
    instances = []

    def __init__(self, host, port, timeout=None, context=None):
        self.host, self.port, self.timeout, self.context = host, port, timeout, context
        self.calls = []
        self.sent = []
        FakeSMTP.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.calls.append("quit")
        return False

    def ehlo(self):
        self.calls.append("ehlo")

    def starttls(self, context=None):
        assert context is not None
        self.calls.append("starttls")

    def login(self, user, password):
        self.calls.append(("login", user, password))

    def send_message(self, message):
        self.calls.append("send")
        self.sent.append(message)


class FakeSMTPSSL(FakeSMTP):
    pass


@pytest.fixture
def smtp(monkeypatch):
    FakeSMTP.instances = []
    monkeypatch.setattr(mail.smtplib, "SMTP", FakeSMTP)
    monkeypatch.setattr(mail.smtplib, "SMTP_SSL", FakeSMTPSSL)
    monkeypatch.setattr(settings, "MAIL_TRANSPORT", "smtp")
    monkeypatch.setattr(settings, "SMTP_HOST", "smtp-relay.example.test")
    monkeypatch.setattr(settings, "SMTP_PORT", 587)
    monkeypatch.setattr(settings, "MAIL_FROM", "SmartDoc <no-reply@example.test>")
    return FakeSMTP.instances


def test_starttls_runs_before_login_and_send(smtp, monkeypatch):
    monkeypatch.setattr(settings, "SMTP_SECURITY", "starttls")
    monkeypatch.setattr(settings, "SMTP_USERNAME", "synthetic-login@example.test")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "synthetic-key")
    mail.send_auth_mail("user@example.test", "Verifikasi email SmartDoc", "https://example.test/auth/verify-email?token=x")
    client = smtp[0]
    assert type(client) is FakeSMTP and (client.host, client.port) == ("smtp-relay.example.test", 587)
    assert client.calls == ["ehlo", "starttls", "ehlo", ("login", "synthetic-login@example.test", "synthetic-key"), "send", "quit"]
    message = client.sent[0]
    assert message["From"] == "SmartDoc <no-reply@example.test>" and message["To"] == "user@example.test"
    assert "https://example.test/auth/verify-email?token=x" in message.get_content()


def test_ssl_uses_smtp_ssl_with_verified_context(smtp, monkeypatch):
    monkeypatch.setattr(settings, "SMTP_SECURITY", "ssl")
    monkeypatch.setattr(settings, "SMTP_USERNAME", "u@example.test")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "p")
    mail.send_auth_mail("user@example.test", "Reset password SmartDoc", "https://example.test/r")
    client = smtp[0]
    assert type(client) is FakeSMTPSSL and client.context is not None
    assert client.context.verify_mode.name == "CERT_REQUIRED" and client.context.check_hostname
    assert "starttls" not in client.calls and client.calls[0][0] == "login"


def test_no_credentials_means_no_login(smtp, monkeypatch):
    monkeypatch.setattr(settings, "SMTP_SECURITY", "none")
    monkeypatch.setattr(settings, "SMTP_USERNAME", "")
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "")
    mail.send_auth_mail("user@example.test", "Verifikasi email SmartDoc", "https://example.test/v")
    assert smtp[0].calls == ["send", "quit"]


@pytest.mark.parametrize("update,message", [
    ({"SMTP_USERNAME": "u", "SMTP_PASSWORD": ""}, "bersamaan"),
    ({"SMTP_USERNAME": "", "SMTP_PASSWORD": "p"}, "bersamaan"),
    ({"SMTP_USERNAME": "u", "SMTP_PASSWORD": "p", "SMTP_SECURITY": "none"}, "starttls"),
    ({"MAIL_TRANSPORT": "smtp", "APP_ENV": "production", "SMTP_SECURITY": "none"}, "production"),
])
def test_insecure_mail_configuration_is_rejected(update, message):
    with pytest.raises(ValueError, match=message):
        settings.model_copy(update=update).validate_mail_transport()


@pytest.mark.parametrize("update", [
    {"MAIL_TRANSPORT": "smtp", "APP_ENV": "production", "SMTP_SECURITY": "starttls", "SMTP_USERNAME": "u", "SMTP_PASSWORD": "p"},
    {"MAIL_TRANSPORT": "local", "APP_ENV": "development", "SMTP_SECURITY": "none"},
])
def test_secure_mail_configuration_is_accepted(update):
    settings.model_copy(update=update).validate_mail_transport()


def test_smtp_password_is_hidden_from_settings_repr(monkeypatch):
    monkeypatch.setattr(settings, "SMTP_PASSWORD", "synthetic-secret-value")
    assert "synthetic-secret-value" not in repr(settings)


def test_local_transport_rejected_outside_development(monkeypatch):
    monkeypatch.setattr(settings, "MAIL_TRANSPORT", "local")
    monkeypatch.setattr(settings, "APP_ENV", "production")
    with pytest.raises(RuntimeError):
        mail.send_auth_mail("user@example.test", "Verifikasi email SmartDoc", "https://example.test/v")
