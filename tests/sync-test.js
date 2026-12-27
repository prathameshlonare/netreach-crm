// Exercises the dashboard disk sync in js/crm-icons.js under a vm sandbox:
// rapid edits must collapse into one ordered PUT, a later edit during an
// in-flight PUT must wait its turn, and a failed PUT must surface an event.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, check, section, finish } = require('./helpers');

const store = new Map();
const localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v))
};
const events = [];
const calls = [];
const order = [];
let mode = 'ok';

const ctx = {
  console,
  setTimeout, clearTimeout, Promise, Date, JSON, Math,
  React: { createElement: () => ({}) },
  localStorage,
  fetch: (url, opts) => {
    const body = JSON.parse(opts.body);
    const name = body.contacts[0].name;
    calls.push(body);
    order.push('start:' + name);
    if (mode === 'fail') return Promise.reject(new Error('server down'));
    return new Promise(resolve => setTimeout(() => {
      order.push('end:' + name);
      resolve({ ok: true, json: async () => ({ ok: true, revision: (body.revision || 0) + 1 }) });
    }, 80));
  }
};
ctx.window = {
  location: { hostname: 'localhost' },
  dispatchEvent: e => { events.push(e); return true; }
};
ctx.CustomEvent = class { constructor(type) { this.type = type; } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'crm-icons.js'), 'utf8'), ctx);

const setContacts = name => ctx.ss('contacts', [{ id: 1, name }]);
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  try {
    section('debounce: rapid edits collapse into one PUT with the latest data');
    ctx._diskLoaded = true;
    setContacts('A');
    setContacts('B');
    await wait(600);
    check('one PUT fired', calls.length === 1, 'calls=' + calls.length);
    check('PUT carries the latest edit', calls.length && calls[0].contacts[0].name === 'B',
      calls.length ? 'name=' + calls[0].contacts[0].name : 'no calls');

    section('ordering: an edit during an in-flight PUT waits its turn');
    const before = order.length;
    setContacts('C');
    await wait(400); // debounce fires, PUT C now in flight (80 ms stub delay)
    setContacts('D');
    await wait(800);
    const tail = order.slice(before).join(' ');
    check('PUTs never overlap', tail === 'start:C end:C start:D end:D', tail);
    check('last PUT on disk is the newest edit', calls[calls.length - 1].contacts[0].name === 'D',
      'last=' + calls[calls.length - 1].contacts[0].name);

    section('failure: a rejected PUT surfaces an event instead of silence');
    mode = 'fail';
    const evBefore = events.length;
    setContacts('E');
    await wait(600);
    const ev = events.slice(evBefore).find(e => e.type === 'crm-disk-sync-error');
    check('error event dispatched', !!ev, 'events=' + events.slice(evBefore).map(e => e.type).join(','));
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    finish('sync-test');
  }
})();
