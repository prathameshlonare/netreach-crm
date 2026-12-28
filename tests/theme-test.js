// Ledger redesign tokens and chrome rules (Direction D spec). Static reads
// only: exact variable values in css/theme.css, font stack in css/crm.css.
const { check, section, finish, read } = require('./helpers');

section('theme tokens');
const theme = read('css/theme.css');
check('ground is ledger paper', theme.indexOf('--surface-900: #ece9e0') !== -1);
check('panel is white', theme.indexOf('--surface-800: #ffffff') !== -1);
check('ink is #171716', theme.indexOf('--surface-100: #171716') !== -1);
check('stamp red is brand 500', theme.indexOf('--brand-500: #a52a1a') !== -1);
check('no Linear comments remain', theme.indexOf('Linear') === -1);
check('no electric blue remains', theme.indexOf('#2e5cff') === -1);

section('font stack');
const css = read('css/crm.css');
check('body uses loaded sans token', css.indexOf('font-family: var(--font-sans)') !== -1);
check('phantom Plus Jakarta Sans gone', css.indexOf('Plus Jakarta Sans') === -1);

section('resting shadows');
check('card shadow removed', css.indexOf('0 10px 25px') === -1);
check('kanban card shadow removed', css.indexOf('0 4px 12px') === -1);

section('index shell');
const index = read('index.html');
check('theme-color is paper', index.indexOf('content="#ece9e0"') !== -1);
check('dark class removed', index.indexOf('<html lang="en" class="dark">') === -1);
check('loading text sentence case', index.indexOf('LOADING NETWORKING CRM') === -1);

section('status and tier meta');
const data = read('js/crm-data.js');
check('no blue-950 status pill', data.indexOf('blue-950') === -1);
check('no purple-950 status pill', data.indexOf('purple-950') === -1);
check('no rose-950 tier pill', data.indexOf('rose-950') === -1);
check('no indigo tier pill', data.indexOf('indigo-950') === -1);
check('labels unchanged', data.indexOf('label: "Follow-Up Due"') !== -1 && data.indexOf('label: "Replied"') !== -1);
check('tier labels unchanged', data.indexOf('label: "Tier 1: Hiring & Decision Maker"') !== -1);

section('dashboard D structure');
const views = read('js/crm-views.js');
const dash = views.slice(0, views.indexOf('function PipelineBoardView'));
check('no radial pacer', dash.indexOf('strokeDashoffset') === -1);
check('no KPI mono values', dash.indexOf('Total Connections') === -1);
check('due panel uses stamp red text', dash.indexOf('brand-500') !== -1);
check('followup_bump draft call kept', dash.indexOf('"followup_bump"') !== -1);
check('empty queue state present', dash.indexOf('Nothing due today') !== -1);
check('date headline present', dash.indexOf('Nothing due today') !== -1 || dash.indexOf('toLocaleDateString') !== -1);

section('no hard-coded palette classes');
['js/crm-views.js', 'js/crm-modals.js', 'js/crm-app.js', 'js/crm-flow.js'].forEach(function (f) {
  const src = read(f);
  ['purple-9', 'amber-9', 'emerald-4', 'rose-', 'violet-', 'indigo-', 'cyan-', 'blue-950'].forEach(function (bad) {
    check(f + ' free of ' + bad, src.indexOf(bad) === -1);
  });
  // 'slate-' needs a token boundary: translate-y contains the substring.
  check(f + ' free of slate-', !/[\s:"']slate-/.test(src));
});
check('composer pill gone', read('js/crm-modals.js').indexOf('OUTREACH COMPOSER') === -1);

section('flow contract (light ground)');
const flow = read('js/crm-flow.js');
check('no near-white node label fill', flow.indexOf('#f1f5f9') === -1);
check('no low-contrast slate label fill', flow.indexOf('#94a3b8') === -1);
check('no dark canvas or export background', flow.indexOf('#08090c') === -1);
check('no phantom font in flow export', flow.indexOf('Plus Jakarta') === -1);
check('pool deepened for white label text', flow.indexOf("pool: '#2563eb'") !== -1);
check('ribbon gradient stops raised', flow.indexOf('stopOpacity: 0.75') !== -1 && flow.indexOf('stopOpacity: 0.5') !== -1);
check('muted token passes on tonal panels', read('css/theme.css').indexOf('--surface-400: #64645e') !== -1);
check('skip link and main anchor present', read('js/crm-app.js').indexOf('skip-link') !== -1 && read('js/crm-app.js').indexOf('main-content') !== -1);

section('review fix pass: hover, fallback, select, CTA');
const modalsSrc = read('js/crm-modals.js');
check('toast hover is not pale brand-200', modalsSrc.indexOf('hover:text-brand-200') === -1);
check('drawer contact hover is not pale brand-300', flow.indexOf('group-hover:text-brand-300') === -1);
check('boot fallback text is not near-white', read('index.html').indexOf('#ededf3') === -1);
check('forced stamp-red CTA override removed', css.indexOf('.primary-cta') === -1);
const checkedRule = (css.match(/option:checked\s*\{[^}]*\}/) || [''])[0];
check('checked select option uses ink text', checkedRule.indexOf('var(--surface-100)') !== -1);
check('shortcut hint is not pale surface-600', read('js/crm-app.js').indexOf('text-surface-600 font-mono') === -1);
check('replied status-note text is ink', modalsSrc.indexOf('text: "text-success-500"') === -1);
check('flow header comment no longer cites dark theme', flow.indexOf('Mercury Alpine') === -1);

section('dashboard renders: zero states and over-limit');
const { loadChain, walkTree } = require('./helpers');
let dashApi = null;
try {
  dashApi = loadChain(['js/crm-data.js', 'js/crm-icons.js', 'js/crm-views.js'], '{ DashboardView }');
} catch (e) {
  check('dashboard loads in sandbox', false, e.message);
}
function dashProps(contacts) {
  return {
    contacts: contacts, targets: [],
    onOpenDraft: function () {}, onOpenDossier: function () {},
    onEditProfile: function () {}, setTab: function () {}, showToast: function () {}
  };
}
if (dashApi) {
  const today = new Date().toLocaleDateString('en-CA');
  let t0 = { strings: [] }, tOver = { strings: [] };
  try { t0 = walkTree(dashApi.DashboardView(dashProps([]))); } catch (e) { check('zero contacts renders', false, e.message); }
  check('zero contacts: no follow-ups due sentence', t0.strings.some(function (s) { return s.indexOf('No follow-ups due.') === -1 ? false : s.indexOf('No follow-ups due.') !== -1; }));
  check('zero contacts: empty queue line', t0.strings.indexOf('Nothing due today.') !== -1);
  check('headline carries weekday name', t0.strings.some(function (s) { return s.indexOf(new Date().toLocaleDateString('en-GB', { weekday: 'long' })) !== -1; }));
  const sixFresh = [];
  for (let i = 0; i < 6; i++) {
    sixFresh.push({ id: i + 1, name: 'Fresh ' + i, role: 'SRE', company: 'Acme', tier: 3, status: 'messaged', needsReview: false, history: [{ action: 'messaged', date: today, note: 'Sent: template' }] });
  }
  try { tOver = walkTree(dashApi.DashboardView(dashProps(sixFresh))); } catch (e) { check('over-limit renders', false, e.message); }
  check('over-limit: daily limit reached wording', tOver.strings.some(function (s) { return s.indexOf('Daily limit reached.') !== -1; }));
  check('over-limit: no negative remaining count', !tOver.strings.some(function (s) { return /-\d+ new messages left/.test(s); }));
  check('over-limit: panel shows raw count', tOver.strings.some(function (s) { return s.indexOf('6 / 5') !== -1; }));
}

section('depth system (layered paper stack)');
check('desk ground token', theme.indexOf('--surface-900: #ece9e0') !== -1);
check('sunken token', theme.indexOf('--surface-850: #e7e3d6') !== -1);
check('card shadow token', theme.indexOf('--shadow-card:') !== -1);
check('float shadow token', theme.indexOf('--shadow-float:') !== -1);
check('well inset shadow token', theme.indexOf('--shadow-well:') !== -1);
check('grain overlay present', css.indexOf('body::before') !== -1 && css.indexOf('feTurbulence') !== -1);
check('card uses layered shadow', css.indexOf('box-shadow: var(--shadow-card)') !== -1);
check('kanban column is a sunken well', css.indexOf('box-shadow: var(--shadow-well)') !== -1);
check('sidebar sits on sunken tone', css.indexOf('background: var(--surface-850)') !== -1);

section('motion details');
check('shared ease-out token', theme.indexOf('--ease-out: cubic-bezier(0.22, 1, 0.36, 1)') !== -1);
check('button press transition includes transform', css.indexOf('transform 100ms var(--ease-out)') !== -1);
check('modal enter uses shared curve', css.indexOf('animation: modalIn 140ms var(--ease-out) forwards') !== -1);
check('view swap fade present', css.indexOf('main > div') !== -1 && css.indexOf('@keyframes viewIn') !== -1);
check('toast pauses on hover', css.indexOf('.toast-anim:hover') !== -1 && css.indexOf('animation-play-state: paused') !== -1);
check('overscroll containment beyond kanban', css.split('overscroll-behavior: contain').length > 2);
check('tap highlight transparent', css.indexOf('-webkit-tap-highlight-color: transparent') !== -1);

finish('theme-test');
