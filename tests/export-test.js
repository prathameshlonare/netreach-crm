// The in-app backup download: downloadStateBackup() in js/crm-icons.js must
// serialize contacts+targets into a dated JSON file download.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, check, section, finish } = require('./helpers');

let blobParts = null;
let clicked = null;
const ctx = {
  console, Promise, Date, JSON, Math,
  React: { createElement: () => ({}) },
  Blob: class { constructor(parts) { blobParts = parts; } },
  URL: { createObjectURL: () => 'blob:fake', revokeObjectURL: () => {} },
  document: {
    createElement: () => ({
      click: function () { clicked = this; },
      remove: function () {}
    }),
    body: { appendChild: function () {} }
  }
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'crm-icons.js'), 'utf8'), ctx);

section('backup download');
check('downloadStateBackup exists', typeof ctx.downloadStateBackup === 'function');

let threw = null;
try {
  if (typeof ctx.downloadStateBackup === 'function') {
    ctx.downloadStateBackup(
      [{ id: 1, name: 'Export Person' }],
      [{ company: 'Acme' }]
    );
  }
} catch (e) { threw = e; }
check('runs without throwing', !threw, threw ? threw.message : '');

let parsed = null;
try { parsed = JSON.parse(blobParts.join('')); } catch (e) {}
check('blob carries contacts and targets',
  !!parsed && parsed.contacts.length === 1 && parsed.contacts[0].name === 'Export Person' && parsed.targets[0].company === 'Acme',
  parsed ? JSON.stringify(Object.keys(parsed)) : 'no blob');
check('filename is a dated backup json',
  !!clicked && /^networking-crm-backup-\d{4}-\d{2}-\d{2}\.json$/.test(clicked.download || ''),
  clicked ? 'download=' + clicked.download : 'no click recorded');

finish('export-test');
