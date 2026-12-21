// Real-DOM test of the extension intake modal: tier selector, per-row
// selection, and the two-step import confirmation.
//
// content.js is loaded unmodified except for one bridge line injected just
// before its IIFE closes, exposing renderModal() to this harness.
//
// Needs jsdom. If it is not installed the suite reports SKIP and exits 0, so
// the rest of the tests still gate a change:  npm install jsdom
const fs = require('fs');
const path = require('path');
const { ROOT, check, section, finish } = require('./helpers');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('SKIP intake-test: jsdom is not installed (run `npm install jsdom` in networking-crm/)');
  process.exit(0);
}

const RAW = fs.readFileSync(path.join(ROOT, 'extension', 'content.js'), 'utf8');
const closeIdx = RAW.lastIndexOf('})();');
if (closeIdx < 0) throw new Error('IIFE terminator not found');
const SRC = RAW.slice(0, closeIdx) +
  '\n  window.__crmTest = { renderModal: renderModal };\n' +
  RAW.slice(closeIdx);

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://www.linkedin.com/mynetwork/feed/',
  pretendToBeVisual: true,
  runScripts: 'outside-only'
});
const { window } = dom;
const document = window.document;

const sendCalls = [];
window.chrome = {
  runtime: {
    sendMessage: (msg, cb) => {
      sendCalls.push(msg);
      setTimeout(() => cb({
        ok: true,
        data: { importedCount: msg.contacts.length, skippedCount: 0, totalContacts: 99 }
      }), 0);
    }
  }
};

try { window.eval(SRC); } catch (e) { console.log('LOAD FAIL: ' + e.message); process.exit(1); }
if (!window.__crmTest) { console.log('LOAD FAIL: bridge not exposed'); process.exit(1); }

const click = el => el.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
const tick = () => new Promise(r => setTimeout(r, 30));
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

const contacts = [
  { name: 'Rohini Asutkar', role: 'Technical Recruiter', headline: 'Technical Recruiter at TCS',
    company: 'TCS', tier: 1, category: 'hr', categoryLabel: 'T1 · Recruiter',
    trust: 'confirmed', isVerified: true, linkedinUrl: 'https://www.linkedin.com/in/rohini' },
  { name: 'Om Bhagat', role: 'DevOps Engineer', headline: 'DevOps Engineer at CloudifyOps',
    company: 'CloudifyOps', tier: 3, category: 'ambiguous', categoryLabel: 'T3 · Needs Check',
    trust: 'guessed', isVerified: false, linkedinUrl: 'https://www.linkedin.com/in/om-bhagat' }
];

(async function main() {
  window.__crmTest.renderModal(contacts, 0);
  // The second fixture is category 'ambiguous' and unverified, so it is
  // correctly held back by isTarget(). Switch to "All" to see both rows.
  click($('#crm-tab-all'));

  const selectedBtn = $('#crm-ingest-selected-btn');
  const alertBox = $('#crm-alert-container');

  section('render');
  check('both rows rendered', $$('.crm-dossier-row').length === 2, $$('.crm-dossier-row').length + ' rows');
  check('per-row checkbox present', $$('.crm-row-check').length === 2);
  check('Import Selected button present', !!selectedBtn);
  check('Import Selected disabled at 0', selectedBtn.disabled === true);
  check('Import Selected label counts 0', selectedBtn.textContent === 'Import Selected (0)',
    selectedBtn.textContent);

  section('tier selector');
  click($('.crm-row-edit-btn'));
  const tierSel = $('.crm-edit-tier');
  check('edit form exposes a tier selector', !!tierSel);
  check('prefilled from the contact tier', tierSel && tierSel.value === '1', tierSel ? tierSel.value : '');
  check('carries its initial value for change detection',
    tierSel && tierSel.getAttribute('data-initial-tier') === '1');
  check('offers all three tiers', tierSel && tierSel.options.length === 3);
  check('role + company fields still present', !!$('.crm-edit-role') && !!$('.crm-edit-company'));

  // Move tier 1 -> 3 while keeping an HR role: the explicit choice must win
  // over classifyHeadline('Technical Recruiter'), which would say tier 1.
  tierSel.value = '3';
  click($('.crm-edit-save'));
  check('explicit tier change stored', contacts[0].tier === 3, 'tier=' + contacts[0].tier);
  check('category moves with the tier',
    contacts[0].category === 'ambiguous' && contacts[0].categoryLabel === 'T3 · Needs Check',
    contacts[0].category + ' / ' + contacts[0].categoryLabel);
  check('role still written', contacts[0].role === 'Technical Recruiter');

  section('untouched tier still derives from the role');
  const row2 = $$('.crm-row-check')[1].closest('.crm-dossier-row');
  click(row2.querySelector('.crm-row-edit-btn'));
  const tierSel2 = $('.crm-edit-tier');
  check('second row prefilled at tier 3', tierSel2.value === '3', tierSel2.value);
  $('.crm-edit-role').value = 'Technical Recruiter';
  click($('.crm-edit-save'));
  check('unchanged select lets classifyHeadline decide', contacts[1].tier === 1, 'tier=' + contacts[1].tier);
  check('derived category is hr', contacts[1].category === 'hr', contacts[1].category);

  section('selection');
  click($$('.crm-row-check')[1]);
  check('model records the tick', contacts[1]._selected === true);
  check('button enabled after tick', selectedBtn.disabled === false);
  check('button label counts the tick', selectedBtn.textContent === 'Import Selected (1)',
    selectedBtn.textContent);

  section('two-step import');
  click(selectedBtn);
  check('first click does NOT import', sendCalls.length === 0, 'calls=' + sendCalls.length);
  check('first click stages', selectedBtn.textContent === 'Confirm import (1)', selectedBtn.textContent);
  check('first click shows a review banner', alertBox.style.display === 'block' &&
    alertBox.textContent.indexOf('Review before writing') !== -1,
    JSON.stringify(alertBox.textContent.slice(0, 80)));
  check('review names the contact', alertBox.textContent.indexOf('Om Bhagat') !== -1);
  check('review states its gaps', /gaps:|every row has/.test(alertBox.textContent));

  click(selectedBtn);
  await tick();
  check('second click imports', sendCalls.length === 1, 'calls=' + sendCalls.length);
  check('imported exactly the selected row',
    sendCalls[0] && sendCalls[0].contacts.length === 1 && sendCalls[0].contacts[0].name === 'Om Bhagat',
    sendCalls[0] ? sendCalls[0].contacts[0].name : '');
  check('review banner cleared after commit', alertBox.style.display === 'none');
  check('selection cleared after import', !contacts[1]._selected);
  check('success reported',
    $('#crm-footer-meta').textContent.indexOf('Successfully imported 1 contact') !== -1,
    JSON.stringify($('#crm-footer-meta').textContent));
  check('button marks itself done', selectedBtn.textContent === 'Imported ✓', selectedBtn.textContent);

  section('a list change disarms a staged batch');
  click($$('.crm-row-check')[0]);
  check('row 1 selected', contacts[0]._selected === true);
  click(selectedBtn);
  check('staged again', selectedBtn.textContent === 'Confirm import (1)', selectedBtn.textContent);
  // Editing a row runs updateMetrics(), which must discard the staged batch.
  click($$('.crm-row-edit-btn')[0]);
  click($('.crm-edit-save'));
  click(selectedBtn);
  check('after an edit the click stages instead of committing', sendCalls.length === 1,
    'calls=' + sendCalls.length + ' (expected 1: staging must restart)');
  check('banner is back for the fresh staging', alertBox.style.display === 'block');

  finish('intake-test');
})().catch(e => { console.log('HARNESS ERROR: ' + e.message); process.exit(1); });
