const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { load } = require("./helpers.cjs");
const { tools, toolName } = load("../lib/tools.ts");
const { formatPageSelection, validatePageSelection } = load("../lib/page-selection.ts");
const { timeLeft } = load("../lib/format.ts");
const { fileSetError } = load("../lib/file-validation.ts");

test("every tool has a public and an account page, and stored features keep a readable name", () => {
  assert.equal(tools.length, 7);
  for (const tool of tools) {
    assert.ok(fs.existsSync(path.join(__dirname, `../app${tool.guestHref}/page.tsx`)), tool.guestHref);
    assert.ok(fs.existsSync(path.join(__dirname, `../app/(user)${tool.accountHref}/page.tsx`)), tool.accountHref);
  }
  assert.equal(toolName("page_numbers"), "Nomor halaman");
  assert.equal(toolName("retired_feature"), "Lainnya");
});

test("tapped pages and typed ranges describe the same selection", () => {
  assert.equal(formatPageSelection([5, 1, 2, 3, 3]), "1-3, 5");
  assert.equal(formatPageSelection([]), "");
  for (const pages of [[1], [2, 3], [1, 3, 5], [1, 2, 3, 7, 8]]) {
    assert.deepEqual(Array.from(validatePageSelection(formatPageSelection(pages), 10).pages), pages);
  }
});

test("time left is rounded down and expired results have none", () => {
  const now = Date.parse("2026-12-30T10:00:00Z");
  const left = (iso) => timeLeft(iso, now);
  assert.equal(left("2026-12-30T10:30:00Z").text, "30 menit lagi");
  assert.equal(left("2026-12-31T09:59:00Z").text, "23 jam lagi");
  assert.equal(left("2026-12-31T09:59:00Z").soon, false);
  assert.equal(left("2026-12-30T15:59:00Z").soon, true);
  assert.equal(left("2026-12-30T10:00:00Z"), null);
  assert.equal(left("not a date"), null);
});

test("the total limit applies to several files, and differs for guests", () => {
  const file = (megabytes) => ({ size: megabytes * 1024 * 1024 });
  assert.equal(fileSetError([file(25)], true), ""); // one large PPTX is checked per file
  assert.match(fileSetError([file(6), file(6)], true), /10 MB/);
  assert.equal(fileSetError([file(6), file(6)], false), "");
  assert.match(fileSetError(Array.from({ length: 51 }, () => file(0.01)), false), /50 berkas/);
});
