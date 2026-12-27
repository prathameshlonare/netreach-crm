// Oversized request bodies must be refused (413) before parsing, on every
// JSON endpoint, and must leave disk state untouched. Spawns a temp server.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, check, section, finish } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-bodylimit-'));
let src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
src = src.replace('const PORT = 3001;', 'const PORT = 3094;');
if (!/const PORT = 3094/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify({
  contacts: [{ id: 1, name: 'Seed Person', role: 'DevOps', company: 'Acme', history: [] }],
  targets: [], revision: 0
}, null, 2));

const BASE = 'http://localhost:3094';
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'NETWORKING-STATE.json'), 'utf8'));
const child = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore' });
const huge = 'x'.repeat(11 * 1024 * 1024);

setTimeout(async () => {
  try {
    section('oversized bodies refused before parse');
    const put = await fetch(BASE + '/api/state', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ id: 1, name: huge, history: [] }], targets: [], revision: 0 })
    });
    check('oversized PUT refused (413)', put.status === 413, 'HTTP ' + put.status);
    check('state unchanged after oversized PUT', state().revision === 0 && state().contacts[0].name === 'Seed Person');

    const imp = await fetch(BASE + '/api/contacts/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ name: huge }] })
    });
    check('oversized import refused (413)', imp.status === 413, 'HTTP ' + imp.status);
    check('state unchanged after oversized import', state().revision === 0);

    const normal = await fetch(BASE + '/api/state', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ id: 1, name: 'Normal Edit', history: [] }], targets: [], revision: 0 })
    });
    check('normal PUT still accepted', normal.status === 200, 'HTTP ' + normal.status);
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('bodylimit-test');
  }
}, 900);
