"""T-194/T-195: password ownership proof and per-account login limit, on a disposable database."""
import uuid
from urllib.parse import parse_qs, urlparse

import pytest
from fastapi import HTTPException

from app.core.config import settings
from app.core.login_throttle import LoginThrottle
from app.db.base import AsyncSessionLocal
from app.models.user import User
from test_cookie_workspace import accounts, client, mutate


def token_of(sent):
    return parse_qs(urlparse(sent[-1][2]).query)["token"][0]


@pytest.mark.asyncio
async def test_password_comes_only_from_the_inbox_owner(accounts):
    _, sent = accounts
    email = uuid.uuid4().hex + "@example.com"
    async with await client() as attacker, await client() as owner:
        planted = {"email": email, "accept_terms": True, "password": "planted-password"}
        assert (await mutate(attacker, "/api/auth/register", planted)).status_code == 422
        assert (await mutate(attacker, "/api/auth/register", {"email": email, "accept_terms": True})).status_code == 201
        assert (await mutate(owner, "/api/auth/resend-verification", {"email": email})).status_code == 200
        token = token_of(sent)
        mismatch = {"token": token, "password": "owner-password", "confirm_password": "other-password"}
        assert (await mutate(owner, "/api/auth/verify-email", mismatch)).status_code == 422
        assert (await mutate(owner, "/api/auth/verify-email", {"token": token})).status_code == 422
        chosen = {"token": token, "password": "owner-password", "confirm_password": "owner-password"}
        assert (await mutate(owner, "/api/auth/verify-email", chosen)).status_code == 200
        login = {"email": email, "password": "planted-password"}
        assert (await mutate(attacker, "/api/auth/login", login)).status_code == 401
        assert (await mutate(attacker, "/api/auth/login", {**login, "password": "owner-password"})).status_code == 200


@pytest.mark.asyncio
async def test_reset_verifies_a_pending_account(accounts):
    _, sent = accounts
    email = uuid.uuid4().hex + "@example.com"
    async with await client() as browser:
        await mutate(browser, "/api/auth/register", {"email": email, "accept_terms": True})
        await mutate(browser, "/api/auth/forgot-password", {"email": email})
        body = {"token": token_of(sent), "password": "owner-password"}
        assert (await mutate(browser, "/api/auth/reset-password", body)).status_code == 200
        assert (await mutate(browser, "/api/auth/login", {"email": email, "password": "owner-password"})).status_code == 200


@pytest.mark.asyncio
@pytest.mark.parametrize("known", [True, False])
async def test_login_limit_follows_the_account_across_addresses(accounts, monkeypatch, known):
    (owner, _, _), sent = accounts
    monkeypatch.setattr(settings, "TRUST_PROXY", True)
    email = owner.email if known else uuid.uuid4().hex + "@example.com"
    async with await client() as browser:
        async def attempt(number, password="wrong-password"):
            await browser.get("/api/auth/csrf")
            headers = {"x-csrf-token": browser.cookies.get("smartdoc_csrf"), "x-vercel-forwarded-for": f"203.0.113.{number}"}
            return (await browser.post("/api/auth/login", json={"email": email, "password": password}, headers=headers)).status_code

        assert [await attempt(n) for n in range(10)] == [401] * 10
        assert await attempt(20) == 429
        assert await attempt(21, "test-password") == 429
        if known:
            await mutate(browser, "/api/auth/forgot-password", {"email": email})
            reset = {"token": token_of(sent), "password": "recovered-password"}
            assert (await mutate(browser, "/api/auth/reset-password", reset)).status_code == 200
            assert await attempt(22, "recovered-password") == 200


def test_account_limit_success_clears_and_capacity_evicts_oldest():
    clock = [100.0]
    throttle = LoginThrottle(limit=2, window=900, capacity=2, clock=lambda: clock[0], evict_oldest=True)
    throttle.reserve("First@example.com")
    throttle.reserve("first@example.com")
    with pytest.raises(HTTPException) as blocked:
        throttle.reserve("first@example.com")
    assert blocked.value.headers["Retry-After"] == "900"
    throttle.clear(" first@example.com ")
    throttle.reserve("first@example.com")
    throttle.reserve("second@example.com")
    throttle.reserve("third@example.com")  # A flood of new addresses never blocks other logins.
    assert len(throttle.entries) == 2


@pytest.mark.asyncio
async def test_email_requests_are_capped_per_address_with_identical_answers(accounts):
    (owner, _, _), sent = accounts
    unknown = uuid.uuid4().hex + "@example.com"
    async with await client() as browser:
        from app.core.limiter import limiter
        answers = []
        for email in (owner.email, unknown):
            for _ in range(5):
                limiter.reset()  # The per-address cap must hold even when the client limit does not.
                response = await mutate(browser, "/api/auth/forgot-password", {"email": email})
                answers.append((response.status_code, response.json()["message"]))
    assert len(set(answers)) == 1 and answers[0][0] == 200
    assert [item[0] for item in sent] == [owner.email] * 3


@pytest.mark.asyncio
async def test_mail_failure_is_not_visible_to_the_caller(accounts, monkeypatch):
    (owner, _, _), _sent = accounts

    def broken(*_args):
        raise OSError("synthetic relay failure")

    monkeypatch.setattr("app.api.auth.send_auth_mail", broken)
    new = uuid.uuid4().hex + "@example.com"
    async with await client() as browser:
        forgot = await mutate(browser, "/api/auth/forgot-password", {"email": owner.email})
        register = await mutate(browser, "/api/auth/register", {"email": new, "accept_terms": True})
    assert forgot.status_code == 200 and register.status_code == 201
    assert "synthetic relay failure" not in forgot.text + register.text
