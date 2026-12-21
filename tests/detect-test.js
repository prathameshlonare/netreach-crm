// detectProfileIdentity() against fake LinkedIn pages: title parsing, the
// og:description fallback, and the refusal to prefill when nothing is known.
const fs = require('fs');
const path = require('path');
const { ROOT, check, section, finish } = require('./helpers');

const src = fs.readFileSync(path.join(ROOT, 'extension', 'content.js'), 'utf8').replace(/\r\n/g, '\n');

function slice(from, to) {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error('marker not found: ' + from + ' / ' + to);
  return src.slice(a, b);
}

const classifiers = slice('const REGEX = {', 'function normalize(str)');
const detect = slice('function detectProfileIdentity()',
  '  // ==========================================================\n  // Profile Sync view');

function build(doc) {
  return new Function('document', classifiers + '\n' + detect +
    '\nreturn { detectProfileIdentity, classifyHeadline, extractRole, extractCompany };')(doc);
}

function run(title, metaContent) {
  const doc = {
    title: title,
    querySelector: function (sel) {
      if (!metaContent) return null;
      if (sel.indexOf('og:description') !== -1 || sel.indexOf('description') !== -1) {
        return { getAttribute: function () { return metaContent; } };
      }
      return null;
    }
  };
  const api = build(doc);
  const d = api.detectProfileIdentity();
  const cls = d.headline ? api.classifyHeadline(d.headline) : null;
  const rawRole = cls ? api.extractRole(d.headline, cls.category) : '';
  const prefillRole = rawRole && rawRole !== 'Unverified' ? rawRole : '';
  const prefillCompany = d.headline ? api.extractCompany(d.headline) : '';
  return { d: d, prefillRole: prefillRole, prefillCompany: prefillCompany, api: api, cls: cls };
}

section('headline detection from document.title');
const r1 = run('Rohini Asutkar | Technical Recruiter at Tata Consultancy Services | LinkedIn');
check('parses name from the title', r1.d.name === 'Rohini Asutkar', JSON.stringify(r1.d.name));
check('parses headline from the title',
  r1.d.headline === 'Technical Recruiter at Tata Consultancy Services', JSON.stringify(r1.d.headline));
check('prefills the role', r1.prefillRole === 'Technical Recruiter', JSON.stringify(r1.prefillRole));
check('prefills the company', r1.prefillCompany === 'Tata Consultancy Services', JSON.stringify(r1.prefillCompany));

section('og:description fallback');
const r2 = run('Rohini Asutkar | LinkedIn', 'Technical Recruiter at Tata Consultancy Services');
check('falls back to og:description',
  r2.d.headline === 'Technical Recruiter at Tata Consultancy Services', JSON.stringify(r2.d.headline));

section('nothing detected stays empty');
const r3 = run('Rohini Asutkar | LinkedIn');
check('headline stays empty', r3.d.headline === '', JSON.stringify(r3.d.headline));
check('role prefill stays empty', r3.prefillRole === '');
check('company prefill stays empty', r3.prefillCompany === '');

section('title noise');
const r4 = run('(3) Rohini Asutkar | Technical Recruiter at TCS | LinkedIn');
check('strips the notification count',
  r4.d.headline === 'Technical Recruiter at TCS', JSON.stringify(r4.d.headline));

const r5 = run('Rohini Asutkar | LinkedIn', 'Rohini Asutkar - Technical Recruiter at TCS');
check('strips a repeated name from the meta',
  r5.d.headline === 'Technical Recruiter at TCS', JSON.stringify(r5.d.headline));

section('a bio is not a job title');
const longBio = 'I am a passionate HR professional with over eight years of experience across recruitment, employer branding and stakeholder management in the technology industry. '.repeat(3);
const r6 = run('Rohini Asutkar | LinkedIn', longBio);
check('rejects a long bio', r6.d.headline === '', JSON.stringify(r6.d.headline));

const multiLine = 'Technical Recruiter at TCS\nHiring now\nPing me';
const r7 = run('Rohini Asutkar | LinkedIn', multiLine);
check('rejects a multi-line meta', r7.d.headline === '', JSON.stringify(r7.d.headline));

section('the honest empty badge');
const emptyBadge = (r3.prefillRole || r3.prefillCompany)
  ? r3.api.classifyHeadline([r3.prefillRole, r3.prefillCompany].filter(Boolean).join(' | ')).label
  : 'Nothing detected: type role and company';
check('badge says nothing was detected',
  emptyBadge === 'Nothing detected: type role and company', JSON.stringify(emptyBadge));

finish('detect-test');
