const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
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

function processingModal() {
  const file = path.join(__dirname, "../components/ProcessingModal.tsx");
  const source = fs.readFileSync(file, "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const exports = {};
  vm.runInNewContext(code, { exports, require: (name) => {
    if (name === "@/components/ui/Modal") return { default: ({ children, open, ...props }) => React.createElement("dialog", { ...props, open }, children) };
    if (name === "@/components/ProcessRecovery") return { default: () => React.createElement("p", null, "Periksa riwayat dokumen") };
    if (name === "@/hooks/useClientReady") return { useClientReady: () => true };
    if (name === "@/lib/processing-progress") return { processingProgress };
    return require(name);
  } });
  return exports.default;
}
const ProcessingModal = processingModal();

test("rendered progressbar omits fabricated percentages regardless of elapsed duration", () => {
  const render = (job, elapsedSeconds) => renderToStaticMarkup(React.createElement(ProcessingModal, { isOpen: true, isPolling: true, job, elapsedSeconds }));
  for (const elapsed of [0, 6, 300]) {
    const guest = render(null, elapsed);
    assert.match(guest, /role="progressbar"/);
    assert.doesNotMatch(guest, /aria-valuenow=/);
    assert.doesNotMatch(guest, /95%/);
    assert.match(guest, /Persentase belum tersedia/);
    const determinate = render({ status: "processing", progress: 25 }, elapsed);
    assert.match(determinate, /aria-valuenow="25"/);
    assert.match(determinate, />25%</);
  }
  const unavailable = render({ status: "done", progress: 100, output_size: 0, download_available: false }, 10);
  assert.match(unavailable, /role="alert"/);
  assert.doesNotMatch(unavailable, /role="progressbar"/);
});

test("read failure offers status refresh while confirmed job failure offers a new process", () => {
  const render = job => renderToStaticMarkup(React.createElement(ProcessingModal, {
    isOpen: true, isPolling: false, job, jobId: "synthetic-job", error: "Synthetic error",
    onRefresh() {}, onRetry() {}, onClose() {},
  }));
  const connection = render({status: "processing", progress: 25});
  assert.match(connection, /Status proses belum dapat dipastikan/);
  assert.match(connection, /Periksa status lagi/);
  assert.doesNotMatch(connection, /Proses ulang/);
  const failed = render({status: "failed", progress: 25});
  assert.match(failed, /Proses ulang/);
  assert.doesNotMatch(failed, /Periksa status lagi/);
});
