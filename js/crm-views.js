// --- COMPONENT: DASHBOARD VIEW ---
function DashboardView(props) {
  var contacts = props.contacts;
  var targets = props.targets;
  var onOpenDraft = props.onOpenDraft;
  var onOpenDossier = props.onOpenDossier;
  var onEditProfile = props.onEditProfile;
  var onReviewNeedsReview = props.onReviewNeedsReview;
  var setTargets = props.setTargets;
  var showToast = props.showToast;
  var setTab = props.setTab;

  var obExpanded = S(false);
  var newTargetName = S("");
  var obDismissed = S((function () {
    try { return localStorage.getItem("crm_onboarding_dismissed") === "1"; } catch (e) { return false; }
  })());

  var stats = M(function () {
    var total = contacts.length;
    var messaged = contacts.filter(function (c) { return c.status !== "not_contacted" && c.status !== "closed" }).length;
    var replied = contacts.filter(function (c) { return c.status === "replied" || c.status === "referred" || c.status === "interview" }).length;
    var referrals = contacts.filter(function (c) { return c.status === "referred" }).length;
    var everContacted = contacts.filter(function (c) { return c.status !== "not_contacted" }).length;
    var responseRate = everContacted > 0 ? Math.round((replied / everContacted) * 100) : 0;
    return { total: total, messaged: messaged, replied: replied, referrals: referrals, rate: responseRate };
  }, [contacts]);

  var overdueFollowUps = M(function () {
    return contacts.filter(function (c) {
      if (c.status !== "messaged" && c.status !== "follow_up_due") return false;
      if (!c.followUpDate) return false;
      return daysDiff(c.followUpDate) < 0;
    });
  }, [contacts]);

  var dueTodayFollowUps = M(function () {
    return contacts.filter(function (c) {
      if (c.status !== "messaged" && c.status !== "follow_up_due") return false;
      if (!c.followUpDate) return false;
      return daysDiff(c.followUpDate) === 0;
    });
  }, [contacts]);

  var targetMatches = M(function () {
    return contacts.filter(function (c) {
      return getMatchTarget(c, targets);
    }).sort(function (a, b) { return (a.tier || 3) - (b.tier || 3) });
  }, [contacts, targets]);

  var dailyCount = M(function () {
    var t = todayStr();
    return contacts.filter(function (c) {
      if (!c.history || !c.history.length) return false;
      var messagedLogs = c.history.filter(function (hLog) {
        return hLog.action === "messaged" && (!hLog.note || hLog.note.toLowerCase().indexOf("bump") === -1);
      });
      if (!messagedLogs.length) return false;
      // Fresh outreach: count contacts whose most recent Touch 1 outreach occurred today
      return messagedLogs[messagedLogs.length - 1].date === t;
    }).length;
  }, [contacts]);

  var bumpsToday = M(function () {
    var t = todayStr();
    return contacts.filter(function (c) {
      return (c.history || []).some(function (h) { return h.action === "bump_sent" && h.date === t; });
    }).length;
  }, [contacts]);

  var repliesToday = M(function () {
    var t = todayStr();
    return contacts.filter(function (c) {
      return (c.history || []).some(function (h) {
        return (h.action === "replied" || h.action === "referred" || h.action === "interview") && h.date === t;
      });
    }).length;
  }, [contacts]);

  function addTarget() {
    var res = addTargetCompany(targets, newTargetName[0]);
    if (!res.added) {
      if (showToast) showToast(res.duplicate ? "Already a target company" : "Type a company name first");
      return;
    }
    if (setTargets) setTargets(res.targets);
    newTargetName[1]("");
    if (showToast) showToast("Target added: " + res.targets[res.targets.length - 1].company);
  }

  function removeTarget(name) {
    if (setTargets) setTargets(removeTargetCompany(targets, name));
    if (showToast) showToast("Removed target: " + name);
  }

  return h("div", { className: "p-6 max-w-[1400px] mx-auto space-y-6" },
    // Getting-started onboarding card. Shown until profile is filled,
    // one contact exists, and no contact needs review. Dismissible,
    // stored in localStorage only, reopenable while contacts are zero.
    (function () {
      var step1 = !!(PROFILE && PROFILE.name && PROFILE.name !== "Your Name");
      var step2 = contacts.length > 0;
      var reviewN = contacts.filter(isReviewNeeded).length;
      var step3 = step2 && reviewN === 0;
      if (step1 && step2 && step3) return null;
      if (obDismissed[0]) {
        return contacts.length === 0 ? h("button", {
          className: "text-[11px] text-brand-400 hover:text-brand-300 font-medium",
          onClick: function () {
            try { localStorage.removeItem("crm_onboarding_dismissed"); } catch (e) {}
            obDismissed[1](false);
          }
        }, "Getting started") : null;
      }
      // Once contacts exist, the full card is retired to a slim bar so the
      // daily work (Follow-Up Radar, pacer) sits above the fold. Details
      // reopens the full card.
      if (step2 && !obExpanded[0]) {
        return h("div", { className: "card px-4 py-2.5 flex items-center gap-3 flex-wrap" },
          h("span", { className: "text-xs font-semibold text-slate-200" }, "Let's get started"),
          h("span", { className: "text-[11px] text-slate-400" },
            reviewN > 0 ? (reviewN + " need review") : "All caught up"),
          reviewN > 0 ? h("button", {
            type: "button",
            className: "px-3 py-1 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-xs font-medium",
            onClick: function () { if (onReviewNeedsReview) onReviewNeedsReview(); }
          }, "Review " + reviewN) : null,
          h("button", {
            type: "button",
            className: "px-3 py-1 border border-surface-700 text-slate-300 rounded-lg text-xs font-medium",
            onClick: function () { obExpanded[1](true); }
          }, "Details"),
          h("button", {
            type: "button",
            className: "text-[11px] text-slate-500 hover:text-slate-300 font-medium ml-auto",
            onClick: function () {
              try { localStorage.setItem("crm_onboarding_dismissed", "1"); } catch (e) {}
              obDismissed[1](true);
            }
          }, "Dismiss"));
      }
      function stepRow(done, title, body, action) {
        return h("div", { className: "flex gap-3 items-start" },
          h("span", { className: "mt-0.5 text-sm font-mono " + (done ? "text-emerald-400" : "text-slate-500") }, done ? "✓" : "○"),
          h("div", { className: "flex-1 min-w-0" },
            h("div", { className: "text-xs font-semibold text-slate-100" }, title),
            h("div", { className: "text-[11px] text-slate-400 leading-snug mt-0.5" }, body)),
          action || null);
      }
      return h("div", { className: "card border-brand-600/40 p-4" },
        h("div", { className: "flex items-center justify-between mb-3" },
          h("div", null,
            h("div", { className: "text-sm font-semibold text-white" }, "Getting started"),
            h("p", { className: "text-[11px] text-slate-500 mt-0.5" }, "Four steps to your first networking session. This card hides itself as each step completes.")),
          h("button", {
            className: "text-[11px] text-slate-500 hover:text-slate-300 font-medium shrink-0",
            onClick: function () {
              try { localStorage.setItem("crm_onboarding_dismissed", "1"); } catch (e) {}
              obDismissed[1](true);
            }
          }, "Dismiss")),
        h("div", { className: "space-y-3" },
          stepRow(step1, "Add your details",
            step1 ? (PROFILE.name + (profileGradYear() ? " · Class of " + profileGradYear() : "") + " · Edit anytime from the sidebar profile.")
                  : "Name, graduation year, target roles, skills, and project bullets feed every draft. Takes about 2 minutes.",
            h("button", {
              className: "px-3 py-1.5 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-xs font-medium shrink-0",
              onClick: function () { if (onEditProfile) onEditProfile(); }
            }, step1 ? "Edit profile" : "Add your details")),
          stepRow(step2, "Add your first contacts",
            "Recommended: open a LinkedIn profile, click the CRM pill, correct job title and company, hit Sync. Or import from the connections page after scrolling to load cards. Or use Add Contact in the CRM."),
          h("details", { className: "text-[11px] text-slate-400 pl-7" },
            h("summary", { className: "cursor-pointer text-brand-400 font-medium" }, "Extension install help"),
            h("div", { className: "mt-1 leading-snug" }, "1. Start the server: node server.js. 2. In Firefox open about:debugging, This Firefox, Load Temporary Add-on, pick extension/manifest.json from this folder. 3. Open any LinkedIn tab and confirm the CRM pill appears in the corner.")),
          stepRow(step3, "Clean up guesses",
            "Open Directory and use the Needs review filter. Fix blank role or company." + (step2 && reviewN > 0 ? " " + reviewN + " need review now." : "")),
          stepRow(false, "Start today's networking",
            "Open this folder in your AI tool and say: let's start today's networking. Or hit Draft on any contact. Cap 5 messages a day, one follow-up bump after 5 silent days.")));
    })(),

    // Date and daily count (page title lives in the app header)
    h("div", { className: "flex items-end justify-end" },
      h("div", { className: "flex items-center gap-2 text-[11px] text-slate-500 font-mono" },
        h("span", null, todayStr()),
        h("span", null, "·"),
        h("span", { className: dailyCount >= 5 ? "text-amber-400" : "text-slate-400" },
          dailyCount + "/5 daily"))),

    // KPI Cards — Clean, functional
    h("div", { className: "grid grid-cols-2 lg:grid-cols-4 gap-4" },
      [
        { label: "Total Connections", value: stats.total, sub: "people in your network", color: "text-white" },
        { label: " in conversation", value: stats.messaged, sub: Math.round((stats.messaged / (stats.total || 1)) * 100) + "% responded", color: "text-blue-400" },
        { label: " replies", value: stats.rate + "%", sub: stats.replied + " responded", color: "text-emerald-400" },
        { label: " pursuing", value: stats.referrals, sub: targets.length + " companies you're pursuing", color: "text-violet-400" }
      ].map(function (k, idx) {
        return h("div", { key: idx, className: "card p-4" },
          h("div", { className: "text-2xl font-semibold font-mono tabular-nums " + k.color }, k.value),
          h("div", { className: "text-xs font-medium text-slate-300 mt-1" }, k.label),
          h("div", { className: "text-[11px] text-slate-500 mt-0.5" }, k.sub));
      })),

    // Daily Pacer — Tactile Radial Gauge
    (function () {
      var radius = 34;
      var circumference = 2 * Math.PI * radius;
      var cappedCount = Math.min(dailyCount, 5);
      var offset = circumference - (circumference * (cappedCount / 5));
      var isCapped = dailyCount >= 5;

      return h("div", { className: "card p-4 flex flex-col justify-between" },
        h("div", { className: "flex items-center justify-between mb-2" },
          h("div", { className: "flex items-center gap-2" },
            h("div", { className: "p-1 rounded bg-amber-500/10 text-amber-400" },
              h(Icon, { name: "flame", className: "w-3.5 h-3.5" })),
            h("span", { className: "text-xs font-semibold text-slate-200" }, "New outreach today")),
          h("span", { className: "text-[12px] font-mono px-2 py-0.5 rounded-full bg-surface-700 text-slate-300 border border-white/5" }, "Cap: 5 new/day")),
        h("div", { className: "flex items-center gap-5 py-2" },
          h("div", { className: "relative w-20 h-20 shrink-0 flex items-center justify-center" },
            h("svg", { className: "w-full h-full -rotate-90 transform", viewBox: "0 0 80 80" },
              h("circle", { cx: 40, cy: 40, r: radius, stroke: "rgba(255,255,255,0.06)", strokeWidth: 6, fill: "none" }),
              h("circle", {
                cx: 40,
                cy: 40,
                r: radius,
                stroke: isCapped ? "var(--status-warn)" : "var(--brand-500)",
                strokeWidth: 6,
                fill: "none",
                strokeLinecap: "round",
                strokeDasharray: circumference.toFixed(2),
                strokeDashoffset: offset.toFixed(2),
                style: { transition: "stroke-dashoffset 0.4s cubic-bezier(0.16, 1, 0.3, 1)" }
              })),
            h("div", { className: "absolute flex flex-col items-center justify-center" },
              h("span", { className: "text-lg font-semibold font-mono " + (isCapped ? "text-amber-400" : "text-white") },
                dailyCount,
                h("span", { className: "text-[12px] text-slate-500 font-normal" }, "/5")),
              h("span", { className: "text-[11px] text-slate-400 font-mono" }, "SENT"))),
          h("div", { className: "space-y-1 text-xs min-w-0" },
            h("div", { className: "flex items-center gap-1.5" },
              h("span", { className: "w-2 h-2 rounded-full " + (isCapped ? "bg-amber-400" : "bg-emerald-400") }),
              h("span", { className: "font-medium text-slate-200" }, isCapped ? "Daily limit reached" : "On pace")),
            h("div", { className: "text-[11px] text-slate-400 leading-snug" },
              isCapped
                ? "Daily 5-touch limit hit. Pause outreach to protect LinkedIn account health."
                : (5 - cappedCount) + " new messages left today."),
            h("div", { className: "text-[12px] text-slate-500 font-mono pt-1" },
              "Safe reset window: 24h rolling cadence"),
            h("div", { className: "text-[12px] text-slate-400" },
              bumpsToday + " follow-ups sent today · " + repliesToday + (repliesToday === 1 ? " reply logged" : " replies logged")))));
    })(),

    // Overdue / Due Today Follow-Ups
    (overdueFollowUps.length > 0 || dueTodayFollowUps.length > 0) ? h("div", { className: "card border-amber-900/40 p-4" },
      h("div", { className: "flex items-center gap-2 mb-3" },
        h(Icon, { name: "alert", className: "w-4 h-4 text-amber-400" }),
        h("span", { className: "text-xs font-semibold text-amber-300" }, "Follow-Up Radar"),
        overdueFollowUps.length > 0 ? h("span", { className: "status-follow_up_due text-[12px] px-2 py-0.5 rounded-full font-mono" }, overdueFollowUps.length + " overdue") : null,
        dueTodayFollowUps.length > 0 ? h("span", { className: "status-messaged text-[12px] px-2 py-0.5 rounded-full font-mono" }, dueTodayFollowUps.length + " due today") : null),
      h("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2" },
        overdueFollowUps.concat(dueTodayFollowUps).slice(0, 6).map(function (c) {
          var isOverdue = daysDiff(c.followUpDate) < 0;
          return h("div", { key: c.id, className: "bg-surface-800/50 rounded-lg p-3 flex items-center justify-between gap-3" },
            h("div", { className: "min-w-0 flex-1" },
              h("div", { className: "text-xs font-medium text-slate-200 truncate" }, c.name),
              h("div", { className: "text-[11px] text-slate-500 truncate" }, c.role + (c.company ? " @ " + c.company : "")),
              h("div", { className: "text-[11px] mt-1 font-mono " + (isOverdue ? "text-red-400" : "text-amber-400") },
                isOverdue ? Math.abs(daysDiff(c.followUpDate)) + " days overdue" : "Due today")),
            h("div", { className: "flex items-center gap-1.5 shrink-0" },
              h("button", {
                className: "px-2.5 py-1 bg-brand-600 hover:bg-brand-500 text-white rounded text-[11px] font-medium",
                onClick: function () { onOpenDraft(c, "followup_bump") }
              }, "Bump"),
              h("button", {
                className: "p-1.5 bg-surface-800 hover:bg-surface-700 text-slate-400 rounded text-[11px] border border-surface-700",
                onClick: function () { onOpenDossier(c) }
              }, h(Icon, { name: "edit", className: "w-3 h-3" }))));
        }))) : null,

    // Target Insiders
    h("div", { className: "card p-4" },
        h("div", { className: "flex items-center justify-between mb-3 pb-3 border-b border-surface-800" },
          h("div", null,
            h("h3", { className: "text-sm font-semibold text-white flex items-center gap-2" },
              h(Icon, { name: "building", className: "w-4 h-4 text-violet-400" }),
              "Target Insiders"),
            h("p", { className: "text-[11px] text-slate-500 mt-0.5" }, targetMatches.length + " connections at target companies")),
          null),
        h("div", { className: "mb-3 pb-3 border-b border-surface-800 space-y-2" },
          h("div", { className: "flex gap-2" },
            h("input", {
              type: "text",
              value: newTargetName[0],
              onChange: function (e) { newTargetName[1](e.target.value); },
              onKeyDown: function (e) { if (e.key === "Enter") addTarget(); },
              placeholder: "Add a target company…",
              "aria-label": "New target company",
              className: "flex-1 min-w-0 px-3 py-1.5 bg-surface-950 border border-surface-700/80 rounded-lg text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            }),
            h("button", {
              type: "button",
              className: "px-3 py-1.5 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-xs font-medium shrink-0",
              onClick: addTarget
            }, "Add")),
          targets.length ? h("div", { className: "flex flex-wrap gap-1.5" },
            targets.map(function (t) {
              return h("span", {
                key: t.company,
                className: "inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-800 border border-surface-700 text-[11px] text-slate-300"
              }, t.company,
                h("button", {
                  type: "button",
                  "aria-label": "Remove target " + t.company,
                  className: "text-slate-500 hover:text-red-300 font-semibold leading-none",
                  onClick: function () { removeTarget(t.company); }
                }, "×"));
            })) : h("p", { className: "text-[11px] text-slate-500" }, "No target companies yet. Add your first above.")),
        h("div", { className: "space-y-2 max-h-80 overflow-y-auto pr-1" },
          targetMatches.length === 0 ? h("div", { className: "text-center py-8 text-slate-600 text-xs" }, "No contacts match target companies.") :
            targetMatches.slice(0, 8).map(function (c) {
              var tgt = getMatchTarget(c, targets);
              var sm = STATUS_META[c.status] || STATUS_META.not_contacted;
              var tm = TIER_META[c.tier] || TIER_META[2];
              return h("div", { key: c.id, className: "bg-surface-800/50 rounded-lg p-3 flex items-center justify-between gap-3" },
                h("div", { className: "min-w-0 flex-1" },
                  h("div", { className: "flex items-center gap-2" },
                    h("span", { className: "text-xs font-medium text-slate-200 truncate" }, c.name),
                    h("span", { className: "text-[12px] px-1.5 py-0.5 rounded font-mono " + tm.badge }, tm.short)),
                  h("div", { className: "text-[11px] text-slate-500 truncate mt-0.5" }, c.role)),
                h("div", { className: "flex items-center gap-2 shrink-0" },
                  tgt ? h("span", { className: "text-[12px] px-1.5 py-0.5 rounded bg-violet-950/80 text-violet-300 border border-violet-800/50" }, "• " + tgt.company) : null,
                  h("span", { className: "text-[12px] px-1.5 py-0.5 rounded " + sm.bg }, sm.label),
                  c.status !== "closed" ? h("button", {
                    className: "px-2 py-1 bg-brand-600 hover:bg-brand-500 text-white rounded text-[11px] font-medium",
                    onClick: function () { onOpenDraft(c, "fresher_inquiry_review") }
                  }, "Draft") : null));
            }))));
}

// --- COMPONENT: KANBAN PIPELINE BOARD ---
function PipelineBoardView(props) {
  var contacts = props.contacts;
  var setContacts = props.setContacts;
  var targets = props.targets;
  var onOpenDraft = props.onOpenDraft;
  var onOpenDossier = props.onOpenDossier;
  var showToast = props.showToast;

  var filterSearch = S("");
  var filterTier = S("all");
  var dragOverCol = S(null);
  var pendingMove = S(null);
  var pendingNote = S("");

  var boardRef = (typeof U === "function" ? U(null) : React.useRef(null));

  var REPLY_PROMPT_STATUSES = ["replied", "interview", "referred"];

  var columns = [
    { key: "not_contacted", label: "Not Contacted", color: "border-slate-700/60" },
    { key: "messaged", label: "Messaged (Touch 1)", color: "border-blue-900/50" },
    { key: "follow_up_due", label: "Follow-Up Due", color: "border-amber-900/50" },
    { key: "bump_sent", label: "Bump Sent (Touch 2)", color: "border-orange-900/50" },
    { key: "replied", label: "Replied", color: "border-emerald-900/50" },
    { key: "referred", label: "Referred", color: "border-violet-900/50" },
    { key: "interview", label: "Interview", color: "border-cyan-900/50" },
    { key: "closed", label: "Archived / Closed", color: "border-rose-900/50" }
  ];

  function moveStatus(contactId, newStatus, replyNote) {
    var updated = contacts.map(function (c) {
      if (c.id !== contactId) return c;
      var autoNote = (replyNote && replyNote.trim())
        ? replyNote.trim()
        : "Moved to " + (STATUS_META[newStatus] ? STATUS_META[newStatus].label : newStatus);
      var newHist = (c.history || []).concat([{
        id: Date.now() + Math.random(),
        date: todayStr(),
        action: newStatus,
        note: autoNote
      }]);
      var nextFollowUp = c.followUpDate;
      var lastMsg = c.lastMessageDate || "";
      var firstContact = c.firstContactDate || "";
      var replyRec = c.replyReceived || false;
      var replyDet = c.replyDetails || "";
      var followUpDone = c.followUpSent || false;

      if (newStatus === "messaged") {
        nextFollowUp = addDaysStr(5);
        lastMsg = todayStr();
        if (!firstContact) firstContact = todayStr();
      } else if (newStatus === "bump_sent") {
        nextFollowUp = addDaysStr(5);
        lastMsg = todayStr();
        followUpDone = true;
      } else if (newStatus === "replied" || newStatus === "referred" || newStatus === "interview") {
        nextFollowUp = "";
        replyRec = true;
        if (replyNote && replyNote.trim()) {
          replyDet = replyNote.trim();
        }
      } else if (newStatus === "closed") {
        nextFollowUp = "";
      }

      return Object.assign({}, c, {
        status: newStatus,
        followUpDate: nextFollowUp,
        lastMessageDate: lastMsg,
        firstContactDate: firstContact,
        replyReceived: replyRec,
        replyDetails: replyDet,
        followUpSent: followUpDone,
        updatedAt: todayStr(),
        history: newHist
      });
    });
    setContacts(updated);
    showToast("Moved to " + (STATUS_META[newStatus] ? STATUS_META[newStatus].label : newStatus));
  }

  function handleStatusSelectChange(contactId, newStatus) {
    if (REPLY_PROMPT_STATUSES.indexOf(newStatus) !== -1) {
      pendingMove[1]({ contactId: contactId, newStatus: newStatus });
      pendingNote[1]("");
    } else {
      moveStatus(contactId, newStatus);
    }
  }

  function cancelPendingMove() {
    pendingMove[1](null);
    pendingNote[1]("");
  }

  var filtered = M(function () {
    return contacts.filter(function (c) {
      if (filterSearch[0]) {
        var q = filterSearch[0].toLowerCase();
        var matched = (c.name || "").toLowerCase().indexOf(q) !== -1 ||
          (c.company || "").toLowerCase().indexOf(q) !== -1 ||
          (c.role || "").toLowerCase().indexOf(q) !== -1 ||
          (c.notes || "").toLowerCase().indexOf(q) !== -1;
        if (!matched) return false;
      }
      if (filterTier[0] !== "all" && c.tier !== parseInt(filterTier[0])) return false;
      return true;
    });
  }, [contacts, filterSearch[0], filterTier[0]]);

  return h("div", { className: "p-6 h-full flex flex-col" },
    contacts.length === 0 ? h("div", { className: "mb-4 text-xs text-slate-400 border border-surface-700 rounded-lg px-3 py-2" }, "No contacts yet. Sync a LinkedIn profile with the extension pill, or use Add Contact.") : null,

    // Controls
    h("div", { className: "flex items-center gap-3 mb-4 flex-wrap" },
      h("div", { className: "relative flex-1 min-w-[200px] max-w-md" },
        h("input", {
          type: "text",
          inputMode: "search",
          enterKeyHint: "search",
          value: filterSearch[0],
          onChange: function (e) { filterSearch[1](e.target.value) },
          placeholder: "Search contacts… (press /)",
          className: "w-full pl-8 pr-3 py-2 text-xs"
        }),
        h("div", { className: "absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" },
          h(Icon, { name: "search", className: "w-3.5 h-3.5" }))),
      h("select", {
        value: filterTier[0],
        onChange: function (e) { filterTier[1](e.target.value) },
        className: "px-3 py-2 text-xs"
      },
        h("option", { value: "all" }, "All Tiers"),
        h("option", { value: "1" }, "Tier 1"),
        h("option", { value: "2" }, "Tier 2"),
        h("option", { value: "3" }, "Tier 3")),
      h("span", { className: "text-[11px] text-slate-600 ml-auto" },
        columns.length + " stages · scroll sideways"),
      h("span", { className: "text-[11px] text-slate-500 font-mono" },
        filtered.length + " contacts")),

    // Kanban Board
    h("div", { ref: boardRef, className: "flex gap-4 overflow-x-auto pb-4 flex-1" },
      columns.map(function (col) {
        var colContacts = filtered.filter(function (c) { return c.status === col.key });
        var isOver = dragOverCol[0] === col.key;

        return h("div", {
          key: col.key,
          onDragOver: function (e) { e.preventDefault(); dragOverCol[1](col.key) },
          onDragLeave: function () { dragOverCol[1](null) },
          onDrop: function (e) {
            e.preventDefault();
            dragOverCol[1](null);
            var dragId = parseInt(e.dataTransfer.getData("text/plain"));
            if (dragId) handleStatusSelectChange(dragId, col.key);
          },
          className: "kanban-col " + (isOver ? "drag-over" : "") + " w-[280px] min-w-[260px] flex-shrink-0 flex flex-col"
        },
          // Column Header
          h("div", { className: "flex items-center justify-between px-3 py-2 border-b border-surface-800" },
            h("span", { className: "text-[11px] font-semibold text-slate-300" }, col.label),
            h("span", { className: "text-[11px] font-mono text-slate-500 bg-surface-800 px-1.5 py-0.5 rounded" }, colContacts.length)),

          // Card List
          h("div", { className: "flex-1 overflow-y-auto p-2 space-y-2 kanban-col-scroll" },
            colContacts.length === 0 ? h("div", { className: "text-center py-8 text-slate-600 text-[11px] border border-dashed border-surface-700 rounded-lg" }, "Drop here") :
              colContacts.map(function (c) {
                var tgt = getMatchTarget(c, targets);
                var tm = TIER_META[c.tier] || TIER_META[2];
                var isOverdue = (c.status === "messaged" || c.status === "follow_up_due") && c.followUpDate && daysDiff(c.followUpDate) < 0;

                return h("div", {
                  key: c.id,
                  draggable: true,
                  onDragStart: function (e) { e.dataTransfer.setData("text/plain", c.id.toString()) },
                  className: "kanban-card"
                },
                  // Name + Tier
                  h("div", { className: "flex items-start justify-between gap-2 mb-1.5" },
                    h("button", {
                      type: "button",
                      className: "text-xs font-medium text-slate-200 hover:text-brand-300 cursor-pointer truncate flex-1 text-left bg-transparent border-0 p-0",
                      onClick: function () { onOpenDossier(c) }
                    }, c.name),
                    h("span", { className: "text-[11px] px-1.5 py-0.5 rounded font-mono shrink-0 " + tm.badge }, tm.short)),

                  // Role and company: the facts a draft decision needs.
                  h("div", { className: "text-[11px] text-slate-500 truncate mb-1.5" }, c.role),
                  c.company ? h("div", { className: "text-[11px] text-slate-400 truncate mb-1.5" }, c.company) : null,

                  // Next follow-up date (the overdue line below replaces it
                  // once the date has passed).
                  (!isOverdue && c.followUpDate && (c.status === "messaged" || c.status === "follow_up_due" || c.status === "bump_sent")) ?
                    h("div", { className: "text-[11px] text-slate-500 font-mono mb-1.5" },
                      "Follow-up " + c.followUpDate) : null,

                  // Target Match
                  tgt ? h("div", { className: "text-[12px] text-violet-400 mb-1.5 flex items-center gap-1" },
                    h(Icon, { name: "building", className: "w-3 h-3" }),
                    "Target: " + tgt.company) : null,

                  // Overdue
                  isOverdue ? h("div", { className: "text-[11px] text-red-400 font-mono mb-1.5" },
                    Math.abs(daysDiff(c.followUpDate)) + "d overdue") : null,

                  // The board used to show nothing when a contact arrived with
                  // a missing role or company, so bad data walked into the
                  // pipeline looking identical to a good record.
                  isReviewNeeded(c) ? h("div", {
                    className: "text-[12px] text-amber-400 mb-1.5 flex items-center gap-1",
                    title: "Missing a role or company, or flagged by the server on import"
                  }, h(Icon, { name: "alert", className: "w-3 h-3" }), "Needs review") : null,

                  // Actions
                  h("div", { className: "flex items-center justify-between pt-2 border-t border-surface-800 mt-2" },
                    h("div", { className: "flex items-center gap-1" },
                      h("button", {
                        className: "p-1 hover:bg-surface-700 text-slate-500 hover:text-slate-300 rounded",
                        title: "LinkedIn",
                        onClick: function () { window.open(getLinkedInSearchUrl(c), "_blank") }
                      }, h(Icon, { name: "external", className: "w-3 h-3" })),
                      c.status !== "closed" ? h("button", {
                        className: "px-2 py-1 rounded text-[11px] font-medium " + (c.status === "follow_up_due" ? "bg-amber-600 hover:bg-amber-500 text-white" : "bg-brand-600 hover:bg-brand-500 text-white"),
                        onClick: function () {
                          if (c.status === "follow_up_due") {
                            onOpenDraft(c, "followup_bump");
                          } else {
                            onOpenDraft(c);
                          }
                        }
                      }, c.status === "follow_up_due" ? "Bump" : (c.status === "bump_sent" ? "Bump Sent" : "Draft")) : null,
                      c.status === "follow_up_due" ? h("button", {
                        className: "p-1 hover:bg-orange-950/60 text-orange-400 hover:text-orange-300 rounded border border-orange-900/40 text-[12px]",
                        title: "Mark bump sent. Only use after you paste and send the bump on LinkedIn.",
                        onClick: function () { moveStatus(c.id, "bump_sent", "Sent follow-up bump (Touch 2)"); }
                      }, h(Icon, { name: "check", className: "w-3 h-3" })) : null),
                    h("select", {
                      value: pendingMove[0] && pendingMove[0].contactId === c.id ? pendingMove[0].newStatus : c.status,
                      onMouseDown: function (e) { e.stopPropagation(); },
                      onChange: function (e) { handleStatusSelectChange(c.id, e.target.value) },
                      className: "text-[12px] py-1 px-1.5 max-w-[100px]"
                    },
                      Object.keys(STATUS_META).map(function (sk) {
                        return h("option", { key: sk, value: sk }, STATUS_META[sk].label);
                      }))));
              }))
        );
      })),

    // Status Note Modal
    pendingMove[0] ? (function () {
      var pendingContact = contacts.find(function (c) { return c.id === pendingMove[0].contactId });
      if (!pendingContact) return null;
      return h(StatusNoteModal, {
        contact: pendingContact,
        newStatus: pendingMove[0].newStatus,
        onConfirm: function (noteText) {
          moveStatus(pendingMove[0].contactId, pendingMove[0].newStatus, noteText);
          pendingMove[1](null);
          pendingNote[1]("");
        },
        onCancel: cancelPendingMove
      });
    })() : null);
}

// --- COMPONENT: CONTACTS DIRECTORY ---
// A contact needs review when the server flagged it on import, or when the
// role/company is missing or still "Unverified". The second half is not
// redundant: no record written before the flag existed carries needsReview at
// all, so filtering on the stored flag alone would render an empty queue over
// 248 contacts that plainly need one. This mirrors computeNeedsReview() in
// server.js — change both together.
function isReviewNeeded(c) {
  if (!c) return false;
  return c.needsReview === true || !c.role || c.role === "Unverified" || !c.company;
}

// How many selected contacts are still visible under the current filters.
// Bulk actions must only touch these; hidden selections stay untouched.
function countVisibleSelected(selectedIds, visibleContacts) {
  if (!selectedIds || !selectedIds.length || !visibleContacts) return 0;
  return selectedIds.filter(function (id) {
    return visibleContacts.some(function (c) { return c.id === id; });
  }).length;
}

function addTargetCompany(targets, name) {
  var clean = String(name || "").trim();
  var list = targets || [];
  if (!clean) return { targets: list, added: false };
  var exists = list.some(function (t) {
    return String((t && t.company) || "").trim().toLowerCase() === clean.toLowerCase();
  });
  if (exists) return { targets: list, added: false, duplicate: true };
  return { targets: list.concat([{ company: clean }]), added: true };
}

function removeTargetCompany(targets, name) {
  return (targets || []).filter(function (t) {
    return !t || String(t.company || "") !== String(name || "");
  });
}

function ContactsDirectoryView(props) {
  var contacts = props.contacts;
  var setContacts = props.setContacts;
  var targets = props.targets;
  var onOpenDraft = props.onOpenDraft;
  var onOpenDossier = props.onOpenDossier;
  var onAddNew = props.onAddNew;
  var showToast = props.showToast;

  var search = S("");
  var personaFilter = S("all");
  var tierFilter = S("all");
  var statusFilter = S("all");
  var companyFilter = S("all");
  var targetOnly = S(false);
  var reviewOnly = S((function () {
    try {
      var v = sessionStorage.getItem("crm_open_needs_review") === "1";
      if (v) sessionStorage.removeItem("crm_open_needs_review");
      return v;
    } catch (e) { return false; }
  })());
  var sortBy = S("name_asc");
  var selectedIds = S([]);
  var viewMode = S("list");
  var page = S(1);
  var pageSize = S(25);
  var reviewCount = contacts.filter(isReviewNeeded).length;
  var showFilters = S(false);
  var activeSecondary = (statusFilter[0] !== "all" ? 1 : 0) + (tierFilter[0] !== "all" ? 1 : 0) +
    (companyFilter[0] !== "all" ? 1 : 0) + (targetOnly[0] ? 1 : 0) + (reviewOnly[0] ? 1 : 0);
  function clearSecondaryFilters() {
    statusFilter[1]("all");
    tierFilter[1]("all");
    companyFilter[1]("all");
    targetOnly[1](false);
    reviewOnly[1](false);
  }

  function matchPersona(contact, personaKey) {
    if (!personaKey || personaKey === "all") return true;
    var r = (contact.role || "").toLowerCase();
    var s = (contact.signal || "").toLowerCase();
    var n = (contact.notes || "").toLowerCase();

    if (personaKey === "hr") {
      return contact.tier === 1 ||
        r.indexOf("talent") !== -1 || r.indexOf("hr") !== -1 || r.indexOf("recruiter") !== -1 ||
        r.indexOf("acquisition") !== -1 || r.indexOf("hiring") !== -1 || r.indexOf("human resources") !== -1 ||
        s.indexOf("hiring") !== -1 || s.indexOf("talent") !== -1 || n.indexOf("recruiter") !== -1;
    }

    if (personaKey === "senior") {
      return contact.tier === 2 ||
        r.indexOf("senior") !== -1 || r.indexOf("sr") !== -1 || r.indexOf("lead") !== -1 ||
        r.indexOf("architect") !== -1 || r.indexOf("manager") !== -1 || r.indexOf("consultant") !== -1 ||
        r.indexOf("head") !== -1 || r.indexOf("cto") !== -1 || r.indexOf("sre") !== -1 ||
        s.indexOf("senior") !== -1 || s.indexOf("lead") !== -1;
    }

    if (personaKey === "engineers") {
      return r.indexOf("cloud") !== -1 || r.indexOf("devops") !== -1 || r.indexOf("sre") !== -1 ||
        r.indexOf("platform") !== -1 || r.indexOf("infra") !== -1 || r.indexOf("aws") !== -1 ||
        r.indexOf("azure") !== -1 || r.indexOf("support") !== -1 || r.indexOf("system") !== -1;
    }

    if (personaKey === "peers") {
      return contact.tier === 3 || r.indexOf("intern") !== -1 || r.indexOf("associate") !== -1 ||
        r.indexOf("ase") !== -1 || r.indexOf("trainee") !== -1;
    }

    if (personaKey === "replied") {
      return contact.status === "replied" || contact.status === "referred" || contact.status === "interview";
    }

    if (personaKey === "targets") {
      return getMatchTarget(contact, targets) != null;
    }

    return true;
  }

  var personaCounts = M(function () {
    var counts = { all: contacts.length, hr: 0, senior: 0, engineers: 0, replied: 0, targets: 0 };
    contacts.forEach(function (c) {
      if (matchPersona(c, "hr")) counts.hr++;
      if (matchPersona(c, "senior")) counts.senior++;
      if (matchPersona(c, "engineers")) counts.engineers++;
      if (c.status === "replied" || c.status === "referred" || c.status === "interview") counts.replied++;
      if (getMatchTarget(c, targets)) counts.targets++;
    });
    return counts;
  }, [contacts, targets]);

  var companiesList = M(function () {
    var map = {};
    contacts.forEach(function (c) {
      var co = c.company ? c.company.trim() : "Unspecified";
      map[co] = (map[co] || 0) + 1;
    });
    return Object.keys(map).sort().map(function (k) { return { name: k, count: map[k] } });
  }, [contacts]);

  var filtered = M(function () {
    return contacts.filter(function (c) {
      if (search[0]) {
        var q = search[0].toLowerCase();
        var match = (c.name || "").toLowerCase().indexOf(q) !== -1 ||
          (c.company || "").toLowerCase().indexOf(q) !== -1 ||
          (c.role || "").toLowerCase().indexOf(q) !== -1 ||
          (c.signal || "").toLowerCase().indexOf(q) !== -1 ||
          (c.notes || "").toLowerCase().indexOf(q) !== -1;
        if (!match) return false;
      }
      if (!matchPersona(c, personaFilter[0])) return false;
      if (tierFilter[0] !== "all" && c.tier !== parseInt(tierFilter[0])) return false;
      if (statusFilter[0] !== "all" && c.status !== statusFilter[0]) return false;
      if (companyFilter[0] !== "all") {
        var co = c.company ? c.company.trim() : "Unspecified";
        if (co !== companyFilter[0]) return false;
      }
      if (targetOnly[0] && !getMatchTarget(c, targets)) return false;
      if (reviewOnly[0] && !isReviewNeeded(c)) return false;
      return true;
    }).sort(function (a, b) {
      if (sortBy[0] === "name_asc") return (a.name || "").localeCompare(b.name || "");
      if (sortBy[0] === "name_desc") return (b.name || "").localeCompare(a.name || "");
      if (sortBy[0] === "company_asc") return (a.company || "").localeCompare(b.company || "");
      if (sortBy[0] === "tier_asc") return (a.tier || 3) - (b.tier || 3);
      if (sortBy[0] === "status") return (a.status || "").localeCompare(b.status || "");
      return 0;
    });
  }, [contacts, targets, search[0], personaFilter[0], tierFilter[0], statusFilter[0], companyFilter[0], targetOnly[0], reviewOnly[0], sortBy[0]]);

  // Real pagination: only the current page slice renders below.
  E(function () { page[1](1); }, [search[0], personaFilter[0], tierFilter[0], statusFilter[0], companyFilter[0], targetOnly[0], reviewOnly[0], sortBy[0]]);

  var totalPages = Math.max(1, Math.ceil(filtered.length / pageSize[0]));
  var currentPage = Math.min(page[0], totalPages);
  var pageStart = (currentPage - 1) * pageSize[0];
  var paged = filtered.slice(pageStart, pageStart + pageSize[0]);
  var allPagedSelected = paged.length > 0 && paged.every(function (c) { return selectedIds[0].indexOf(c.id) !== -1; });
  var pageNumbers = (function () {
    var nums = [];
    var lo = Math.max(1, currentPage - 2);
    var hi = Math.min(totalPages, currentPage + 2);
    if (lo > 1) { nums.push(1); if (lo > 2) nums.push("…"); }
    for (var n = lo; n <= hi; n++) nums.push(n);
    if (hi < totalPages) { if (hi < totalPages - 1) nums.push("…"); nums.push(totalPages); }
    return nums;
  })();

  function toggleSelect(id) {
    if (selectedIds[0].indexOf(id) !== -1) {
      selectedIds[1](selectedIds[0].filter(function (x) { return x !== id }));
    } else {
      selectedIds[1](selectedIds[0].concat([id]));
    }
  }

  function toggleSelectAll() {
    var pageIds = paged.map(function (c) { return c.id; });
    if (allPagedSelected) {
      selectedIds[1](selectedIds[0].filter(function (id) { return pageIds.indexOf(id) === -1; }));
    } else {
      var merged = selectedIds[0].slice();
      pageIds.forEach(function (id) { if (merged.indexOf(id) === -1) merged.push(id); });
      selectedIds[1](merged);
    }
  }

  function handleBulkStatus(newStatus) {
    if (!selectedIds[0].length) return;
    var picked = contacts.map(function (c) {
      if (selectedIds[0].indexOf(c.id) === -1) return c;
      var newHist = (c.history || []).concat([{
        id: Date.now() + Math.random(),
        date: todayStr(),
        action: newStatus,
        note: "Bulk updated to " + (STATUS_META[newStatus] ? STATUS_META[newStatus].label : newStatus)
      }]);
      // Same lifecycle bookkeeping as Pipeline moveStatus, so bulk moves
      // cannot write a status with stale follow-up or reply fields.
      var nextFollowUp = c.followUpDate;
      var lastMsg = c.lastMessageDate || "";
      var firstContact = c.firstContactDate || "";
      var replyRec = c.replyReceived || false;
      var followUpDone = c.followUpSent || false;
      if (newStatus === "messaged") {
        nextFollowUp = addDaysStr(5);
        lastMsg = todayStr();
        if (!firstContact) firstContact = todayStr();
      } else if (newStatus === "bump_sent") {
        nextFollowUp = addDaysStr(5);
        lastMsg = todayStr();
        followUpDone = true;
      } else if (newStatus === "replied" || newStatus === "referred" || newStatus === "interview") {
        nextFollowUp = "";
        replyRec = true;
      } else if (newStatus === "closed") {
        nextFollowUp = "";
      }
      return Object.assign({}, c, {
        status: newStatus,
        followUpDate: nextFollowUp,
        lastMessageDate: lastMsg,
        firstContactDate: firstContact,
        replyReceived: replyRec,
        followUpSent: followUpDone,
        updatedAt: todayStr(),
        history: newHist
      });
    });
    setContacts(picked);
    showToast("Updated " + selectedIds[0].length + " contacts");
    selectedIds[1]([]);
  }

  function handleBulkDelete() {
    if (!selectedIds[0].length) return;
    if (confirm("Delete " + selectedIds[0].length + " contacts permanently? This removes them and their history. You can undo right after from the toast.")) {
      var before = contacts;
      var count = selectedIds[0].length;
      setContacts(contacts.filter(function (c) { return selectedIds[0].indexOf(c.id) === -1 }));
      showToast("Deleted " + count + " contacts", { label: "Undo", onClick: function () { setContacts(before); } });
      selectedIds[1]([]);
    }
  }

  function handleDelete(id, name) {
    if (confirm("Delete '" + name + "' permanently? This removes the contact and its history. You can undo right after from the toast.")) {
      var before = contacts;
      setContacts(contacts.filter(function (c) { return c.id !== id }));
      showToast("Contact deleted", { label: "Undo", onClick: function () { setContacts(before); } });
    }
  }

  var personaTabs = [
    { key: "all", label: "All Contacts", count: personaCounts.all, icon: "users" },
    { key: "hr", label: "HR & Recruiters", count: personaCounts.hr, color: "text-rose-300" },
    { key: "senior", label: "Senior, Leads & SREs", count: personaCounts.senior, color: "text-amber-300" },
    { key: "engineers", label: "Cloud & DevOps", count: personaCounts.engineers, color: "text-cyan-300" },
    { key: "replied", label: "Replied / Chatting", count: personaCounts.replied, color: "text-emerald-300" },
    { key: "targets", label: "In Target Companies", count: personaCounts.targets, color: "text-purple-300" }
  ];

  return h("div", { className: "p-6 max-w-[1400px] mx-auto space-y-6" },
    contacts.length === 0 ? h("div", { className: "text-xs text-slate-400 border border-surface-700 rounded-lg px-3 py-2" }, "No contacts yet. Sync a LinkedIn profile with the extension pill, or use Add Contact. After importing, use the Needs review filter here to fix blank role or company.") : null,

    // Consolidated Single-Rail Filter Card
    h("div", { className: "card p-4 space-y-2" },
      // Top Rail: Search + Primary Persona Tabs + View Switcher + Live Count
      h("div", { className: "flex items-center gap-3 flex-wrap justify-between" },
        // Search Input (No duplicate button)
        h("div", { className: "relative flex-1 min-w-[220px] max-w-md" },
          h("input", {
            type: "text",
            inputMode: "search",
            enterKeyHint: "search",
            value: search[0],
            onChange: function (e) { search[1](e.target.value) },
            placeholder: "Search name, role, company, signals… (press /)",
            className: "w-full pl-8 pr-3 py-1.5 text-xs bg-surface-950 border border-surface-700/80 rounded-lg text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-brand-500 font-sans"
          }),
          h("div", { className: "absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" },
            h(Icon, { name: "search", className: "w-3.5 h-3.5" }))),

        // Segmented Persona Filter Tabs
        h("div", { className: "flex items-center gap-1 bg-surface-950/60 p-1 rounded-lg border border-surface-700/50 overflow-x-auto" },
          personaTabs.map(function (pt) {
            var isSel = personaFilter[0] === pt.key;
            return h("button", {
              key: pt.key,
              className: "px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 " +
                (isSel ? "bg-brand-500 text-white shadow-sm" : "text-slate-400 hover:text-slate-200"),
              onClick: function () { personaFilter[1](pt.key) }
            },
              h("span", null, pt.label),
              h("span", { className: "text-[12px] font-mono " + (isSel ? "text-white/80" : "text-slate-500") }, pt.count));
          })),

        // View Mode Switcher + Live Count
        h("div", { className: "flex items-center gap-2" },
          h("div", { className: "flex items-center bg-surface-950 p-0.5 rounded-lg border border-surface-700/60 text-xs" },
            h("button", {
              className: "px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 " +
                (viewMode[0] === "list" ? "bg-brand-500 text-white shadow-sm" : "text-slate-400 hover:text-white"),
              title: "Linear List View",
              onClick: function () { viewMode[1]("list") }
            },
              h(Icon, { name: "list", className: "w-3.5 h-3.5" }),
              "List"),
            h("button", {
              className: "px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 " +
                (viewMode[0] === "grid" ? "bg-brand-500 text-white shadow-sm" : "text-slate-400 hover:text-white"),
              title: "Card Grid",
              onClick: function () { viewMode[1]("grid") }
            },
              h(Icon, { name: "kanban", className: "w-3.5 h-3.5" }),
              "Grid")),
          h("button", {
            className: "px-2.5 py-1 rounded-lg border text-xs font-medium " + (showFilters[0] || activeSecondary > 0 ? "bg-brand-500 text-white border-brand-500" : "bg-surface-950 border-surface-700/80 text-slate-300 hover:text-white"),
            onClick: function () { showFilters[1](!showFilters[0]) }
          }, "Filters" + (activeSecondary > 0 ? " (" + activeSecondary + ")" : "")),
          activeSecondary > 0 ? h("button", {
            className: "px-2.5 py-1 rounded-lg border border-surface-700/80 bg-surface-950 text-slate-300 hover:text-white text-xs font-medium",
            onClick: clearSecondaryFilters
          }, "Clear filters") : null,
          h("span", { className: "text-slate-400 font-mono text-[11px] ml-1 shrink-0" },
            filtered.length + " / " + contacts.length + " contacts"))),

      // Bottom Row: Secondary Filter Chips, collapsed until Filters opens
      showFilters[0] ? h("div", { className: "flex flex-wrap items-center gap-2 text-[11px] pt-1.5 border-t border-surface-700/40" },
        h("select", { value: statusFilter[0], onChange: function (e) { statusFilter[1](e.target.value) }, className: "py-1 px-2 bg-surface-950 border border-surface-700/80 text-slate-300 rounded text-xs" },
          h("option", { value: "all" }, "All Statuses"),
          Object.keys(STATUS_META).map(function (k) {
            return h("option", { key: k, value: k }, STATUS_META[k].label);
          })),
        h("select", { value: tierFilter[0], onChange: function (e) { tierFilter[1](e.target.value) }, className: "py-1 px-2 bg-surface-950 border border-surface-700/80 text-slate-300 rounded text-xs" },
          h("option", { value: "all" }, "All Tiers"),
          h("option", { value: "1" }, "Tier 1: HR & Recruiters"),
          h("option", { value: "2" }, "Tier 2: Senior Engineers"),
          h("option", { value: "3" }, "Tier 3: Peers")),
        h("select", { value: companyFilter[0], onChange: function (e) { companyFilter[1](e.target.value) }, className: "py-1 px-2 max-w-[140px] bg-surface-950 border border-surface-700/80 text-slate-300 rounded text-xs truncate" },
          h("option", { value: "all" }, "All Companies"),
          companiesList.map(function (co) {
            return h("option", { key: co.name, value: co.name }, co.name + " (" + co.count + ")");
          })),
        h("select", { value: sortBy[0], onChange: function (e) { sortBy[1](e.target.value) }, className: "py-1 px-2 bg-surface-950 border border-surface-700/80 text-slate-300 rounded text-xs" },
          h("option", { value: "name_asc" }, "Name A-Z"),
          h("option", { value: "company_asc" }, "Company A-Z"),
          h("option", { value: "tier_asc" }, "Tier 1→3"),
          h("option", { value: "status" }, "Status")),
        h("label", { className: "flex items-center gap-1.5 cursor-pointer px-2 py-1 bg-surface-950 rounded border border-surface-700/80 text-slate-300 text-xs" },
          h("input", {
            type: "checkbox",
            checked: targetOnly[0],
            onChange: function (e) { targetOnly[1](e.target.checked) },
            className: "rounded bg-surface-800 border-surface-600 text-brand-500"
          }),
          "Targets only"),
        h("label", {
          className: "flex items-center gap-1.5 cursor-pointer px-2 py-1 rounded border text-xs " +
            (reviewCount > 0 ? "bg-amber-950/40 border-amber-800/60 text-amber-300" : "bg-surface-950 border-surface-700/80 text-slate-300"),
          title: "Contacts missing a role or company, or flagged by the server on import"
        },
          h("input", {
            type: "checkbox",
            checked: reviewOnly[0],
            onChange: function (e) { reviewOnly[1](e.target.checked) },
            className: "rounded bg-surface-800 border-surface-600 text-amber-500"
          }),
          "Needs review (" + reviewCount + ")"),
        h("button", {
          className: "px-2 py-1 bg-surface-950 hover:bg-surface-800 text-slate-300 rounded border border-surface-700/80 font-mono text-[11px] ml-auto",
          onClick: toggleSelectAll
        }, allPagedSelected ? "Deselect page" : "Select page")) : null),

    // Bulk Actions Bar
    selectedIds[0].length > 0 ? h("div", { className: "card border-brand-500/30 p-3 flex items-center justify-between gap-3" },
      h("span", { className: "text-xs font-medium text-brand-300 font-mono" },
        selectedIds[0].length + " selected"),
      h("div", { className: "flex items-center gap-2" },
        h("button", {
          className: "px-2.5 py-1 bg-blue-900/40 hover:bg-blue-900/60 text-blue-300 border border-blue-800/60 rounded text-[11px] font-medium",
          onClick: function () { handleBulkStatus("messaged") }
        }, "Mark Messaged"),
        h("button", {
          className: "px-2.5 py-1 bg-amber-900/40 hover:bg-amber-900/60 text-amber-300 border border-amber-800/60 rounded text-[11px] font-medium",
          onClick: function () { handleBulkStatus("follow_up_due") }
        }, "Set Follow-Up"),
        h("button", {
          className: "px-2.5 py-1 bg-red-900/40 hover:bg-red-900/60 text-red-300 border border-red-800/60 rounded text-[11px] font-medium",
          onClick: handleBulkDelete
        }, "Delete"),
        h("button", {
          className: "px-2.5 py-1 bg-surface-800 hover:bg-surface-700 text-slate-400 rounded text-[11px]",
          onClick: function () { selectedIds[1]([]) }
        }, "Cancel"))) : null,

    // Contacts View: Table List View (Default) vs Clean Card Grid
    viewMode[0] === "list"
      ? h("div", { className: "card overflow-hidden" },
        // Table Column Header
        h("div", { className: "bg-surface-950/80 px-4 py-2 border-b border-surface-700/60 grid grid-cols-12 gap-3 text-[11px] font-mono text-slate-400r items-center" },
          h("div", { className: "col-span-4 flex items-center gap-2" },
            h("input", {
              type: "checkbox",
              checked: allPagedSelected,
              onChange: toggleSelectAll,
              className: "rounded bg-surface-800 border-surface-600 text-brand-500"
            }),
            h("span", null, "Contact & Role")),
          h("div", { className: "col-span-3" }, "Company & Signal"),
          h("div", { className: "col-span-2" }, "Tier"),
          h("div", { className: "col-span-2" }, "Status"),
          h("div", { className: "col-span-1 text-right" }, "Action")),

        // Table Rows
        filtered.length === 0
          ? h("div", { className: "py-12 flex flex-col items-center gap-3 text-slate-500 font-mono text-xs" },
              h("span", null, "No matching contacts found."),
              h("button", {
                className: "px-3 py-1.5 rounded-lg border border-surface-700/80 bg-surface-950 text-slate-300 hover:text-white text-xs font-medium",
                onClick: function () { clearSecondaryFilters(); search[1](""); personaFilter[1]("all"); }
              }, "Clear all filters"))
          : paged.map(function (c) {
            var isSel = selectedIds[0].indexOf(c.id) !== -1;
            var tgt = getMatchTarget(c, targets);
            var tm = TIER_META[c.tier] || TIER_META[2];
            var sm = STATUS_META[c.status] || STATUS_META.not_contacted;
            var isOverdue = c.followUpDate && daysDiff(c.followUpDate) < 0;
            var initials = (c.name || "?").split(" ").map(function (n) { return n[0] }).slice(0, 2).join("");
            var tierLabel = c.tier === 1 ? "T1 Recruiter" : (c.tier === 2 ? "T2 Senior" : "T3 Peer");

            return h("div", {
              key: c.id,
              className: "table-row-hover px-4 py-2 grid grid-cols-12 gap-3 items-center border-b border-surface-700/20 text-xs " +
                (isSel ? "bg-brand-950/20" : "")
            },
              // Col 1: Checkbox + Avatar + Name + Role
              h("div", { className: "col-span-4 flex items-center gap-2 min-w-0" },
                h("input", {
                  type: "checkbox",
                  checked: isSel,
                  onChange: function () { toggleSelect(c.id) },
                  className: "rounded bg-surface-800 border-surface-600 text-brand-500 shrink-0"
                }),
                h("div", { className: "w-6 h-6 rounded bg-surface-700 text-slate-300 font-mono font-semibold text-[12px] flex items-center justify-center shrink-0" }, initials),
                h("div", { className: "min-w-0" },
                  h("button", {
                    type: "button",
                    className: "font-semibold text-slate-100 hover:text-brand-400 cursor-pointer truncate text-left bg-transparent border-0 p-0",
                    onClick: function () { onOpenDossier(c) }
                  }, c.name),
                  h("div", { className: "text-[11px] text-slate-400 truncate mt-0.5" }, c.role || "Role Pending"))),

              // Col 2: Company + Target Pill + Signal
              h("div", { className: "col-span-3 min-w-0" },
                h("div", { className: "flex items-center gap-1.5 truncate" },
                  h(Icon, { name: "building", className: "w-3 h-3 text-slate-500 shrink-0" }),
                  h("span", { className: "font-medium text-slate-200 truncate" }, c.company || "Unspecified"),
                  tgt ? h("span", { className: "text-[11px] px-1.5 py-0.2 rounded bg-purple-950/80 text-purple-300 border border-purple-800/50 font-mono shrink-0" }, "TARGET") : null),
                h("div", { className: "text-[12px] text-slate-500 font-mono truncate mt-0.5" }, c.signal || c.notes || "No signal recorded")),

              // Col 3: Unified Tier Badge
              h("div", { className: "col-span-2" },
                h("span", { className: "text-[12px] font-mono px-2 py-0.5 rounded-full border " + tm.badge }, tierLabel)),

              // Col 4: Status Badge + Overdue Flag
              h("div", { className: "col-span-2 flex items-center gap-1.5 flex-wrap" },
                h("span", { className: "text-[12px] font-mono px-2 py-0.5 rounded-full border " + sm.bg }, sm.label),
                isOverdue ? h("span", { className: "text-[12px] text-red-400 font-mono" }, "Overdue") : null),

              // Col 5: Actions
              h("div", { className: "col-span-1 flex items-center justify-end gap-1" },
                h("div", { className: "hover-actions flex items-center gap-0.5" },
                  h("button", {
                    className: "p-1 hover:bg-surface-800 text-slate-500 hover:text-slate-200 rounded",
                    title: "LinkedIn",
                    onClick: function () { window.open(getLinkedInSearchUrl(c), "_blank") }
                  }, h(Icon, { name: "external", className: "w-3 h-3" })),
                  h("button", {
                    className: "p-1 hover:bg-surface-800 text-slate-500 hover:text-slate-200 rounded",
                    title: "Edit contact",
                    onClick: function () { onOpenDossier(c) }
                  }, h(Icon, { name: "edit", className: "w-3 h-3" })),
                  h("button", {
                    className: "p-1 hover:bg-red-950/40 text-slate-500 hover:text-red-400 rounded",
                    title: "Delete",
                    onClick: function () { handleDelete(c.id, c.name) }
                  }, h(Icon, { name: "trash", className: "w-3 h-3" }))),
                c.status !== "closed" ? h("button", {
                  className: "px-2.5 py-1 bg-brand-500 hover:bg-brand-600 text-white rounded text-[11px] font-semibold shrink-0 shadow-sm",
                  onClick: function () { onOpenDraft(c, c.status === "follow_up_due" ? "followup_bump" : null) }
                }, c.status === "follow_up_due" ? "Bump" : "Draft") : null));
          }))
      // Alternative Cleaned Card Grid
      : h("div", { className: "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3" },
        filtered.length === 0
          ? h("div", { className: "col-span-full py-12 text-center text-slate-600 card" }, "No matching contacts.")
          : paged.map(function (c) {
            var isSel = selectedIds[0].indexOf(c.id) !== -1;
            var tgt = getMatchTarget(c, targets);
            var tm = TIER_META[c.tier] || TIER_META[2];
            var sm = STATUS_META[c.status] || STATUS_META.not_contacted;
            var isOverdue = c.followUpDate && daysDiff(c.followUpDate) < 0;
            var tierLabel = c.tier === 1 ? "T1 Recruiter" : (c.tier === 2 ? "T2 Senior" : "T3 Peer");

            return h("div", {
              key: c.id,
              className: "card p-3.5 " + (isSel ? "card-active" : "")
            },
              h("div", { className: "flex items-start justify-between gap-2 mb-2" },
                h("div", { className: "flex items-center gap-2 min-w-0" },
                  h("input", {
                    type: "checkbox",
                    checked: isSel,
                    onChange: function () { toggleSelect(c.id) },
                    className: "rounded bg-surface-700 border-surface-600 text-brand-500 shrink-0"
                  }),
                  h("button", {
                    type: "button",
                    className: "text-xs font-semibold text-slate-200 truncate cursor-pointer hover:text-brand-400 text-left bg-transparent border-0 p-0",
                    onClick: function () { onOpenDossier(c) }
                  }, c.name)),
                h("span", { className: "text-[12px] font-mono px-2 py-0.5 rounded-full border shrink-0 " + tm.badge }, tierLabel)),
              h("div", { className: "text-[11px] text-slate-400 truncate mb-1" }, c.role || "Role Pending"),
              h("div", { className: "text-[11px] text-slate-500 space-y-1 mb-3" },
                c.company ? h("div", { className: "flex items-center gap-1.5 truncate" },
                  h(Icon, { name: "building", className: "w-3 h-3 text-slate-600 shrink-0" }),
                  h("span", null, c.company),
                  tgt ? h("span", { className: "text-[11px] px-1 py-0.2 bg-violet-950/80 text-violet-300 rounded border border-violet-800/50 font-mono" }, "TARGET") : null) : null,
                c.signal ? h("div", { className: "text-[12px] font-mono text-slate-500 truncate" }, c.signal) : null),
              h("div", { className: "flex items-center justify-between pt-2 border-t border-surface-700/40" },
                h("div", { className: "flex items-center gap-1.5" },
                  h("span", { className: "text-[12px] font-mono px-2 py-0.5 rounded-full border " + sm.bg }, sm.label),
                  isOverdue ? h("span", { className: "text-[12px] text-red-400 font-mono" }, "Overdue") : null),
                h("div", { className: "flex items-center gap-1" },
                  h("button", {
                    className: "p-1 hover:bg-surface-800 text-slate-500 hover:text-slate-300 rounded",
                    title: "LinkedIn",
                    onClick: function () { window.open(getLinkedInSearchUrl(c), "_blank") }
                  }, h(Icon, { name: "external", className: "w-3 h-3" })),
                  h("button", {
                    className: "p-1 hover:bg-surface-800 text-slate-500 hover:text-slate-300 rounded",
                    title: "Edit contact",
                    onClick: function () { onOpenDossier(c) }
                  }, h(Icon, { name: "edit", className: "w-3 h-3" })),
                  h("button", {
                    className: "p-1 hover:bg-red-950/40 text-slate-500 hover:text-red-400 rounded",
                    title: "Delete",
                    onClick: function () { handleDelete(c.id, c.name) }
                  }, h(Icon, { name: "trash", className: "w-3 h-3" })),
                  c.status !== "closed" ? h("button", {
                    className: "px-2.5 py-1 bg-brand-500 hover:bg-brand-600 text-white rounded text-[11px] font-semibold",
                    onClick: function () { onOpenDraft(c, c.status === "follow_up_due" ? "followup_bump" : null) }
                  }, c.status === "follow_up_due" ? "Bump" : "Draft") : null)));
          })),

    // Pagination bar (only the current page slice renders above)
    filtered.length > 0 ? h("div", { className: "card px-4 py-3 flex flex-wrap items-center gap-3" },
      h("span", { className: "text-xs text-slate-400 font-mono" },
        "Showing " + (pageStart + 1) + "-" + Math.min(pageStart + pageSize[0], filtered.length) + " of " + filtered.length),
      h("span", { className: "text-xs text-slate-500 font-mono" },
        "Page " + currentPage + " of " + totalPages),
      h("div", { className: "flex items-center gap-1 ml-auto" },
        h("button", {
          className: "px-2.5 py-1 rounded-lg border border-surface-700/80 bg-surface-950 text-slate-300 text-xs font-medium disabled:opacity-40 disabled:cursor-default hover:text-white",
          disabled: currentPage <= 1,
          onClick: function () { page[1](Math.max(1, currentPage - 1)); }
        }, "Prev"),
        pageNumbers.map(function (n, idx) {
          return n === "…" ? h("span", { key: "gap" + idx, className: "text-slate-500 text-xs px-1" }, "…")
            : h("button", {
                key: n,
                className: "px-2.5 py-1 rounded-lg border text-xs font-medium " + (n === currentPage ? "bg-brand-500 text-white border-brand-500" : "bg-surface-950 border-surface-700/80 text-slate-300 hover:text-white"),
                onClick: function () { page[1](n); }
              }, n);
        }),
        h("button", {
          className: "px-2.5 py-1 rounded-lg border border-surface-700/80 bg-surface-950 text-slate-300 text-xs font-medium disabled:opacity-40 disabled:cursor-default hover:text-white",
          disabled: currentPage >= totalPages,
          onClick: function () { page[1](Math.min(totalPages, currentPage + 1)); }
        }, "Next")),
      h("label", { className: "flex items-center gap-2 text-xs text-slate-400" },
        "Per page",
        h("select", {
          value: pageSize[0],
          onChange: function (e) { pageSize[1](parseInt(e.target.value, 10)); page[1](1); },
          className: "py-1 px-2 bg-surface-950 border border-surface-700/80 text-slate-300 rounded text-xs"
        },
          h("option", { value: 25 }, "25"),
          h("option", { value: 50 }, "50"),
          h("option", { value: 100 }, "100")))
    ) : null
  );
}
