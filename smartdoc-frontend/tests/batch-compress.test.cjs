const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const { MAX_BATCH_FILES, batchSummary, pollDelay } = load("../lib/batch-compress.ts");

test("batch summary counts every status and the limit stays at ten", () => {
  assert.equal(MAX_BATCH_FILES, 10);
  const summary = batchSummary([{ status: "done" }, { status: "failed" }, { status: "waiting" }, { status: "waiting" }, { status: "processing" }]);
  assert.deepEqual({ ...summary }, { waiting: 2, processing: 1, done: 1, failed: 1 });
});

test("poll delay backs off and is capped", () => {
  assert.equal(pollDelay(0), 1000);
  assert.equal(pollDelay(4), 2000);
  assert.equal(pollDelay(100), 3000);
  assert.equal(pollDelay(-3), 1000);
});
