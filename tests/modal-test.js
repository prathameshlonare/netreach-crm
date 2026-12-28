// Renders OutreachDraftModal against the real template table to prove the
// three send-time guards fire, and stay quiet on a clean contact.
const fs = require('fs');
const path = require('path');
const { ROOT, check, section, finish, loadChain, walkTree } = require('./helpers');

const state = { targets: [] };

let api;
try {
  api = loadChain(['js/crm-data.js', 'js/crm-icons.js', 'js/crm-modals.js'],
    '{ OutreachDraftModal, ProfileFormModal, window, draftWordCount: (typeof draftWordCount !== "undefined" ? draftWordCount : null), draftOverTarget: (typeof draftOverTarget !== "undefined" ? draftOverTarget : null) }');
} catch (e) {
  check('crm-modals.js loads in the sandbox', false, e.message);
  finish('modal-test');
}

let tree = { nodes: [], strings: [] };
function render(contact, tpl) {
  const out = api.OutreachDraftModal({
    contact: contact,
    defaultTemplateId: tpl,
    targets: state.targets || [],
    onClose: function () {},
    onMarkMessaged: function () {},
    showToast: function () {}
  });
  tree = walkTree(out);
  return out;
}
const hasText = s => tree.strings.some(x => x.indexOf(s) !== -1);
const blob = () => tree.strings.join(' \n ').toLowerCase();
const badge = () => tree.nodes.find(n =>
  typeof n.type === 'string' && n.type.toLowerCase() === 'button' &&
  n.children.some(c => typeof c === 'string' && c.indexOf('Verify Role on LinkedIn') !== -1));

section('clean contact: guards stay quiet');
render({ name: 'Rohini Asutkar', role: 'Technical Recruiter', company: 'Infosys',
  tier: 1, trust: 'confirmed', isVerified: false, status: 'not_contacted' }, 'job_inquiry_hr');
check('no role warning', !hasText('Role not verified.'));
check('no company warning', !hasText('Company not set.'));
check('draft does not say "your company"', blob().indexOf('your company') === -1);
check('no verify badge when trust is confirmed', !badge());
check('draft inserts the profile project highlight dynamically',
  hasText('Production-ready application'));
check('touch-1 draft carries no Resume:/Portfolio: link lines',
  blob().indexOf('resume:') === -1 && blob().indexOf('portfolio:') === -1 && blob().indexOf('http') === -1);

section('empty company + peer template');
render({ name: 'Om Bhagat', role: 'DevOps Engineer', company: '',
  tier: 3, trust: 'guessed', isVerified: false, status: 'not_contacted' }, 'job_inquiry_devops');
// The default peer template now handles a missing company gracefully
// ("in your field"), so per the guard design in crm-modals.js it must
// neither say "your company" nor warn. The warning still protects
// custom templates whose rendered text falls back to "your company".
check('draft reads fine without a company (no "your company")', blob().indexOf('your company') === -1);
check('no company warning when template handles it', !hasText('Company not set.'));
check('role warning NOT shown (the role is known)', !hasText('Role not verified.'));
check('verify badge present', !!badge());

section('Unverified role');
render({ name: 'Ghost Person', role: 'Unverified', company: 'Infosys',
  tier: 1, trust: 'guessed', isVerified: false, status: 'not_contacted' }, 'resume_review_senior');
check('role warning shown', hasText('Role not verified.'));
check('names the tier-based cause', hasText("chosen from the contact's tier"));
check('no company warning', !hasText('Company not set.'));
check('verify badge present', !!badge());

section('verify badge is clickable');
render({ name: 'Ghost Person', role: 'Unverified', company: '', tier: 3,
  trust: 'guessed', isVerified: false, status: 'not_contacted',
  linkedinUrl: 'https://www.linkedin.com/in/ghost-person' }, 'job_inquiry_hr');
const b = badge();
check('badge is a <button>, not a <span>', !!b && String(b.type).toLowerCase() === 'button',
  b ? 'type=' + b.type : 'not found');
check('badge has an onClick handler', !!b && typeof b.props.onClick === 'function');
check('badge has an accessible title', !!b && typeof b.props.title === 'string' && b.props.title.length > 10,
  b ? JSON.stringify(b.props.title) : '');

let opened = null;
api.window.open = function (u) { opened = u; };
if (b) b.props.onClick({ stopPropagation: function () {} });
check('clicking opens LinkedIn in a new tab', opened === 'https://www.linkedin.com/in/ghost-person',
  'opened=' + opened);

// Stateful miniature React hook runner for ContactDossierModal & StatusNoteModal
function mountStateful(renderFn) {
  const files = ['js/crm-data.js', 'js/crm-icons.js', 'js/crm-modals.js'].map(
    f => fs.readFileSync(path.join(ROOT, f), 'utf8')
  ).join('\n');

  const harness = `
    var _hooks = [], _cursor = 0, _effects = [], _cleanups = [], _listeners = {};
    var React = {
      createElement: function (type, props) {
        return { type: type, props: props || {}, children: [].slice.call(arguments, 2) };
      },
      Fragment: 'Fragment',
      useState: function (init) {
        var i = _cursor++;
        if (!(i in _hooks)) _hooks[i] = typeof init === 'function' ? init() : init;
        return [_hooks[i], function (v) {
          _hooks[i] = typeof v === 'function' ? v(_hooks[i]) : v;
        }];
      },
      useEffect: function (fn) { _effects.push(fn); },
      useMemo: function (fn) { return fn(); },
      useRef: function (v) {
        var i = _cursor++;
        if (!(i in _hooks)) _hooks[i] = { current: v };
        return _hooks[i];
      }
    };
    function ls(k, d) { return d; }
    function ss(k, v) {}
    var localStorage = { getItem: function () { return null; }, setItem: function () {} };
    var navigator = { clipboard: { writeText: function () { return { then: function () {} }; } } };
    var window = {
      open: function () {},
      addEventListener: function (ev, fn, cap) {
        if (!_listeners[ev]) _listeners[ev] = [];
        _listeners[ev].push({ fn: fn, cap: !!cap });
      },
      removeEventListener: function (ev, fn, cap) {
        if (!_listeners[ev]) return;
        _listeners[ev] = _listeners[ev].filter(function (x) { return !(x.fn === fn && x.cap === !!cap); });
      }
    };
  `;

  const scoped = new Function(harness + files + '\n;return { ContactDossierModal: ContactDossierModal, StatusNoteModal: StatusNoteModal, _reset: function () { _cursor = 0; _effects.length = 0; }, _runEffects: function () { _cleanups.forEach(function (c) { if (typeof c === "function") c(); }); _cleanups = []; _effects.forEach(function (f) { _cleanups.push(f()); }); }, _emit: function (ev, e) { (_listeners[ev] || []).slice().forEach(function (x) { x.fn(e); }); } };')();

  function rerender() {
    scoped._reset();
    const treeOut = renderFn(scoped);
    scoped._runEffects();
    return walkTree(treeOut);
  }

  return { scoped: scoped, rerender: rerender };
}

section('ContactDossierModal: last-activity-only hover edit/delete + Option A + shortcuts');
let savedCalls = [];
let closedCount = 0;
const sampleContact = {
  id: 901,
  name: 'Alex Test',
  role: 'SRE',
  company: 'Acme',
  tier: 2,
  status: 'replied',
  history: [
    { id: 1, date: '2026-12-01', action: 'messaged', note: 'Initial DM' },
    { id: 2, date: '2026-12-04', action: 'replied', note: 'Typo reply note' }
  ]
};
const m1 = mountStateful(s => s.ContactDossierModal({
  contact: savedCalls.length ? savedCalls[savedCalls.length - 1].updated : sampleContact,
  targets: [],
  onClose: function () { closedCount++; },
  onSave: function (updated, keepOpen) { savedCalls.push({ updated: updated, keepOpen: !!keepOpen }); },
  onOpenDraft: function () {}
}));

let t1 = m1.rerender();
const editDetailsBtn = t1.nodes.find(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Edit contact details');
check('dossier opens read-only (no name input)', !t1.nodes.some(n => n.type === 'input' && n.props && n.props.name === 'fullName'));
check('Edit button present in read mode', !!editDetailsBtn);
if (editDetailsBtn) { editDetailsBtn.props.onClick(); t1 = m1.rerender(); }
check('Edit reveals the form fields', t1.nodes.some(n => n.type === 'input' && n.props && n.props.name === 'fullName'));
// Press 'L' shortcut to jump to Activity Timeline
m1.scoped._emit('keydown', { key: 'l', ctrlKey: false, metaKey: false, altKey: false, target: { tagName: 'DIV' }, preventDefault: function () {} });
t1 = m1.rerender();
check('L shortcut opens Activity Timeline tab', t1.strings.some(x => x.indexOf('Log New Interaction') !== -1));

const editBtns = t1.nodes.filter(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Edit last activity');
const delBtns = t1.nodes.filter(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Delete last activity');
check('only 1 Edit button (last activity only)', editBtns.length === 1, 'count=' + editBtns.length);
check('only 1 Delete button (last activity only)', delBtns.length === 1, 'count=' + delBtns.length);

const actionGroup = t1.nodes.find(n => n.type === 'div' && n.props && typeof n.props.className === 'string' && n.props.className.indexOf('sm:group-hover:opacity-100') !== -1);
check('edit/delete actions hidden until hover/focus on desktop', !!actionGroup);

// Click Edit on last activity
editBtns[0].props.onClick();
t1 = m1.rerender();
const editNoteInput = t1.nodes.find(n => n.type === 'input' && n.props && n.props.placeholder === 'Update note...');
check('inline edit input opens with existing note', !!editNoteInput && editNoteInput.props.value === 'Typo reply note');

// Press Esc while editing -> cancels inline edit without closing modal
let stopped = false;
m1.scoped._emit('keydown', {
  key: 'Escape',
  preventDefault: function () {},
  stopPropagation: function () { stopped = true; },
  stopImmediatePropagation: function () {}
});
t1 = m1.rerender();
check('Esc stops propagation and cancels inline edit', stopped && !t1.nodes.some(n => n.type === 'input' && n.props && n.props.placeholder === 'Update note...'));
check('dossier modal stays open after Esc cancels inline edit', closedCount === 0);

// Re-open Edit, change note & action, save via Ctrl+Enter
t1.nodes.find(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Edit last activity').props.onClick();
t1 = m1.rerender();
t1.nodes.find(n => n.type === 'input' && n.props && n.props.placeholder === 'Update note...').props.onChange({ target: { value: 'Corrected reply note' } });
t1 = m1.rerender();
const editForm = t1.nodes.find(n => n.type === 'form' && n.props && typeof n.props.className === 'string' && n.props.className.indexOf('border-brand-500/60') !== -1);
editForm.props.onKeyDown({ ctrlKey: true, metaKey: false, key: 'Enter', preventDefault: function () {} });
t1 = m1.rerender();
check('Ctrl+Enter saves edited log and keeps dossier open', savedCalls.length === 1 && savedCalls[0].keepOpen === true);
check('edited note persisted on last entry only', savedCalls[0].updated.history[1].note === 'Corrected reply note' && savedCalls[0].updated.history[0].note === 'Initial DM');
check('Option A keeps contact.status untouched on edit', savedCalls[0].updated.status === 'replied');

// Delete last activity via 2-step inline confirm
t1.nodes.find(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Delete last activity').props.onClick();
t1 = m1.rerender();
const confirmBtn = t1.nodes.find(n => n.type === 'button' && n.children && n.children.indexOf('Delete?') !== -1);
check('Trash click reveals Delete? confirm pill', !!confirmBtn);
confirmBtn.props.onClick();
t1 = m1.rerender();
check('confirming Delete removes last entry and keeps dossier open', savedCalls.length === 2 && savedCalls[1].keepOpen === true && savedCalls[1].updated.history.length === 1);
check('Option A keeps contact.status untouched on delete', savedCalls[1].updated.status === 'replied');

// Log new activity via Ctrl+Enter
const logNoteInp = t1.nodes.find(n => n.type === 'input' && n.props && n.props.placeholder === 'What was discussed / sent?');
logNoteInp.props.onChange({ target: { value: 'Sent follow-up via shortcut' } });
t1 = m1.rerender();
const logForm = t1.nodes.find(n => n.type === 'form' && n.props && typeof n.props.onKeyDown === 'function');
logForm.props.onKeyDown({ ctrlKey: true, metaKey: false, key: 'Enter', preventDefault: function () {} });
t1 = m1.rerender();
check('Ctrl+Enter logs new activity and keeps dossier open', savedCalls.length === 3 && savedCalls[2].keepOpen === true && savedCalls[2].updated.history.length === 2 && savedCalls[2].updated.history[1].note === 'Sent follow-up via shortcut');

section('StatusNoteModal: Ctrl+Enter submit + Esc cancel');
let statusConfirmed = null;
let statusCancelled = 0;
const m2 = mountStateful(s => s.StatusNoteModal({
  contact: sampleContact,
  newStatus: 'replied',
  onConfirm: function (txt) { statusConfirmed = txt; },
  onCancel: function () { statusCancelled++; }
}));
let t2 = m2.rerender();
const ta = t2.nodes.find(n => n.type === 'textarea');
ta.props.onChange({ target: { value: 'They asked for resume' } });
t2 = m2.rerender();
const snForm = t2.nodes.find(n => n.type === 'form');
snForm.props.onKeyDown({ ctrlKey: true, metaKey: false, key: 'Enter', preventDefault: function () {} });
check('Ctrl+Enter submits StatusNoteModal with note text', statusConfirmed === 'They asked for resume');
const snDialog = t2.nodes.find(n => n.type === 'dialog');
snDialog.props.onCancel({ preventDefault: function () {} });
t2 = m2.rerender();
check('Esc on a dirty note asks before discarding', statusCancelled === 0);
const discardNoteBtn = t2.nodes.find(n => n.type === 'button' && n.children && n.children.indexOf('Discard note') !== -1);
discardNoteBtn.props.onClick();
check('Discard note confirms StatusNoteModal cancel', statusCancelled === 1);

section('ContactDossierModal: Quick Snooze keepOpen, Draft saves edits, Delete Contact');
let e2eSaved = [];
let e2eDrafted = null;
let e2eDeleted = null;
const m3 = mountStateful(s => s.ContactDossierModal({
  contact: e2eSaved.length ? e2eSaved[e2eSaved.length - 1].updated : {
    id: 902, name: 'Priya DevOps', role: 'DevOps', company: '', tier: 2, status: 'messaged', history: []
  },
  targets: [],
  onClose: function () {},
  onSave: function (updated, keepOpen) { e2eSaved.push({ updated: updated, keepOpen: !!keepOpen }); },
  onDelete: function (c) { e2eDeleted = c; },
  onOpenDraft: function (c) { e2eDrafted = c; }
}));
let t3 = m3.rerender();
const editBtn3 = t3.nodes.find(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Edit contact details');
if (editBtn3) { editBtn3.props.onClick(); t3 = m3.rerender(); }
// Quick Snooze "In 3 Days" keeps modal open
const snooze3 = t3.nodes.find(n => n.type === 'button' && n.children && n.children.indexOf('In 3 Days') !== -1);
snooze3.props.onClick();
t3 = m3.rerender();
check('Quick Snooze calls onSave with keepOpen=true', e2eSaved.length === 1 && e2eSaved[0].keepOpen === true && !!e2eSaved[0].updated.followUpDate);

// Edit company field, then click Generate Outreach Draft directly -> saves & passes edited company
const coInp = t3.nodes.find(n => n.type === 'input' && n.props && n.props.name === 'organization');
coInp.props.onChange({ target: { value: 'Stripe' } });
t3 = m3.rerender();
const draftBtn = t3.nodes.find(n => n.type === 'button' && n.children && n.children.indexOf('Generate Outreach Draft') !== -1);
draftBtn.props.onClick();
check('Generate Outreach Draft saves edits and passes edited contact', e2eSaved.length === 2 && e2eSaved[1].updated.company === 'Stripe' && e2eDrafted && e2eDrafted.company === 'Stripe');

// Delete button present in dossier footer for existing contact
const delContactBtn = t3.nodes.find(n => n.type === 'button' && n.children && n.children.indexOf('Delete') !== -1);
check('Delete button shown in dossier footer for saved contact', !!delContactBtn);

section('Batch B: template pills wrap, long drafts warn on word count');
render({ name: 'Rohini Asutkar', role: 'Technical Recruiter', company: 'Infosys',
  tier: 1, trust: 'confirmed', isVerified: false, status: 'not_contacted' }, 'job_inquiry_devops');
const tplContainer = tree.nodes.find(n => n.type === 'div' && typeof n.props.className === 'string' &&
  (n.props.className.indexOf('overflow-x-auto') !== -1 ||
   (n.props.className.indexOf('flex-wrap') !== -1 && (n.children || []).length >= 5)));
check('template selector has overflow-x-auto fallback',
  !!tplContainer && tplContainer.props.className.indexOf('flex-wrap') !== -1 &&
  (tplContainer.props.className.indexOf('overflow-x-auto') !== -1 || tplContainer.props.className.indexOf('white-space: nowrap') !== -1),
  tplContainer ? 'class=' + tplContainer.props.className : 'container not found');
check('draftWordCount counts words', typeof api.draftWordCount === 'function' &&
  api.draftWordCount('one two  three') === 3 && api.draftWordCount('') === 0);
check('draftOverTarget flags text over 65 words', typeof api.draftOverTarget === 'function' &&
  api.draftOverTarget('this is a test with many words in it to see if it exceeds the sixty five word limit') === true &&
  api.draftOverTarget(Array(40).fill('word').join(' ')) === false);
const wordsNode = tree.nodes.find(n => (n.children || []).some(c => typeof c === 'string' && /\d+ words/.test(c)));
check('word count span renders the count', !!wordsNode,
  wordsNode ? 'count node=' + JSON.stringify(wordsNode.children) : 'words node not found');

section('ContactDossierModal: status change in the form logs a history entry');
let statusSaved = [];
const m4 = mountStateful(s => s.ContactDossierModal({
  contact: statusSaved.length ? statusSaved[statusSaved.length - 1] : {
    id: 903, name: 'Status Person', role: 'SRE', company: 'Acme', tier: 3, status: 'not_contacted', history: []
  },
  targets: [],
  onClose: function () {},
  onSave: function (updated) { statusSaved.push(updated); },
  onOpenDraft: function () {}
}));
let t4 = m4.rerender();
const editBtn4 = t4.nodes.find(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Edit contact details');
if (editBtn4) { editBtn4.props.onClick(); t4 = m4.rerender(); }
const statusSel = t4.nodes.find(n => n.type === 'select' && n.props && n.props.name === 'status');
check('status select present in edit mode', !!statusSel);
if (statusSel) { statusSel.props.onChange({ target: { value: 'messaged' } }); t4 = m4.rerender(); }
const detailsForm = t4.nodes.find(n => n.type === 'form' && n.props && typeof n.props.onSubmit === 'function');
check('details form present', !!detailsForm);
if (detailsForm) detailsForm.props.onSubmit({ preventDefault: function () {} });
check('status change appends a messaged history entry',
  statusSaved.length === 1 && statusSaved[0].history.length === 1 &&
  statusSaved[0].history[0].action === 'messaged' && statusSaved[0].status === 'messaged',
  statusSaved.length ? JSON.stringify(statusSaved[0].history) : 'nothing saved');

section('ProfileFormModal renders profile + project rows');
const pfOut = api.ProfileFormModal({ onClose: function () {}, showToast: function () {} });
const pfTree = walkTree(pfOut);
const pfHas = s => pfTree.strings.some(x => x.indexOf(s) !== -1);
check('form title renders', pfHas('Your Profile'));
check('save button renders', pfHas('Save Profile'));
check('project row seeded from PROFILE.projects', pfHas('Portfolio Project'));
check('bullet inputs seeded from project bullets', pfHas('Production-ready application'));
check('add bullet and add project controls render', pfHas('+ Add bullet') && pfHas('+ Add project'));

finish('modal-test');
