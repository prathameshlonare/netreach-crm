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
  education: "College Graduate (2026)",
  targetRoles: "Software / Cloud / DevOps Engineer",
  coreSkills: "Git, Linux, Python, Docker, CI/CD",
  projects: [
    {
      name: "Portfolio Project",
      highlights: "Production-ready application, automated CI/CD pipeline, containerized services"
    }
  ]
};

var _persProfile = (typeof PERSONAL_PROFILE !== "undefined" && PERSONAL_PROFILE) || (typeof window !== "undefined" && window.PERSONAL_PROFILE);
var _persContacts = (typeof PERSONAL_CONTACTS !== "undefined" && Array.isArray(PERSONAL_CONTACTS)) ? PERSONAL_CONTACTS : (typeof window !== "undefined" && Array.isArray(window.PERSONAL_CONTACTS) ? window.PERSONAL_CONTACTS : []);
var _persTargets = (typeof PERSONAL_TARGETS !== "undefined" && Array.isArray(PERSONAL_TARGETS)) ? PERSONAL_TARGETS : (typeof window !== "undefined" && Array.isArray(window.PERSONAL_TARGETS) ? window.PERSONAL_TARGETS : []);

// Use personal profile if defined in personal-data.js, else fallback to default blueprint
var PROFILE = _persProfile || DEFAULT_PROFILE;

// Initial Contacts & Targets are loaded authoritatively from NETWORKING-STATE.json via API
var INITIAL_CONTACTS = [];
var INITIAL_TARGETS = [];

// --- STATUS & TIER METADATA ---
var STATUS_META = {
  not_contacted: { label: "Not Contacted", bg: "bg-surface-800 text-slate-400 border-surface-700", dot: "bg-slate-400" },
  messaged: { label: "Messaged", bg: "bg-blue-950/70 text-blue-300 border-blue-800/60", dot: "bg-blue-400" },
  follow_up_due: { label: "Follow-Up Due", bg: "bg-amber-950/70 text-amber-300 border-amber-800/60", dot: "bg-amber-400" },
  bump_sent: { label: "Bump Sent (Touch 2)", bg: "bg-orange-950/70 text-orange-300 border-orange-800/60", dot: "bg-orange-400" },
  replied: { label: "Replied", bg: "bg-emerald-950/70 text-emerald-300 border-emerald-800/60", dot: "bg-emerald-400" },
  referred: { label: "Referred / Applied", bg: "bg-purple-950/70 text-purple-300 border-purple-800/60", dot: "bg-purple-400" },
  interview: { label: "Interview / Won", bg: "bg-cyan-950/70 text-cyan-300 border-cyan-800/60", dot: "bg-cyan-400" },
  closed: { label: "Archived / Closed", bg: "bg-rose-950/60 text-rose-300 border-rose-900/40", dot: "bg-rose-500" }
};

var TIER_META = {
  1: { label: "Tier 1: Hiring & Decision Maker", short: "T1", badge: "bg-rose-950/80 text-rose-300 border-rose-800/60" },
  2: { label: "Tier 2: Senior & SRE / Lead", short: "T2", badge: "bg-indigo-950/80 text-indigo-300 border-indigo-800/60" },
  3: { label: "Tier 3: Engineer & Peer", short: "T3", badge: "bg-surface-800 text-slate-300 border-surface-700" }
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
      var resume = PROFILE.resumeUrl || PROFILE.resumeFileName || "";
      var portfolio = PROFILE.portfolio ? ("\nPortfolio: " + PROFILE.portfolio) : "";
      var ask = co ? ("Are there any upcoming fresher or intern cloud engineering openings at " + co + "? If so, I would appreciate the chance to apply.") : "Are there any upcoming fresher or intern cloud engineering openings on your team? If so, I would appreciate the chance to apply.";

      return "Hi " + name + ",\n\nI am " + myName + ", graduating in 2026 and targeting entry-level Cloud / DevOps roles.\n\nI recently built a serverless voting platform on AWS (Lambda, DynamoDB, API Gateway) that supported 500+ active users with a <0.1% error rate.\n\n" + ask + "\n\nResume: " + resume + portfolio + "\n\nThank you,\n" + myName;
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
      var portfolio = PROFILE.portfolio ? ("\nPortfolio: " + PROFILE.portfolio) : "";
      var teamPhrase = co ? ("on the engineering team at " + co) : "in cloud infrastructure";
      var hirePhrase = co ? ("or does " + co + " hire primarily through campus drives?") : "or does your company hire primarily through campus drives?";

      return "Hi " + name + ",\n\nI am " + myFirst + ", an aspiring cloud engineer graduating in 2026. I build hands-on infrastructure projects with AWS, Terraform, and Docker.\n\nI noticed your work " + teamPhrase + ". Does your team bring on fresher or intern engineers, " + hirePhrase + portfolio + "\n\nThanks for your time,\n" + myFirst;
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
      var resume = PROFILE.resumeUrl || PROFILE.resumeFileName || "";

      return "Hi " + name + ",\n\nI am " + myFirst + ", an engineering student preparing for entry-level DevOps and Cloud Support roles.\n\nI built a serverless voting platform on AWS (6 Lambdas, DynamoDB, API Gateway) handling 500+ active users, and a 20-microservice accommodation backend automated with CloudFormation.\n\nIf you have 2 minutes, would you be open to taking a look at my resume to see if the project depth reads clearly from a senior engineer's perspective?\n\nResume: " + resume + "\n\nNo worries if you are tight on time.\n\nBest,\n" + myFirst;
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
      var resume = PROFILE.resumeUrl || PROFILE.resumeFileName || "";

      return "Hi " + name + ",\n\nI am " + myFirst + ", graduating in 2026 and preparing for entry-level cloud and DevOps roles.\n\nWould you be open to giving a quick 2-minute glance at my resume from a recruiter screening perspective? I want to make sure my AWS project metrics and technical foundation read clearly.\n\nResume: " + resume + "\n\nNo pressure at all, and thank you for your time.\n\nBest,\n" + myFirst;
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
      var resume = PROFILE.resumeUrl || PROFILE.resumeFileName || "";
      var portfolio = PROFILE.portfolio ? ("\nPortfolio: " + PROFILE.portfolio) : "";
      var ask = co ? ("Does " + co + " have any upcoming fresher or intern openings on your cloud teams?") : "Does your team have any upcoming fresher or intern openings on your cloud teams?";

      return "Hi " + name + ",\n\nI am " + myName + ", graduating in 2026 and targeting junior Cloud / DevOps engineering roles.\n\nI have built production-style projects on AWS, including a serverless voting platform (6 Lambdas, DynamoDB) handling 500+ active users with <0.1% error rate.\n\n" + ask + " If you have 2 minutes, I would also welcome any quick feedback on my profile.\n\nResume: " + resume + portfolio + "\n\nThank you,\n" + myName;
    }
  },
  {
    id: "followup_bump",
    category: "Follow-Up",
    name: "5-7 Day Follow-Up Bump",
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
