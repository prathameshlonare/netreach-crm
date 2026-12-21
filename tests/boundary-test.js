// Exercises /api/contacts/import and /api/contacts/sync-profile against a
// throwaway copy of server.js in a temp directory, so the project's real
// NETWORKING-STATE.json is never touched.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { ROOT, check, section, finish } = require('./helpers');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-boundary-'));

let src = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
src = src.replace('const PORT = 3001;', 'const PORT = 3099;');
if (!/const PORT = 3099/.test(src)) throw new Error('port patch failed');
fs.writeFileSync(path.join(dir, 'server.js'), src);

const seed = {
  contacts: [
    { id: 1, name: 'Rohini Asutkar', role: 'Technical Recruiter', headline: 'Technical Recruiter at TCS',
      company: 'Tata Consultancy Services', tier: 1, trust: 'checked', isVerified: true,
      linkedinUrl: 'https://www.linkedin.com/in/rohini-test', history: [] },
    { id: 3, name: 'Guess Candidate', role: 'Unverified', headline: '', company: '',
      tier: 3, trust: 'guessed', isVerified: false, linkedinUrl: 'https://www.linkedin.com/in/guess', history: [] }
  ]
};
fs.writeFileSync(path.join(dir, 'NETWORKING-STATE.json'), JSON.stringify(seed, null, 2));

const BASE = 'http://localhost:3099';
const post = async (p, payload) => {
  const r = await fetch(BASE + p, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};
const state = () => JSON.parse(fs.readFileSync(path.join(dir, 'NETWORKING-STATE.json'), 'utf8'));

const child = spawn(process.execPath, ['server.js'], { cwd: dir, stdio: 'ignore' });

setTimeout(async () => {
  try {
    section('import: validation at the boundary');
    const imp = await post('/api/contacts/import', { contacts: [
      { name: '', role: 'Engineer', company: 'Acme', tier: 2 },
      { name: '   ', role: 'Engineer', company: 'Acme', tier: 2 },
      { name: 'AWS Person', role: 'Solutions Architect', tier: 9, company: 'Amazon Web Services Pvt Ltd' },
      { name: 'Worc Person', role: 'Recruiter', tier: 0, company: 'Worc Consultancy Pvt Ltd \u00b7 ' },
      { name: 'T3 Peer', role: 'SRE', tier: 3, company: 'CloudifyOps' },
      { name: 'No Company', role: 'Engineer', tier: 2, company: '' },
      { name: 'Ghost Employee', role: '', tier: 3, company: '' },
      { name: 'Check Claim', role: 'DevOps', tier: 1, company: '', trust: 'checked', isVerified: true },
      { name: 'Check Real', role: 'DevOps', tier: 1, company: 'Searce', trust: 'checked', isVerified: true },
      { name: 'Typed Human', role: 'PM', tier: 2, company: 'Razorpay', trust: 'confirmed' }
    ]});
    const b = imp.body;
    check('import accepted', imp.status === 200, 'HTTP ' + imp.status + ' ' + JSON.stringify(b));
    check('blank names rejected, not stored as "Unknown"', b.skippedCount === 2, 'skippedCount=' + b.skippedCount);

    const c = state().contacts;
    const by = n => c.find(x => x.name === n);
    check('legal suffixes stripped', by('AWS Person') && by('AWS Person').company === 'Amazon Web Services',
      by('AWS Person') ? JSON.stringify(by('AWS Person').company) : 'missing');
    check('trailing LinkedIn separator removed',
      by('Worc Person') && by('Worc Person').company === 'Worc Consultancy',
      by('Worc Person') ? JSON.stringify(by('Worc Person').company) : 'missing');
    check('tier 9 clamped to 3', by('AWS Person') && by('AWS Person').tier === 3,
      by('AWS Person') ? 'tier=' + by('AWS Person').tier : '');
    check('tier 0 clamped to 1', by('Worc Person') && by('Worc Person').tier === 1,
      by('Worc Person') ? 'tier=' + by('Worc Person').tier : '');

    section('needsReview: missing data only');
    check('tier 3 with full data NOT flagged', by('T3 Peer') && by('T3 Peer').needsReview === false,
      by('T3 Peer') ? 'needsReview=' + by('T3 Peer').needsReview : '');
    check('empty company flagged', by('No Company') && by('No Company').needsReview === true);
    check('Unverified role flagged', by('Ghost Employee') && by('Ghost Employee').needsReview === true);

    section('trust rules survive the rewrite');
    check('checked with company stays checked',
      by('Check Real') && by('Check Real').trust === 'checked' && by('Check Real').isVerified === true,
      by('Check Real') ? by('Check Real').trust + '/' + by('Check Real').isVerified : '');
    check('checked WITHOUT company demoted to guessed',
      by('Check Claim') && by('Check Claim').trust === 'guessed' && by('Check Claim').isVerified === false,
      by('Check Claim') ? by('Check Claim').trust : '');
    check('human typing stays confirmed', by('Typed Human') && by('Typed Human').trust === 'confirmed',
      by('Typed Human') ? by('Typed Human').trust : '');
    check('response reports counts',
      b.importedCount === 8 && typeof b.needsReviewCount === 'number',
      'importedCount=' + b.importedCount + ' needsReviewCount=' + b.needsReviewCount);

    section('sync-profile: guard and normalization');
    const s1 = await post('/api/contacts/sync-profile',
      { name: 'Rohini Asutkar', linkedinUrl: 'https://www.linkedin.com/in/rohini-test',
        verifiedRole: '', verifiedCompany: '', tier: 3 });
    check('empty sync refused (400)', s1.status === 400, JSON.stringify(s1.body));
    check('empty sync did not rewrite tier/trust',
      state().contacts.find(x => x.id === 1).tier === 1);

    const s2 = await post('/api/contacts/sync-profile',
      { name: 'Guess Candidate', linkedinUrl: 'https://www.linkedin.com/in/guess',
        verifiedRole: '  |  ', verifiedCompany: '   ', tier: 2 });
    check('separators-only form refused (400)', s2.status === 400, JSON.stringify(s2.body));

    const s3 = await post('/api/contacts/sync-profile',
      { name: 'Guess Candidate', linkedinUrl: 'https://www.linkedin.com/in/guess',
        verifiedRole: 'Senior SRE', verifiedCompany: 'Accenture Solutions Pvt Ltd', tier: 2 });
    const g = state().contacts.find(x => x.name === 'Guess Candidate');
    check('sync accepted real input', s3.status === 200, JSON.stringify(s3.body));
    check('synced company sanitized', g && g.company === 'Accenture Solutions',
      g ? JSON.stringify(g.company) : '');
    check('sync recomputed needsReview to false', g && g.needsReview === false,
      g ? 'needsReview=' + g.needsReview : '');
    check('hand-typed sync is confirmed, not checked',
      g && g.trust === 'confirmed' && g.isVerified === false, g ? g.trust : '');

    const r = state().contacts.find(x => x.id === 1);
    check('checked survives a hand edit', r.trust === 'checked' && r.isVerified === true,
      r.trust + '/' + r.isVerified);

    const s4 = await post('/api/contacts/sync-profile',
      { name: 'Sync New Person', verifiedRole: 'DevOps Engineer',
        verifiedCompany: 'Hexaware Technologies Limited', tier: 2 });
    const n = state().contacts.find(x => x.name === 'Sync New Person');
    check('new contact created and sanitized',
      s4.status === 200 && n && n.company === 'Hexaware Technologies',
      n ? JSON.stringify(n.company) : JSON.stringify(s4.body));
    check('new contact needsReview false', n && n.needsReview === false,
      n ? 'needsReview=' + n.needsReview : '');
  } catch (e) {
    check('harness completed without throwing', false, e.message);
  } finally {
    child.kill();
    finish('boundary-test');
  }
}, 900);
