const { test } = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const feedback = load("../lib/success-feedback.ts");
const contracts = load("../lib/process-request.ts");

// Jalankan hook sebenarnya dengan lifecycle effects/timers yang dikendalikan tests.
function hooks() {
  const slots = [];
  const effects = [];
  let cursor = 0;
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
  return {
    react: {
      useState(initial) {
        const i = cursor++;
        if (!(i in slots)) slots[i] = { value: initial };
        return [slots[i].value, next => { slots[i].value = typeof next === "function" ? next(slots[i].value) : next; }];
      },
      useRef(initial) { const i = cursor++; return slots[i] ||= { current: initial }; },
      useEffect(callback, deps) {
        const i = cursor++;
        if (!same(slots[i]?.deps, deps)) effects.push(() => {
          slots[i]?.cleanup?.();
          slots[i] = { deps, cleanup: callback() };
        });
      },
      useCallback(callback, deps) {
        const i = cursor++;
        if (!same(slots[i]?.deps, deps)) slots[i] = { deps, callback };
        return slots[i].callback;
      },
    },
    render(callback) { cursor = 0; return callback(); },
    flush() { effects.splice(0).forEach(effect => effect()); },
    unmount() { slots.forEach(slot => slot?.cleanup?.()); },
  };
}

const settle = () => new Promise(resolve => setImmediate(resolve));
const id = "a3a477a7-3a4b-4dde-8bbd-30aa31cfa900";
const documentId = "1223bef8-242e-4e79-b4ff-4db9e450e1fa";
const snapshot = (status = "processing", jobId = id) => ({ id: jobId, document_id: documentId, status, progress: 25, error: null,
  output_size: status === "done" ? 100 : null, download_available: status === "done" });
const accepted = () => ({httpStatus: 202, success: true, message: "Queued", error: null, data: {job_id: id, document_id: documentId}});

function pollingHarness(read) {
  const state = hooks();
  const timers = new Map();
  let sequence = 0;
  const schedule = callback => { const key = ++sequence; timers.set(key, callback); return key; };
  const hook = load("../hooks/useJobPolling.ts", {
    require(name) {
      if (name === "react") return state.react;
      if (name.includes("success-feedback")) return feedback;
      return {getJobStatus: read};
    },
    setTimeout: schedule, clearTimeout: key => timers.delete(key),
    setInterval: () => ++sequence, clearInterval() {}, Date,
  });
  return {...state, timers, render(idValue, options) {return state.render(() => hook.useJobPolling(idValue, options));}};
}

function controllerHarness() {
  const state = hooks();
  const toasts = [];
  const poll = {job: null, error: null, isPolling: false};
  const submission = load("../hooks/useProcessSubmission.ts", {require: name => name === "react" ? state.react : contracts});
  let callbacks;
  const controller = load("../hooks/useToolProcess.ts", {require(name) {
    if (name === "react") return state.react;
    if (name.includes("useProcessSubmission")) return submission;
    if (name.includes("useJobPolling")) return {useJobPolling: (_id, options) => { callbacks = options; return poll; }};
    if (name.includes("process-request")) return contracts;
    if (name.includes("success-feedback")) return feedback;
    if (name.includes("useUpload")) return {useUpload: () => ({progress: null, begin: () => ({}), end() {}, cancel() {}})};
    if (name.includes("upload-request")) return {UPLOAD_CANCELLED: "UPLOAD_CANCELLED"};
    return {showToast: (...args) => toasts.push(args)};
  }});
  return {poll, toasts, render: () => state.render(() => controller.useToolProcess({successMessage: "Selesai"})), done: job => callbacks.onDone(job)};
}

test("shared controller guards synchronous double submit, active reset and stale result", async () => {
  const runner = controllerHarness();
  let release, calls = 0;
  const state = runner.render();
  const request = () => { calls++; return new Promise(resolve => {release = resolve;}); };
  const first = state.start(request);
  assert.equal(await state.start(request), null);
  assert.equal(calls, 1);
  release(accepted()); await first;
  let current = runner.render();
  assert.equal(current.jobId, id); assert.equal(current.documentId, documentId);
  assert.equal(current.activeJob, true); assert.equal(current.reset(), false);
  runner.poll.job = snapshot("done", "old-job");
  current = runner.render(); assert.equal(current.doneJob, null); assert.equal(current.activeJob, true);
  runner.poll.job = snapshot("done"); runner.done(runner.poll.job);
  current = runner.render(); assert.equal(current.doneJob.document_id, documentId);
  assert.equal(runner.toasts.length, 1); assert.equal(current.reset(), true);
  current = runner.render(); assert.equal(current.jobId, null); assert.equal(current.doneJob, null);
});

test("shared controller separates poll failure from submission failure and locks unknown outcome", async () => {
  const runner = controllerHarness();
  await runner.render().start(async () => {throw new Error("network");});
  let current = runner.render();
  assert.equal(current.uncertain, true); assert.match(current.error, /riwayat/);
  let requests = 0;
  assert.equal(await current.start(async () => {requests++; return accepted();}), null);
  assert.equal(requests, 0);
  current.reset();
  await runner.render().start(async () => ({httpStatus: 422, success: false, data: null, error: "Input tidak valid"}));
  current = runner.render(); assert.equal(current.uncertain, false); assert.equal(current.error, "Input tidak valid");
  await current.start(async () => accepted());
  runner.poll.error = "Status belum tersedia";
  current = runner.render();
  assert.equal(current.error, null); assert.equal(current.pollError, "Status belum tersedia");
  assert.equal(current.activeJob, true); assert.equal(current.reset(), false);
});

test("read retry retains the same job without reporting a failed conversion", async () => {
  const requests = [];
  const replies = [{success: false, error: "Koneksi terputus"}, {success: true, data: snapshot()}, {success: true, data: snapshot("done")}];
  let failed = 0, done = 0;
  const runner = pollingHarness(async jobId => { requests.push(jobId); return replies.shift(); });
  const options = {onFailed: () => failed++, onDone: () => done++};
  runner.render(id, options); runner.flush(); await settle();
  let state = runner.render(id, options);
  assert.equal(state.isPolling, false);
  assert.match(state.error, /Koneksi/);
  assert.equal(failed, 0);
  state.retry(); runner.render(id, options); runner.flush(); await settle();
  state = runner.render(id, options);
  assert.equal(state.isPolling, true);
  assert.equal(state.job.status, "processing");
  const next = [...runner.timers.values()][0]; assert.ok(next);
  await next(); await settle();
  state = runner.render(id, options);
  assert.equal(state.job.status, "done");
  assert.equal(state.isPolling, false);
  assert.equal(done, 1); assert.equal(failed, 0);
  assert.deepEqual(requests, [id, id, id]);
  runner.unmount();
});

test("a response from the previous job cannot overwrite the current job", async () => {
  let release;
  const nextId = "b3a477a7-3a4b-4dde-8bbd-30aa31cfa900";
  const runner = pollingHarness(jobId => jobId === id ? new Promise(resolve => {release = resolve;})
    : Promise.resolve({success: true, data: snapshot("processing", nextId)}));
  runner.render(id); runner.flush();
  runner.render(nextId); runner.flush(); await settle();
  release({success: true, data: snapshot("failed")}); await settle();
  const state = runner.render(nextId);
  assert.equal(state.job.id, nextId); assert.equal(state.error, null);
  runner.unmount();
});

test("malformed status is a read failure and does not become a terminal job", async () => {
  let failed = 0;
  const runner = pollingHarness(async () => ({success: true, data: {...snapshot(), status: "unexpected"}}));
  runner.render(id, {onFailed: () => failed++}); runner.flush(); await settle();
  const state = runner.render(id);
  assert.equal(state.job, null); assert.match(state.error, /belum dapat dipastikan/);
  assert.equal(failed, 0); assert.equal(state.isPolling, false);
  runner.unmount();
});

test("submission guards double click, uncertain outcome and a job not yet confirmed terminal", () => {
  const state = hooks();
  const hook = load("../hooks/useProcessSubmission.ts", {require: name => name === "react" ? state.react : contracts});
  let submission = state.render(hook.useProcessSubmission);
  assert.equal(submission.begin(null, null), true);
  assert.equal(submission.begin(null, null), false);
  submission.accepted(id); submission.finish();
  assert.equal(submission.begin(null, null), false);
  assert.equal(submission.begin(id, snapshot()), false);
  assert.equal(submission.begin(id, snapshot("failed")), true);
  const message = submission.failure({success: false, data: null, error: "Network", message: "Network"}, "Failed");
  submission.finish();
  assert.match(message, /riwayat/);
  assert.equal(submission.begin(id, snapshot("failed")), false);
  submission = state.render(hook.useProcessSubmission);
  assert.equal(submission.uncertain, true);
  submission.reset();
  assert.equal(submission.begin(null, null), true);
  submission.finish();
});

test("accepted process requires HTTP 202 and valid job/document identifiers", () => {
  assert.equal(contracts.isAcceptedProcess(accepted()), true);
  for (const patch of [{httpStatus: 200}, {success: false}, {data: {}}, {data: {job_id: id, document_id: "malformed"}}]) {
    const result = {...accepted(), ...patch};
    assert.equal(contracts.isAcceptedProcess(result), false);
  }
  assert.equal(contracts.isUncertainProcess({...accepted(), data: {}}), true);
  assert.equal(contracts.isUncertainProcess({httpStatus: 422, success: false}), false);
});

test("transport conceals raw network/server exceptions and distinguishes unknown mutations", async () => {
  const secret = "synthetic-private-stack-and-path";
  for (const method of ["GET", "POST"]) {
    const client = load("../lib/api/client.ts", {require: () => ({sessionFetch: async () => {throw new Error(secret);}, UploadCancelled: class {}})});
    const response = await client.apiFetch("/synthetic", {method});
    assert.equal(JSON.stringify(response).includes(secret), false);
    assert.equal(response.outcomeUnknown, method === "POST");
  }
});
