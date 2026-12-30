const test = require("node:test");
const assert = require("node:assert/strict");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { load } = require("./helpers.cjs");
const Pagination = load("../components/ui/Pagination.tsx").default;

test("pagination exposes the real item range, current page and loading boundaries", () => {
  const props = { page: 2, totalItems: 37, pageSize: 10, noun: "berkas", onPageChange() {}, onPageSizeChange() {} };
  const render = (extra) => renderToStaticMarkup(React.createElement(Pagination, { ...props, ...extra }));
  const html = render();
  assert.match(html, /11 sampai 20 dari 37 berkas/);
  assert.match(html, /aria-current="page">2 dari 4</);
  for (const size of [10, 20, 50, 100]) assert.match(html, new RegExp(`value="${size}"`));
  assert.equal((html.match(/ disabled=""/g) || []).length, 0);
  assert.equal((render({ loading: true }).match(/ disabled=""/g) || []).length, 3);
  assert.match(render({ page: 1, totalItems: 0 }), /0 sampai 0 dari 0/);
  assert.equal((render({ page: 1, totalItems: 0 }).match(/ disabled=""/g) || []).length, 2);
});
