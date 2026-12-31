// Runs every test in this folder in sequence and reports one overall result.
//   node tests/run-all.js
//
// Every suite reads the project read-only; server tests write only to a
// throwaway directory under the OS temp folder.
const path = require('path');
const { spawnSync } = require('child_process');

const files = [
  'classify-test.js',   // classifier table + both company sanitizers agreeing
  'detect-test.js',     // profile headline detection and the honest empty prefill
  'boundary-test.js',   // import/sync validation at the server boundary
  'security-test.js',   // origin guard and static allowlist on a temp server
  'date-test.js',       // server stamps local date, not UTC
  'sync-test.js',       // disk sync debounce, ordering, failure event
  'revision-test.js',   // stale-revision PUT refused with 409
  'atomic-test.js',     // state writes are temp-file-plus-rename
  'bodylimit-test.js',  // oversized request bodies refused with 413
  'export-test.js',     // dated JSON backup download
  'import-test.js',     // backup import merge: dedupe, fresh ids, targets
  'profile-test.js',    // profile form save: contacts preserved, broken file refused
  'flow-test.js',       // Sankey flow layout, ribbons, and KPI metric projections
  'views-test.js',      // needs-review queue predicate and rendered control
  'modal-test.js',      // the three send-time guards in the composer
  'theme-test.js',      // ledger token values + chrome rules (Direction D)
  'intake-test.js'      // tier selector, per-row selection, staged import (needs jsdom)
];

function hasJsdom() {
  try { require.resolve('jsdom'); return true; } catch (e) { return false; }
}

const failed = [];

for (const f of files) {
  console.log('\n==================== ' + f + ' ====================');
  const r = spawnSync(process.execPath, [path.join(__dirname, f)], {
    cwd: __dirname,
    stdio: 'inherit',
    env: process.env
  });
  if (r.status !== 0) failed.push(f);
}

console.log('\n==================== SUMMARY ====================');
if (failed.length) {
  failed.forEach(f => console.log('  FAILED: ' + f));
  process.exitCode = 1;
} else {
  console.log('all suites passed' + (hasJsdom() ? '' :
    '\nnote: intake-test was skipped, jsdom is not installed (`npm install jsdom`)'));
}
