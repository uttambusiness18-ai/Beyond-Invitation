const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "../..");

// Each load gets an isolated module cache; build-time markers and CSS modules are stubbed.
function load(relativePath, mocks = {}) {
  const cache = new Map();
  function read(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    // CSS module class names are sufficient for server-rendered component tests.
    if (file.endsWith(".module.css")) {
      module.exports = new Proxy({}, {
        get: (_target, key) => key === "__esModule" ? false : typeof key === "string" ? key : undefined,
      });
      return module.exports;
    }
    const source = fs.readFileSync(file, "utf8");
    const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const localRequire = (name) => {
      if (Object.prototype.hasOwnProperty.call(mocks, name)) return mocks[name];
      if (name === "server-only") return {};
      if (name.startsWith(".") || name.startsWith("@/")) {
        const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
        const resolved = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, "index.ts")].find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
        if (!resolved) throw new Error(`Cannot resolve test import ${name} from ${file}`);
        if (/\.[cm]?js$/.test(resolved)) return require(resolved);
        return read(resolved);
      }
      return require(name);
    };
    new Function("require", "module", "exports", "__filename", "__dirname", compiled)(localRequire, module, module.exports, file, path.dirname(file));
    return module.exports;
  }
  return read(path.resolve(root, relativePath));
}

module.exports = { load, root };
