// ==========================================================
// NETWORKING CRM — CORE DATA & TEMPLATES
// This file contains shared metadata, defaults, and templates.
// Personal user data is isolated in 'personal-data.js' (gitignored).
// ==========================================================

// --- DEFAULT PROFILE BLUEPRINT ---
var DEFAULT_PROFILE = {
  name: "Your Name",
  email: "",
  phone: "",
  linkedin: "",
  github: "",
  portfolio: "",
  resumeFileName: "resume.pdf",
  resumeUrl: "",
  education: "Degree, University (Year)",
  graduationYear: "",
  location: "",
  targetRoles: "Software / Cloud / DevOps Engineer",
  coreSkills: "Git, Linux, Python, Docker, CI/CD",
  projects: [
    {
      name: "Portfolio Project",
      bullets: ["Production-ready application", "automated CI/CD pipeline", "containerized services"]
    }
  ]
};

var _persProfile = (typeof PERSONAL_PROFILE !== "undefined" && PERSONAL_PROFILE) || (typeof window !== "undefined" && window.PERSONAL_PROFILE);
var _persContacts = (typeof PERSONAL_CONTACTS !== "undefined" && Array.isArray(PERSONAL_CONTACTS)) ? PERSONAL_CONTACTS : (typeof window !== "undefined" && Array.isArray(window.PERSONAL_CONTACTS) ? window.PERSONAL_CONTACTS : []);
var _persTargets = (typeof PERSONAL_TARGETS !== "undefined" && Array.isArray(PERSONAL_TARGETS)) ? PERSONAL_TARGETS : (typeof window !== "undefined" && Array.isArray(window.PERSONAL_TARGETS) ? window.PERSONAL_TARGETS : []);

// Use personal profile if defined in personal-data.js, else fallback to default blueprint
var PROFILE = _persProfile || DEFAULT_PROFILE;

// Dynamic profile helpers. Templates read these instead of hardcoding
// any one person's projects, graduation year, or target roles. The local
// personal-data.js supplies the real values; the example file supplies
// placeholders shaped the same way.
function profileGradYear() {
  if (PROFILE.graduationYear) return String(PROFILE.graduationYear);
  var years = String(PROFILE.education || "").match(/\d{4}/g);
  return years ? years[years.length - 1] : "";
}

function profileIntro() {
  var year = profileGradYear();
  // First listed role only. A full slash list pushes touch-1 drafts
  // past the 65-word limit once the project sentence is included.
  var roles = String(PROFILE.targetRoles || "entry-level tech").split("/")[0].trim() || "entry-level tech";
  return (year ? year + " graduate" : "recent graduate") + " targeting " + roles + " roles";
}

function profileProjectText(p) {
  if (!p) return "";
  if (Array.isArray(p.bullets) && p.bullets.length) return p.bullets.join(", ");
  return p.highlights || "";
}

function profileProjectSentence() {
  var p = (PROFILE.projects || [])[0];
  var text = profileProjectText(p);
  if (p && text) return "I built " + (p.name || "a hands-on project") + ": " + text + ".";
  return "I build hands-on projects with Git, Linux, Docker, and CI/CD.";
}

// Initial Contacts & Targets are loaded authoritatively from NETWORKING-STATE.json via API
var INITIAL_CONTACTS = [];
var INITIAL_TARGETS = [];

// --- STATUS & TIER METADATA ---
var STATUS_META = {
  not_contacted: { label: "Not Contacted", bg: "bg-surface-700 text-surface-300 border-surface-600", dot: "bg-surface-500" },
  messaged: { label: "Messaged", bg: "bg-surface-700 text-surface-100 border-surface-600", dot: "bg-surface-100" },
  follow_up_due: { label: "Follow-Up Due", bg: "bg-surface-700 text-surface-100 border-surface-600", dot: "bg-brand-500" },
  bump_sent: { label: "Bump Sent (Touch 2)", bg: "bg-surface-700 text-surface-100 border-surface-600", dot: "bg-surface-100" },
  replied: { label: "Replied", bg: "bg-surface-700 text-surface-100 border-surface-600", dot: "bg-success-500" },
  referred: { label: "Referred / Applied", bg: "bg-surface-700 text-surface-100 border-surface-600", dot: "bg-surface-100" },
  interview: { label: "Interview / Won", bg: "bg-surface-700 text-surface-100 border-surface-600", dot: "bg-surface-100" },
  closed: { label: "Archived / Closed", bg: "bg-surface-700 text-surface-300 border-surface-600", dot: "bg-surface-500" }
};

var TIER_META = {
  1: { label: "Tier 1: Hiring & Decision Maker", short: "T1", badge: "bg-surface-700 text-surface-300 border-surface-600" },
  2: { label: "Tier 2: Senior & SRE / Lead", short: "T2", badge: "bg-surface-700 text-surface-300 border-surface-600" },
  3: { label: "Tier 3: Engineer & Peer", short: "T3", badge: "bg-surface-700 text-surface-300 border-surface-600" }
};

// --- MAHARASHTRA HOLIDAY CALENDAR ---
// Bundled 2026-2028 so the Dashboard day note works offline. Sources:
// 2026 MMRDA official public-holiday list; 2027 Maharashtra government list;
// 2028 estimated (Islamic festival dates may shift by a day until gazetted).
// Set HOLIDAY_FEED_URL to a JSON endpoint shaped
// { holidays: [{ date: "YYYY-MM-DD", name: "..." }] } and call
// refreshHolidayCalendar() when online; entries cache in localStorage and
// override/extend the bundled list. Empty URL means bundled data only.
var HOLIDAYS_MH = {
  '2026': [
    { d: '2026-01-26', n: 'Republic Day' }, { d: '2026-02-15', n: 'Mahashivratri' },
    { d: '2026-02-19', n: 'Chhatrapati Shivaji Maharaj Jayanti' }, { d: '2026-03-03', n: 'Holi (Second Day)' },
    { d: '2026-03-19', n: 'Gudhi Padwa' }, { d: '2026-03-21', n: 'Ramzan-Id (Id-ul-Fitr)' },
    { d: '2026-03-26', n: 'Ram Navami' }, { d: '2026-03-31', n: 'Mahavir Janmakalyanak' },
    { d: '2026-04-03', n: 'Good Friday' }, { d: '2026-04-14', n: 'Dr. Babasaheb Ambedkar Jayanti' },
    { d: '2026-05-01', n: 'Maharashtra Din' }, { d: '2026-05-01', n: 'Buddha Pournima' },
    { d: '2026-05-28', n: 'Bakri Id (Id-uz-Zuha)' }, { d: '2026-06-26', n: 'Moharum' },
    { d: '2026-08-15', n: 'Independence Day' }, { d: '2026-08-15', n: 'Parsi New Year (Shahenshahi)' },
    { d: '2026-08-26', n: 'Id-E-Milad' }, { d: '2026-09-14', n: 'Ganesh Chaturthi' },
    { d: '2026-10-02', n: 'Mahatma Gandhi Jayanti' }, { d: '2026-10-20', n: 'Dasara' },
    { d: '2026-11-08', n: 'Diwali Amavasya (Laxmi Pujan)' }, { d: '2026-11-10', n: 'Diwali (Bali Pratipada)' },
    { d: '2026-11-24', n: 'Guru Nanak Jayanti' }, { d: '2026-12-25', n: 'Christmas' }
  ],
  '2027': [
    { d: '2027-01-26', n: 'Republic Day' }, { d: '2027-02-19', n: 'Chhatrapati Shivaji Maharaj Jayanti' },
    { d: '2027-03-06', n: 'Maha Shivratri' }, { d: '2027-03-11', n: 'Id-ul-Fitr (Ramzan Id)' },
    { d: '2027-03-22', n: 'Holi (Second Day)' }, { d: '2027-03-26', n: 'Good Friday' },
    { d: '2027-04-07', n: 'Gudi Padwa' }, { d: '2027-04-14', n: 'Dr. Babasaheb Ambedkar Jayanti' },
    { d: '2027-04-15', n: 'Ram Navami' }, { d: '2027-04-18', n: 'Mahavir Jayanti' },
    { d: '2027-05-01', n: 'Maharashtra Day' }, { d: '2027-05-18', n: 'Bakrid (Id-uz-Zuha)' },
    { d: '2027-05-20', n: 'Buddha Purnima' }, { d: '2027-06-15', n: 'Muharram' },
    { d: '2027-08-15', n: 'Independence Day' }, { d: '2027-08-15', n: 'Id-e-Milad' },
    { d: '2027-08-15', n: 'Parsi New Year (Shahenshahi)' }, { d: '2027-09-04', n: 'Ganesh Chaturthi' },
    { d: '2027-10-02', n: 'Mahatma Gandhi Jayanti' }, { d: '2027-10-09', n: 'Dussehra (Vijaya Dashami)' },
    { d: '2027-10-29', n: 'Diwali (Lakshmi Pujan)' }, { d: '2027-10-30', n: 'Diwali (Bali Pratipada)' },
    { d: '2027-11-14', n: 'Guru Nanak Jayanti' }, { d: '2027-12-25', n: 'Christmas' }
  ],
  '2028': [
    { d: '2028-01-26', n: 'Republic Day' }, { d: '2028-02-19', n: 'Chhatrapati Shivaji Maharaj Jayanti' },
    { d: '2028-02-23', n: 'Maha Shivaratri' }, { d: '2028-02-27', n: 'Eid al-Fitr (estimated)' },
    { d: '2028-03-11', n: 'Holi' }, { d: '2028-03-27', n: 'Gudi Padwa' },
    { d: '2028-04-03', n: 'Ram Navami' }, { d: '2028-04-07', n: 'Mahavir Jayanti' },
    { d: '2028-04-14', n: 'Dr. B. R. Ambedkar Jayanti' }, { d: '2028-04-14', n: 'Good Friday' },
    { d: '2028-05-01', n: 'Maharashtra Day' }, { d: '2028-05-06', n: 'Eid al-Adha (estimated)' },
    { d: '2028-05-08', n: 'Buddha Purnima' }, { d: '2028-06-04', n: 'Muharram (estimated)' },
    { d: '2028-08-04', n: "Prophet's Birthday (estimated)" }, { d: '2028-08-14', n: 'Parsi New Year (Shahenshahi)' },
    { d: '2028-08-15', n: 'Independence Day' }, { d: '2028-08-23', n: 'Ganesh Chaturthi' },
    { d: '2028-09-27', n: 'Dussehra' }, { d: '2028-10-02', n: 'Mahatma Gandhi Jayanti' },
    { d: '2028-10-17', n: 'Diwali (Lakshmi Pujan)' }, { d: '2028-10-18', n: 'Diwali (Bali Pratipada)' },
    { d: '2028-11-02', n: 'Guru Nanak Jayanti' }, { d: '2028-12-25', n: 'Christmas' }
  ]
};
var HOLIDAY_FEED_URL = '';
var HOLIDAY_CACHE_KEY = 'crm_holidays_cache_v1';

function parseHolidayFeed(json) {
  var out = [];
  var list = (json && json.holidays) || [];
  if (!Array.isArray(list)) return out;
  list.forEach(function (h) {
    if (!h || typeof h.name !== 'string' || !h.name) return;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(h.date || '');
    if (!m) return;
    var mo = +m[2], dy = +m[3];
    if (mo < 1 || mo > 12 || dy < 1 || dy > 31) return;
    out.push({ d: h.date, n: h.name });
  });
  return out;
}

function getCachedHolidays() {
  try {
    var raw = localStorage.getItem(HOLIDAY_CACHE_KEY);
    if (!raw) return [];
    return parseHolidayFeed(JSON.parse(raw));
  } catch (e) {
    return [];
  }
}

// Fetch the latest calendar when online and cache it locally. Resolves false
// (bundled data stays in use) when no feed URL is configured, fetch is
// unavailable, or the response is unusable. Never throws.
function refreshHolidayCalendar() {
  if (!HOLIDAY_FEED_URL || typeof fetch !== 'function') return Promise.resolve(false);
  return fetch(HOLIDAY_FEED_URL)
    .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
    .then(function (json) {
      var entries = parseHolidayFeed(json);
      if (!entries.length) return false;
      try {
        localStorage.setItem(HOLIDAY_CACHE_KEY, JSON.stringify({ fetchedAt: new Date().toISOString().slice(0, 10), holidays: entries }));
      } catch (e) { /* cache is best-effort; bundled data remains */ }
      return true;
    })
    .catch(function () { return false; });
}

function getDayNote(dateObj) {
  var dow = dateObj.getDay();
  var isWeekend = (dow === 0 || dow === 6);
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  var ymd = dateObj.getFullYear() + '-' + pad2(dateObj.getMonth() + 1) + '-' + pad2(dateObj.getDate());
  var names = [];
  (HOLIDAYS_MH[String(dateObj.getFullYear())] || []).forEach(function (h) {
    if (h.d === ymd) names.push(h.n);
  });
  getCachedHolidays().forEach(function (h) {
    if (h.d === ymd && names.indexOf(h.n) === -1) names.push(h.n);
  });
  var weekday = dateObj.toLocaleDateString('en-GB', { weekday: 'long' });
  if (isWeekend && names.length) return { kind: 'both', label: weekday + ' · Weekend · ' + names[0], names: names };
  if (names.length) return { kind: 'holiday', label: names[0] + ' · Holiday', names: names };
  if (isWeekend) return { kind: 'weekend', label: weekday + ' · Weekend', names: names };
  return null;
}

// Attempt a refresh once per session when a feed URL is configured; failures
// are silent because bundled data already covers 2026-2028 offline.
if (typeof window !== 'undefined' && HOLIDAY_FEED_URL) {
  try {
    if (!sessionStorage.getItem('crm_holiday_refresh_tried')) {
      sessionStorage.setItem('crm_holiday_refresh_tried', '1');
      refreshHolidayCalendar();
    }
  } catch (e) { /* storage unavailable: skip refresh */ }
}

// --- DEFAULT OUTREACH TEMPLATES ---
var DEFAULT_TEMPLATES = [
  {
    id: "job_inquiry_hr",
    category: "Job Inquiry",
    name: "To HR / Talent Acquisition (Job Inquiry)",
    description: "Direct, metric-backed inquiry about fresher cloud openings",
    isCustom: false,
    render: function (c, t) {
      var co = c.company || (t && t.company);
      var name = (c.name || "there").split(" ")[0];
      var myName = PROFILE.name || "there";
      var ask = co ? ("Any fresher or intern openings coming up at " + co + "? I would value a chance to apply.") : "Any fresher or intern openings coming up on your team? I would value a chance to apply.";

      return "Hi " + name + ",\n\nI am " + myName + ", a " + profileIntro() + ". " + profileProjectSentence() + "\n\n" + ask + "\n\nHappy to share my 1-page resume if useful.\n\nThank you,\n" + myName;
    }
  },
  {
    id: "job_inquiry_devops",
    category: "Job Inquiry",
    name: "To Engineers & Peers (Asking About Openings)",
    description: "Peer inquiry on team structure and entry-level intake",
    isCustom: false,
    render: function (c, t) {
      var co = c.company || (t && t.company);
      var name = (c.name || "there").split(" ")[0];
      var myFirst = (PROFILE.name || "there").split(" ")[0];
      var teamPhrase = co ? ("on the engineering team at " + co) : "in your field";

      return "Hi " + name + ",\n\nI am " + myFirst + ", a " + profileIntro() + ". " + profileProjectSentence() + "\n\nI noticed your work " + teamPhrase + ". Does your team take on fresher or intern engineers, or mainly hire through campus drives?\n\nThanks for your time,\n" + myFirst;
    }
  },
  {
    id: "resume_review_senior",
    category: "Resume Review",
    name: "To Senior / Lead Engineers (Resume Feedback)",
    description: "Build rapport by asking for 2-minute review on real AWS project bullets",
    isCustom: false,
    render: function (c, t) {
      var name = (c.name || "there").split(" ")[0];
      var myFirst = (PROFILE.name || "there").split(" ")[0];

      return "Hi " + name + ",\n\nI am " + myFirst + ", a " + profileIntro() + ". " + profileProjectSentence() + "\n\nIf you have 2 minutes, would you give my resume a gut-check from a senior perspective?\n\nNo worries if you are busy.\n\nBest,\n" + myFirst;
    }
  },
  {
    id: "resume_review_hr",
    category: "Resume Review",
    name: "To HR / Recruiter (ATS & Screening Check)",
    description: "Recruiter screening glance for entry-level cloud applicants",
    isCustom: false,
    render: function (c, t) {
      var name = (c.name || "there").split(" ")[0];
      var myFirst = (PROFILE.name || "there").split(" ")[0];

      return "Hi " + name + ",\n\nI am " + myFirst + ", a " + profileIntro() + ". " + profileProjectSentence() + "\n\nWould you give my resume a 2-minute screening glance? I want the project depth to read clearly. Happy to share it if useful.\n\nThank you,\n" + myFirst;
    }
  },
  {
    id: "fresher_inquiry_review",
    category: "Job & Guidance",
    name: "Target Company Openings + Portfolio Glance",
    description: "Clean target company inquiry backed by live AWS project metrics",
    isCustom: false,
    render: function (c, t) {
      var co = c.company || (t && t.company);
      var name = (c.name || "there").split(" ")[0];
      var myName = PROFILE.name || "there";
      var ask = co ? ("Does " + co + " have upcoming fresher or intern openings on its teams?") : "Does your team have upcoming fresher or intern openings?";

      return "Hi " + name + ",\n\nI am " + myName + ", a " + profileIntro() + ". " + profileProjectSentence() + "\n\n" + ask + " Happy to share my resume if useful, and any feedback is welcome.\n\nThank you,\n" + myName;
    }
  },
  {
    id: "followup_bump",
    category: "Follow-Up",
    name: "5 Day Follow-Up Bump",
    description: "Respectful, zero-pressure follow-up under 35 words",
    isCustom: false,
    render: function (c, t) {
      var name = (c.name || "there").split(" ")[0];
      var myFirst = (PROFILE.name || "there").split(" ")[0];
      return "Hi " + name + ",\n\nCircling back briefly on my earlier note. If you have 2 minutes sometime this week, I would still value your input. If not, no problem at all.\n\nBest,\n" + myFirst;
    }
  },
  {
    id: "thank_you",
    category: "Follow-Up",
    name: "Thank You & Acknowledgment",
    description: "Send immediately after receiving feedback, advice, or a response",
    isCustom: false,
    render: function (c, t) {
      var name = (c.name || "there").split(" ")[0];
      var myFirst = (PROFILE.name || "there").split(" ")[0];
      return "Hi " + name + ",\n\nThank you for taking the time to reply and share your advice. I really appreciate your perspective and will apply it right away.\n\nBest,\n" + myFirst;
    }
  }
];
