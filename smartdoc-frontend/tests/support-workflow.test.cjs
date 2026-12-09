const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.cjs");
const { supportWorkflow, supportAdminAction } = load("../lib/support-workflow.ts");

test("support workflow separates Admin work from customer acceptance and rework", () => {
  let status = "todo";
  assert.equal(supportWorkflow(false, status).actions.length, 0);
  const start = supportWorkflow(true, status).actions[0];
  assert.equal(start.label, "Mulai kerjakan"); status = start.target;
  assert.equal(status, "in_progress");
  const review = supportWorkflow(true, status).actions[0];
  assert.equal(review.label, "Ajukan review"); status = review.target;
  assert.equal(status, "in_review");
  assert.equal(supportWorkflow(true, status).actions.length, 0);
  const actions = supportWorkflow(false, status).actions;
  assert.equal(actions.find(action => action.target === "done").label, "Setujui & selesaikan");
  assert.equal(actions.find(action => action.target === "in_progress").label, "Perlu perbaikan");
  status = actions.find(action => action.target === "in_progress").target;
  assert.equal(supportWorkflow(true, status).actions[0].target, "in_review");
});

test("administrative closure stays separate from approval and only terminal tickets expose permanent deletion", () => {
  for (const status of ["todo", "in_progress", "in_review"]) assert.equal(supportAdminAction(status), "force_close");
  for (const status of ["done", "force_closed"]) assert.equal(supportAdminAction(status), "delete");
  for (const admin of [true, false]) {
    assert.equal(supportWorkflow(admin, "force_closed").actions.length, 0);
    assert.match(supportWorkflow(admin, "force_closed").description, /tidak dapat dibuka kembali/);
  }
});

test("only the customer can reopen Done and no UI action exposes arbitrary statuses", () => {
  assert.equal(supportWorkflow(true, "done").actions.length, 0);
  const reopen = supportWorkflow(false, "done").actions[0];
  assert.equal(reopen.label, "Buka kembali tiket");
  assert.equal(reopen.target, "in_progress");
  for (const status of ["todo", "in_progress", "in_review", "done"]) {
    assert.ok(supportWorkflow(true, status).actions.every(action => action.target !== "done" && action.target !== "todo"));
    assert.ok(supportWorkflow(false, status).actions.every(action => action.target !== "in_review" && action.target !== "todo"));
  }
});
