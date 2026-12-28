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

finish('theme-test');
