const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { load } = require("./helpers.cjs");
const feedback = load("../lib/success-feedback.ts");
const { processingProgress } = load("../lib/processing-progress.ts", { require: () => feedback });

test("processing progress preserves finite API values without inventing engine stages", () => {
  for (const progress of [0, 25, 25.5, 99, 100]) {
    const state = processingProgress({ status: "processing", progress }, true);
    assert.equal(state.progress, progress);
    assert.equal(state.status, "processing");
    assert.match(state.message, /sedang diproses/);
  }
});

test("Guest, pending and malformed API progress remain indeterminate", () => {
  assert.equal(processingProgress(null, true).progress, null);
  assert.equal(processingProgress(null, false).status, "pending");
  assert.equal(processingProgress({ status: "pending", progress: 90 }, true).progress, null);
  for (const progress of [undefined, null, "25", NaN, Infinity, -1, 101]) {
    assert.equal(processingProgress({ status: "processing", progress }, true).progress, null);
  }
});

test("completion requires a real downloadable output and errors take precedence", () => {
  const done = { status: "done", progress: 100, output_size: 1024, download_available: true };
  assert.equal(processingProgress(done, false).status, "done");
  assert.equal(processingProgress(done, false).progress, 100);
  for (const change of [{ output_size: 0 }, { output_size: Infinity }, { download_available: false }]) {
    const state = processingProgress({ ...done, ...change }, false);
    assert.equal(state.status, "failed");
    assert.equal(state.progress, null);
  }
  assert.equal(processingProgress(done, false, "Failure").status, "failed");
  assert.equal(processingProgress({ status: "unknown", progress: 25 }, false).status, "failed");
});

const ProcessingView = load("../components/tools/ProcessingView.tsx").default;
const view = (props) => renderToStaticMarkup(React.createElement(ProcessingView, { title: "Mengubah ke Word", name: "synthetic.pdf", upload: null, progress: null, message: "", elapsed: 0, guest: true, onCancel() {}, ...props }));

test("rendered progressbar omits fabricated percentages regardless of elapsed duration", () => {
  for (const elapsed of [0, 6, 300]) {
    const unknown = view({ elapsed });
    assert.match(unknown, /role="progressbar"/);
    assert.doesNotMatch(unknown, /aria-valuenow=/);
    assert.doesNotMatch(unknown, /\d+%/);
    assert.match(unknown, /Persentase belum tersedia/);
    const known = view({ elapsed, progress: 25 });
    assert.match(known, /aria-valuenow="25"/);
    assert.match(known, />25%</);
  }
});

test("upload shows real bytes and is the only phase that offers cancellation", () => {
  const upload = view({ upload: { loaded: 5 * 1024 * 1024, total: 8 * 1024 * 1024 } });
  assert.match(upload, /aria-valuenow="62"/);
  assert.match(upload, /5 MB dari 8 MB/);
  assert.match(upload, /Batalkan unggahan/);
  assert.doesNotMatch(view({ progress: 25 }), /Batalkan/);
});
