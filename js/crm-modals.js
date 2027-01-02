// --- TOAST NOTIFICATION ---
function ToastNotification(props) {
  var isError = /failed|error/i.test(props.message || "");
  var closing = S(false);
  E(function () {
    closing[1](false);
    var totalMs = props.actionLabel ? 6000 : 3000;
    var tFade = setTimeout(function () { closing[1](true); }, Math.max(0, totalMs - 200));
    var tClose = setTimeout(props.onClose, totalMs);
    return function () { clearTimeout(tFade); clearTimeout(tClose); };
  }, [props.message, props.actionLabel]);

  return h("div", {
    role: "status",
    "aria-live": "polite",
    className: "fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 toast-anim " + (closing[0] ? "toast-closing " : "") + "flex items-center gap-3 bg-surface-800 border border-surface-600 text-surface-100 px-4 py-3 rounded-md",
    style: { boxShadow: "var(--shadow-float)" }
  },
    h("div", { className: "w-6 h-6 rounded-md flex items-center justify-center shrink-0 " + (isError ? "bg-brand-500/20 text-brand-500" : "bg-success-500/15 text-success-500") },
      h(Icon, { name: isError ? "alert" : "check", className: "w-3.5 h-3.5" })),
    h("div", { className: "text-xs font-medium pr-2" }, props.message),
    props.actionLabel ? h("button", {
      className: "text-xs font-semibold text-brand-500 hover:text-brand-600 shrink-0",
      onClick: props.onAction
    }, props.actionLabel) : null,
    h("button", {
      type: "button",
      "aria-label": "Dismiss notification",
      className: "text-surface-400 hover:text-surface-100 p-1",
      onClick: props.onClose
    }, h(Icon, { name: "x", className: "w-4 h-4" })));
}

// --- QUICK ASSET COPY MODAL ---
function QuickAssetsModal(props) {
  var onClose = props.onClose;
  var showToast = props.showToast;
  var copiedKey = S(null);
  var dialogRef = U(null);

  E(function () {
    var el = dialogRef.current;
    if (el && !el.open) {
      try { el.showModal(); } catch (e) {}
    }
  }, []);

  var assets = [
    { label: "Portfolio Website", value: PROFILE.portfolio, desc: "Live AWS architectures & project demos" },
    { label: "Resume PDF File Name", value: PROFILE.resumeFileName, desc: "Standard PDF attachment name for DMs" },
    { label: "LinkedIn Profile URL", value: PROFILE.linkedin, desc: "Direct profile link" },
    { label: "Email Address", value: PROFILE.email, desc: "Personal contact email" },
    { label: "Phone Number", value: PROFILE.phone, desc: "WhatsApp / Direct phone" },
    { label: "GitHub Portfolio", value: PROFILE.github, desc: "Projects and IaC code repositories" },
    { label: "Core Skills Summary", value: PROFILE.coreSkills, desc: "Pulled from your profile" }
  ].concat((PROFILE.projects || []).map(function (p) {
    return { label: "Project: " + (p.name || "Project"), value: (p.name || "") + " (" + profileProjectText(p) + ")", desc: "Pulled from your profile" };
  }));

  function copyVal(val, key) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(val).then(function () {
        copiedKey[1](key);
        showToast("Copied: " + val);
        setTimeout(function () { copiedKey[1](null) }, 1500);
      }).catch(function (err) {
        showToast("Clipboard failed: " + (err.message || "permission denied"));
      });
    } else {
      showToast("Clipboard API unavailable");
    }
  }

  return h("dialog", {
    ref: dialogRef,
    "aria-labelledby": "quick-assets-title",
    className: "crm-dialog fixed inset-0 z-50 flex items-center justify-center p-4",
    onCancel: function (e) { e.preventDefault(); onClose(); },
    onClick: function (e) { if (e.target === e.currentTarget) onClose(); }
  },
    h("div", {
      className: "bg-surface-800 border border-surface-600 rounded-[10px] max-w-xl w-full p-6 space-y-4 text-surface-100 modal-enter",
      style: { boxShadow: "var(--shadow-float)" },
      onClick: function (e) { e.stopPropagation(); }
    },
    h("div", { className: "flex items-center justify-between pb-3 border-b border-surface-600" },
      h("div", null,
        h("h3", { id: "quick-assets-title", className: "font-semibold text-surface-100 text-base flex items-center gap-2" },
          h(Icon, { name: "zap", className: "w-4 h-4 text-brand-500" }), "Quick Outreach Assets"),
        h("p", { className: "text-xs text-surface-400 mt-0.5" }, "One-click copy for snippets and credentials to paste into DMs")),
      h("button", { type: "button", "aria-label": "Close quick assets", className: "text-surface-400 hover:text-surface-100 p-1", onClick: onClose },
        h(Icon, { name: "x", className: "w-4 h-4" }))),

    h("div", { className: "space-y-2 max-h-96 overflow-y-auto pr-1" },
      assets.map(function (a, i) {
        var isCopied = copiedKey[0] === i;
        return h("div", {
          key: i,
          className: "p-3 bg-surface-850 hover:bg-surface-800 border border-surface-600/70 rounded-[10px] flex items-center justify-between gap-3 cursor-pointer transition-colors",
          onClick: function () { copyVal(a.value, i) }
        },
          h("div", { className: "min-w-0 flex-1" },
            h("div", { className: "font-semibold text-xs text-surface-100" }, a.label),
            h("div", { className: "text-[11px] font-mono text-brand-500 truncate mt-0.5" }, a.value),
            h("div", { className: "text-[11px] text-surface-400 mt-0.5" }, a.desc)),
          h("button", {
            type: "button",
            className: "px-3 py-1.5 rounded-md text-xs font-semibold shrink-0 transition-colors flex items-center gap-1 " + (isCopied ? "bg-success-500 text-surface-50" : "bg-surface-700 hover:bg-surface-100 text-surface-300 hover:text-surface-50")
          }, h(Icon, { name: isCopied ? "check" : "copy", className: "w-3.5 h-3.5" }), isCopied ? "Copied" : "Copy"));
      }))));
}

// --- PROFILE FORM MODAL ---
// Edits PROFILE (name, roles, projects). Save posts to POST /api/profile,
// which regenerates js/personal-data.js on the server while preserving
// the contacts/targets arrays. Reload after save so PROFILE refreshes.
function ProfileFormModal(props) {
  var onClose = props.onClose;
  var showToast = props.showToast || function () {};
  var dialogRef = U(null);

  E(function () {
    var el = dialogRef.current;
    if (el && !el.open) {
      try { el.showModal(); } catch (e) {}
    }
  }, []);

  var fName = S(PROFILE.name || "");
  var fGradYear = S(PROFILE.graduationYear || "");
  var fEducation = S(PROFILE.education || "");
  var fLocation = S(PROFILE.location || "");
  var fTargetRoles = S(PROFILE.targetRoles || "");
  var fCoreSkills = S(PROFILE.coreSkills || "");
  var fEmail = S(PROFILE.email || "");
  var fPhone = S(PROFILE.phone || "");
  var fLinkedin = S(PROFILE.linkedin || "");
  var fGithub = S(PROFILE.github || "");
  var fPortfolio = S(PROFILE.portfolio || "");
  var fResumeName = S(PROFILE.resumeFileName || "");
  var fResumeUrl = S(PROFILE.resumeUrl || "");

  var fErrors = S({});
  var saving = S(false);
  var confirmDiscard = S(false);

  function isProfileDirty() {
    return fName[0] !== (PROFILE.name || "") ||
      fGradYear[0] !== (PROFILE.graduationYear || "") ||
      fEducation[0] !== (PROFILE.education || "") ||
      fLocation[0] !== (PROFILE.location || "") ||
      fTargetRoles[0] !== (PROFILE.targetRoles || "") ||
      fCoreSkills[0] !== (PROFILE.coreSkills || "") ||
      fEmail[0] !== (PROFILE.email || "") ||
      fPhone[0] !== (PROFILE.phone || "") ||
      fLinkedin[0] !== (PROFILE.linkedin || "") ||
      fGithub[0] !== (PROFILE.github || "") ||
      fPortfolio[0] !== (PROFILE.portfolio || "") ||
      fResumeName[0] !== (PROFILE.resumeFileName || "") ||
      fResumeUrl[0] !== (PROFILE.resumeUrl || "") ||
      JSON.stringify(fProjects[0]) !== JSON.stringify(initialProjects);
  }

  function attemptClose() {
    if (isProfileDirty() && !confirmDiscard[0]) {
      confirmDiscard[1](true);
      return;
    }
    onClose();
  }

  function clearErr(key) {
    if (!fErrors[0][key]) return;
    var next = Object.assign({}, fErrors[0]);
    delete next[key];
    fErrors[1](next);
  }

  // Legacy profiles store one comma-joined highlights string. Split it
  // into bullet inputs on load. Splitting happens in the form only, so
  // the user sees every fragment and can fix or merge before saving.
  var initialProjects = (PROFILE.projects || []).map(function (p) {
    var bullets = [];
    if (Array.isArray(p.bullets) && p.bullets.length) {
      bullets = p.bullets.slice();
    } else if (p.highlights) {
      bullets = String(p.highlights).split(",").map(function (s) { return s.trim(); }).filter(Boolean);
    }
    if (!bullets.length) bullets = [""];
    return { name: p.name || "", bullets: bullets };
  });
  if (!initialProjects.length) initialProjects = [{ name: "", bullets: [""] }];
  var fProjects = S(initialProjects);

  function setProjectName(i, val) {
    var next = fProjects[0].slice();
    next[i] = { name: val, bullets: next[i].bullets.slice() };
    fProjects[1](next);
    clearErr("p" + i + "name");
  }

  function setBullet(i, j, val) {
    var next = fProjects[0].slice();
    var bullets = next[i].bullets.slice();
    bullets[j] = val;
    next[i] = { name: next[i].name, bullets: bullets };
    fProjects[1](next);
    clearErr("p" + i + "bullets");
  }

  function addBullet(i) {
    var next = fProjects[0].slice();
    next[i] = { name: next[i].name, bullets: next[i].bullets.concat([""]) };
    fProjects[1](next);
  }

  function removeBullet(i, j) {
    var next = fProjects[0].slice();
    var bullets = next[i].bullets.slice();
    bullets.splice(j, 1);
    if (!bullets.length) bullets = [""];
    next[i] = { name: next[i].name, bullets: bullets };
    fProjects[1](next);
  }

  function validateProfile() {
    var errs = {};
    if (fName[0].replace(/\s+/g, "").length < 2) errs.name = "Name is required (at least 2 characters).";
    var year = fGradYear[0].trim();
    if (year && (!/^\d{4}$/.test(year) || Number(year) < 1950 || Number(year) > 2100)) {
      errs.graduationYear = "Enter a 4-digit year like 2026, or leave blank.";
    }
    if (!fTargetRoles[0].trim()) errs.targetRoles = "Target roles are required. Drafts use the first role listed.";
    var email = fEmail[0].trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errs.email = "Enter a valid email, or leave blank.";
    var urlFields = [
      ["linkedin", fLinkedin[0]], ["github", fGithub[0]],
      ["portfolio", fPortfolio[0]], ["resumeUrl", fResumeUrl[0]]
    ];
    urlFields.forEach(function (pair) {
      var v = pair[1].trim();
      if (v && !/^https?:\/\//i.test(v)) errs[pair[0]] = "Enter a full URL starting with http:// or https://, or leave blank.";
    });
    var projects = fProjects[0];
    if (!projects.length) errs.projects = "Add at least one project.";
    projects.forEach(function (p, i) {
      if (!p.name.trim()) errs["p" + i + "name"] = "Project name is required.";
      var cleaned = p.bullets.map(function (b) { return b.trim(); });
      if (cleaned.some(function (b) { return b.length < 3; })) {
        errs["p" + i + "bullets"] = "Every bullet needs real text (at least 3 characters). Fill it or remove it.";
      }
      var joined = cleaned.filter(Boolean).join(", ");
      if (joined.length > 400) {
        errs["p" + i + "bullets"] = "Bullets together are " + joined.length + " characters. Limit is 400. Shorten or drop one.";
      }
      var seen = {};
      cleaned.forEach(function (b) {
        var k = b.toLowerCase();
        if (b && seen[k]) errs["p" + i + "bullets"] = "Duplicate bullet: \"" + b + "\".";
        seen[k] = true;
      });
    });
    return errs;
  }

  function handleSave() {
    var errs = validateProfile();
    fErrors[1](errs);
    if (Object.keys(errs).length) {
      showToast("Please fix the highlighted fields");
      return;
    }
    var profile = {
      name: fName[0], graduationYear: fGradYear[0], education: fEducation[0],
      location: fLocation[0], targetRoles: fTargetRoles[0], coreSkills: fCoreSkills[0],
      email: fEmail[0], phone: fPhone[0], linkedin: fLinkedin[0], github: fGithub[0],
      portfolio: fPortfolio[0], resumeFileName: fResumeName[0], resumeUrl: fResumeUrl[0],
      projects: fProjects[0].map(function (p) {
        return { name: p.name.trim(), bullets: p.bullets.map(function (b) { return b.trim(); }).filter(Boolean) };
      })
    };
    saving[1](true);
    fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile: profile })
    }).then(function (r) { return r.json(); }).then(function (data) {
      saving[1](false);
      if (data && data.ok) {
        if (typeof window !== "undefined" && window.PROFILE) {
          Object.assign(window.PROFILE, profile);
        }
        showToast("Profile saved");
        onClose();
      } else {
        showToast("Save failed: " + ((data && data.error) || "unknown error"));
      }
    }).catch(function () {
      saving[1](false);
      showToast("Save failed: server unreachable. Is node server.js running?");
    });
  }

  var inputCls = "w-full px-2.5 py-2 text-xs bg-surface-950 border border-surface-600 rounded-md text-surface-100 placeholder:text-surface-400 focus:outline-none focus:border-brand-500";

  function renderField(label, state, placeholder, errKey) {
    var err = errKey ? fErrors[0][errKey] : null;
    return h("div", null,
      h("label", { className: "block text-[12px] font-semibold text-surface-400 mb-1" }, label),
      h("input", {
        type: "text", value: state[0], placeholder: placeholder || "",
        onChange: function (e) {
          state[1](e.target.value);
          if (errKey) clearErr(errKey);
        },
        className: inputCls + (err ? " border-brand-500" : "")
      }),
      err ? h("div", { className: "text-[11px] text-brand-500 mt-1" }, err) : null);
  }

  return h("dialog", {
    ref: dialogRef,
    "aria-labelledby": "profile-form-title",
    className: "crm-dialog fixed inset-0 z-50 flex items-center justify-center p-4",
    onCancel: function (e) { e.preventDefault(); attemptClose(); },
    onClick: function (e) { if (e.target === e.currentTarget) attemptClose(); }
  },
    h("div", {
      className: "bg-surface-800 border border-surface-600 rounded-[10px] max-w-2xl w-full p-6 space-y-4 text-surface-100 modal-enter",
      style: { boxShadow: "var(--shadow-float)" },
      onClick: function (e) { e.stopPropagation(); }
    },
    h("div", { className: "flex items-start justify-between" },
      h("div", null,
        h("h3", { id: "profile-form-title", className: "font-semibold text-surface-100 text-base" }, "Your Profile"),
        h("p", { className: "text-xs text-surface-400 mt-0.5" }, "Saved to js/personal-data.js on this machine. Drafts and templates read from here.")),
      h("button", { type: "button", "aria-label": "Close profile form", className: "text-surface-400 hover:text-surface-100 p-1", onClick: attemptClose },
        h(Icon, { name: "x", className: "w-4 h-4" }))),
    confirmDiscard[0] ? h("div", { className: "px-4 py-2.5 rounded-md border border-surface-600 bg-surface-700 flex items-center justify-between gap-3" },
      h("span", { className: "text-xs text-brand-500" }, "Discard unsaved profile changes?"),
      h("div", { className: "flex items-center gap-2 shrink-0" },
        h("button", { type: "button", className: "px-2.5 py-1 text-xs text-surface-300 hover:text-surface-100", onClick: function () { confirmDiscard[1](false); } }, "Keep editing"),
        h("button", { type: "button", className: "px-2.5 py-1 rounded-md bg-surface-100 hover:bg-surface-200 text-surface-50 text-xs font-medium", onClick: onClose }, "Discard"))) : null,
    h("div", { className: "space-y-3 max-h-[65vh] overflow-y-auto pr-1" },
      h("div", { className: "grid grid-cols-2 gap-3" },
        renderField("Name", fName, "Your full name", "name"),
        renderField("Graduation Year", fGradYear, "e.g. 2026", "graduationYear")),
      h("div", { className: "grid grid-cols-2 gap-3" },
        renderField("Education", fEducation, "Degree, University"),
        renderField("Location", fLocation, "City (open to relocate)")),
      renderField("Target Roles", fTargetRoles, "First role is featured in drafts, e.g. DevOps Engineer / Cloud Support", "targetRoles"),
      renderField("Core Skills", fCoreSkills, "Comma separated skills"),
      h("div", { className: "grid grid-cols-2 gap-3" },
        renderField("Email", fEmail, "you@example.com", "email"),
        renderField("Phone", fPhone, "Optional")),
      h("div", { className: "grid grid-cols-2 gap-3" },
        renderField("LinkedIn URL", fLinkedin, "https://www.linkedin.com/in/you", "linkedin"),
        renderField("GitHub URL", fGithub, "https://github.com/you", "github")),
      h("div", { className: "grid grid-cols-2 gap-3" },
        renderField("Portfolio URL", fPortfolio, "Optional", "portfolio"),
        renderField("Resume File Name", fResumeName, "resume.pdf")),
      renderField("Resume URL", fResumeUrl, "Optional, never sent in touch 1", "resumeUrl"),
      h("div", null,
        h("div", { className: "text-[12px] font-semibold text-surface-400 mb-1" }, "Projects"),
        h("p", { className: "text-[11px] text-surface-400 mb-2" }, "First project is featured in draft templates. One bullet per achievement, each with a real number where you have one (users, latency, error rate)."),
        fErrors[0].projects ? h("div", { className: "text-[11px] text-brand-500 mb-2" }, fErrors[0].projects) : null,
        h("div", { className: "space-y-3" },
          fProjects[0].map(function (p, i) {
            var nameErr = fErrors[0]["p" + i + "name"];
            var bulletErr = fErrors[0]["p" + i + "bullets"];
            return h("div", { key: i, className: "border border-surface-600/70 rounded-[10px] p-3 space-y-2" },
              h("div", { className: "flex gap-2 items-start" },
                h("input", {
                  type: "text", value: p.name, placeholder: "Project name" + (i === 0 ? " (featured in drafts)" : ""),
                  onChange: function (e) { setProjectName(i, e.target.value) },
                  className: inputCls + " flex-1" + (nameErr ? " border-brand-500" : "")
                }),
                fProjects[0].length > 1 ? h("button", {
                  type: "button",
                  className: "px-2 py-2 text-[11px] text-surface-400 hover:text-brand-500 shrink-0",
                  onClick: function () {
                    var next = fProjects[0].slice();
                    next.splice(i, 1);
                    fProjects[1](next);
                    fErrors[1]({});
                  }
                }, "Remove project") : null),
              nameErr ? h("div", { className: "text-[11px] text-brand-500" }, nameErr) : null,
              p.bullets.map(function (b, j) {
                return h("div", { key: j, className: "flex gap-2 items-start" },
                  h("span", { className: "text-surface-400 text-xs mt-2.5 shrink-0" }, "•"),
                  h("input", {
                    type: "text", value: b, placeholder: "One achievement, e.g. 500+ active users on AWS Lambda",
                    onChange: function (e) { setBullet(i, j, e.target.value) },
                    className: inputCls + " flex-1" + (bulletErr ? " border-brand-500" : "")
                  }),
                  p.bullets.length > 1 ? h("button", {
                    type: "button",
                    className: "px-2 py-2 text-[11px] text-surface-400 hover:text-brand-500 shrink-0",
                    onClick: function () { removeBullet(i, j); }
                  }, "Remove") : null);
              }),
              bulletErr ? h("div", { className: "text-[11px] text-brand-500" }, bulletErr) : null,
              h("button", {
                type: "button",
                className: "text-[11px] text-brand-500 hover:text-brand-500 font-medium",
                onClick: function () { addBullet(i); }
              }, "+ Add bullet"));
          })),
        h("button", {
          type: "button",
          className: "mt-2 text-[11px] text-brand-500 hover:text-brand-500 font-medium",
          onClick: function () { fProjects[1](fProjects[0].concat([{ name: "", bullets: [""] }])); }
        }, "+ Add project"))),
    h("div", { className: "flex items-center justify-end gap-2 pt-2 border-t border-surface-600" },
      h("button", {
        type: "button",
        className: "px-3 py-1.5 rounded-md text-xs font-medium bg-surface-800 hover:bg-surface-700 text-surface-300",
        onClick: attemptClose
      }, "Cancel"),
      h("button", {
        type: "button",
        disabled: saving[0],
        className: "px-4 py-1.5 rounded-md text-xs font-medium bg-surface-100 hover:bg-surface-200 text-surface-50 disabled:opacity-50",
        onClick: handleSave
      }, saving[0] ? "Saving..." : "Save profile"))));
}

// --- KEYBOARD SHORTCUTS MODAL ---
function ShortcutsModal(props) {
  var onClose = props.onClose;
  var dialogRef = U(null);

  E(function () {
    var el = dialogRef.current;
    if (el && !el.open) {
      try { el.showModal(); } catch (e) {}
    }
  }, []);

  var shortcuts = [
    { key: "Ctrl + K or /", desc: "Focus search bar in Directory / Pipeline" },
    { key: "N", desc: "Open 'Add New Contact' form" },
    { key: "L", desc: "Jump to Activity Timeline & focus log input (in contact details)" },
    { key: "Ctrl + Enter", desc: "Submit Log Activity / Status Note / Inline Edit" },
    { key: "1", desc: "Go to Dashboard" },
    { key: "2", desc: "Go to Pipeline Board" },
    { key: "3", desc: "Go to Pipeline Flow (Sankey)" },
    { key: "4", desc: "Go to Contacts Directory" },
    { key: "Esc", desc: "Cancel edit or close active modal" },
    { key: "?", desc: "Toggle this Keyboard Shortcuts cheat sheet" }
  ];

  return h("dialog", {
    ref: dialogRef,
    "aria-labelledby": "shortcuts-title",
    className: "crm-dialog fixed inset-0 z-50 flex items-center justify-center p-4",
    onCancel: function (e) { e.preventDefault(); onClose(); },
    onClick: function (e) { if (e.target === e.currentTarget) onClose(); }
  },
    h("div", {
      className: "bg-surface-800 border border-surface-600 rounded-[10px] max-w-md w-full p-6 space-y-4 text-surface-100 modal-enter",
      style: { boxShadow: "var(--shadow-float)" },
      onClick: function (e) { e.stopPropagation(); }
    },
    h("div", { className: "flex items-center justify-between pb-3 border-b border-surface-600" },
      h("h3", { id: "shortcuts-title", className: "font-semibold text-surface-100 text-base flex items-center gap-2" },
        h(Icon, { name: "command", className: "w-4 h-4 text-brand-500" }), "Keyboard Shortcuts"),
      h("button", { type: "button", "aria-label": "Close keyboard shortcuts", className: "text-surface-400 hover:text-surface-100 p-1", onClick: onClose },
        h(Icon, { name: "x", className: "w-4 h-4" }))),

    h("div", { className: "space-y-2 text-xs" },
      shortcuts.map(function (s, i) {
        return h("div", { key: i, className: "flex items-center justify-between p-2 bg-surface-850 rounded-md border border-surface-600" },
          h("span", { className: "text-surface-300" }, s.desc),
          h("kbd", { className: "px-2.5 py-1 bg-surface-800 text-brand-500 font-mono text-[11px] rounded-md border border-surface-600 font-semibold" }, s.key));
      }))));
}

// --- MODAL: CONTACT DOSSIER & ACTIVITY TIMELINE ---
function ContactDossierModal(props) {
  var contact = props.contact;
  var onClose = props.onClose;
  var onSave = props.onSave;
  var onDelete = props.onDelete;
  var onOpenDraft = props.onOpenDraft;
  var targets = props.targets;

  var tab = S("details");
  var fm = S(Object.assign({}, contact));
  var newAction = S("messaged");
  var newNote = S("");
  var editingLog = S(null);
  var confirmDel = S(false);
  var genErr = S("");
  var noteInputRef = U(null);
  var focusNotePending = U(false);
  var dialogRef = U(null);
  var confirmDiscard = S(false);
  var editing = S(!(contact && contact.name));
  var prevContactId = U(contact && contact.id);

  var tgt = getMatchTarget(contact, targets);

  E(function () {
    fm[1](Object.assign({}, contact));
    if (prevContactId.current !== (contact && contact.id)) {
      prevContactId.current = contact && contact.id;
      editing[1](!(contact && contact.name));
    }
    editingLog[1](null);
    confirmDel[1](false);
    confirmDiscard[1](false);
    genErr[1]("");
  }, [contact && contact.id]);

  E(function () {
    var el = dialogRef.current;
    if (el && !el.open) {
      try { el.showModal(); } catch (e) {}
      try { var f = el.querySelector("input"); if (f) f.focus(); } catch (e) {}
    }
  }, []);

  E(function () {
    if (tab[0] === "history" && focusNotePending.current && noteInputRef.current) {
      focusNotePending.current = false;
      noteInputRef.current.focus();
    }
  }, [tab[0]]);

  E(function () {
    function handleDossierKeys(e) {
      if (e.key === "Escape") {
        if (confirmDiscard[0]) {
          e.preventDefault();
          e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          confirmDiscard[1](false);
          return;
        }
        if (editingLog[0]) {
          e.preventDefault();
          e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          editingLog[1](null);
          return;
        }
        if (confirmDel[0]) {
          e.preventDefault();
          e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          confirmDel[1](false);
          return;
        }
        return;
      }

      if ((e.key === "l" || e.key === "L") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var el = e.target;
        var tag = el && el.tagName ? el.tagName.toLowerCase() : "";
        if (tag === "input" || tag === "textarea" || tag === "select" || (el && el.isContentEditable)) return;
        e.preventDefault();
        focusNotePending.current = true;
        tab[1]("history");
        if (noteInputRef.current) {
          focusNotePending.current = false;
          noteInputRef.current.focus();
        }
      }
    }

    window.addEventListener("keydown", handleDossierKeys, true);
    return function () { window.removeEventListener("keydown", handleDossierKeys, true); };
  }, [editingLog[0], confirmDel[0]]);

  function isDirty() {
    var fields = ["name", "role", "company", "tier", "status", "notes", "signal", "followUpDate"];
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (String(fm[0][f] || "") !== String(contact[f] || "")) return true;
    }
    return !!newNote[0].trim() || !!editingLog[0];
  }

  function attemptClose() {
    if (isDirty() && !confirmDiscard[0]) {
      confirmDiscard[1](true);
      return;
    }
    onClose();
  }

  function handleSaveContact(e) {
    e.preventDefault();
    var updated = fm[0];
    if (!String(updated.name || "").trim()) {
      genErr[1]("Full name is required");
      return;
    }
    // A status change made in this form must log activity like every other
    // path (pipeline select, bulk, log form), or daily counters miss it.
    if (updated.status && updated.status !== contact.status) {
      updated = Object.assign({}, updated, {
        history: (updated.history || []).concat([{
          id: Date.now() + Math.random(),
          date: todayStr(),
          action: updated.status,
          note: "Status changed to " + ((STATUS_META[updated.status] || {}).label || updated.status)
        }])
      });
      fm[1](updated);
    }
    onSave(updated);
    editing[1](false);
  }

  function handleAddLog(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!newNote[0].trim()) return;
    var hist = (fm[0].history || []).concat([{
      id: Date.now(),
      date: todayStr(),
      action: newAction[0],
      note: newNote[0].trim()
    }]);
    var updated = Object.assign({}, fm[0], {
      status: newAction[0],
      updatedAt: todayStr(),
      history: hist
    });
    fm[1](updated);
    onSave(updated, true);
    newNote[1]("");
    editingLog[1](null);
    confirmDel[1](false);
  }

  function startEditLog(origIdx, hLog) {
    confirmDel[1](false);
    editingLog[1]({
      idx: origIdx,
      action: hLog.action || "messaged",
      date: hLog.date || todayStr(),
      note: hLog.note || ""
    });
  }

  function handleSaveLogEdit(e) {
    if (e && e.preventDefault) e.preventDefault();
    var ed = editingLog[0];
    if (!ed || !ed.note.trim()) return;
    var nextHist = (fm[0].history || []).map(function (item, idx) {
      if (idx !== ed.idx) return item;
      return Object.assign({}, item, {
        action: ed.action,
        date: ed.date || todayStr(),
        note: ed.note.trim()
      });
    });
    var updated = Object.assign({}, fm[0], {
      updatedAt: todayStr(),
      history: nextHist
    });
    fm[1](updated);
    onSave(updated, true);
    editingLog[1](null);
  }

  function handleDeleteLog(origIdx) {
    var nextHist = (fm[0].history || []).filter(function (_, idx) { return idx !== origIdx });
    var updated = Object.assign({}, fm[0], {
      updatedAt: todayStr(),
      history: nextHist
    });
    fm[1](updated);
    onSave(updated, true);
    confirmDel[1](false);
    editingLog[1](null);
  }

  function readRow(label, value) {
    return h("div", { className: "flex justify-between gap-4 py-1.5 border-b border-surface-600" },
      h("span", { className: "text-surface-400 shrink-0" }, label),
      h("span", { className: "text-surface-100 text-right break-words" }, value || "Not set"));
  }

  function setQuickFollowUp(days) {
    var d = days === 0 ? "" : addDaysStr(days);
    var updated = Object.assign({}, fm[0], { followUpDate: d, updatedAt: todayStr() });
    fm[1](updated);
    onSave(updated, true);
  }

  return h("dialog", {
    ref: dialogRef,
    "aria-labelledby": "dossier-title",
    className: "crm-dialog fixed inset-0 z-50 flex items-center justify-center p-4",
    onCancel: function (e) { e.preventDefault(); attemptClose(); },
    onClick: function (e) { if (e.target === e.currentTarget) attemptClose(); }
  },
    h("div", {
      className: "bg-surface-800 border border-surface-600 rounded-[10px] max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col modal-enter",
      style: { boxShadow: "var(--shadow-float)" },
      onClick: function (e) { e.stopPropagation() }
    },
      // Header
      h("div", { className: "p-6 border-b border-surface-600 flex items-start justify-between gap-3 bg-surface-950/60" },
        h("div", null,
          h("div", { className: "flex items-center gap-2 flex-wrap" },
            h("h3", { id: "dossier-title", className: "text-xl font-medium text-surface-100 tracking-tight" }, contact.name || "New Contact"),
            h("span", { className: "text-xs px-2.5 py-0.5 rounded-md border " + (TIER_META[contact.tier] || TIER_META[2]).badge },
              (TIER_META[contact.tier] || TIER_META[2]).short),
            tgt ? h("span", { className: "text-xs px-2 py-0.5 rounded-md bg-surface-700 text-surface-100 border border-surface-600 font-medium" },
              "Target: " + tgt.company) : null),
          h("p", { className: "text-xs text-surface-400 mt-1" },
            (contact.role || "Role Pending") + (contact.company ? " @ " + contact.company : ""))),
        h("button", { className: "text-surface-400 hover:text-surface-100 p-1 rounded-md", "aria-label": "Close contact details", onClick: attemptClose },
          h(Icon, { name: "x", className: "w-5 h-5" }))),

      confirmDiscard[0] ? h("div", { className: "px-6 py-3 border-b border-surface-600 bg-surface-700 flex items-center justify-between gap-3" },
        h("p", { className: "text-xs text-brand-500" }, "You have unsaved changes in this contact."),
        h("div", { className: "flex items-center gap-2 shrink-0" },
          h("button", {
            type: "button",
            className: "px-3 py-1.5 rounded-md border border-surface-600 bg-surface-900 text-surface-300 text-xs font-medium",
            onClick: function () { confirmDiscard[1](false); }
          }, "Keep editing"),
          h("button", {
            type: "button",
            className: "px-3 py-1.5 rounded-md bg-surface-100 hover:bg-surface-200 text-surface-50 text-xs font-semibold",
            onClick: onClose
          }, "Discard changes"))) : null,

      // Tabs
      h("div", { role: "tablist", "aria-label": "Contact sections", className: "flex border-b border-surface-600 px-6 bg-surface-950/30 text-xs font-semibold" },
        h("button", {
          type: "button", role: "tab", "aria-selected": tab[0] === "details",
          className: "py-3 px-4 border-b-2 " + (tab[0] === "details" ? "border-brand-500 text-brand-500" : "border-transparent text-surface-400 hover:text-surface-100"),
          onClick: function () { tab[1]("details") }
        }, "Contact Info & Edit"),
        h("button", {
          type: "button", role: "tab", "aria-selected": tab[0] === "history",
          title: "Shortcut: L",
          className: "py-3 px-4 border-b-2 " + (tab[0] === "history" ? "border-brand-500 text-brand-500" : "border-transparent text-surface-400 hover:text-surface-100"),
          onClick: function () { tab[1]("history") }
        }, "Activity Timeline (" + ((fm[0].history || []).length) + ")")),

      // Body
      h("div", { className: "p-6 overflow-y-auto flex-1 space-y-4" },
        tab[0] === "details" ? (editing[0] ? h("form", { onSubmit: handleSaveContact, noValidate: true, className: "space-y-4 text-xs" },
          h("div", { className: "grid grid-cols-1 sm:grid-cols-2 gap-3" },
            h("div", null,
              h("label", { className: "block" },
                h("div", { className: "text-surface-400 mb-1" }, "Full Name *"),
                h("input", {
                  name: "fullName",
                  autoComplete: "name",
                  spellCheck: false,
                  required: true,
                  value: fm[0].name || "",
                  onChange: function (e) { fm[1](Object.assign({}, fm[0], { name: e.target.value })); genErr[1](""); },
                  className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none focus:border-brand-500" + (genErr[0] ? " border-brand-500" : "")
                })),
              genErr[0] ? h("div", { className: "text-[11px] text-brand-500 mt-1" }, genErr[0]) : null),
            h("div", null,
              h("label", { className: "block" },
                h("div", { className: "text-surface-400 mb-1" }, "Company"),
                h("input", {
                  name: "organization",
                  autoComplete: "organization",
                  spellCheck: false,
                  value: fm[0].company || "",
                  onChange: function (e) { fm[1](Object.assign({}, fm[0], { company: e.target.value })) },
                  className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none focus:border-brand-500"
                }))),
            h("div", null,
              h("label", { className: "block" },
                h("div", { className: "text-surface-400 mb-1" }, "Job Title / Role"),
                h("input", {
                  name: "organization-title",
                  autoComplete: "organization-title",
                  spellCheck: false,
                  value: fm[0].role || "",
                  onChange: function (e) { fm[1](Object.assign({}, fm[0], { role: e.target.value })) },
                  className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none focus:border-brand-500"
                }))),
            h("div", null,
              h("label", { className: "block" },
                h("div", { className: "text-surface-400 mb-1" }, "Network Tier"),
                h("select", {
                  name: "tier",
                  value: fm[0].tier || 2,
                  onChange: function (e) { fm[1](Object.assign({}, fm[0], { tier: parseInt(e.target.value) })) },
                  className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none"
                },
                  h("option", { value: 1 }, "Tier 1: Hiring Manager / Recruiter"),
                  h("option", { value: 2 }, "Tier 2: Senior Engineer / SRE / Lead"),
                  h("option", { value: 3 }, "Tier 3: Peer / Engineer")))),
            h("div", null,
              h("label", { className: "block" },
                h("div", { className: "text-surface-400 mb-1" }, "Outreach Status"),
                h("select", {
                  name: "status",
                  value: fm[0].status || "not_contacted",
                  onChange: function (e) { fm[1](Object.assign({}, fm[0], { status: e.target.value })) },
                  className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none"
                },
                  Object.keys(STATUS_META).map(function (sk) {
                    return h("option", { key: sk, value: sk }, STATUS_META[sk].label);
                  }))))),
            h("div", null,
              h("label", { className: "block text-surface-400 mb-1" }, "Follow-Up Date"),
              h("input", {
                type: "date",
                value: fm[0].followUpDate || "",
                onChange: function (e) { fm[1](Object.assign({}, fm[0], { followUpDate: e.target.value })) },
                className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none font-mono"
              })),

            // Quick Follow Up Presets
            h("div", { className: "flex items-center gap-1.5 flex-wrap pt-1" },
              h("span", { className: "text-[11px] text-surface-400 mr-1" }, "Quick Snooze:"),
              [{ l: "In 3 Days", d: 3 }, { l: "In 5 Days", d: 5 }, { l: "In 1 Week", d: 7 }, { l: "Clear", d: 0 }].map(function (b, i) {
                return h("button", {
                  key: i,
                  type: "button",
                  className: "px-2.5 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-md text-[11px] border border-surface-600",
                  onClick: function () { setQuickFollowUp(b.d) }
                }, b.l);
              })),

            h("div", null,
              h("label", { className: "block text-surface-400 mb-1" }, "Signals / Tags"),
              h("input", {
                value: fm[0].signal || "",
                onChange: function (e) { fm[1](Object.assign({}, fm[0], { signal: e.target.value })) },
                placeholder: "e.g. 3x AWS, CKA cert, Hiring tag, Ex-Amazon",
                className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none"
              })),

            h("div", null,
              h("label", { className: "block text-surface-400 mb-1" }, "Notes & Context"),
              h("textarea", {
                rows: 3,
                value: fm[0].notes || "",
                onChange: function (e) { fm[1](Object.assign({}, fm[0], { notes: e.target.value })) },
                placeholder: "Conversation notes, referral links, resume feedback...",
                className: "w-full bg-surface-800 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none resize-none"
              })),

            h("div", { className: "pt-2 flex justify-end gap-2" },
              h("button", {
                type: "button",
                className: "px-5 py-2 border border-surface-600 text-surface-300 rounded-md font-semibold cursor-pointer",
                onClick: function () { fm[1](Object.assign({}, contact)); editing[1](false); }
              }, "Cancel"),
              h("button", {
                type: "submit",
                className: "px-5 py-2 bg-surface-100 hover:bg-surface-200 text-surface-50 rounded-md font-semibold cursor-pointer"
              }, "Save Contact Changes")))
          : h("div", { className: "space-y-1 text-xs" },
              h("div", { className: "flex justify-end pb-1" },
                h("button", {
                  type: "button",
                  "aria-label": "Edit contact details",
                  className: "px-4 py-1.5 border border-surface-600 text-surface-100 rounded-md text-xs font-medium",
                  onClick: function () { editing[1](true); }
                }, "Edit")),
              readRow("Full Name", fm[0].name),
              readRow("Company", fm[0].company),
              readRow("Job Title / Role", fm[0].role),
              readRow("Network Tier", (TIER_META[fm[0].tier] || {}).label || ("Tier " + (fm[0].tier || 2))),
              readRow("Outreach Status", (STATUS_META[fm[0].status] || {}).label || fm[0].status),
              readRow("Follow-Up Date", fm[0].followUpDate),
              readRow("Signals / Tags", fm[0].signal),
              readRow("Notes & Context", fm[0].notes)))
        :
          // Activity History Tab
          h("div", { className: "space-y-4 text-xs" },
            // Log New Activity Form
            h("form", {
              onSubmit: handleAddLog,
              onKeyDown: function (e) {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  handleAddLog(e);
                }
              },
              className: "bg-surface-950 p-4 rounded-[10px] border border-surface-600 space-y-3"
            },
              h("div", { className: "flex items-center justify-between" },
                h("span", { className: "font-semibold text-surface-100" }, "Log New Interaction"),
                h("span", { className: "text-[12px] text-surface-400 font-mono" }, "Enter / Ctrl+Enter to log")),
              h("div", { className: "grid grid-cols-3 gap-2" },
                h("select", {
                  value: newAction[0],
                  onChange: function (e) { newAction[1](e.target.value) },
                  className: "bg-surface-850 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none"
                },
                  Object.keys(STATUS_META).map(function (sk) {
                    return h("option", { key: sk, value: sk }, STATUS_META[sk].label);
                  })),
                h("input", {
                  ref: noteInputRef,
                  value: newNote[0],
                  onChange: function (e) { newNote[1](e.target.value) },
                  placeholder: "What was discussed / sent?",
                  className: "col-span-2 bg-surface-850 border border-surface-600 rounded-md px-3 py-2 text-surface-100 focus:outline-none focus:border-brand-500"
                })),
              h("div", { className: "flex justify-end" },
                h("button", {
                  type: "submit",
                  title: "Shortcut: Enter or Ctrl+Enter",
                  className: "px-4 py-1.5 bg-surface-100 hover:bg-surface-200 text-surface-50 rounded-md font-medium cursor-pointer"
                }, "Log Activity"))),

            // Activity List
            h("div", { className: "space-y-2 pt-2" },
              (!fm[0].history || fm[0].history.length === 0) ? h("div", { className: "text-center py-6 text-surface-400 font-mono text-xs" }, "No interactions logged yet.") :
                (function () {
                  var histList = fm[0].history || [];
                  return histList.slice().reverse().map(function (hLog, revIdx) {
                    var origIdx = histList.length - 1 - revIdx;
                    var isLast = origIdx === histList.length - 1;
                    var isEditing = isLast && editingLog[0] && editingLog[0].idx === origIdx;
                    var sm = STATUS_META[hLog.action] || STATUS_META.messaged;

                    if (isEditing) {
                      var ed = editingLog[0];
                      return h("form", {
                        key: hLog.id || origIdx,
                        onSubmit: handleSaveLogEdit,
                        onKeyDown: function (e) {
                          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                            handleSaveLogEdit(e);
                          }
                        },
                        className: "p-3 bg-surface-800 border border-brand-500/60 rounded-[10px] space-y-2"
                      },
                        h("div", { className: "grid grid-cols-2 gap-2" },
                          h("select", {
                            value: ed.action,
                            onChange: function (e) { editingLog[1](Object.assign({}, ed, { action: e.target.value })) },
                            className: "bg-surface-850 border border-surface-600 rounded-md px-2.5 py-1.5 text-surface-100 focus:outline-none"
                          },
                            Object.keys(STATUS_META).map(function (sk) {
                              return h("option", { key: sk, value: sk }, STATUS_META[sk].label);
                            })),
                          h("input", {
                            type: "date",
                            value: ed.date,
                            onChange: function (e) { editingLog[1](Object.assign({}, ed, { date: e.target.value })) },
                            className: "bg-surface-850 border border-surface-600 rounded-md px-2.5 py-1.5 text-surface-100 font-mono focus:outline-none"
                          })),
                        h("input", {
                          autoFocus: true,
                          value: ed.note,
                          onChange: function (e) { editingLog[1](Object.assign({}, ed, { note: e.target.value })) },
                          placeholder: "Update note...",
                          className: "w-full bg-surface-850 border border-surface-600 rounded-md px-2.5 py-1.5 text-surface-100 focus:outline-none focus:border-brand-500"
                        }),
                        h("div", { className: "flex items-center justify-end gap-2" },
                          h("button", {
                            type: "button",
                            onClick: function () { editingLog[1](null) },
                            className: "px-3 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-md"
                          }, "Cancel"),
                          h("button", {
                            type: "submit",
                            title: "Shortcut: Enter or Ctrl+Enter",
                            className: "px-3 py-1 bg-surface-100 hover:bg-surface-200 text-surface-50 rounded-md font-medium"
                          }, "Save")));
                    }

                    return h("div", { key: hLog.id || origIdx, className: "group p-3 bg-surface-850 border border-surface-600 rounded-[10px] flex items-start gap-3" },
                      h("div", { className: "w-2 h-2 rounded-full mt-1.5 shrink-0 " + sm.dot }),
                      h("div", { className: "flex-1 min-w-0" },
                        h("div", { className: "flex items-center justify-between gap-2" },
                          h("span", { className: "font-semibold text-surface-100" }, sm.label),
                          h("div", { className: "flex items-center gap-2 shrink-0" },
                            isLast ? h("div", {
                              className: "flex items-center gap-1 transition-opacity " + (confirmDel[0] ? "opacity-100" : "sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100")
                            },
                              h("button", {
                                type: "button",
                                title: "Edit last activity",
                                "aria-label": "Edit last activity",
                                onClick: function () { startEditLog(origIdx, hLog) },
                                className: "p-1 rounded-md text-surface-400 hover:text-brand-500 hover:bg-surface-800"
                              }, h(Icon, { name: "edit", className: "w-3.5 h-3.5" })),
                              confirmDel[0] ? h("button", {
                                type: "button",
                                title: "Confirm delete",
                                onClick: function () { handleDeleteLog(origIdx) },
                                className: "px-2 py-0.5 rounded-md bg-surface-100 hover:bg-surface-200 text-surface-50 text-[12px] font-semibold"
                              }, "Delete?") : h("button", {
                                type: "button",
                                title: "Delete last activity",
                                "aria-label": "Delete last activity",
                                onClick: function () { confirmDel[1](true) },
                                className: "p-1 rounded-md text-surface-400 hover:text-brand-500 hover:bg-surface-800"
                              }, h(Icon, { name: "trash", className: "w-3.5 h-3.5" }))) : null,
                            h("span", { className: "text-[11px] text-surface-400 font-mono" }, hLog.date))),
                        h("div", { className: "text-surface-400 mt-0.5 leading-relaxed" }, hLog.note)));
                  });
                })()))),

      // Footer
      h("div", { className: "p-4 border-t border-surface-600 bg-surface-950/60 flex items-center justify-between gap-2 flex-wrap" },
        h("div", { className: "flex items-center gap-2" },
          h("button", {
            type: "button",
            className: "px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-md text-xs font-medium flex items-center gap-1.5",
            onClick: function () { window.open(getLinkedInSearchUrl(fm[0]), "_blank") }
          }, h(Icon, { name: "external", className: "w-3.5 h-3.5" }), "Search on LinkedIn"),
          (onDelete && (contact.name || "").trim()) ? h("button", {
            type: "button",
            className: "px-3 py-2 bg-surface-700 hover:bg-surface-600 text-brand-500 border border-surface-600 rounded-md text-xs font-medium flex items-center gap-1.5",
            onClick: function () {
              if (confirm("Delete '" + (fm[0].name || contact.name) + "'?")) {
                onDelete(fm[0]);
              }
            }
          }, h(Icon, { name: "trash", className: "w-3.5 h-3.5" }), "Delete") : null),
        h("div", { className: "flex gap-2 items-center" },
          genErr[0] ? h("span", { className: "text-brand-500 text-xs" }, genErr[0]) : null,
          h("button", {
            type: "button",
            className: "px-4 py-2 bg-surface-100 hover:bg-surface-200 text-surface-50 rounded-md text-xs font-semibold flex items-center gap-1.5",
            onClick: function () {
              var current = fm[0];
              if ((current.name || "").trim()) {
                genErr[1]("");
                onSave(current);
                onOpenDraft(current);
              } else {
                genErr[1]("Name is required before generating a draft.");
              }
            }
          }, h(Icon, { name: "send", className: "w-3.5 h-3.5" }), "Generate Outreach Draft")))));
}

// --- MODAL: OUTREACH DRAFT GENERATOR ---
function draftWordCount(text) {
  var t = (text || "").trim();
  return t ? t.split(/\s+/).length : 0;
}

function draftOverTarget(text) {
  return draftWordCount(text) > 65;
}

function OutreachDraftModal(props) {
  var contact = props.contact;
  var defaultTemplateId = props.defaultTemplateId || "job_inquiry_hr";
  var targets = props.targets;
  var onClose = props.onClose;
  var onMarkMessaged = props.onMarkMessaged;
  var showToast = props.showToast;
  var dailyRemaining = typeof props.dailyRemaining === "number" ? props.dailyRemaining : null;

  var customTemplates = ls("custom_templates", []);
  var allTemplates = M(function () {
    var customs = customTemplates.map(function (ct) {
      return {
        id: ct.id,
        category: ct.category || "Custom",
        name: ct.name,
        description: ct.description,
        isCustom: true,
        render: function (c, t) {
          var name = (c.name || "there").split(" ")[0];
          var co = c.company || (t && t.company) || "your company";
          var role = (t && t.role) || c.role || "open roles";
          return ct.body
            .replace(/\{firstName\}/g, name)
            .replace(/\{name\}/g, c.name || "there")
            .replace(/\{company\}/g, co)
            .replace(/\{role\}/g, role)
            .replace(/\{myProjects\}/g, PROFILE.projects.map(function (p) { return p.name + " (" + profileProjectText(p) + ")" }).join("\n"))
            .replace(/\{mySkills\}/g, PROFILE.coreSkills);
        }
      };
    });
    return DEFAULT_TEMPLATES.concat(customs);
  }, []);

  var selectedTplId = S(defaultTemplateId);
  var tgt = getMatchTarget(contact, targets);

  E(function () {
    if (!props.defaultTemplateId) {
      if (tgt) selectedTplId[1]("fresher_inquiry_review");
      else if (contact.tier === 1) selectedTplId[1]("job_inquiry_hr");
      else if (contact.tier === 2) selectedTplId[1]("resume_review_senior");
      else selectedTplId[1]("job_inquiry_devops");
    }
  }, [contact]);

  var activeTpl = M(function () {
    return allTemplates.find(function (t) { return t.id === selectedTplId[0] }) || allTemplates[0];
  }, [allTemplates, selectedTplId[0]]);

  var initialText = M(function () {
    return activeTpl ? activeTpl.render(contact, tgt) : "";
  }, [activeTpl, contact, tgt]);

  var editedText = S(initialText);
  var warnOverride = S(false);
  var dialogRef = U(null);
  var confirmDiscard = S(false);

  E(function () {
    var el = dialogRef.current;
    if (el && !el.open) {
      try { el.showModal(); } catch (e) {}
      try { var t = el.querySelector("textarea"); if (t) t.focus(); } catch (e) {}
    }
  }, []);

  E(function () {
    editedText[1](initialText);
  }, [initialText]);

  function attemptClose() {
    if (editedText[0] !== initialText && !confirmDiscard[0]) {
      confirmDiscard[1](true);
      return;
    }
    onClose();
  }

  function handleCopyOnly() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(editedText[0]).then(function () {
        showToast("Draft copied to clipboard");
      }).catch(function (err) {
        showToast("Clipboard copy failed: " + (err.message || "permission denied"));
      });
    } else {
      showToast("Clipboard API unavailable");
    }
  }

  function handleCopyAndLinkedIn() {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(editedText[0]).then(function () {
        showToast("Draft copied, opening LinkedIn");
        window.open(getLinkedInSearchUrl(contact), "_blank");
      }).catch(function (err) {
        showToast("Clipboard copy failed: " + (err.message || "permission denied"));
      });
    } else {
      showToast("Clipboard API unavailable");
      window.open(getLinkedInSearchUrl(contact), "_blank");
    }
  }

  var isBumpTemplate = activeTpl && (activeTpl.id === "followup_bump" || contact.status === "follow_up_due");

  // Warn only on data nobody has looked at. trust === 'confirmed' means a
  // human typed the role/company in the intake modal, so nagging them again
  // to "verify" is noise. Missing role/company still warns — that is real.
  var needsVerify = !contact.role || contact.role === "Unverified" ||
    !contact.company ||
    (!contact.isVerified && contact.trust !== "confirmed");

  // Audit item 9: the auto-select above keys on tier alone, so a tier-1
  // contact with an unverified role still gets the senior/resume-review
  // template as if the title were confirmed. The pick stays editable; this
  // only says out loud that it came from the tier, not from a known title.
  var roleUnverified = !contact.role || contact.role === "Unverified";

  // Audit item 2, send-time half. This tests the rendered draft for the literal
  // string instead of testing whether the company field is empty, because
  // templates that handle a missing company gracefully fall back to "your
  // team" and read fine. Only drafts that actually lost the employer name
  // get flagged, so the warning cannot be wrong about its own case.
  var lostCompanyName = editedText[0].toLowerCase().indexOf("your company") !== -1;

  function handleCopyAndLog() {
    if ((roleUnverified || lostCompanyName) && !warnOverride[0]) {
      warnOverride[1](true);
      return;
    }
    function completeLog() {
      if (isBumpTemplate) {
        onMarkMessaged(contact, activeTpl.name, "bump_sent");
        showToast("Marked bump sent. Follow-up clock restarted (5 days).");
      } else {
        onMarkMessaged(contact, activeTpl.name, "messaged");
        showToast("Marked as Messaged (follow-up in 5 days). Paste it on LinkedIn and send now if you have not yet.");
      }
      onClose();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(editedText[0]).then(completeLog).catch(function () {
        completeLog();
        showToast("Marked sent (clipboard copy failed)");
      });
    } else {
      completeLog();
      showToast("Marked sent (clipboard API unavailable)");
    }
  }

  return h("dialog", {
    ref: dialogRef,
    "aria-labelledby": "draft-title",
    className: "crm-dialog fixed inset-0 z-50 flex items-center justify-center p-4",
    onCancel: function (e) { e.preventDefault(); attemptClose(); },
    onClick: function (e) { if (e.target === e.currentTarget) attemptClose(); }
  },
    h("div", {
      className: "bg-surface-800 border border-surface-600 rounded-[10px] max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col modal-enter",
      style: { boxShadow: "var(--shadow-float)" },
      onClick: function (e) { e.stopPropagation() }
    },
      // Header
      h("div", { className: "p-5 border-b border-surface-600 flex items-start justify-between gap-3 bg-surface-950/60" },
        h("div", null,
          h("div", { className: "flex items-center gap-2 flex-wrap" },
            tgt ? h("span", { className: "text-xs px-2 py-0.5 rounded-md bg-surface-700 text-surface-100 border border-surface-600 font-medium" }, "Target: " + tgt.company) : null,
            needsVerify ? h("button", {
              type: "button",
              className: "text-xs px-2 py-0.5 rounded-md bg-surface-700 text-brand-500 border border-surface-600 font-medium cursor-pointer hover:bg-surface-600 transition-colors",
              title: "Open this contact on LinkedIn and confirm their current role",
              onClick: function (e) {
                e.stopPropagation();
                window.open(getLinkedInSearchUrl(contact), "_blank");
              }
            }, "Verify Role on LinkedIn") : null),
          h("h3", { id: "draft-title", className: "text-lg font-medium text-surface-100 tracking-tight mt-1" }, "Draft Message for " + contact.name),
          h("p", { className: "text-xs text-surface-400 mt-0.5" }, (contact.role || "Role Pending") + (contact.company ? " @ " + contact.company : "") + (dailyRemaining !== null ? " · " + dailyRemaining + " of 5 sends left today" : ""))),
        h("button", { className: "text-surface-400 hover:text-surface-100 p-1", "aria-label": "Close draft composer", onClick: attemptClose },
          h(Icon, { name: "x", className: "w-5 h-5" }))),

      confirmDiscard[0] ? h("div", { className: "px-5 py-3 border-b border-surface-600 bg-surface-700 flex items-center justify-between gap-3" },
        h("p", { className: "text-xs text-brand-500" }, "You have unsaved edits to this draft."),
        h("div", { className: "flex items-center gap-2 shrink-0" },
          h("button", {
            type: "button",
            className: "px-3 py-1.5 rounded-md border border-surface-600 bg-surface-900 text-surface-300 text-xs font-medium",
            onClick: function () { confirmDiscard[1](false); }
          }, "Keep editing"),
          h("button", {
            type: "button",
            className: "px-3 py-1.5 rounded-md bg-surface-100 hover:bg-surface-200 text-surface-50 text-xs font-semibold",
            onClick: onClose
          }, "Discard draft"))) : null,

      // Template Selector Pills
      h("div", { className: "px-5 py-3 border-b border-surface-600 bg-surface-950/30 flex gap-2 flex-wrap overflow-x-auto" },
        allTemplates.map(function (tpl) {
          var isSel = selectedTplId[0] === tpl.id;
          return h("button", {
            key: tpl.id,
            className: "px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors " + (isSel ? "bg-surface-100 text-surface-50" : "bg-surface-800 text-surface-400 hover:text-surface-100 border border-surface-600"),
            onClick: function () { selectedTplId[1](tpl.id) }
          }, tpl.name);
        })),

      // Draft Text Area
      h("div", { className: "p-5 overflow-y-auto flex-1 space-y-3" },
        h("div", { className: "flex items-center justify-between text-xs text-surface-400" },
          h("label", { htmlFor: "draft-text", className: "cursor-text" }, "Personalized text (editable before copying):"),
          h("span", { className: "font-mono" + (draftOverTarget(editedText[0]) ? " text-brand-500 font-semibold" : "") },
            draftWordCount(editedText[0]) + " words" + (draftOverTarget(editedText[0]) ? " · over 65-word target" : ""))),
        // Send-time guards. Both are stated here rather than only in the header
        // badge, because this is the last screen before the message leaves.
        (roleUnverified || lostCompanyName || dailyRemaining === 0) ? h("div", { className: "rounded-[10px] border border-surface-600 bg-surface-700 p-3 space-y-1.5" },
          dailyRemaining === 0 ? h("p", { className: "text-xs text-brand-500 leading-relaxed" },
            h("strong", null, "Daily limit reached (5/5). "),
            "You have already logged 5 outreach messages today. You can still mark this sent if you already sent it on LinkedIn.") : null,
          roleUnverified ? h("p", { className: "text-xs text-brand-500 leading-relaxed" },
            h("strong", null, "Role not verified. "),
            "This template was chosen from the contact's tier, not from a confirmed job title. Confirm the title on LinkedIn before sending.") : null,
          lostCompanyName ? h("p", { className: "text-xs text-brand-500 leading-relaxed" },
            h("strong", null, "Company not set. "),
            "This message says \u201cyour company\u201d instead of naming their employer. Add the company in the contact details to sharpen it.") : null) : null,
        warnOverride[0] && (roleUnverified || lostCompanyName) ? h("div", { className: "rounded-[10px] border border-surface-600 bg-surface-700 p-3 flex items-center justify-between gap-3" },
          h("p", { className: "text-xs text-brand-500 leading-relaxed" },
            "Warnings above are still unresolved. Marking sent starts the follow-up clock. Continue only if you will paste and send this on LinkedIn now."),
          h("div", { className: "flex items-center gap-2 shrink-0" },
            h("button", {
              type: "button",
              className: "px-3 py-1.5 rounded-md border border-surface-600 bg-surface-900 text-surface-300 text-xs font-medium",
              onClick: function () { warnOverride[1](false); }
            }, "Keep editing"),
            h("button", {
              type: "button",
              className: "px-3 py-1.5 rounded-md bg-surface-100 hover:bg-surface-200 text-surface-50 text-xs font-semibold",
              onClick: handleCopyAndLog
            }, "Mark sent anyway"))) : null,
        h("textarea", {
          id: "draft-text",
          rows: 11,
          value: editedText[0],
          onChange: function (e) { editedText[1](e.target.value); warnOverride[1](false); },
          className: "w-full bg-surface-950 border border-surface-600 rounded-md p-4 text-xs font-mono text-surface-100 leading-relaxed focus:outline-none focus:border-brand-500 resize-none selection:bg-brand-500"
        })),

      // Actions Footer
      h("div", { className: "p-4 border-t border-surface-600 bg-surface-950/60 flex flex-col sm:flex-row items-center justify-between gap-3" },
        h("button", {
          className: "w-full sm:w-auto px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-md text-xs font-medium border border-surface-600 flex items-center justify-center gap-1.5 transition-colors",
          onClick: handleCopyAndLinkedIn
        }, h(Icon, { name: "external", className: "w-3.5 h-3.5" }), "Copy & Open LinkedIn"),

        h("div", { className: "flex items-center gap-2 w-full sm:w-auto justify-end" },
          h("button", {
            className: "px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-md text-xs font-medium border border-surface-600 transition-colors",
            onClick: handleCopyOnly
          }, "Copy Only"),
          h("button", {
            className: "px-5 py-2 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors bg-surface-100 hover:bg-surface-200 text-surface-50",
            onClick: handleCopyAndLog
          }, h(Icon, { name: "check", className: "w-4 h-4" }), isBumpTemplate ? "Mark bump sent after pasting" : "Mark sent after pasting")))));
}

// --- MODAL: STATUS NOTE CAPTURE (Reply / Referred / Interview) ---
// Pops up when user changes a contact's pipeline status to replied/referred/interview.
// Lets them log what happened with a proper full-size textarea, then saves to history timeline.
function StatusNoteModal(props) {
  var contact = props.contact;       // the contact being moved
  var newStatus = props.newStatus;   // the target status key
  var onConfirm = props.onConfirm;   // fn(noteText) — called with the note to commit the move
  var onCancel = props.onCancel;     // fn() — called to abort the status change

  var noteText = S("");
  var sm = STATUS_META[newStatus] || STATUS_META.replied;

  // Recent history (last 5 entries) for context
  var recentHistory = (contact.history || []).slice(-5).reverse();

  var dialogRef = U(null);
  var confirmDiscard = S(false);

  E(function () {
    var el = dialogRef.current;
    if (el && !el.open) {
      try { el.showModal(); } catch (e) {}
      try { var t = el.querySelector("textarea"); if (t) t.focus(); } catch (e) {}
    }
  }, []);

  function attemptClose() {
    if (noteText[0].trim() && !confirmDiscard[0]) {
      confirmDiscard[1](true);
      return;
    }
    onCancel();
  }

  function handleSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    onConfirm(noteText[0]);
  }

  // Status-specific prompt text
  var promptHints = {
    replied: "What did they say? Paste their reply or summarize the conversation.",
    referred: "Who referred you, or what did you apply to? Add any details.",
    interview: "What stage? Phone screen, technical, onsite? Add notes."
  };

  var statusColors = {
    replied: { accent: "emerald", bg: "bg-surface-700", border: "border-surface-600", text: "text-surface-100", btnBg: "bg-success-500 hover:opacity-90" },
    referred: { accent: "purple", bg: "bg-surface-700", border: "border-surface-600", text: "text-surface-100", btnBg: "bg-surface-200 hover:bg-surface-100" },
    interview: { accent: "cyan", bg: "bg-surface-700", border: "border-surface-600", text: "text-surface-100", btnBg: "bg-surface-200 hover:bg-surface-100" }
  };

  var colors = statusColors[newStatus] || statusColors.replied;

  return h("dialog", {
    ref: dialogRef,
    "aria-labelledby": "status-note-title",
    className: "crm-dialog fixed inset-0 z-50 flex items-center justify-center p-4",
    onCancel: function (e) { e.preventDefault(); attemptClose(); },
    onClick: function (e) { if (e.target === e.currentTarget) attemptClose(); }
  },
    h("div", {
      className: "bg-surface-800 border border-surface-600 rounded-[10px] max-w-lg w-full shadow-xl modal-enter",
      onClick: function (e) { e.stopPropagation() }
    },
      // Header — contact info + status badge
      h("div", { className: "p-5 pb-4 border-b border-surface-600" },
        h("div", { className: "flex items-start justify-between gap-3" },
          h("div", null,
            h("h3", { id: "status-note-title", className: "text-base font-medium text-surface-100 tracking-tight" }, contact.name),
            h("p", { className: "text-xs text-surface-400 mt-0.5" },
              (contact.role || "") + (contact.company ? " @ " + contact.company : ""))),
          h("div", { className: "flex items-center gap-2" },
            h("span", { className: "text-xs px-2.5 py-1 rounded-md font-semibold " + colors.bg + " " + colors.text + " " + colors.border + " border" },
              sm.label),
            h("button", { className: "text-surface-400 hover:text-surface-100 p-1", "aria-label": "Cancel status change", onClick: attemptClose },
              h(Icon, { name: "x", className: "w-4 h-4" }))))),

      // Form body
      h("form", {
        onSubmit: handleSubmit,
        onKeyDown: function (e) {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            handleSubmit(e);
          }
        },
        className: "p-5 space-y-4"
      },
        confirmDiscard[0] ? h("div", { className: "rounded-[10px] border border-surface-600 bg-surface-700 p-3 flex items-center justify-between gap-3" },
          h("p", { className: "text-xs text-brand-500" }, "You have unsaved note text."),
          h("div", { className: "flex items-center gap-2 shrink-0" },
            h("button", {
              type: "button",
              className: "px-3 py-1.5 rounded-md border border-surface-600 bg-surface-900 text-surface-300 text-xs font-medium",
              onClick: function () { confirmDiscard[1](false); }
            }, "Keep editing"),
            h("button", {
              type: "button",
              className: "px-3 py-1.5 rounded-md bg-surface-100 hover:bg-surface-200 text-surface-50 text-xs font-semibold",
              onClick: onCancel
            }, "Discard note"))) : null,

        // Prompt
        h("div", null,
          h("label", { htmlFor: "status-note-text", className: "block text-xs font-semibold " + colors.text + " mb-2 flex items-center gap-1.5" },
            h(Icon, { name: "check", className: "w-4 h-4" }),
            "Log this interaction"),
          h("textarea", {
            id: "status-note-text",
            rows: 5,
            autoFocus: true,
            value: noteText[0],
            onChange: function (e) { noteText[1](e.target.value) },
            placeholder: promptHints[newStatus] || "Add notes about this status change…",
            className: "w-full bg-surface-950 border " + colors.border + " rounded-md px-4 py-3 text-sm text-surface-100 placeholder:text-surface-400 focus:outline-none focus:border-brand-500 resize-none leading-relaxed"
          }),
          h("p", { className: "text-[11px] text-surface-400 mt-1.5" }, "Saved to activity timeline. Press Ctrl+Enter to save, Esc to cancel.")),

        // Recent Activity Preview (so user can see context)
        recentHistory.length > 0 ? h("div", { className: "border-t border-surface-600 pt-3" },
          h("div", { className: "text-[11px] font-semibold text-surface-400 mb-2" }, "Recent Activity"),
          h("div", { className: "space-y-1.5 max-h-32 overflow-y-auto" },
            recentHistory.map(function (hLog, idx) {
              var logMeta = STATUS_META[hLog.action] || STATUS_META.messaged;
              return h("div", { key: idx, className: "flex items-start gap-2 text-[11px] p-2 rounded-md bg-surface-850 border border-surface-600" },
                h("div", { className: "w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 " + logMeta.dot }),
                h("div", { className: "flex-1 min-w-0" },
                  h("div", { className: "flex items-center justify-between gap-2" },
                    h("span", { className: "font-medium text-surface-300" }, logMeta.label),
                    h("span", { className: "text-surface-400 font-mono shrink-0" }, hLog.date)),
                  hLog.note ? h("div", { className: "text-surface-400 mt-0.5 line-clamp-2" }, hLog.note) : null));
            }))) : null,

        // Action buttons
        h("div", { className: "flex items-center justify-between pt-1" },
          h("button", {
            type: "button",
            onClick: attemptClose,
            className: "px-4 py-2 text-xs bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-md border border-surface-600"
          }, "Cancel"),
          h("div", { className: "flex items-center gap-2" },
            h("button", {
              type: "button",
              onClick: function () { onConfirm("") },
              className: "px-3 py-2 text-xs text-surface-400 hover:text-surface-100"
            }, "Skip Note"),
            h("button", {
              type: "submit",
              title: "Shortcut: Ctrl+Enter",
              className: "px-5 py-2 text-xs text-surface-50 rounded-md font-semibold flex items-center gap-1.5 " + colors.btnBg
            }, h(Icon, { name: "check", className: "w-3.5 h-3.5" }), "Save & Move to " + sm.label))))));
}

