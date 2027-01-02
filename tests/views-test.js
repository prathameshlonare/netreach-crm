// Renders ContactsDirectoryView against synthetic contacts (never the real
// state file, so a fresh clone with no data runs this suite) and checks
// the needs-review queue: predicate, count, and the rendered control.
const { check, section, finish, loadChain, walkTree, read } = require('./helpers');

const synthContacts = Array.from({ length: 30 }, function (_, i) {
  if (i < 9) {
    return { id: i + 1, name: 'Review Person ' + (i + 1), role: i % 2 ? 'Unverified' : 'SRE',
      company: i % 2 ? 'Acme' : '', tier: 3, status: 'not_contacted', needsReview: true, history: [] };
  }
  return { id: i + 1, name: 'Clean Person ' + (i + 1), role: 'SRE', company: 'Acme',
    tier: 3, status: 'not_contacted', needsReview: false, history: [] };
});
const state = { contacts: synthContacts, targets: [] };

let api;
try {
  api = loadChain(['js/crm-data.js', 'js/crm-icons.js', 'js/crm-views.js'],
    '{ ContactsDirectoryView, PipelineBoardView, DashboardView, isReviewNeeded, getVisibleSelectedIds: (typeof getVisibleSelectedIds !== "undefined" ? getVisibleSelectedIds : null), countVisibleSelected: (typeof countVisibleSelected !== "undefined" ? countVisibleSelected : null), addTargetCompany: (typeof addTargetCompany !== "undefined" ? addTargetCompany : null), removeTargetCompany: (typeof removeTargetCompany !== "undefined" ? removeTargetCompany : null) }');
} catch (e) {
  check('crm-views.js loads in the sandbox', false, e.message);
  finish('views-test');
}

section('isReviewNeeded()');
check('is a function', typeof api.isReviewNeeded === 'function');
const flagged = state.contacts.filter(api.isReviewNeeded);
check('flags the synthetic incomplete contacts', flagged.length > 0,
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

check('Filters disclosure button is rendered', tree.strings.some(s => s.indexOf('Filters') === 0));
check('secondary filters stay collapsed by default', !tree.strings.some(s => s.indexOf('Needs review') === 0));
check('pagination shows first page range', tree.strings.some(s => s === 'Showing 1-25 of 30'));
check('page 1 of 2 label renders', tree.strings.some(s => s === 'Page 1 of 2'));
check('later page rows are not rendered on page 1', !tree.strings.some(s => s.indexOf('Review Person 9') !== -1));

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

section('Onboarding card (empty CRM teaches instead of showing zeros)');
function dashProps(contacts) {
  return {
    contacts: contacts, targets: [],
    onOpenDraft: function () {}, onOpenDossier: function () {},
    onEditProfile: function () {}, setTab: function () {}
  };
}
let dash0 = null, dashErr = null;
try { dash0 = api.DashboardView(dashProps([])); } catch (e) { dashErr = e; }
const dash0Tree = dash0 ? walkTree(dash0) : { strings: [] };
check('dashboard renders with zero contacts', !dashErr, dashErr ? dashErr.message : '');
check('card shows the Add your details step', dash0Tree.strings.some(s => s.indexOf('Add your details') !== -1));
check('card points at the CRM pill path', dash0Tree.strings.some(s => s.indexOf('CRM pill') !== -1));
check('no step ticked yet when empty', dash0Tree.strings.indexOf('✓') === -1 && dash0Tree.strings.indexOf('○') !== -1);

let dash1 = null;
try {
  dash1 = api.DashboardView(dashProps([
    { id: 1, name: 'Clean Person', role: 'SRE', company: 'Infosys', tier: 3,
      status: 'not_contacted', needsReview: false, history: [] }
  ]));
} catch (e) { dash1 = null; }
const dash1Tree = dash1 ? walkTree(dash1) : { strings: [] };
check('with contacts present the card collapses to a slim bar', dash1Tree.strings.indexOf('✓') === -1 &&
  !dash1Tree.strings.some(s => s.indexOf('Four steps') !== -1),
  'full card subtitle visible=' + dash1Tree.strings.some(s => s.indexOf('Four steps') !== -1));

section('Batch A: onboarding review action, pipeline card facts, landing tab');
let reviewed = false;
let dash2 = null;
try {
  dash2 = api.DashboardView({
    contacts: [{ id: 1, name: 'Review Me', role: 'Unverified', company: '', tier: 3,
      status: 'not_contacted', needsReview: true, history: [] }],
    targets: [], onOpenDraft: function () {}, onOpenDossier: function () {},
    onEditProfile: function () {}, setTab: function () {},
    onReviewNeedsReview: function () { reviewed = true; }
  });
} catch (e) { dash2 = null; }
const dash2Tree = dash2 ? walkTree(dash2) : { nodes: [], strings: [] };
const reviewBtn = dash2Tree.nodes.find(n => n.type === 'button' && n.children &&
  n.children.some(c => typeof c === 'string' && c.indexOf('Review') !== -1));
check('compact bar shows a Review button with the count',
  !!reviewBtn && reviewBtn.children.join(' ').indexOf('1') !== -1,
  reviewBtn ? JSON.stringify(reviewBtn.children) : 'no Review button');
if (reviewBtn) reviewBtn.props.onClick();
check('Review button opens the needs-review queue', reviewed === true);

let factsBoard = null;
try {
  factsBoard = api.PipelineBoardView({
    contacts: [{ id: 1, name: 'Facts Person', role: 'SRE', company: 'FactsCo', tier: 3,
      status: 'messaged', followUpDate: '2099-01-15', needsReview: false, history: [] }],
    setContacts: function () {}, targets: [], onOpenDraft: function () {},
    onOpenDossier: function () {}, showToast: function () {}
  });
} catch (e) { factsBoard = null; }
const factsTree = factsBoard ? walkTree(factsBoard) : { strings: [] };
check('pipeline card shows the company', factsTree.strings.some(s => s.indexOf('FactsCo') !== -1));
check('pipeline card shows the follow-up date', factsTree.strings.some(s => s.indexOf('2099-01-15') !== -1));
check('board has a sideways scroll cue', factsTree.strings.some(s => s.indexOf('scroll sideways') !== -1));

let appApi = null, appTree = null, appErr = null;
try {
  appApi = loadChain(['js/crm-data.js', 'js/crm-icons.js', 'js/crm-views.js', 'js/crm-flow.js', 'js/crm-modals.js', 'js/crm-app.js'],
    '{ App, DashboardView, PipelineBoardView }');
  appTree = walkTree(appApi.App());
} catch (e) { appErr = e; }
check('app renders without throwing', !appErr, appErr ? appErr.message : '');
check('app lands on Dashboard first',
  !!appTree && appTree.nodes.some(n => n.type === appApi.DashboardView) &&
  !appTree.nodes.some(n => n.type === appApi.PipelineBoardView));
check('sidebar has Export backup button',
  !!appTree && appTree.strings.some(s => s.indexOf('Export backup') !== -1));
check('sidebar has Import backup button',
  !!appTree && appTree.strings.some(s => s.indexOf('Import backup') !== -1));

section('Batch B: no Draft action on archived contacts, visible selection count');
check('countVisibleSelected counts only on-screen contacts',
  typeof api.countVisibleSelected === 'function' &&
  api.countVisibleSelected([1, 2, 99], [{ id: 1 }, { id: 2 }, { id: 3 }]) === 2);
check('countVisibleSelected is zero when every selected contact is filtered out',
  typeof api.countVisibleSelected === 'function' &&
  api.countVisibleSelected([99], [{ id: 1 }, { id: 2 }]) === 0);
check('getVisibleSelectedIds returns only visible IDs',
  typeof api.getVisibleSelectedIds === 'function' &&
  JSON.stringify(api.getVisibleSelectedIds([1, 2, 99], [{ id: 2 }, { id: 3 }])) === '[2]');

const closedContact = { id: 1, name: 'Closed Person', role: 'SRE', company: 'Acme', tier: 3,
  status: 'closed', needsReview: false, history: [] };
let closedBoard = null;
try {
  closedBoard = api.PipelineBoardView({
    contacts: [closedContact], setContacts: function () {}, targets: [],
    onOpenDraft: function () {}, onOpenDossier: function () {}, showToast: function () {}
  });
} catch (e) { closedBoard = null; }
check('pipeline card for a closed contact has no Draft button',
  !!closedBoard && !walkTree(closedBoard).strings.some(s => s === 'Draft'));

let closedDir = null;
try {
  closedDir = api.ContactsDirectoryView({
    contacts: [closedContact], targets: [], showToast: function () {},
    onOpenDossier: function () {}, onAddNew: function () {},
    onBulkStatus: function () {}, setContacts: function () {}
  });
} catch (e) { closedDir = null; }
check('directory row for a closed contact has no Draft button',
  !!closedDir && !walkTree(closedDir).nodes.some(n =>
    n.type === 'button' && (n.children || []).indexOf('Draft') !== -1));

let closedDash = null;
try {
  closedDash = api.DashboardView({
    contacts: [closedContact], targets: [{ company: 'Acme' }],
    onOpenDraft: function () {}, onOpenDossier: function () {},
    onEditProfile: function () {}, setTab: function () {}
  });
} catch (e) { closedDash = null; }
check('dashboard target card for a closed contact has no Draft button',
  !!closedDash && !walkTree(closedDash).strings.some(s => s === 'Draft'));

section('Empty states in Pipeline and Directory');
let pipe0 = null;
try {
  pipe0 = api.PipelineBoardView({
    contacts: [], setContacts: function () {}, targets: [],
    onOpenDraft: function () {}, onOpenDossier: function () {}, showToast: function () {}
  });
} catch (e) { pipe0 = null; }
check('pipeline explains the empty state',
  !!pipe0 && walkTree(pipe0).strings.some(s => s.indexOf('No contacts yet') !== -1));

let dir0 = null;
try {
  dir0 = api.ContactsDirectoryView({
    contacts: [], targets: [],
    onOpenDraft: function () {}, onOpenDossier: function () {}, onAddNew: function () {},
    onBulkStatus: function () {}, setContacts: function () {}, showToast: function () {}
  });
} catch (e) { dir0 = null; }
check('directory explains the empty state',
  !!dir0 && walkTree(dir0).strings.some(s => s.indexOf('No contacts yet') !== -1));

section('Web app shell: head assets, generic chrome, PWA files');
const indexHtml = read('index.html');
check('no Google Fonts CDN in index', indexHtml.indexOf('fonts.googleapis.com') === -1);
check('generic title without Cloud & DevOps', indexHtml.indexOf('<title>') !== -1 &&
  !/<title>[^<]*Cloud[^<]*<\/title>/.test(indexHtml) && indexHtml.indexOf('Cloud & DevOps') === -1);
check('favicon links present', indexHtml.indexOf('rel="icon"') !== -1);
check('theme-color meta present', indexHtml.indexOf('name="theme-color"') !== -1);
check('manifest linked', indexHtml.indexOf('manifest.webmanifest') !== -1);
check('noscript fallback present', indexHtml.indexOf('<noscript') !== -1);
check('service worker registered', indexHtml.indexOf('serviceWorker') !== -1);
check('rendered app has no Cloud & DevOps chrome text',
  !!appTree && !appTree.strings.some(s => s === 'Cloud & DevOps'));

let manifest = null;
try { manifest = JSON.parse(read('manifest.webmanifest')); } catch (e) {}
check('manifest parses with generic name', !!manifest && manifest.name === 'NetReach CRM' &&
  JSON.stringify(manifest).indexOf('DevOps') === -1, manifest ? manifest.name : 'unparseable');

let swSrc = '';
try { swSrc = read('sw.js'); } catch (e) {}
check('service worker has shell cache and fetch handler',
  swSrc.indexOf('netreach-shell') !== -1 && swSrc.indexOf("addEventListener('fetch'") !== -1);

let fontsCss = '';
try { fontsCss = read('vendor/fonts/fonts.css'); } catch (e) {}
check('fonts self-hosted via @font-face', fontsCss.indexOf('@font-face') !== -1 &&
  fontsCss.indexOf('Figtree') !== -1 && fontsCss.indexOf('JetBrains Mono') !== -1 &&
  fontsCss.indexOf('http://') === -1 && fontsCss.indexOf('https://') === -1);

section('Pacer: fresh-only gauge relabeled, today bumps/replies shown');
const pacerToday = new Date().toLocaleDateString('en-CA');
let pacerDash = null;
try {
  pacerDash = api.DashboardView(dashProps([
    { id: 1, name: 'Fresh Person', role: 'SRE', company: 'Acme', tier: 3, status: 'messaged',
      needsReview: false, history: [{ action: 'messaged', date: pacerToday, note: 'Sent: template' }] },
    { id: 2, name: 'Bump One', role: 'SRE', company: 'Acme', tier: 3, status: 'bump_sent',
      needsReview: false, history: [{ action: 'bump_sent', date: pacerToday, note: 'Sent follow-up bump (Touch 2)' }] },
    { id: 3, name: 'Bump Two', role: 'SRE', company: 'Acme', tier: 3, status: 'bump_sent',
      needsReview: false, history: [{ action: 'bump_sent', date: pacerToday, note: 'Sent follow-up bump (Touch 2)' }] },
    { id: 4, name: 'Reply Person', role: 'SRE', company: 'Acme', tier: 3, status: 'replied',
      needsReview: false, history: [{ action: 'replied', date: pacerToday, note: 'Replied today' }] }
  ]));
} catch (e) { pacerDash = null; }
const pacerTree = pacerDash ? walkTree(pacerDash) : { strings: [] };
check('pacer title says new outreach', pacerTree.strings.some(s => s.indexOf('New outreach') !== -1),
  pacerTree.strings.filter(s => s.indexOf('utreach') !== -1).join(' | '));
check('remaining text says new messages left',
  pacerTree.strings.some(s => s.indexOf('new messages left') !== -1));
check('today line shows follow-ups sent', pacerTree.strings.some(s => s.indexOf('follow-ups sent today') !== -1));
check('today line shows replies logged', pacerTree.strings.some(s => /(reply|replies) logged/.test(s)));

section('Target manager: helpers and inline editor');
check('addTargetCompany adds a trimmed new company',
  typeof api.addTargetCompany === 'function' &&
  api.addTargetCompany([{ company: 'Acme' }], '  Stripe ').added === true &&
  api.addTargetCompany([{ company: 'Acme' }], '  Stripe ').targets.length === 2);
check('addTargetCompany rejects blank and duplicate (case-insensitive)',
  typeof api.addTargetCompany === 'function' &&
  api.addTargetCompany([], '   ').added === false &&
  api.addTargetCompany([{ company: 'Acme' }], 'acme').added === false &&
  api.addTargetCompany([{ company: 'Acme' }], 'acme').duplicate === true);
check('removeTargetCompany drops only the named company',
  typeof api.removeTargetCompany === 'function' &&
  api.removeTargetCompany([{ company: 'Acme' }, { company: 'Stripe' }], 'Acme').length === 1 &&
  api.removeTargetCompany([{ company: 'Acme' }], 'Acme').length === 0);

let mgrDash = null;
try {
  mgrDash = api.DashboardView({
    contacts: [], targets: [{ company: 'Acme' }],
    onOpenDraft: function () {}, onOpenDossier: function () {}, onEditProfile: function () {},
    setTab: function () {}, setTargets: function () {}, showToast: function () {}
  });
} catch (e) { mgrDash = null; }
const mgrTree = mgrDash ? walkTree(mgrDash) : { nodes: [], strings: [] };
check('target editor renders with company input',
  mgrTree.nodes.some(n => n.type === 'input' && n.props && n.props.placeholder &&
    n.props.placeholder.indexOf('target company') !== -1));
check('target editor renders its current companies with remove buttons',
  mgrTree.nodes.some(n => n.type === 'button' && n.props && n.props['aria-label'] === 'Remove target Acme'));
check('target editor renders an Add button',
  mgrTree.nodes.some(n => n.type === 'button' && (n.children || []).indexOf('Add') !== -1));

finish('views-test');
