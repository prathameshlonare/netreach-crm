// State writes must be atomic (temp file + rename), never a direct
// truncate-in-place write to NETWORKING-STATE.json. Behavioral half: after
// real writes the state parses and no temp files remain. Source half: no
// direct JSON write to the state path outside the atomic helper.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, check, section, finish, read } = require('./helpers');

section('source: state JSON writes go through temp+rename only');
const serverSrc = read('server.js');
const direct = (serverSrc.match(/writeFileSync\(STATE_FILE,\s*JSON\.stringify/g) || []).length;
check('no direct writeFileSync(STATE_FILE, JSON...) sites', direct === 0, 'found=' + direct);
check('rename into place is used for state writes', /renameSync\(/.test(serverSrc));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-atomic-'));
let src = serverSrc.replace('const PORT = 3001;', 'const PORT = 3095;');
if (!/const PORT = 3095/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify({
  contacts: [{ id: 1, name: 'Seed Person', role: 'DevOps', company: 'Acme', history: [] }],
  targets: [], revision: 0
}, null, 2));

const child = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore' });
setTimeout(async () => {
  try {
    section('behaviour: writes land intact, no temp litter');
    const put = await fetch('http://localhost:3095/api/state', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ id: 1, name: 'Edited Person', role: 'DevOps', company: 'Acme', history: [] }], targets: [], revision: 0 })
    });
    check('PUT accepted', put.status === 200, 'HTTP ' + put.status);
    const imp = await fetch('http://localhost:3095/api/contacts/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ name: 'Imported Person', role: 'SRE', company: 'Acme' }] })
    });
    check('import accepted', imp.status === 200, 'HTTP ' + imp.status);
    let parsed = null;
    try { parsed = JSON.parse(fs.readFileSync(path.join(dir, 'NETWORKING-STATE.json'), 'utf8')); } catch (e) {}
    check('state file parses after writes', !!parsed && parsed.revision === 2,
      parsed ? 'revision=' + parsed.revision : 'unparseable');
    const litter = fs.readdirSync(dir).filter(f => f.includes('.tmp'));
    check('no temp files left behind', litter.length === 0, litter.join(','));
    check('rolling backup still written', fs.existsSync(path.join(dir, 'NETWORKING-STATE.backup.json')));
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('atomic-test');
  }
}, 900);
