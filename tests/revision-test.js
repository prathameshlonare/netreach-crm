// Exercises the state revision counter: a PUT carrying a stale revision is
// refused (409) and leaves disk untouched, so an old tab cannot silently
// overwrite a newer save. Spawns a temp server copy; real state untouched.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, check, section, finish } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-revision-'));
let src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
src = src.replace('const PORT = 3001;', 'const PORT = 3096;');
if (!/const PORT = 3096/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify({
  contacts: [{ id: 1, name: 'Seed Person', role: 'DevOps', company: 'Acme', history: [] }],
  targets: [], revision: 3
}, null, 2));

const BASE = 'http://localhost:3096';
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'NETWORKING-STATE.json'), 'utf8'));
const put = async payload => {
  const r = await fetch(BASE + '/api/state', {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const edited = name => [{ id: 1, name, role: 'DevOps', company: 'Acme', history: [] }];
const child = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore' });

setTimeout(async () => {
  try {
    section('revision lifecycle');
    const g = await (await fetch(BASE + '/api/state')).json();
    check('GET exposes the current revision', g.revision === 3, 'revision=' + g.revision);

    const p1 = await put({ contacts: edited('First Edit'), targets: [], revision: 3 });
    check('PUT with current revision accepted', p1.status === 200, 'HTTP ' + p1.status);
    check('PUT response carries the new revision', p1.body.revision === 4, 'revision=' + p1.body.revision);
    check('disk revision bumped', state().revision === 4 && state().contacts[0].name === 'First Edit');

    const p2 = await put({ contacts: edited('Stale Edit'), targets: [], revision: 3 });
    check('PUT with stale revision refused (409)', p2.status === 409, 'HTTP ' + p2.status);
    check('disk untouched by stale PUT', state().contacts[0].name === 'First Edit' && state().revision === 4);

    const p3 = await put({ contacts: edited('No Revision'), targets: [] });
    check('PUT without revision refused (409)', p3.status === 409, 'HTTP ' + p3.status);

    section('other writers bump the revision too');
    const imp = await fetch(BASE + '/api/contacts/import', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: [{ name: 'Imported Person', role: 'SRE', company: 'Acme' }] })
    });
    const impBody = await imp.json().catch(() => ({}));
    check('import bumps revision', imp.status === 200 && state().revision === 5 && impBody.revision === 5,
      'HTTP ' + imp.status + ' disk=' + state().revision + ' body=' + impBody.revision);

    const syn = await fetch(BASE + '/api/contacts/sync-profile', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ linkedinUrl: 'https://www.linkedin.com/in/seed', name: 'Seed Person', verifiedRole: 'Senior SRE', verifiedCompany: 'Acme' })
    });
    check('sync-profile bumps revision', syn.status === 200 && state().revision === 6,
      'HTTP ' + syn.status + ' disk=' + state().revision);
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('revision-test');
  }
}, 900);
