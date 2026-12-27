// The server must stamp the machine's local date, not UTC. Spawns a temp
// server copy under a TZ whose local date differs from UTC right now
// (UTC-12 before 10:00 UTC, UTC+14 after), so the mismatch is always live.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, check, section, finish } = require('./helpers');

const zone = new Date().getUTCHours() >= 10 ? 'Pacific/Kiritimati' : 'Etc/GMT+12';
const expected = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
const utcToday = new Date().toISOString().split('T')[0];
if (expected === utcToday) throw new Error('zone pick failed: local date equals UTC date for ' + zone);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-date-'));
let src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
src = src.replace('const PORT = 3001;', 'const PORT = 3097;');
if (!/const PORT = 3097/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify({ contacts: [], targets: [] }, null, 2));

const child = spawn(process.execPath, ['server.js'], {
  cwd: dir, stdio: 'ignore', env: Object.assign({}, process.env, { TZ: zone })
});

setTimeout(async () => {
  try {
    section('server stamps local date (' + zone + '), not UTC (' + utcToday + ')');
    const r = await fetch('http://localhost:3097/api/contacts/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ name: 'Date Person', role: 'DevOps Engineer', company: 'Acme' }] })
    });
    check('import accepted', r.status === 200, 'HTTP ' + r.status);
    const st = JSON.parse(fs.readFileSync(path.join(dir, 'NETWORKING-STATE.json'), 'utf8'));
    const c = st.contacts.find(x => x.name === 'Date Person');
    check('createdAt is the local date', !!c && c.createdAt === expected,
      c ? 'createdAt=' + c.createdAt + ' expected=' + expected : 'contact missing');
    check('history date is the local date', !!c && c.history[0].date === expected,
      c ? 'history=' + c.history[0].date : 'contact missing');
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('date-test');
  }
}, 900);
