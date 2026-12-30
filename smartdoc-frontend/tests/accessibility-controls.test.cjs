const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const { load } = require("./helpers.cjs");
const { lockModalScroll } = load("../lib/modal-lifecycle.ts");

test("nested dialogs preserve scroll locks across either cleanup order and repeated cleanup", () => {
  for (const outerFirst of [true, false]) {
    const document = { body: { style: { overflow: "clip" } } };
    const outer = lockModalScroll(document);
    const inner = lockModalScroll(document);
    const releases = outerFirst ? [outer, inner] : [inner, outer];
    releases[0](); releases[0]();
    assert.equal(document.body.style.overflow, "hidden");
    releases[1]();
    assert.equal(document.body.style.overflow, "clip");
    const reopen = lockModalScroll(document);
    assert.equal(document.body.style.overflow, "hidden");
    reopen();
    assert.equal(document.body.style.overflow, "clip");
  }
});

test("fields in every screen have names through labels or explicit attributes", () => {
  const failures = [];
  const files = ["app", "components"].flatMap((folder) => fs.readdirSync(path.join(__dirname, "..", folder), { recursive: true })
    .filter((name) => name.endsWith(".tsx")).map((name) => path.join(__dirname, "..", folder, name)));
  assert.ok(files.length > 50);
  for (const file of files) {
    const page = path.basename(file);
    if (page === "TextField.tsx") continue; // forwards the caller's label
    const source = fs.readFileSync(file, "utf8");
    const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const attrs = (node) => new Map(node.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(tree), a.initializer?.getText(tree)]));
    const labels = new Set();
    function collect(node) {
      if (ts.isJsxOpeningElement(node) && node.tagName.getText(tree) === "label") {
        const target = attrs(node).get("htmlFor");
        if (target) labels.add(target);
      }
      ts.forEachChild(node, collect);
    }
    collect(tree);
    function inspect(node) {
      if ((ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) && ["input", "select", "textarea"].includes(node.tagName.getText(tree))) {
        const attributes = attrs(node);
        let wrapped = false;
        for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
          if (ts.isJsxElement(ancestor) && ancestor.openingElement.tagName.getText(tree) === "label") wrapped = true;
        }
        if (!wrapped && !["aria-label", "aria-labelledby", "title"].some((key) => attributes.has(key)) && !labels.has(attributes.get("id")) && attributes.get("type") !== '"hidden"') {
          failures.push(`${page}:${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
        }
      }
      ts.forEachChild(node, inspect);
    }
    inspect(tree);
  }
  assert.deepEqual(failures, [], "Fields without an accessible name");
});
