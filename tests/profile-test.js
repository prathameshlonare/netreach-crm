// Exercises POST /api/profile against a throwaway copy of server.js in a
// temp directory: file creation, contacts/targets preservation, broken
// file refusal, and validation caps. Real js/personal-data.js is untouched.
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const { spawn } = require('child_process');
const { ROOT, check, section, finish } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-profile-'));
fs.mkdirSync(path.join(dir, 'js'));

let src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
src = src.replace('const PORT = 3001;', 'const PORT = 3099;');
if (!/const PORT = 3099/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify({ contacts: [], targets: [] }, null, 2));

const PROFILE = path.join(dir, 'js', 'personal-data.js');
const BACKUP = path.join(dir, 'js', 'personal-data.backup.js');
const BASE = 'http://localhost:3099';
const post = async (payload) => {
  const r = await fetch(BASE + '/api/profile', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
function readProfileFile() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(PROFILE, 'utf8'), sandbox);
  return sandbox.window;
}
const child = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore' });

setTimeout(async () => {
  try {
    section('create from nothing');
    const created = await post({ profile: {
      name: 'Dummy User', graduationYear: '2027', targetRoles: 'Cloud Engineer',
      projects: [
        { name: 'Dummy App', highlights: '100 users, 99.9% uptime' },
        'not-an-object',
        { name: '', highlights: '' }
      ]
    }});
    check('save with no existing file accepted', created.status === 200, 'HTTP ' + created.status);
    const w1 = readProfileFile();
    check('file created with the submitted profile',
      w1.PERSONAL_PROFILE && w1.PERSONAL_PROFILE.name === 'Dummy User' &&
      w1.PERSONAL_PROFILE.graduationYear === '2027');
    check('junk and empty project items dropped, valid kept',
      Array.isArray(w1.PERSONAL_PROFILE.projects) && w1.PERSONAL_PROFILE.projects.length === 1 &&
      w1.PERSONAL_PROFILE.projects[0].name === 'Dummy App');
    check('contacts and targets default to empty arrays',
      Array.isArray(w1.PERSONAL_CONTACTS) && w1.PERSONAL_CONTACTS.length === 0 &&
      Array.isArray(w1.PERSONAL_TARGETS) && w1.PERSONAL_TARGETS.length === 0);

    section('contacts and targets survive a save');
    const seedContacts = [{ id: 7, name: 'Keep Me', role: 'SRE', company: 'Acme' }];
    const seedTargets = [{ company: 'Acme', note: 'keep' }];
    fs.writeFileSync(PROFILE,
      'window.PERSONAL_PROFILE = { name: "Old Name" };\n' +
      'window.PERSONAL_CONTACTS = ' + JSON.stringify(seedContacts) + ';\n' +
      'window.PERSONAL_TARGETS = ' + JSON.stringify(seedTargets) + ';\n');
    const saved = await post({ profile: { name: 'New Name', projects: [{ name: 'P2', highlights: 'h2' }] } });
    check('second save accepted', saved.status === 200, 'HTTP ' + saved.status);
    const w2 = readProfileFile();
    check('profile updated', w2.PERSONAL_PROFILE.name === 'New Name');
    check('contacts preserved exactly',
      JSON.stringify(w2.PERSONAL_CONTACTS) === JSON.stringify(seedContacts));
    check('targets preserved exactly',
      JSON.stringify(w2.PERSONAL_TARGETS) === JSON.stringify(seedTargets));
    check('backup of previous file written', fs.existsSync(BACKUP));

    section('broken existing file refuses the save');
    const broken = 'window.PERSONAL_PROFILE = {broken syntax;;;\n';
    fs.writeFileSync(PROFILE, broken);
    const refused = await post({ profile: { name: 'New Name', projects: [] } });
    check('broken file gets 400', refused.status === 400, 'HTTP ' + refused.status + ' ' + JSON.stringify(refused.body));
    check('broken file bytes unchanged', fs.readFileSync(PROFILE, 'utf8') === broken);

    section('validation caps');
    fs.writeFileSync(PROFILE, 'window.PERSONAL_PROFILE = { name: "Seed" };\nwindow.PERSONAL_CONTACTS = [];\nwindow.PERSONAL_TARGETS = [];\n');
    const blank = await post({ profile: { name: '  ', projects: [] } });
    check('blank name rejected', blank.status === 400, 'HTTP ' + blank.status);
    const longField = await post({ profile: { name: 'Ok Name', coreSkills: 'x'.repeat(501), projects: [] } });
    check('overlong string field rejected', longField.status === 400, 'HTTP ' + longField.status);
    const many = await post({ profile: { name: 'Ok Name',
      projects: Array.from({ length: 11 }, (_, i) => ({ name: 'P' + i, highlights: 'h' })) } });
    check('more than 10 projects rejected', many.status === 400, 'HTTP ' + many.status);
    const huge = await post({ profile: { name: 'Ok Name', coreSkills: 'y'.repeat(101 * 1024), projects: [] } });
    check('payload over 100 KB rejected', huge.status === 400, 'HTTP ' + huge.status);

    section('project bullets');
    const withBullets = await post({ profile: { name: 'Ok Name', projects: [
      { name: 'Bullet App', bullets: ['100 users', '99.9% uptime'] }
    ]}});
    check('bullets payload accepted', withBullets.status === 200, 'HTTP ' + withBullets.status);
    const w3 = readProfileFile();
    check('bullets stored and highlights derived',
      w3.PERSONAL_PROFILE.projects.length === 1 &&
      JSON.stringify(w3.PERSONAL_PROFILE.projects[0].bullets) === JSON.stringify(['100 users', '99.9% uptime']) &&
      w3.PERSONAL_PROFILE.projects[0].highlights === '100 users, 99.9% uptime',
      JSON.stringify(w3.PERSONAL_PROFILE.projects[0]));
    const noBullets = await post({ profile: { name: 'Ok Name', projects: [
      { name: 'Empty App', bullets: ['', '   '] }
    ]}});
    check('named project with only empty bullets rejected', noBullets.status === 400, 'HTTP ' + noBullets.status);
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('profile-test');
  }
}, 900);
