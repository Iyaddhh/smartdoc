const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const { chainTargetsFor, chainHref, readSourceParam, resultFormat } = load("../lib/result-chain.ts");

const tools = (name, path) => Array.from(chainTargetsFor(name, path)).map((target) => target.tool);

test("chain targets follow the result format and skip the current tool", () => {
  assert.deepEqual(tools("hasil.pdf"), ["compressor", "watermark", "organizer", "page_numbers"]);
  assert.deepEqual(tools("hasil.PDF", "/compressor"), ["watermark", "organizer", "page_numbers"]);
  assert.deepEqual(tools("laporan.docx"), ["compressor", "watermark"]);
  assert.deepEqual(tools("slide.pptx"), ["compressor"]);
  assert.deepEqual(tools("foto.png"), ["compressor"]);
  for (const name of ["halaman.zip", "tanpa-ekstensi", "", null]) assert.deepEqual(tools(name), []);
  assert.equal(resultFormat("a.b.JPEG"), "jpeg");
});

test("source query accepts only one UUID", () => {
  const id = "3db12a9d-99ca-4750-9d54-9eccbabe395c";
  assert.equal(readSourceParam(id.toUpperCase()), id);
  for (const value of [undefined, "", "../etc", [id, id], `${id}x`]) assert.equal(readSourceParam(value), null);
  assert.equal(chainHref({ href: "/watermark" }, id), `/watermark?source=${id}`);
});
