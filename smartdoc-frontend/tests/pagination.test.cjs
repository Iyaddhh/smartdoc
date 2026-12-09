const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { load } = require("./helpers.cjs");
const pagination = load("../lib/pagination.ts");

test("pagination keeps boundary pages, neighboring pages and ellipses without duplicates", () => {
  const cases = [[1, 0, []], [1, 1, [1]], [4, 7, [1,2,3,4,5,6,7]], [1,12,[1,2,"...",12]],
    [3,12,[1,2,3,4,"...",12]], [6,12,[1,"...",5,6,7,"...",12]], [12,12,[1,"...",11,12]]];
  for (const [page,total,expected] of cases) assert.deepEqual(Array.from(pagination.pageNumbers(page,total)),expected);
});

function component() {
  const source = fs.readFileSync(path.join(__dirname,"../components/ui/Pagination.tsx"),"utf8");
  const code = ts.transpileModule(source,{ compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX} }).outputText;
  const exports = {};
  vm.runInNewContext(code,{exports,require:(name)=>name==="@/lib/pagination"?pagination:require(name)});
  return exports.default;
}
const Pagination = component();

test("history pagination exposes its current page, loading boundaries and real item range", () => {
  const props = {page:2,totalPages:4,totalItems:37,pageSize:10,onPageChange:()=>{},onPageSizeChange:()=>{}};
  const html = renderToStaticMarkup(React.createElement(Pagination,props));
  assert.match(html,/<strong>11<\/strong>–<strong>20<\/strong>/);
  assert.match(html,/aria-current="page"[^>]*>2<\/button>/);
  for (const size of [10,20,50,100]) assert.match(html,new RegExp(`value="${size}"`));
  const busy = renderToStaticMarkup(React.createElement(Pagination,{...props,loading:true}));
  assert.equal((busy.match(/ disabled=""/g)||[]).length,8);
  const empty = renderToStaticMarkup(React.createElement(Pagination,{...props,page:1,totalPages:1,totalItems:0}));
  assert.match(empty,/<strong>0<\/strong>–<strong>0<\/strong>/);
});
