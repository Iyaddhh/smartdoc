const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const { documentToolLabels } = load("../lib/document-tools.ts");

test("history labels cover every private tool", () => {
  assert.deepEqual(Object.keys(documentToolLabels), ["converter", "compressor", "splitter", "merger", "watermark", "organizer", "page_numbers"]);
  assert.equal(documentToolLabels.page_numbers, "Nomor halaman");
});
