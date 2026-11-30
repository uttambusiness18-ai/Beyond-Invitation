const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");

// Local Node CLI only. It executes the same server implementation without Next's
// bundler; the server-only marker has no client bundle to protect in this process.
function loadMerchantModule(relativePath) {
  const root = path.resolve(__dirname, "..");
  const cache = new Map();
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const loadedModule = { exports: {} };
    cache.set(file, loadedModule);
    const compiled = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText;
    function localRequire(name) {
      if (name === "server-only") return {};
      if (name.startsWith(".") || name.startsWith("@/")) {
        const base = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name);
        const resolved = [base, `${base}.ts`, `${base}.js`].find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
        if (!resolved || !resolved.startsWith(path.join(root, "lib", "channels") + path.sep)) throw new Error("CLI_MODULE_NOT_ALLOWED");
        return resolved.endsWith(".js") ? require(resolved) : load(resolved);
      }
      return require(name);
    }
    new Function("require", "module", "exports", compiled)(localRequire, loadedModule, loadedModule.exports);
    return loadedModule.exports;
  }
  const file = path.resolve(root, relativePath);
  if (!file.startsWith(path.join(root, "lib", "channels") + path.sep)) throw new Error("CLI_MODULE_NOT_ALLOWED");
  return load(file);
}

module.exports = { loadMerchantModule };
