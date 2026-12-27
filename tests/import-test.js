// Import merge helpers in js/crm-icons.js: dedupe by name/URL, assign fresh
// ids, skip blank names, normalize invalid status, merge targets by company.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { ROOT, check, section, finish } = require('./helpers');

const ctx = {
  console, Promise, Date, JSON, Math,
  React: { createElement: () => ({}) }
};
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', 'crm-icons.js'), 'utf8'), ctx);

section('mergeImportedContacts');
check('helpers exist', typeof ctx.mergeImportedContacts === 'function' &&
  typeof ctx.mergeImportedTargets === 'function');

if (typeof ctx.mergeImportedContacts === 'function') {
  const existing = [
    { id: 5, name: 'Existing Person', role: 'SRE', company: 'Acme', status: 'messaged', history: [] }
  ];
  const incoming = [
    { id: 5, name: 'Existing Person', role: 'SRE', company: 'Acme' },
    { name: 'New Person', role: 'DevOps', company: 'Stripe', status: 'replied', history: [] },
    { name: '', role: 'DevOps' },
    { name: 'URL Twin', linkedinUrl: 'https://www.linkedin.com/in/exist', status: 'bogus' },
    { name: 'Url Exact', linkedinUrl: 'HTTPS://WWW.LINKEDIN.COM/IN/EXIST' }
  ];
  const withUrl = existing.concat([{ id: 6, name: 'Exist', linkedinUrl: 'https://www.linkedin.com/in/exist', history: [] }]);
  const r = ctx.mergeImportedContacts(withUrl, incoming);
  check('adds only genuinely new contacts', r.added === 1, 'added=' + r.added);
  const added = r.contacts.find(c => c.name === 'New Person');
  check('new contact gets a fresh id above existing max', !!added && added.id === 7,
    added ? 'id=' + added.id : 'missing');
  check('valid status preserved', !!added && added.status === 'replied');
  check('existing contacts untouched', r.contacts.length === 3 &&
    r.contacts.some(c => c.name === 'Existing Person' && c.id === 5));

  const r2 = ctx.mergeImportedContacts([], [{ name: 'Bad Status', status: 'bogus' }]);
  check('invalid status becomes not_contacted', r2.contacts[0].status === 'not_contacted');
  check('needsReview computed for missing role/company', r2.contacts[0].needsReview === true);
}

section('mergeImportedTargets');
if (typeof ctx.mergeImportedTargets === 'function') {
  const t = ctx.mergeImportedTargets(
    [{ company: 'Acme', tier: 1 }],
    [{ company: 'acme', tier: 2 }, { company: 'Stripe', tier: 1 }, { company: '  ' }]
  );
  check('targets deduped by company, blanks skipped', t.length === 2 &&
    t[0].company === 'Acme' && t[1].company === 'Stripe',
    JSON.stringify(t.map(x => x.company)));
}

finish('import-test');
