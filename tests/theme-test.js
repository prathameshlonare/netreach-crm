// Ledger redesign tokens and chrome rules (Direction D spec). Static reads
// only: exact variable values in css/theme.css, font stack in css/crm.css.
const { check, section, finish, read } = require('./helpers');

section('theme tokens');
const theme = read('css/theme.css');
check('ground is ledger paper', theme.indexOf('--surface-900: #f7f7f4') !== -1);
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
check('theme-color is paper', index.indexOf('content="#f7f7f4"') !== -1);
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

finish('theme-test');
