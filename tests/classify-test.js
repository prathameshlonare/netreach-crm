// Permanent regression table for the intake classifier and the two company
// sanitizers. Replaces eyeballing a printed table after every edit to
// content.js or server.js.
const fs = require('fs');
const path = require('path');
const { ROOT, check, section, finish } = require('./helpers');

const contentSrc = fs.readFileSync(path.join(ROOT, 'extension', 'content.js'), 'utf8');
const cStart = contentSrc.indexOf('const REGEX = {');
const cEnd = contentSrc.indexOf('function normalize(str)');
if (cStart < 0 || cEnd < 0) throw new Error('content.js slice markers not found');
const contentApi = new Function(
  contentSrc.slice(cStart, cEnd) +
  '; return { classifyHeadline, extractCompany, extractRole, sanitizeCompany, sanitizeRole };')();

// The boundary helpers are pure functions sitting between send() and
// serveStatic(), so they can be lifted out without starting an HTTP server.
const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
const sStart = serverSrc.indexOf('function cleanRole(raw)');
const sEnd = serverSrc.indexOf('function serveStatic');
if (sStart < 0 || sEnd < 0) throw new Error('server.js slice markers not found');
const serverApi = new Function(
  serverSrc.slice(sStart, sEnd) +
  '; return { cleanRole, cleanCompany, clampTier, computeNeedsReview, inferTier };')();

// --- classification -------------------------------------------------------
section('classification table');
const table = [
  { h: 'Technical Recruiter at Tata Consultancy Services', cat: 'hr', tier: 1, target: true },
  { h: 'Recruiter at Wipro Technologies', cat: 'hr', tier: 1, target: true },
  { h: 'Talent Acquisition Coordinator', cat: 'hr', tier: 1, target: true },
  { h: 'Human Resources Manager', cat: 'hr', tier: 1, target: true },
  { h: 'Senior Executive Human Resources', cat: 'hr', tier: 1, target: true },
  { h: 'Accounts and HR Executive', cat: 'hr', tier: 1, target: true },
  { h: 'Senior SRE at Stripe', cat: 'senior', tier: 2, target: true },
  { h: 'Solutions Architect | Azure | Kubernetes', cat: 'senior', tier: 2, target: true },
  { h: 'Assistant manager Cloud Engineering', cat: 'senior', tier: 2, target: true },
  { h: 'Technical Head', cat: 'senior', tier: 2, target: true },
  { h: 'Cloud Support Engineer II at Amazon Web Services (AWS)', cat: 'peer', tier: 3, target: true },
  { h: 'Cloud Support Engineer II', cat: 'peer', tier: 3, target: true },
  { h: 'DevOps Specialist | Cloud Engineer | AWS | Azure', cat: 'peer', tier: 3, target: true },
  { h: 'Engineer at Accenture Solutions Pvt Ltd', cat: 'ambiguous', tier: 3, target: false },
  { h: 'Cloud Computing Enthusiast | B.Tech CSE', cat: 'aspiring', tier: 3, target: false },
  { h: 'Master Student in Cloud Architecture | AWS Cloud Engineer Intern | MCA Student', cat: 'aspiring', tier: 3, target: false },
  { h: 'Open to work | Cloud Enthusiast | Seeking Roles', cat: 'aspiring', tier: 3, target: false },
  { h: 'Tech Enthusiast | Director of Engineering @ Google', cat: 'senior', tier: 2, target: true },
  { h: 'Lifelong Learner | Senior DevOps Manager', cat: 'senior', tier: 2, target: true },
  { h: 'Cloud Solutions Manager', cat: 'senior', tier: 2, target: true },
  { h: 'Deputy Manager @ TechCorp', cat: 'senior', tier: 2, target: true },
  { h: 'Founder and CEO', cat: 'senior', tier: 2, target: true },
  { h: 'CTO & Co-Founder', cat: 'senior', tier: 2, target: true },
  { h: 'DevOps Lead', cat: 'senior', tier: 2, target: true }
];

table.forEach(function (t) {
  const c = contentApi.classifyHeadline(t.h);
  check(JSON.stringify(t.h).slice(0, 58) + ' -> ' + t.cat + '/T' + t.tier,
    c.category === t.cat && c.tier === t.tier && c.isTarget === t.target,
    'got ' + c.category + '/T' + c.tier + '/target=' + c.isTarget);
});

// Extension preview tier and server inferTier must agree on every table row,
// or a contact changes tier between the modal and the stored record.
section('extension and server tiers agree');
table.forEach(function (t) {
  const c = contentApi.classifyHeadline(t.h);
  const role = contentApi.extractRole(t.h, c.category);
  const serverTier = serverApi.inferTier(role, t.h, 3);
  check('tier agrees: ' + JSON.stringify(t.h).slice(0, 50),
    serverTier === c.tier,
    'extension=' + c.tier + ' server=' + serverTier + ' role=' + JSON.stringify(role));
});

// The rows above that are not targets must never reach "Import All Targets".
section('aspiring and ambiguous rows are not import targets');
['Cloud Computing Enthusiast | B.Tech CSE', 'Engineer at Accenture Solutions Pvt Ltd'].forEach(function (h) {
  const c = contentApi.classifyHeadline(h);
  check('not a target: ' + JSON.stringify(h).slice(0, 50), c.isTarget === false,
    'isTarget=' + c.isTarget);
});

// --- company sanitizer ----------------------------------------------------
section('company sanitizer (content.js)');
const sanitize = [
  ['Tata Consultancy Services', 'Tata Consultancy Services'],
  ['Amazon Web Services', 'Amazon Web Services'],
  ['Wipro Technologies', 'Wipro Technologies'],
  ['Infosys Limited', 'Infosys'],
  ['Accenture Solutions Pvt Ltd', 'Accenture Solutions'],
  ['Hexaware Technologies Limited', 'Hexaware Technologies'],
  ['Fox Corporation', 'Fox'],
  ['Worc Consultancy Pvt Ltd \u00b7 ', 'Worc Consultancy'],
  ['Codevian Technologies Pvt. Ltd', 'Codevian Technologies']
];
sanitize.forEach(function (pair) {
  const got = contentApi.sanitizeCompany(pair[0]);
  check(JSON.stringify(pair[0]).slice(0, 44) + ' -> ' + JSON.stringify(pair[1]),
    got === pair[1], 'got ' + JSON.stringify(got));
});

// --- the two copies must not drift ----------------------------------------
section('extension and server sanitize identically');
const drift = ['Tata Consultancy Services', 'Infosys Limited', 'Accenture Solutions Pvt Ltd',
  'Worc Consultancy Pvt Ltd \u00b7 ', 'Fox Corporation', 'Amber Group Limited', ''];

drift.forEach(function (raw) {
  const a = contentApi.sanitizeCompany(raw);
  const b = serverApi.cleanCompany(raw);
  check('cleanCompany(' + JSON.stringify(raw).slice(0, 40) + ') matches', a === b,
    'content=' + JSON.stringify(a) + ' server=' + JSON.stringify(b));
});

section('extension and server sanitize roles identically');
const roleDrift = ['Senior SRE', ' \u{1F600} Senior SRE \u00b7 ', 'DevOps Engineer | ', ' | ', ''];
roleDrift.forEach(function (raw) {
  const a = contentApi.sanitizeRole(raw);
  const b = serverApi.cleanRole(raw) || 'Unverified';
  check('role(' + JSON.stringify(raw).slice(0, 34) + ') matches', a === b,
    'content=' + JSON.stringify(a) + ' server=' + JSON.stringify(b));
});

section('server-side helpers behave');
check('clampTier clamps above 3', serverApi.clampTier(9, 3) === 3, 'got ' + serverApi.clampTier(9, 3));
check('clampTier clamps below 1', serverApi.clampTier(0, 3) === 1, 'got ' + serverApi.clampTier(0, 3));
check('clampTier falls back on junk', serverApi.clampTier('abc', 3) === 3, 'got ' + serverApi.clampTier('abc', 3));
check('clampTier rounds', serverApi.clampTier(2.4, 3) === 2, 'got ' + serverApi.clampTier(2.4, 3));
check('cleanRole strips emoji and separators', serverApi.cleanRole(' \u{1F600} Senior SRE \u00b7 ') === 'Senior SRE',
  JSON.stringify(serverApi.cleanRole(' \u{1F600} Senior SRE \u00b7 ')));
check('cleanRole returns empty for separators only',
  serverApi.cleanRole(' | ') === '', JSON.stringify(serverApi.cleanRole(' | ')));
check('needsReview false on a complete record',
  serverApi.computeNeedsReview({ role: 'SRE', company: 'Infosys' }) === false);
check('needsReview true on empty company',
  serverApi.computeNeedsReview({ role: 'SRE', company: '' }) === true);
check('needsReview true on Unverified role',
  serverApi.computeNeedsReview({ role: 'Unverified', company: 'Infosys' }) === true);
check('needsReview ignores tier (peers must not flood the queue)',
  serverApi.computeNeedsReview({ role: 'SRE', company: 'Infosys', tier: 3 }) === false);

section('role extraction strips at Company');
check('strips at Company', contentApi.extractRole('DevOps Engineer at Capgemini', 'peer') === 'DevOps Engineer');
check('strips at Company with Lead', contentApi.extractRole('Lead DevOps Engineer at Velotio Technologies', 'senior') === 'Lead DevOps Engineer');
check('preserves clean role', contentApi.extractRole('Senior SRE', 'senior') === 'Senior SRE');

section('company extraction discards taglines from pipe fallback');
check('rejects tagline company', contentApi.extractCompany('Senior Talent Acquisition Specialist | Building Winning Teams | IT & Tech Recruiter') === '');
check('rejects sentence company', contentApi.extractCompany('Software Engineer | Specializing in Mobile & Web Development') === '');
check('extracts real company from at', contentApi.extractCompany('DevOps Engineer at Capgemini') === 'Capgemini');

section('server-side inferTier');
check('inferTier handles HR correctly', serverApi.inferTier('Human Resources Manager', '', 3) === 1);
check('inferTier handles Senior correctly', serverApi.inferTier('Assistant manager Cloud Engineering', '', 3) === 2);
check('inferTier handles Peer correctly', serverApi.inferTier('DevOps Engineer', '', 2) === 3);
check('inferTier handles Founder correctly', serverApi.inferTier('Co-Founder', '', 3) === 2);
check('inferTier handles Talent Advisor correctly', serverApi.inferTier('Talent Advisor', '', 3) === 1);

finish('classify-test');
