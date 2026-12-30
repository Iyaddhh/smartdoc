const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");

function harness() {
  const requests = [];
  class FakeRequest {
    constructor() { this.upload = {}; this.headers = {}; requests.push(this); }
    open(method, url) { Object.assign(this, { method, url }); }
    setRequestHeader(name, value) { this.headers[name] = value; }
    getAllResponseHeaders() { return "content-type: application/json\r\nx-request-id: synthetic\r\n"; }
    send(body) { this.body = body; }
    abort() { this.aborted = true; this.onabort(); }
    respond(status, text) { this.status = status; this.response = new Blob([text]); this.onload(); }
  }
  const loaded = load("../lib/upload-request.ts", { XMLHttpRequest: FakeRequest, Response, Blob, TypeError, Error });
  const progress = [];
  const controller = new AbortController();
  const start = () => loaded.uploadRequest("/api/x", { body: "form", headers: new Headers({ "X-CSRF-Token": "synthetic" }), signal: controller.signal, onProgress: (value) => progress.push(value) });
  return { module: loaded, requests, progress, controller, start };
}

test("reports sent bytes, forwards headers and returns an ordinary response", async () => {
  const { requests, progress, start } = harness();
  const pending = start();
  const [request] = requests;
  request.upload.onprogress({ lengthComputable: true, loaded: 40, total: 100 });
  request.upload.onload({ loaded: 100 });
  request.respond(202, '{"success":true}');
  const response = await pending;
  assert.equal(response.status, 202);
  assert.equal(response.headers.get("x-request-id"), "synthetic");
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(request.headers["x-csrf-token"], "synthetic");
  assert.deepEqual(progress.map(({ loaded, total }) => [loaded, total]), [[40, 100], [100, 100]]);
});

test("cancelling while bytes are being sent is a known outcome", async () => {
  const { module, controller, requests, start } = harness();
  const pending = start();
  requests[0].upload.onprogress({ lengthComputable: true, loaded: 40, total: 100 });
  controller.abort();
  await assert.rejects(pending, (error) => error instanceof module.UploadCancelled);
  await assert.rejects(start(), (error) => error instanceof module.UploadCancelled);
  assert.equal(requests.length, 1);
});

test("an abort or lost connection after the upload finished stays uncertain", async () => {
  for (const end of [(run) => run.controller.abort(), (run) => run.requests[0].onerror()]) {
    const run = harness();
    const pending = run.start();
    run.requests[0].upload.onload({ loaded: 100 });
    end(run);
    await assert.rejects(pending, (error) => !(error instanceof run.module.UploadCancelled));
  }
});

test("a cancelled upload is not reported as an unknown mutation", async () => {
  const cancelled = load("../lib/upload-request.ts");
  const client = load("../lib/api/client.ts", {}, { "../upload-request": cancelled, "../session": { API_BASE: "", sessionFetch: async () => { throw new cancelled.UploadCancelled(); } }, "../auth-token": {} });
  const response = await client.apiFetch("/api/compressor/process", { method: "POST" });
  assert.equal(response.outcomeUnknown, false);
  assert.equal(response.error, cancelled.UPLOAD_CANCELLED);
});
