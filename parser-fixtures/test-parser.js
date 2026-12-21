// Offline parser test harness.
// Loads the REAL parseProfileEmployment + isInvalidCompany out of
// extension/background.js and runs them against saved LinkedIn profile
// pages in parser-fixtures/*.html. Run after any parser change:
//   node parser-fixtures/test-parser.js
const fs = require('fs');
const path = require('path');

const bg = fs.readFileSync(path.join(__dirname, '..', 'extension', 'background.js'), 'utf8');

// Load the real background.js in a sandbox (with a stubbed chrome global)
// so we test the exact parser the extension runs, not a drifting copy.
const sandboxModule = { exports: {} };
const fakeChrome = { runtime: { onMessage: { addListener() {} }, sendMessage() {} } };
new Function('module', 'exports', 'chrome', bg + '\n;module.exports.parseProfileEmployment = parseProfileEmployment; module.exports.isInvalidCompany = isInvalidCompany;')(
  sandboxModule, sandboxModule.exports, fakeChrome
);
const { parseProfileEmployment } = sandboxModule.exports;

const files = fs.readdirSync(__dirname).filter(f => /\.html?$/i.test(f));
if (files.length === 0) {
  console.log('No .html fixtures in parser-fixtures/ yet.');
  console.log('Save a real LinkedIn profile page (Ctrl+S, HTML Only) into this folder, then rerun.');
  process.exit(0);
}

for (const f of files) {
  const html = fs.readFileSync(path.join(__dirname, f), 'utf8');
  const r = parseProfileEmployment(html);
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [,''])[1].trim().slice(0, 60);
  console.log('\n=== ' + f + ' ===');
  console.log('  page <title>: ' + title);
  console.log('  isEmployed:       ' + r.isEmployed);
  console.log('  isStudentOrIntern:' + r.isStudentOrIntern);
  console.log('  verifiedTitle:    "' + r.verifiedTitle + '"');
  console.log('  verifiedCompany:  "' + r.verifiedCompany + '"');
}
