var R = React,
  h = R.createElement,
  S = R.useState,
  E = R.useEffect,
  M = R.useMemo,
  U = R.useRef;

// --- SVG ICON COMPONENT ---
function Icon(props) {
  var name = props.name;
  var cls = "inline-block shrink-0 " + (props.className || "w-4 h-4");

  var paths = {
    search: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
    }),
    plus: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M12 4v16m8-8H4",
    }),
    edit: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z",
    }),
    trash: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16",
    }),
    external: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14",
    }),
    calendar: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    }),
    copy: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z",
    }),
    check: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M5 13l4 4L19 7",
    }),
    users: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z",
    }),
    building: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
    }),
    flame: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z",
    }),
    kanban: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2",
    }),
    list: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M4 6h16M4 10h16M4 14h16M4 18h16",
    }),
    clock: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
    }),
    x: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M6 18L18 6M6 6l12 12",
    }),
    send: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M12 19l9 2-9-18-9 18 9-2zm0 0v-8",
    }),
    refresh: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5",
    }),
    download: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4",
    }),
    upload: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12",
    }),
    alert: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z",
    }),
    zap: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M13 10V3L4 14h7v7l9-11h-7z",
    }),
    command: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M18 3a3 3 0 00-3 3v12a3 3 0 003 3 3 3 0 003-3 3 3 0 00-3-3H6a3 3 0 00-3 3 3 3 0 003 3 3 3 0 003-3V6a3 3 0 00-3-3 3 3 0 00-3 3 3 3 0 003 3h12a3 3 0 003-3 3 3 0 00-3-3z",
    }),
    flow: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M6 3v12M18 9a3 3 0 100-6 3 3 0 000 6zm-12 12a3 3 0 100-6 3 3 0 000 6zm0-12a3 3 0 100-6 3 3 0 000 6zm12 3a9 9 0 01-9 9",
    }),
    help: h("path", {
      strokeLinecap: "round",
      strokeLinejoin: "round",
      strokeWidth: 1.5,
      d: "M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    }),
  };

  return h(
    "svg",
    {
      className: cls,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      xmlns: "http://www.w3.org/2000/svg",
    },
    paths[name] || paths.refresh,
  );
}

// --- UTILITY & STORAGE FUNCTIONS ---
function ls(k, fallback) {
  try {
    var v = localStorage.getItem("crm_v3_" + k);
    if (v) return JSON.parse(v);
    var old = localStorage.getItem("crm_v2_" + k);
    if (old) return JSON.parse(old);
    var oldest = localStorage.getItem("crm_" + k);
    return oldest ? JSON.parse(oldest) : fallback;
  } catch (e) {
    return fallback;
  }
}

function ss(k, v) {
  try {
    localStorage.setItem("crm_v3_" + k, JSON.stringify(v));
  } catch (e) {
    console.error("Storage error:", e);
  }
  if (k === "contacts" || k === "targets") syncToDisk();
}

function isDiskSyncable() {
  try {
    return (
      typeof window !== "undefined" &&
      window.location &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1")
    );
  } catch (e) {
    return false;
  }
}

var _diskLoaded = false;

var _diskTimer = null;
var _diskQueue = Promise.resolve();
var _diskRevision = 0;

function syncToDisk() {
  if (!isDiskSyncable()) return;
  if (!_diskLoaded) return; // Prevent overwriting disk before loading from disk!
  // Debounce rapid edits, then serialize PUTs so an older write can never
  // land after a newer one. Failures surface as an event (toast in App).
  if (_diskTimer) clearTimeout(_diskTimer);
  _diskTimer = setTimeout(function () {
    _diskTimer = null;
    _diskQueue = _diskQueue.then(function () {
      var contacts = ls("contacts", null);
      var targets = ls("targets", null);
      if (!contacts) return;
      return fetch("/api/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contacts: contacts,
          targets: targets || [],
          revision: _diskRevision,
        }),
      })
        .then(function (r) {
          if (r.status === 409) {
            // Another tab saved first. App reloads disk state and tells the user.
            try {
              window.dispatchEvent(new CustomEvent("crm-disk-sync-conflict"));
            } catch (e) {}
            return;
          }
          if (!r.ok) throw new Error("http " + r.status);
          return r.json().then(function (d) {
            if (d && typeof d.revision === "number") _diskRevision = d.revision;
          });
        })
        .catch(function () {
          try {
            window.dispatchEvent(new CustomEvent("crm-disk-sync-error"));
          } catch (e) {}
        });
    });
  }, 300);
}

function todayStr() {
  return new Date().toLocaleDateString("en-CA");
}

// Downloads a dated JSON backup of the current contacts and targets.
function downloadStateBackup(contacts, targets) {
  var payload = JSON.stringify(
    {
      contacts: contacts || [],
      targets: targets || [],
      exportedAt: todayStr(),
    },
    null,
    2,
  );
  var blob = new Blob([payload], { type: "application/json" });
  var url = URL.createObjectURL(blob);
  var a = document.createElement("a");
  a.href = url;
  a.download = "networking-crm-backup-" + todayStr() + ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function addDaysStr(days) {
  var d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

function daysDiff(d) {
  if (!d) return 999;
  var target = new Date(d + "T00:00:00");
  var now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
}

function normalizeName(str) {
  return (str || "").toLowerCase().replace(/[^a-z0-9]/g, "");
}

function companyTokens(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function companyMatches(contactCompany, targetCompany) {
  var cc = normalizeName(contactCompany);
  var tc = normalizeName(targetCompany);
  if (!cc || !tc) return false;
  if (cc.indexOf(tc) !== -1 || tc.indexOf(cc) !== -1) return true;
  var ct = companyTokens(contactCompany);
  var tt = companyTokens(targetCompany);
  // Acronym either way: TCS <-> Tata Consultancy Services, AWS <-> Amazon Web Services.
  if (
    tt.length === 1 &&
    ct.length > 1 &&
    ct
      .map(function (w) {
        return w[0];
      })
      .join("") === tt[0]
  )
    return true;
  if (
    ct.length === 1 &&
    tt.length > 1 &&
    tt
      .map(function (w) {
        return w[0];
      })
      .join("") === ct[0]
  )
    return true;
  // Token subset either way: extra words and word order do not matter.
  if (
    tt.length &&
    tt.every(function (w) {
      return ct.indexOf(w) !== -1;
    })
  )
    return true;
  if (
    ct.length &&
    ct.every(function (w) {
      return tt.indexOf(w) !== -1;
    })
  )
    return true;
  return false;
}

function getMatchTarget(contact, targets) {
  if (!contact || !contact.company || !targets) return null;
  for (var i = 0; i < targets.length; i++) {
    if (targets[i] && companyMatches(contact.company, targets[i].company))
      return targets[i];
  }
  return null;
}

function getLinkedInSearchUrl(contact) {
  if (contact.linkedinUrl && contact.linkedinUrl.startsWith("http")) {
    return contact.linkedinUrl;
  }
  var query =
    contact.name + " " + (contact.company || "") + " " + (contact.role || "");
  return (
    "https://www.linkedin.com/search/results/all/?keywords=" +
    encodeURIComponent(query.trim())
  );
}

function dedupeContacts(arr) {
  var seen = {};
  return arr.filter(function (c) {
    var k = (c.name || "").toLowerCase().trim();
    if (!k || seen[k]) return false;
    seen[k] = 1;
    return true;
  });
}

function autoReconcileLifecycle(contactsList) {
  if (!contactsList || !Array.isArray(contactsList)) return contactsList;
  var changed = false;
  var reconciled = contactsList.map(function (c) {
    // 1. If active conversation, won, already closed, or not contacted, preserve as-is
    if (
      c.status === "replied" ||
      c.status === "referred" ||
      c.status === "interview" ||
      c.status === "closed" ||
      c.status === "not_contacted"
    ) {
      return c;
    }

    // 2. Auto-Transition: messaged -> follow_up_due (when 5+ days have elapsed without reply)
    if (
      c.status === "messaged" &&
      c.followUpDate &&
      daysDiff(c.followUpDate) <= 0
    ) {
      changed = true;
      var hasDueLog = (c.history || []).some(function (hLog) {
        return hLog.action === "follow_up_due" && hLog.date === todayStr();
      });
      var newHist = hasDueLog
        ? c.history || []
        : (c.history || []).concat([
            {
              id: Date.now() + Math.random(),
              date: todayStr(),
              action: "follow_up_due",
              note: "Auto-promoted to Follow-Up Due (5 days elapsed with no reply)",
            },
          ]);
      return Object.assign({}, c, {
        status: "follow_up_due",
        updatedAt: todayStr(),
        history: newHist,
      });
    }

    // 3. Auto-Archive: bump_sent -> closed (when 5+ days have elapsed post-bump with no reply)
    if (
      c.status === "bump_sent" &&
      c.followUpDate &&
      daysDiff(c.followUpDate) <= 0
    ) {
      changed = true;
      var hasClosedLog = (c.history || []).some(function (hLog) {
        return hLog.action === "closed" && hLog.date === todayStr();
      });
      var newHist = hasClosedLog
        ? c.history || []
        : (c.history || []).concat([
            {
              id: Date.now() + Math.random(),
              date: todayStr(),
              action: "closed",
              note: "Auto-archived: 2 touchpoints completed with no response (2-Touch Rule)",
            },
          ]);
      return Object.assign({}, c, {
        status: "closed",
        followUpDate: "",
        notes:
          (c.notes ? c.notes.trim() + " | " : "") +
          "Auto-archived after 2 touchpoints",
        updatedAt: todayStr(),
        history: newHist,
      });
    }

    return c;
  });

  if (changed) {
    ss("contacts", reconciled);
  }
  return reconciled;
}

function initializeData() {
  var storedContacts = ls("contacts", null);
  if (
    storedContacts &&
    Array.isArray(storedContacts) &&
    storedContacts.length > 0
  ) {
    var reconciled = autoReconcileLifecycle(storedContacts);
    ss("contacts", reconciled);
    return reconciled;
  }
  return [];
}

function initializeTargets() {
  var storedTargets = ls("targets", null);
  if (
    storedTargets &&
    Array.isArray(storedTargets) &&
    storedTargets.length > 0
  ) {
    return storedTargets;
  }
  return [];
}

// Merges contacts from an imported backup file into existing ones.
// Duplicates (same name, case-insensitive, or same LinkedIn URL) are skipped,
// new contacts get fresh ids and an import history entry. Existing records
// are never modified.
function mergeImportedContacts(existing, incoming) {
  var validStatuses = [
    "not_contacted",
    "messaged",
    "follow_up_due",
    "bump_sent",
    "replied",
    "referred",
    "interview",
    "closed",
  ];
  var out = (existing || []).slice();
  var seenNames = {},
    seenUrls = {};
  out.forEach(function (c) {
    if (c.name) seenNames[String(c.name).trim().toLowerCase()] = true;
    if (c.linkedinUrl)
      seenUrls[
        String(c.linkedinUrl).split("?")[0].replace(/\/+$/, "").toLowerCase()
      ] = true;
  });
  var maxId = out.reduce(function (m, c) {
    return Math.max(m, typeof c.id === "number" ? c.id : 0);
  }, 0);
  var added = 0;
  (incoming || []).forEach(function (raw) {
    if (!raw || typeof raw !== "object") return;
    var name = String(raw.name || "").trim();
    if (!name) return;
    var urlKey = String(raw.linkedinUrl || "")
      .split("?")[0]
      .replace(/\/+$/, "")
      .toLowerCase();
    if (urlKey && seenUrls[urlKey]) return;
    if (seenNames[name.toLowerCase()]) return;
    maxId += 1;
    var c = Object.assign({}, raw, { id: maxId, name: name });
    if (validStatuses.indexOf(c.status) === -1) c.status = "not_contacted";
    if (!Array.isArray(c.history)) c.history = [];
    c.history = c.history.concat([
      {
        id: Date.now() + Math.random(),
        date: todayStr(),
        action: "imported",
        note: "Imported from backup file",
      },
    ]);
    c.needsReview = !c.role || c.role === "Unverified" || !c.company;
    out.unshift(c);
    if (name) seenNames[name.toLowerCase()] = true;
    if (urlKey) seenUrls[urlKey] = true;
    added += 1;
  });
  return { contacts: out, added: added };
}

function mergeImportedTargets(existing, incoming) {
  var out = (existing || []).slice();
  var seen = {};
  out.forEach(function (t) {
    if (t && t.company) seen[String(t.company).trim().toLowerCase()] = true;
  });
  (incoming || []).forEach(function (t) {
    if (!t || !t.company) return;
    var key = String(t.company).trim().toLowerCase();
    if (!key || seen[key]) return;
    seen[key] = true;
    out.push(t);
  });
  return out;
}

function loadFromDiskIntoCache(onDone) {
  if (!isDiskSyncable()) {
    _diskLoaded = true;
    if (onDone) onDone(false);
    return;
  }
  fetch("/api/state", { cache: "no-store" })
    .then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    })
    .then(function (data) {
      if (data && typeof data.revision === "number")
        _diskRevision = data.revision;
      if (data && Array.isArray(data.contacts) && data.contacts.length > 0) {
        try {
          localStorage.setItem(
            "crm_v3_contacts",
            JSON.stringify(data.contacts),
          );
        } catch (e) {}
        if (Array.isArray(data.targets)) {
          try {
            localStorage.setItem(
              "crm_v3_targets",
              JSON.stringify(data.targets),
            );
          } catch (e) {}
        }
        _diskLoaded = true;
        if (onDone) onDone(true, data.contacts);
      } else {
        _diskLoaded = true;
        if (onDone) onDone(false);
      }
    })
    .catch(function () {
      _diskLoaded = true;
      if (onDone) onDone(false);
    });
}
