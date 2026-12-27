// Exercises the server trust boundary: cross-origin callers and the static
// file allowlist. Spawns a throwaway copy of server.js in a temp directory,
// so the project's real state file is never touched.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, check, section, finish } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-security-'));
let src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
src = src.replace('const PORT = 3001;', 'const PORT = 3098;');
if (!/const PORT = 3098/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);
fs.mkdirSync(path.join(dir, 'js'), { recursive: true });
fs.mkdirSync(path.join(dir, '.git'), { recursive: true });
fs.writeFileSync(path.join(dir, 'index.html'), '<h1>CRM</h1>');
fs.writeFileSync(path.join(dir, 'js', 'app.js'), 'var app = 1;');
fs.writeFileSync(path.join(dir, 'js', 'personal-data.backup.js'), 'secret-profile');
fs.mkdirSync(path.join(dir, 'icons'), { recursive: true });
fs.writeFileSync(path.join(dir, 'icons', 'icon-128.png'), 'png-bytes');
fs.writeFileSync(path.join(dir, 'manifest.webmanifest'), '{}');
fs.writeFileSync(path.join(dir, 'sw.js'), '// service worker');
fs.writeFileSync(path.join(dir, 'favicon.svg'), '<svg></svg>');
fs.writeFileSync(path.join(dir, '.git', 'config'), 'git-secret');
const seed = { contacts: [{ id: 1, name: 'Seed Person', role: 'DevOps', company: 'Acme', history: [] }], targets: [], revision: 0 };
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify(seed, null, 2));

const BASE = 'http://localhost:3098';
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'NETWORKING-STATE.json'), 'utf8'));
const child = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore' });

setTimeout(async () => {
  try {
    section('static allowlist: dashboard files served, everything else refused');
    const idx = await fetch(BASE + '/');
    check('index served', idx.status === 200);
    const js = await fetch(BASE + '/js/app.js');
    check('dashboard js served', js.status === 200);
    const st = await fetch(BASE + '/NETWORKING-STATE.json');
    check('state file not served as static', st.status === 404 || st.status === 403, 'HTTP ' + st.status);
    const git = await fetch(BASE + '/.git/config');
    check('.git not served', git.status === 404 || git.status === 403, 'HTTP ' + git.status);
    const bak = await fetch(BASE + '/js/personal-data.backup.js');
    check('backup js not served', bak.status === 404 || bak.status === 403, 'HTTP ' + bak.status);

    section('cross-origin: foreign origins cannot read or write');
    const evilRead = await fetch(BASE + '/api/state', { headers: { Origin: 'https://evil.example' } });
    check('foreign-origin read refused', evilRead.status === 403, 'HTTP ' + evilRead.status);
    check('no wildcard CORS header', evilRead.headers.get('access-control-allow-origin') !== '*');

    const evilPut = await fetch(BASE + '/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
      body: JSON.stringify({ contacts: [], targets: [], revision: 0 })
    });
    check('foreign-origin write refused', evilPut.status === 403, 'HTTP ' + evilPut.status);
    check('state unchanged after foreign write', state().contacts.length === 1 && state().contacts[0].name === 'Seed Person');

    section('trusted callers still work');
    const extPut = await fetch(BASE + '/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Origin: 'moz-extension://abc-123' },
      body: JSON.stringify({ contacts: seed.contacts, targets: [], revision: 0 })
    });
    check('extension-origin write accepted', extPut.status === 200, 'HTTP ' + extPut.status);
    const dashGet = await fetch(BASE + '/api/state', { headers: { Origin: 'http://localhost:3001' } });
    check('dashboard-origin read accepted', dashGet.status === 200, 'HTTP ' + dashGet.status);
    check('extension origin is reflected, not wildcard',
      extPut.headers.get('access-control-allow-origin') === 'moz-extension://abc-123',
      'ACAO=' + extPut.headers.get('access-control-allow-origin'));

    section('web app shell assets and SPA fallback');
    for (const p of ['/manifest.webmanifest', '/sw.js', '/favicon.svg', '/icons/icon-128.png']) {
      const r = await fetch(BASE + p);
      check(p + ' served', r.status === 200, 'HTTP ' + r.status);
    }
    const route = await fetch(BASE + '/some/deep/route');
    const routeBody = await route.text();
    check('unknown route falls back to index.html', route.status === 200 && routeBody.indexOf('<h1>CRM</h1>') !== -1,
      'HTTP ' + route.status);
    const missing = await fetch(BASE + '/js/nope.js');
    check('missing asset file still 404s (no fallback for files)', missing.status === 404, 'HTTP ' + missing.status);
    const jsCache = await fetch(BASE + '/js/app.js');
    check('app js is revalidated, not long-cached',
      (jsCache.headers.get('cache-control') || '').indexOf('no-cache') !== -1,
      'Cache-Control=' + jsCache.headers.get('cache-control'));
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('security-test');
  }
}, 900);
