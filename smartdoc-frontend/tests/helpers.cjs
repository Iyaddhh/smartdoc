const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const path = require("node:path");

const root = path.join(__dirname, "..");
const options = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX };

function resolveSource(name, from) {
  const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : name.startsWith(".") ? path.resolve(path.dirname(from), name) : null;
  if (!base) return null;
  return ["", ".ts", ".tsx"].map((extension) => base + extension).find((file) => fs.existsSync(file) && fs.statSync(file).isFile());
}

/** Runs one source module. Its project imports are loaded the same way unless context.require or mocks replaces them. */
exports.load = function load(file, context = {}, mocks = {}) {
  const cache = new Map();
  function run(absolute, isEntry) {
    if (cache.has(absolute)) return cache.get(absolute);
    const compiled = ts.transpileModule(fs.readFileSync(absolute, "utf8"), { compilerOptions: options, fileName: absolute }).outputText;
    const exported = {};
    cache.set(absolute, exported);
    const requireModule = (name) => {
      if (name in mocks) return mocks[name];
      if (name.endsWith(".css")) return {};
      const source = resolveSource(name, absolute);
      return source ? run(source, false) : require(name);
    };
    const { require: custom, ...globals } = context;
    vm.runInNewContext(compiled, { exports: exported, Headers, process, ...globals, require: isEntry && custom ? custom : requireModule });
    return exported;
  }
  return run(path.join(__dirname, file), true);
};
