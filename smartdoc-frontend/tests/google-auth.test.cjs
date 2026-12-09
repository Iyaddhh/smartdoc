const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const { googleReturnCode, googleReturnError, googleAuthorizationUrl } = load("../lib/google-auth.ts", { URL, URLSearchParams });

test("Google return feedback only exposes approved messages", () => {
  assert.equal(googleReturnError(""), "");
  assert.match(googleReturnError("?google_error=cancelled"), /dibatalkan/);
  assert.match(googleReturnError("?google_error=account_conflict"), /metode akun lama/);
  const message = googleReturnError("?google_error=secret-token-or-html");
  assert.match(message, /belum dapat diverifikasi/);
  assert.doesNotMatch(message, /secret|html/);
  assert.equal(googleReturnError("?google_error=__proto__"), message);
  assert.equal(googleReturnError("?google_error=constructor"), message);
  assert.equal(googleReturnCode("?google_error=expired"), "expired");
  assert.equal(googleReturnCode("?google_error=constructor"), "invalid");
});

test("Google navigation rejects unexpected origin, path and malformed URLs", () => {
  const valid = "https://accounts.google.com/o/oauth2/v2/auth?state=synthetic";
  assert.equal(googleAuthorizationUrl(valid), valid);
  for (const value of [null, {}, "javascript:alert(1)", "https://evil.example/", "/api/auth/google",
    "https://accounts.google.com.evil.example/o/oauth2/v2/auth", "https://accounts.google.com/wrong",
    "https://user@accounts.google.com/o/oauth2/v2/auth"]) assert.equal(googleAuthorizationUrl(value), null);
});
