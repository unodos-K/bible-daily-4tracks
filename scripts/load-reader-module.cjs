const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
// Compile just the reader's TS modules, including its lazy JSON import, without Next or a database.
const src = path.resolve(__dirname, '../src');
function loadModule(file) {
  if (file.endsWith('.json')) return require(file);
  const { outputText } = ts.transpileModule(fs.readFileSync(file + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true },
  });
  const exports = {};
  const resolve = id => id.startsWith('@/') ? path.join(src, id.slice(2)) : path.resolve(path.dirname(file), id);
  new Function('exports', 'require', outputText)(exports, id => loadModule(resolve(id)));
  return exports;
}

module.exports = name => loadModule(path.join(src, 'lib', name));
