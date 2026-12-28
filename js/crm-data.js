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
