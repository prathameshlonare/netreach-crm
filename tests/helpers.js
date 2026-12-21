// Shared harness for the regression suite in tests/.
// Every test reads the project read-only; the only writes go to a throwaway
// directory under the OS temp folder.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const results = [];

function read(file) {
  return fs.readFileSync(path.join(ROOT, file), 'utf8');
}

function check(label, ok, detail) {
  results.push({ label: label, ok: !!ok });
  console.log((ok ? '  PASS  ' : '  FAIL  ') + label + (detail ? '   ' + detail : ''));
}

function section(title) {
  console.log('\n=== ' + title + ' ===');
}

// Prints the tally and sets a non-zero exit code when anything failed, so a
// runner can tell green from red without parsing the output.
function finish(suite) {
  const failed = results.filter(r => !r.ok);
  const passed = results.length - failed.length;
  console.log('\n' + suite + ': ' + passed + '/' + results.length + ' passed');
  if (failed.length) {
    failed.forEach(f => console.log('  FAILED: ' + f.label));
    process.exitCode = 1;
  }
}

// --- sandbox for the CRM's h() renderer ------------------------------------
// The CRM is a set of plain script tags: no bundler, no module system. Loading
// a file inside a function scope with these globals standing in for React,
// localStorage and window is enough to render a component and walk its output.
const STUBS = `
var React = {
  createElement: function (type, props) {
    return { type: type, props: props || {}, children: [].slice.call(arguments, 2) };
  },
  Fragment: 'Fragment',
  useState: function (v) { return [typeof v === 'function' ? v() : v, function () {}]; },
  useEffect: function () {},
  useMemo: function (f) { return f(); },
  useCallback: function (f) { return f; },
  useRef: function (v) { return { current: v }; },
  useContext: function () { return {}; }
};
function h(type, props) { return { type: type, props: props || {}, children: [].slice.call(arguments, 2) }; }
function S(v) { return [v, function () {}]; }
function M(fn) { return fn(); }
function E(fn, deps) {}
function ls(k, d) { return d; }
function ss(k, v) {}
var localStorage = { getItem: function () { return null; }, setItem: function () {} };
var navigator = { clipboard: { writeText: function () { return { then: function () {} }; } } };
var window = { open: function () {} };
`;

// Loads a dependency chain in one scope and returns whatever `exported`
// expression evaluates to, e.g. '{ OutreachDraftModal, window }'.
function loadChain(files, exported) {
  const chain = files.map(read).join('\n');
  return new Function(STUBS + chain + '\n;return ' + exported + ';')();
}

// Walks a rendered h() tree collecting every element node and every string.
function walkTree(root) {
  const nodes = [];
  const strings = [];
  (function walk(n, depth) {
    if (depth > 60 || n == null) return;
    if (typeof n === 'string') { strings.push(n); return; }
    if (Array.isArray(n)) { n.forEach(x => walk(x, depth + 1)); return; }
    if (typeof n === 'object') {
      if (n.type !== undefined) nodes.push(n);
      walk(n.children, depth + 1);
      if (n.props) Object.keys(n.props).forEach(function (k) { walk(n.props[k], depth + 1); });
    }
  })(root, 0);
  return { nodes: nodes, strings: strings };
}

module.exports = { ROOT, read, check, section, finish, loadChain, walkTree, results };
