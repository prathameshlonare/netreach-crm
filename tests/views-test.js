// Renders ContactsDirectoryView against the real state file (read-only) and
// checks the needs-review queue: predicate, count, and the rendered control.
const fs = require('fs');
const path = require('path');
const { ROOT, check, section, finish, loadChain, walkTree } = require('./helpers');

const state = JSON.parse(fs.readFileSync(path.join(ROOT, 'NETWORKING-STATE.json'), 'utf8'));

let api;
try {
  api = loadChain(['js/crm-data.js', 'js/crm-icons.js', 'js/crm-views.js'],
    '{ ContactsDirectoryView, PipelineBoardView, isReviewNeeded }');
} catch (e) {
  check('crm-views.js loads in the sandbox', false, e.message);
  finish('views-test');
}

section('isReviewNeeded()');
check('is a function', typeof api.isReviewNeeded === 'function');
const flagged = state.contacts.filter(api.isReviewNeeded);
check('flags ' + flagged.length + ' of the real contacts', flagged.length === 49,
  'flagged=' + flagged.length);
check('silent on a clean contact',
  api.isReviewNeeded({ role: 'SRE', company: 'Infosys', needsReview: false }) === false);
check('fires on missing company', api.isReviewNeeded({ role: 'SRE', company: '' }) === true);
check('fires on Unverified role', api.isReviewNeeded({ role: 'Unverified', company: 'TCS' }) === true);
check('fires on the server flag even when data looks complete',
  api.isReviewNeeded({ role: 'SRE', company: 'Infosys', needsReview: true }) === true);
check('never throws on a malformed record',
  api.isReviewNeeded(null) === false && api.isReviewNeeded(undefined) === false);

section('ContactsDirectoryView renders');
let out = null, err = null;
try {
  out = api.ContactsDirectoryView({
    contacts: state.contacts,
    targets: state.targets || [],
    showToast: function () {},
    onOpenDossier: function () {},
    onAddNew: function () {},
    onBulkStatus: function () {},
    setContacts: function () {}
  });
} catch (e) { err = e; }

check('renders without throwing', !err, err ? err.message : '');
check('returns a node', !!out && typeof out === 'object', out ? out.type : '');

const tree = walkTree(out);
check('built a tree', tree.nodes.length > 100, tree.nodes.length + ' nodes');

const label = tree.strings.find(s => s.indexOf('Needs review') === 0);
check('"Needs review (N)" checkbox is rendered', !!label, label);
check('count matches the predicate', !!label && label === 'Needs review (' + flagged.length + ')', label);

section('PipelineBoardView marks incomplete cards');
let board = null, boardErr = null;
try {
  board = api.PipelineBoardView({
    contacts: [
      // Missing company: the audit's case for a visible marker.
      { id: 1, name: 'No Company Person', role: 'SRE', company: '', tier: 3,
        status: 'not_contacted', tierLabel: 'T3 · Needs Check' },
      // Complete record: must not be marked.
      { id: 2, name: 'Clean Person', role: 'SRE', company: 'Infosys', tier: 3,
        status: 'not_contacted', tierLabel: 'T3 · Needs Check' }
    ],
    setContacts: function () {},
    targets: [],
    onOpenDraft: function () {},
    onOpenDossier: function () {},
    showToast: function () {}
  });
} catch (e) { boardErr = e; }

check('PipelineBoardView renders without throwing', !boardErr, boardErr ? boardErr.message : '');
const boardTree = walkTree(board);
const marks = boardTree.strings.filter(s => s === 'Needs review');
check('incomplete card is marked', marks.length === 1, 'marks=' + marks.length);
check('complete card is not marked', marks.length === 1);

finish('views-test');
