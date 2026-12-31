const http = require('http');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const STATE_FILE = path.join(ROOT, 'NETWORKING-STATE.json');
const PROFILE_FILE = path.join(ROOT, 'js', 'personal-data.js');

// First run on a fresh clone: create the state file from the tracked
// empty template so imports work before the user ever opens the CRM.
if (!fs.existsSync(STATE_FILE)) {
  try {
    fs.writeFileSync(STATE_FILE, fs.readFileSync(path.join(ROOT, 'config', 'state.example.json'), 'utf8'), 'utf8');
    console.log('Created NETWORKING-STATE.json from state.example.json');
  } catch (e) {
    console.log('No state file and template missing: ' + e.message);
  }
}
const PORT = 3001;

// Local calendar date (YYYY-MM-DD), matching the client's todayStr() in
// js/crm-icons.js. UTC here reset daily counters at 05:30 in IST.
function todayLocal() {
  return new Date().toLocaleDateString('en-CA');
}

// Optimistic concurrency for the dashboard PUT: every state write bumps the
// revision, and a PUT must present the revision it loaded. A stale tab gets
// 409 instead of silently overwriting a newer save.
function nextRevision(state) {
  state.revision = (typeof state.revision === 'number' ? state.revision : 0) + 1;
  return state.revision;
}

// Atomic JSON write: temp file in the same folder plus rename, so a crash
// mid-write can never leave a truncated state file behind.
function atomicWriteJson(file, obj) {
  const tmp = file + '.tmp.' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

const MAX_BODY_BYTES = 10 * 1024 * 1024;

// Reads a request body with a hard cap. Oversized bodies keep draining (so
// the 413 response can still be sent) but nothing is accumulated.
function readBody(req, limit, cb) {
  let body = '';
  let size = 0;
  let settled = false;
  req.on('data', (c) => {
    size += c.length;
    if (size <= limit) body += c;
  });
  req.on('end', () => {
    if (settled) return;
    settled = true;
    if (size > limit) cb(new Error('payload too large'));
    else cb(null, body);
  });
  req.on('error', (e) => {
    if (settled) return;
    settled = true;
    cb(e);
  });
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

// Trusted browser origins: the dashboard itself (any localhost port, so
// test copies on alternate ports keep working) and the Firefox extension.
// No-origin requests (curl, same-process clients) are local-tool trusted.
function allowedOrigin(origin) {
  if (!origin) return true;
  if (origin.startsWith('moz-extension://')) return true;
  try {
    const u = new URL(origin);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  } catch (e) { return false; }
}

function corsOriginFor(req) {
  const o = req.headers.origin;
  return o && allowedOrigin(o) ? o : 'http://localhost:3001';
}

function send(res, code, body, type, extraHeaders) {
  const headers = Object.assign({
    'Content-Type': type || 'application/json',
    'Access-Control-Allow-Origin': res._acao || 'http://localhost:3001',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY'
  }, extraHeaders || {});
  res.writeHead(code, headers);
  res.end(body);
}

// --- Import-boundary normalization -----------------------------------------
// The extension only sanitizes inside its scrape path, so profile sync used to
// write raw text straight into state: "Worc Consultancy Pvt Ltd · " as a
// company, "Specializing in Mobile & Web Development" as a company. Doing it
// here fixes every automated writer in one place instead of per path.
//
// NOTE: PUT /api/state (the CRM's own full-state save) is deliberately NOT
// normalized. Sanitizing there would silently rewrite existing records on
// every save, which is a data decision, not a validation one.
//
// KEEP IN SYNC with sanitizeCompany()/sanitizeRole() in extension/content.js.

// Returns '' when the input is empty or becomes empty after cleaning, so the
// caller decides whether that means "fall back to Unverified" or "nothing to
// write". The caller must not conflate the two: a profile-sync form holding
// only separators has to count as empty, not overwrite a real job title.
function cleanRole(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
    // Leading/trailing separators. LinkedIn headlines are " · "-separated, so
    // a cut segment often leaves the separator behind: "Senior SRE ·".
    // KEEP IN SYNC with sanitizeRole() in extension/content.js.
    .replace(/^[\s|\-–—:\u00b7\u2022]+/, '')
    .replace(/[\s|\-–—:\u00b7\u2022]+$/, '')
    .trim();
}

function stripAtCompany(role) {
  if (!role || typeof role !== 'string') return '';
  const atIdx = role.search(/\s+(?:at|@)\s+/i);
  if (atIdx > 0) {
    const candidate = role.slice(0, atIdx).trim();
    if (candidate.length >= 3) return candidate;
  }
  return role;
}

const TAGLINE_REGEX = /^(building|specializing|leading|seeking|helping|creating|driving|enabling|passionate|focused|certified|dedicated|empowering|\d+\+?\s*years?)/i;

// Corporate legal suffixes only. "technologies", "solutions", "services" and
// "consultancy" are part of real company names: treating them as suffixes
// stored "Tata Consultancy Services" as "Tata" and "Amazon Web Services" as
// "Amazon Web", and neither matched a target company.
function cleanCompany(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\b(pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|inc\.?|llc|corp\.?|corporation)\b/gi, '')
    // Trailing separators LinkedIn leaves behind, e.g. "Worc Consultancy Pvt Ltd · ".
    .replace(/[\s,.,\-\u00b7\u2022|]+$/, '')
    .trim();
}

function clampTier(v, fallback) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(3, Math.max(1, Math.round(n)));
}

const HR_REGEX = /\b(human resources|hr\b|talent acquisition|technical recruiter|recruiter|recruitment|talent partner|head of talent|hiring manager|recruitment lead|talent scout|sourcer|people operations|people partner|talent lead|talent specialist|talent director|talent manager|talent advisor|talent consultant|recruitment manager|staffing specialist|staffing manager|staffing lead|staffing)\b/i;
const STUDENT_REGEX = /\b(student|intern(?:ship)?|fresher|trainee|undergrad(?:uate)?|aspiring|learner|enthusiast)\b/i;
const SENIOR_REGEX = /\b(senior|sr\.?|lead|staff|principal|architect(?!\w)|engineering manager|manager|mgr|assistant manager|deputy manager|solutions manager|product manager|program manager|delivery manager|operations manager|general manager|director|head of|technical head|sre lead|cloud architect|vp|vice president|avp|svp|evp|chief|cto|cio|ciso|ceo|founder|co-founder|partner|owner)\b/i;

function inferTier(role, headline, fallbackTier) {
  const roleText = (role || '').trim();
  const headlineText = (headline || '').trim();
  const text = roleText || headlineText;
  if (!text || text === 'Unverified') {
    return clampTier(fallbackTier, 3);
  }
  if (HR_REGEX.test(roleText) || HR_REGEX.test(headlineText)) {
    return 1;
  }
  // Senior signals in the headline beat tagline words in an extracted role
  // ("Tech Enthusiast | Director of Engineering"): matches the extension
  // classifier, which the equivalence test in classify-test.js pins down.
  if (SENIOR_REGEX.test(roleText) || SENIOR_REGEX.test(headlineText)) {
    return 2;
  }
  if (STUDENT_REGEX.test(roleText)) {
    return 3;
  }
  return 3;
}

// Deliberately conservative: flag only missing or unusable data. The previous
// rule also flagged every tier 3, which would have queued the entire peer set
// and made the queue unworkable. One function, so a wider rule is a one-line
// change here.
function computeNeedsReview(c) {
  return !c.role || c.role === 'Unverified' || !c.company;
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';
  if (urlPath.startsWith('/api/')) return false;
  // Hidden segments (.git, .superpowers, ...) are never served, not even the
  // SPA shell: extensionless dot-paths must not bypass the allowlist below.
  if (urlPath.split('/').some(function (s) { return s.length > 1 && s.charAt(0) === '.'; })) {
    send(res, 404, 'not found', 'text/plain');
    return true;
  }
  // SPA fallback: extensionless paths are client routes, serve the shell.
  if (!path.extname(urlPath)) {
    try {
      send(res, 200, fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), MIME['.html'], { 'Cache-Control': 'no-cache, must-revalidate' });
      return true;
    } catch (e) { return false; }
  }
  const filePath = path.normalize(path.join(ROOT, urlPath));
  if (!filePath.startsWith(ROOT)) { send(res, 403, 'forbidden', 'text/plain'); return true; }
  // Static allowlist: only dashboard assets. State files, backups, .git and
  // docs must never be web-readable just because they sit in this folder.
  const rel = path.relative(ROOT, filePath).split(path.sep).join('/');
  const isDashboardAsset = rel === 'index.html'
    || rel === 'favicon.svg' || rel === 'favicon.ico'
    || rel === 'manifest.webmanifest' || rel === 'sw.js'
    || rel.startsWith('icons/')
    || (rel.startsWith('js/') && !rel.endsWith('.backup.js'))
    || rel.startsWith('css/') || rel.startsWith('vendor/');
  if (!isDashboardAsset) { send(res, 404, 'not found', 'text/plain'); return true; }
  try {
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) throw new Error('is_dir');
    const ext = path.extname(filePath).toLowerCase();
    // App code and shell files revalidate every load so updates land
    // immediately; vendored libraries are immutable enough to cache.
    const cacheControl = rel.startsWith('vendor/')
      ? 'public, max-age=3600'
      : 'no-cache, must-revalidate';
    send(res, 200, fs.readFileSync(filePath), MIME[ext] || 'application/octet-stream', { 'Cache-Control': cacheControl });
  } catch (e) {
    send(res, 404, 'not found', 'text/plain');
  }
  return true;
}

const server = http.createServer((req, res) => {
  res._acao = corsOriginFor(req);
  if (req.url.split('?')[0].startsWith('/api/') && !allowedOrigin(req.headers.origin)) {
    send(res, 403, JSON.stringify({ error: 'origin not allowed' }));
    return;
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': res._acao, 'Access-Control-Allow-Methods': 'GET,PUT,POST,PATCH,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    res.end();
    return;
  }

  if (req.url.split('?')[0] === '/api/state' && req.method === 'GET') {
    try {
      send(res, 200, fs.readFileSync(STATE_FILE, 'utf8'), 'application/json', { 'Cache-Control': 'no-cache, no-store, must-revalidate' });
    } catch (e) {
      send(res, 500, JSON.stringify({ error: 'read failed: ' + e.message }));
    }
    return;
  }

  if (req.url.split('?')[0] === '/api/state' && req.method === 'PUT') {
    readBody(req, MAX_BODY_BYTES, (err, body) => {
      if (err) { send(res, 413, JSON.stringify({ error: 'payload too large' })); return; }
      try {
        const incoming = JSON.parse(body);
        if (!Array.isArray(incoming.contacts)) throw new Error('contacts array missing');
        let current = {};
        try { current = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) { current = {}; }
        const currentRevision = typeof current.revision === 'number' ? current.revision : 0;
        if (incoming.revision !== currentRevision) {
          send(res, 409, JSON.stringify({ error: 'stale state: reload before saving', revision: currentRevision }));
          return;
        }

        // Safety backup before mutation
        const backupFile = path.join(ROOT, 'NETWORKING-STATE.backup.json');
        if (current && Array.isArray(current.contacts) && current.contacts.length > 0) {
          fs.writeFileSync(backupFile, JSON.stringify(current, null, 2), 'utf8');
        }

        const today = todayLocal();

        // Protect newly imported contacts on disk from being dropped if browser tab had older state
        const incomingIds = new Set(incoming.contacts.map(c => c.id));
        const diskContacts = Array.isArray(current.contacts) ? current.contacts : [];
        const missingImported = diskContacts.filter(c => {
          if (incomingIds.has(c.id)) return false;
          const isImported = c.history && c.history.some(h => h.action === 'imported');
          const isCreatedToday = c.createdAt === today;
          return isImported || isCreatedToday;
        });
        const contacts = incoming.contacts.concat(missingImported);
        const totalConnections = contacts.length;
        const contacted = contacts.filter(c => c.status && c.status !== 'not_contacted');
        const replied = contacts.filter(c => c.status === 'replied' || c.status === 'referred' || c.status === 'interview');
        const closed = contacts.filter(c => c.status === 'closed');
        const responseRate = contacted.length > 0 ? Math.round((replied.length / contacted.length) * 100) : 0;
        const todayMessaged = contacts.filter(c => {
          const hist = c.history || [];
          return hist.some(h => h.action === 'messaged' && h.date === today && (!h.note || !h.note.toLowerCase().includes('bump')));
        }).length;

        const updatedStats = {
          totalConnections,
          totalMessaged: contacted.length,
          totalReplied: replied.length,
          totalClosed: closed.length,
          responseRate,
          totalContacts: totalConnections
        };

        const dailyLog = Object.assign({}, current.dailyLog || {});
        if (!dailyLog[today]) {
          dailyLog[today] = { messagesSent: 0, repliesReceived: 0, followUpsSent: 0 };
        }
        dailyLog[today].messagesSent = todayMessaged;
        dailyLog[today].repliesReceived = contacts.filter(c => {
          const hist = c.history || [];
          return hist.some(h => (h.action === 'replied' || h.action === 'referred' || h.action === 'interview') && h.date === today);
        }).length;
        dailyLog[today].followUpsSent = contacts.filter(c => {
          const hist = c.history || [];
          return hist.some(h => h.action === 'bump_sent' && h.date === today);
        }).length;

        const merged = Object.assign({}, current, {
          contacts: contacts,
          targets: Array.isArray(incoming.targets) ? incoming.targets : (current.targets || []),
          stats: updatedStats,
          dailyLog: dailyLog,
          todayMessageCount: todayMessaged,
          lastSessionDate: today,
          version: current.version || '1.0',
          revision: currentRevision + 1,
        });
        atomicWriteJson(STATE_FILE, merged);
        send(res, 200, JSON.stringify({ ok: true, contacts: merged.contacts.length, revision: merged.revision }));
      } catch (e) {
        send(res, 400, JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  if (req.url.split('?')[0] === '/api/contacts/import' && req.method === 'POST') {
    readBody(req, MAX_BODY_BYTES, (err, body) => {
      if (err) { send(res, 413, JSON.stringify({ error: 'payload too large' })); return; }
      try {
        const incoming = JSON.parse(body);
        if (!Array.isArray(incoming.contacts)) throw new Error('contacts array required');

        let state = {};
        try {
          state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
        } catch (e) {
          throw new Error('Failed to read state file: ' + e.message);
        }

        // Create safety backup before mutation
        const backupFile = path.join(ROOT, 'NETWORKING-STATE.backup.json');
        fs.writeFileSync(backupFile, JSON.stringify(state, null, 2), 'utf8');

        const existingContacts = Array.isArray(state.contacts) ? state.contacts : [];
        const existingUrls = new Set(existingContacts.map(c => (c.linkedinUrl || '').trim().toLowerCase()).filter(Boolean));
        const existingNames = new Set(existingContacts.map(c => (c.name || '').trim().toLowerCase()).filter(Boolean));

        let maxId = existingContacts.reduce((max, c) => Math.max(max, typeof c.id === 'number' ? c.id : 0), 0);
        const today = todayLocal();
        const added = [];

        let skipped = 0;

        for (const item of incoming.contacts) {
          const name = (item.name || '').trim();

          // Validation: a contact with no name cannot be deduped, searched or
          // messaged. Storing it as "Unknown" quietly creates a record nobody
          // can act on, so it is rejected here and counted in the response.
          if (!name) { skipped += 1; continue; }

          const normUrl = (item.linkedinUrl || '').trim().toLowerCase();
          const normName = name.toLowerCase();

          if (normUrl && existingUrls.has(normUrl)) continue;
          if (normName && existingNames.has(normName)) continue;

          maxId += 1;

          const rawRole = stripAtCompany(cleanRole(item.role));
          const role = rawRole || 'Unverified';
          let company = cleanCompany(item.company);
          if (TAGLINE_REGEX.test(company) || company.split(/\s+/).length > 5) {
            company = '';
          }
          const tier = (item.tier !== undefined && item.tier !== null && item.tier !== '')
            ? clampTier(item.tier, inferTier(role, item.headline, 3))
            : inferTier(role, item.headline, 3);

          // Server-side truth rule. The extension can CLAIM a contact was
          // verified, but we only honor that claim when there is an actual
          // company name backing it. An empty company can never be verified,
          // no matter what the extension says.
          // 'confirmed' is the third state: a human typed the role/company in
          // the intake modal. Not an employment check, but not a blind regex
          // guess either — the CRM needs to tell those two apart.
          const claimedChecked = item.trust === 'checked' && !!item.isVerified;
          const hasCompany = !!company;
          const trust = (claimedChecked && hasCompany) ? 'checked'
                      : (item.trust === 'confirmed' ? 'confirmed' : 'guessed');
          const isVerified = trust === 'checked';
          const needsReview = computeNeedsReview({ role: role, company: company });

          const newContact = {
            id: maxId,
            name: name,
            role: role,
            headline: item.headline || '',
            company: company,
            tier: tier,
            trust: trust,
            isVerified: isVerified,
            needsReview: needsReview,
            signal: item.signal || '',
            notes: item.notes || 'Imported via Extension',
            status: 'not_contacted',
            templateUsed: '',
            firstContactDate: '',
            lastMessageDate: '',
            followUpDate: '',
            followUpSent: false,
            replyReceived: false,
            replyDetails: '',
            linkedinUrl: item.linkedinUrl || '',
            history: [{
              id: Date.now() + Math.random(),
              date: today,
              action: 'imported',
              note: 'Imported into CRM via Extension'
            }],
            createdAt: today,
            updatedAt: today
          };

          existingContacts.unshift(newContact);
          if (normUrl) existingUrls.add(normUrl);
          if (normName) existingNames.add(normName);
          added.push(newContact);
        }

        state.contacts = existingContacts;
        if (!state.stats) state.stats = {};
        state.stats.totalContacts = existingContacts.length;
        state.stats.totalConnections = existingContacts.length;
        nextRevision(state);

        atomicWriteJson(STATE_FILE, state);
        send(res, 200, JSON.stringify({
          ok: true,
          importedCount: added.length,
          skippedCount: skipped,
          needsReviewCount: added.filter(c => c.needsReview).length,
          totalContacts: existingContacts.length,
          revision: state.revision
        }));
      } catch (e) {
        send(res, 400, JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  // Profile form save (Wave 1.5). Regenerates js/personal-data.js with the
  // submitted profile while preserving PERSONAL_CONTACTS/PERSONAL_TARGETS
  // exactly as they are on disk. A file that fails to parse refuses the
  // save outright: a broken hand edit must never cost the contacts array.
  if (req.url.split('?')[0] === '/api/profile' && req.method === 'POST') {
    let body = '';
    let tooBig = false;
    req.on('data', (c) => {
      body += c;
      if (body.length > 100 * 1024) tooBig = true;
    });
    req.on('end', () => {
      try {
        if (tooBig) throw new Error('Profile payload too large (max 100 KB).');
        const incoming = JSON.parse(body);
        const raw = incoming && incoming.profile;
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('profile object required');

        const STRING_FIELDS = ['name', 'email', 'phone', 'linkedin', 'github', 'portfolio', 'resumeFileName', 'resumeUrl', 'education', 'graduationYear', 'location', 'targetRoles', 'coreSkills'];
        const profile = {};
        for (const f of STRING_FIELDS) {
          const v = raw[f] === undefined || raw[f] === null ? '' : String(raw[f]).trim();
          if (v.length > 500) throw new Error(f + ' is too long (max 500 chars).');
          profile[f] = v;
        }
        if (profile.name.replace(/\s+/g, '').length < 2) throw new Error('Name is required (at least 2 characters).');

        if (!Array.isArray(raw.projects)) throw new Error('projects array required');
        if (raw.projects.length > 10) throw new Error('At most 10 projects.');
        profile.projects = [];
        for (const item of raw.projects) {
          if (!item || typeof item !== 'object') continue;
          const pname = String(item.name || '').trim();
          if (pname.length > 120) throw new Error('Project name too long (max 120 chars).');
          let bullets = [];
          if (Array.isArray(item.bullets)) {
            for (const b of item.bullets) {
              if (typeof b !== 'string') continue;
              const t = b.trim();
              if (t) bullets.push(t);
            }
          }
          const joined = bullets.length ? bullets.join(', ') : String(item.highlights || '').trim();
          if (joined.length > 400) throw new Error('Project bullets too long (max 400 chars together).');
          if (!pname && !joined) continue;
          if (pname && !joined) throw new Error('Project "' + pname + '" needs at least one bullet point.');
          profile.projects.push({ name: pname, bullets: bullets, highlights: joined });
        }

        let existingContacts = [];
        let existingTargets = [];
        if (fs.existsSync(PROFILE_FILE)) {
          const sandbox = { window: {} };
          vm.createContext(sandbox);
          vm.runInContext(fs.readFileSync(PROFILE_FILE, 'utf8'), sandbox);
          existingContacts = Array.isArray(sandbox.window.PERSONAL_CONTACTS) ? sandbox.window.PERSONAL_CONTACTS : [];
          existingTargets = Array.isArray(sandbox.window.PERSONAL_TARGETS) ? sandbox.window.PERSONAL_TARGETS : [];
        }

        const esc = (v) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c');
        const generated =
          '// GENERATED by the CRM profile form (POST /api/profile).\n' +
          '// Hand edits to PERSONAL_PROFILE will be overwritten on the next\n' +
          '// form save. Hand editing still works between saves. Contacts and\n' +
          '// targets below are preserved from the previous file, never reset.\n' +
          'window.PERSONAL_PROFILE = ' + esc(profile) + ';\n' +
          'window.PERSONAL_CONTACTS = ' + esc(existingContacts) + ';\n' +
          'window.PERSONAL_TARGETS = ' + esc(existingTargets) + ';\n';

        if (fs.existsSync(PROFILE_FILE)) {
          fs.copyFileSync(PROFILE_FILE, path.join(ROOT, 'js', 'personal-data.backup.js'));
        }
        const tmpFile = path.join(ROOT, 'js', '.personal-data.tmp.js');
        fs.writeFileSync(tmpFile, generated, 'utf8');
        fs.renameSync(tmpFile, PROFILE_FILE);
        send(res, 200, JSON.stringify({ ok: true }));
      } catch (e) {
        send(res, 400, JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  // Permanent diagnostic sink for the extension's RSC tripwire (background.js).
  // The last check's raw response lands in parser-fixtures/last-fetched.html, so a
  // LinkedIn front-end change can be diagnosed from real data without a live repro.
  if (req.url.split('?')[0] === '/api/debug/save-html' && req.method === 'POST') {
    // Off by default. This endpoint writes raw page text to disk, so it
    // only runs when the owner starts the server with CRM_DEBUG=1.
    if (process.env.CRM_DEBUG !== '1') {
      send(res, 404, JSON.stringify({ error: 'not found' }));
      return;
    }
    readBody(req, MAX_BODY_BYTES, (err, body) => {
      if (err) { send(res, 413, JSON.stringify({ error: 'payload too large' })); return; }
      try {
        const parsed = JSON.parse(body);
        const dir = path.join(__dirname, 'parser-fixtures');
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        const file = path.join(dir, 'last-fetched.html');
        fs.writeFileSync(file, parsed.html || '', 'utf8');
        send(res, 200, JSON.stringify({ ok: true, bytes: (parsed.html || '').length }));
      } catch (e) {
        send(res, 400, JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  if (req.url.split('?')[0] === '/api/contacts/sync-profile' && (req.method === 'PATCH' || req.method === 'POST')) {
    readBody(req, MAX_BODY_BYTES, (err, body) => {
      if (err) { send(res, 413, JSON.stringify({ ok: false, error: 'payload too large' })); return; }
      try {
        const payload = JSON.parse(body);
        const { linkedinUrl, name, headline, verifiedRole, verifiedCompany } = payload;
        if (!linkedinUrl && !name) throw new Error('linkedinUrl or name required');

        let state = {};
        try { state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) {
          throw new Error('Failed to read state: ' + e.message);
        }

        const backupFile = path.join(ROOT, 'NETWORKING-STATE.backup.json');
        fs.writeFileSync(backupFile, JSON.stringify(state, null, 2), 'utf8');

        const normUrl = (linkedinUrl || '').split('?')[0].replace(/\/+$/, '').toLowerCase();
        const normName = (name || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');

        let target = state.contacts.find(c => {
          if (c.linkedinUrl && normUrl) {
            const cUrl = c.linkedinUrl.split('?')[0].replace(/\/+$/, '').toLowerCase();
            if (cUrl === normUrl) return true;
          }
          if (c.name && normName) {
            const cName = c.name.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
            if (cName === normName) return true;
          }
          return false;
        });

        const today = todayLocal();

        const newRole = cleanRole(verifiedRole);
        const newCompany = cleanCompany(verifiedCompany);
        // The guard is evaluated on the CLEANED values, so a form containing
        // only separators or emoji counts as empty. Evaluating it on the raw
        // text would let "|" through and overwrite a real job title with
        // "Unverified".
        const hasInput = !!newRole || !!newCompany;

        if (target) {
          // Guard. An empty form used to fall through here and rewrite tier
          // to 3, isVerified to false and trust to 'guessed' — quietly
          // destroying a real Employment Check result. Nothing typed means
          // nothing to write.
          if (!hasInput) {
            throw new Error('Nothing to sync: enter a job title or company first.');
          }

          // 'checked' means the Employment Check actually read the Experience
          // section. A hand-typed value never downgrades that.
          const wasChecked = target.trust === 'checked' && target.isVerified;

          if (newRole) target.role = newRole;
          if (newCompany) target.company = newCompany;
          if (headline && !target.headline) target.headline = headline;
          // Infer canonical tier based on updated role/headline, falling back to payload or existing tier
          target.tier = inferTier(newRole || target.role, headline || target.headline, payload.tier || target.tier || 3);

          if (!wasChecked) {
            target.trust = 'confirmed';
            target.isVerified = false;
          }

          // Role or company just changed, so the review flag has to follow.
          target.needsReview = computeNeedsReview(target);

          target.updatedAt = today;
          if (!target.history) target.history = [];
          target.history.push({
            id: Date.now() + Math.random(),
            date: today,
            action: 'profile_sync',
            note: 'Synced from profile: ' + (newRole || target.role) + (newCompany ? ' @ ' + newCompany : '')
          });
          nextRevision(state);
          atomicWriteJson(STATE_FILE, state);
          send(res, 200, JSON.stringify({ ok: true, updated: true, contact: target, revision: state.revision }));
        } else {
          let maxId = state.contacts.reduce((max, c) => Math.max(max, typeof c.id === 'number' ? c.id : 0), 0) + 1;
          const newContact = {
            id: maxId,
            name: name || 'Unknown',
            role: newRole || 'Unverified',
            headline: headline || '',
            company: newCompany,
            tier: inferTier(newRole, headline, payload.tier || 3),
            needsReview: computeNeedsReview({ role: newRole || 'Unverified', company: newCompany }),
            signal: 'Synced from LinkedIn Profile',
            notes: 'Imported & verified via Extension',
            status: 'not_contacted',
            templateUsed: '',
            firstContactDate: '',
            lastMessageDate: '',
            followUpDate: '',
            followUpSent: false,
            replyReceived: false,
            replyDetails: '',
            // Hand-typed, not employment-checked. Nobody ran the Experience
            // section parser over this record yet.
            isVerified: false,
            trust: hasInput ? 'confirmed' : 'guessed',
            linkedinUrl: linkedinUrl || '',
            history: [{
              id: Date.now() + Math.random(),
              date: today,
              action: 'imported',
              note: 'Imported & verified from profile page'
            }],
            createdAt: today,
            updatedAt: today
          };
          state.contacts.unshift(newContact);
          if (!state.stats) state.stats = {};
          state.stats.totalContacts = state.contacts.length;
          state.stats.totalConnections = state.contacts.length;
          nextRevision(state);
          atomicWriteJson(STATE_FILE, state);
          send(res, 200, JSON.stringify({ ok: true, created: true, contact: newContact, revision: state.revision }));
        }
      } catch (e) {
        send(res, 400, JSON.stringify({ ok: false, error: e.message }));
      }
    });
    return;
  }

  if (serveStatic(req, res)) return;
  send(res, 404, JSON.stringify({ error: 'not found' }));
});

server.listen(PORT, '127.0.0.1', () => console.log('CRM at http://localhost:' + PORT + ' | state: ' + STATE_FILE));
