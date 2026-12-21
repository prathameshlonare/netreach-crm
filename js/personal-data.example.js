// ==========================================================
// EXAMPLE PERSONAL DATA (TEMPLATE FOR CONTRIBUTORS / USERS)
// ==========================================================
// Copy or rename this file to 'personal-data.js' if you want
// to define your own offline profile, contacts, and target companies.
// 'personal-data.js' is safely excluded by .gitignore.

window.PERSONAL_PROFILE = {
  name: "Your Name",
  email: "your.email@example.com",
  phone: "+1-555-0199",
  linkedin: "https://linkedin.com/in/yourprofile",
  github: "https://github.com/yourhandle",
  portfolio: "https://yourportfolio.com",
  resumeFileName: "resume.pdf",
  resumeUrl: "",
  education: "Degree (Graduation Year), University",
  graduationYear: "2026",
  location: "City, State (open to relocate)",
  targetRoles: "Software Engineer / Cloud Engineer / DevOps",
  coreSkills: "Python, JavaScript, Docker, Linux, CI/CD, Git",
  // Templates insert projects[0] name + bullets into drafts. Put your
  // strongest project first. One bullet per achievement, each with a real
  // number where you have one (users, latency, cost, error rate).
  projects: [
    {
      name: "Portfolio Project",
      bullets: ["Key achievement with scale metric", "Second achievement with technology used"]
    }
  ]
};

// Optional pre-seeded contacts (Leave empty [] to start with an empty CRM)
window.PERSONAL_CONTACTS = [];

// Optional pre-seeded target companies (Leave empty [] to start with an empty list)
window.PERSONAL_TARGETS = [];
