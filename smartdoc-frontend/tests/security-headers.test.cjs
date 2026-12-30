const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const { securityHeaders } = load("../lib/security-headers.ts");
const values = (...args) => Object.fromEntries(securityHeaders(...args).map(({ key, value }) => [key, value]));

test("page framing is denied while same-origin API document frames remain allowed", () => {
  const pages = values(false, false);
  const api = values(false, false, true);
  assert.match(pages["Content-Security-Policy"], /frame-ancestors 'none'/);
  assert.match(pages["Content-Security-Policy"], /frame-src 'self' blob:/);
  assert.equal(pages["X-Frame-Options"], "DENY");
  assert.doesNotMatch(pages["Content-Security-Policy"], /googleapis|gstatic/);
  assert.match(api["Content-Security-Policy"], /frame-ancestors 'self'/);
  assert.equal(api["X-Frame-Options"], "SAMEORIGIN");
  assert.equal(api["X-Content-Type-Options"], "nosniff");
  assert.equal(pages["Referrer-Policy"], "strict-origin-when-cross-origin");
});

test("eval is development-only and HSTS needs production plus explicit HTTPS deployment", () => {
  assert.match(values(true, false)["Content-Security-Policy"], /unsafe-eval/);
  assert.doesNotMatch(values(false, false)["Content-Security-Policy"], /unsafe-eval|upgrade-insecure-requests/);
  assert.equal(values(false, false)["Strict-Transport-Security"], undefined);
  assert.equal(values(true, true)["Strict-Transport-Security"], undefined);
  assert.equal(values(false, true)["Strict-Transport-Security"], "max-age=31536000");
});
