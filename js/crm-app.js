// --- MAIN APP ROOT COMPONENT ---
var CRM_TABS = ["dashboard", "pipeline", "flow", "directory"];
function tabFromHash() {
  try {
    var h = String(window.location.hash || "").replace("#/", "");
    return CRM_TABS.indexOf(h) !== -1 ? h : "dashboard";
  } catch (e) { return "dashboard"; }
}

function App() {
  try { window.__crmBooted = true; } catch (e) {}
  var tab = S(tabFromHash);
  var contacts = S(function () { return initializeData() });
  E(function () {
    function refreshFromDisk() {
      loadFromDiskIntoCache(function (ok) {
        if (ok) {
          try {
            contacts[1](initializeData());
            targets[1](initializeTargets());
          } catch (e) {}
        }
      });
    }

    refreshFromDisk();

    function handleVisibility() {
      if (document.visibilityState === "visible") {
        refreshFromDisk();
      }
    }

    function handleSyncError() {
      showToast("Disk save failed. Edits are only in this browser until the server is back.");
    }

    function handleSyncConflict() {
      refreshFromDisk();
      showToast("Another tab saved first. Loaded the latest data; please redo your last edit.");
    }

    function handleHash() {
      var t = tabFromHash();
      if (t !== tab[0]) tab[1](t);
    }

    window.addEventListener("focus", refreshFromDisk);
    window.addEventListener("hashchange", handleHash);
    window.addEventListener("crm-disk-sync-error", handleSyncError);
    window.addEventListener("crm-disk-sync-conflict", handleSyncConflict);
    document.addEventListener("visibilitychange", handleVisibility);
    return function () {
      window.removeEventListener("focus", refreshFromDisk);
      window.removeEventListener("hashchange", handleHash);
      window.removeEventListener("crm-disk-sync-error", handleSyncError);
      window.removeEventListener("crm-disk-sync-conflict", handleSyncConflict);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);
  var targets = S(function () { return initializeTargets() });
  var toast = S(null);

  var dossierContact = S(null);
  var draftContact = S(null);
  var draftTemplateId = S(null);
  var showQuickAssets = S(false);
  var showShortcuts = S(false);
  var showProfileForm = S(false);
  var showMobileMenu = S(false);
  var syncing = S(false);

  E(function () { ss("contacts", contacts[0]) }, [contacts[0]]);
  E(function () { ss("targets", targets[0]) }, [targets[0]]);
  E(function () {
    try {
      var label = (navItems.find(function (i) { return i.id === tab[0]; }) || {}).label || tab[0];
      document.title = label + " · NetReach CRM";
    } catch (e) {}
  }, [tab[0]]);

  function switchTab(newTab) {
    tab[1](newTab);
    try { window.location.hash = "/" + newTab; } catch (e) {}
  }

  function showToast(msg, action) {
    toast[1]({ id: Date.now() + Math.random(), text: msg, action: action || null });
  }

  function handleImportFile(e) {
    var file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    function done(text) {
      try {
        var data = JSON.parse(text);
        var incoming = Array.isArray(data) ? data : data.contacts;
        if (!Array.isArray(incoming)) throw new Error("No contacts array in file");
        var merged = mergeImportedContacts(contacts[0], incoming);
        setContacts(merged.contacts);
        if (!Array.isArray(data) && Array.isArray(data.targets)) {
          setTargets(mergeImportedTargets(targets[0], data.targets));
        }
        showToast("Imported " + merged.added + " contact" + (merged.added === 1 ? "" : "s"));
      } catch (err) {
        showToast("Import failed: " + err.message);
      }
    }
    if (file.text) {
      file.text().then(done).catch(function () { showToast("Import failed: could not read file"); });
    } else {
      var reader = new FileReader();
      reader.onload = function () { done(reader.result); };
      reader.onerror = function () { showToast("Import failed: could not read file"); };
      reader.readAsText(file);
    }
  }

  function handleSaveContact(updated) {
    var exists = contacts[0].some(function (c) { return c.id === updated.id });
    if (exists) {
      setContacts(contacts[0].map(function (c) { return c.id === updated.id ? updated : c }));
    } else {
      setContacts([updated].concat(contacts[0]));
    }
    showToast("Contact saved");
  }

  function handleMarkMessaged(contact, templateName, explicitStatus) {
    var isBump = explicitStatus === "bump_sent" || contact.status === "follow_up_due" || (templateName && templateName.toLowerCase().indexOf("bump") !== -1);
    var targetStatus = explicitStatus || (isBump ? "bump_sent" : "messaged");
    var newHist = (contact.history || []).concat([{
      id: Date.now(),
      date: todayStr(),
      action: targetStatus,
      note: isBump ? "Sent: Follow-up bump (Touch 2)" : ("Sent: " + templateName)
    }]);

    var updated = Object.assign({}, contact, {
      status: targetStatus,
      followUpDate: addDaysStr(5),
      lastMessageDate: todayStr(),
      firstContactDate: contact.firstContactDate || todayStr(),
      followUpSent: isBump ? true : (contact.followUpSent || false),
      updatedAt: todayStr(),
      history: newHist
    });

    handleSaveContact(updated);
  }

  function setContacts(newList) {
    var reconciled = autoReconcileLifecycle(newList);
    contacts[1](reconciled);
  }

  function setTargets(newList) {
    targets[1](newList);
  }

  // Global Keyboard Shortcuts
  E(function () {
    function handleKeyDown(e) {
      var tag = e.target.tagName.toLowerCase();
      var isInput = tag === "input" || tag === "textarea" || tag === "select";

      if (e.key === "Escape") {
        // Dossier and Draft are native dialogs now. Their own cancel
        // handling (including dirty guards) owns Escape for them.
        if (showMobileMenu[0]) showMobileMenu[1](false);
        if (showQuickAssets[0]) showQuickAssets[1](false);
        if (showShortcuts[0]) showShortcuts[1](false);
        return;
      }

      if (isInput || dossierContact[0] || draftContact[0] || showQuickAssets[0] || showShortcuts[0] || showProfileForm[0] || showMobileMenu[0]) return;

      if (e.key === "/" || (e.ctrlKey && e.key === "k")) {
        e.preventDefault();
        var searchInp = document.querySelector('input[placeholder*="Search"]');
        if (searchInp) searchInp.focus();
        return;
      }

      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        dossierContact[1]({
          id: Date.now(),
          name: "",
          role: "Software Engineer",
          company: "",
          tier: 3,
          signal: "",
          status: "not_contacted",
          priority: "medium",
          followUpDate: "",
          notes: "",
          history: [],
          createdAt: todayStr(),
          updatedAt: todayStr()
        });
        return;
      }

      if (e.key === "?") {
        showShortcuts[1](function (prev) { return !prev });
        return;
      }

      if (e.key === "1") switchTab("dashboard");
      else if (e.key === "2") switchTab("pipeline");
      else if (e.key === "3") switchTab("flow");
      else if (e.key === "4") switchTab("directory");
    }

    window.addEventListener("keydown", handleKeyDown);
    return function () { window.removeEventListener("keydown", handleKeyDown) };
  }, [dossierContact[0], draftContact[0], showQuickAssets[0], showShortcuts[0], showProfileForm[0], showMobileMenu[0]]);

  // Sidebar navigation items with live dynamic counts
  var activePipelineCount = contacts[0].filter(function (c) {
    return c.status !== "not_contacted" && c.status !== "closed";
  }).length;

  var navItems = [
    { id: "dashboard", label: "Dashboard", icon: "flame", badge: null },
    { id: "pipeline", label: "Pipeline", icon: "kanban", badge: activePipelineCount },
    { id: "flow", label: "Flow", icon: "flow", badge: null },
    { id: "directory", label: "Directory", icon: "users", badge: contacts[0].length }
  ];

  return h("div", { className: "flex h-screen overflow-hidden bg-surface-900 text-surface-100" },
    h("a", { href: "#main-content", className: "skip-link" }, "Skip to main content"),
    // Toast Alert
    toast[0] ? h(ToastNotification, {
      key: toast[0].id,
      message: toast[0].text,
      actionLabel: toast[0].action ? toast[0].action.label : null,
      onAction: toast[0].action ? function () { toast[0].action.onClick(); toast[1](null); } : null,
      onClose: function () { toast[1](null) }
    }) : null,

    // ---- Sidebar Navigation ----
    h("aside", { className: "sidebar-nav" },
      // Logo / Brand
      h("div", { className: "px-4 py-5 border-b border-surface-600/60" },
        h("div", { className: "flex items-center gap-3" },
          h("div", { className: "w-8 h-8 rounded-md bg-surface-100 flex items-center justify-center" },
            h(Icon, { name: "users", className: "w-4 h-4 text-surface-50" })),
          h("div", null,
            h("div", { className: "text-sm font-medium text-surface-100" }, "NetReach CRM"),
            h("div", { className: "text-[11px] text-surface-400 whitespace-nowrap" }, "LinkedIn · Referrals")))),

      // Nav Items
      h("nav", { className: "flex-1 py-3 overflow-y-auto" },
        navItems.map(function (item, idx) {
          var isActive = tab[0] === item.id;
          return h("button", {
            type: "button",
            key: item.id,
            className: "sidebar-nav-item " + (isActive ? "active" : ""),
            title: item.label + " (" + (idx + 1) + ")",
            "aria-current": isActive ? "page" : null,
            onClick: function () { switchTab(item.id) }
          },
            h(Icon, { name: item.icon, className: "w-4 h-4" }),
            h("span", null, item.label),
            item.badge !== null ? h("span", {
              className: "ml-auto text-xs tabular-nums " +
                (isActive ? "text-brand-500 font-semibold" : "text-surface-400")
            }, item.badge) : null);
        })),

      // Bottom Section — Quick Actions & Profile
      h("div", { className: "border-t border-surface-600/60 p-4 space-y-3" },
        // Quick Assets Button
        h("button", {
          className: "w-full flex items-center gap-2 px-3 py-2 bg-surface-800/50 hover:bg-surface-800 text-surface-300 hover:text-surface-100 rounded-md text-xs font-medium",
          onClick: function () { showQuickAssets[1](true) }
        },
          h(Icon, { name: "zap", className: "w-3.5 h-3.5" }),
          h("span", null, "Quick Assets")),

        // Shortcuts Button
        h("button", {
          className: "w-full flex items-center gap-2 px-3 py-2 hover:bg-surface-800/50 text-surface-400 hover:text-surface-300 rounded-md text-xs",
          onClick: function () { showShortcuts[1](true) }
        },
          h(Icon, { name: "help", className: "w-3.5 h-3.5" }),
          h("span", null, "Shortcuts"),
          h("span", { className: "ml-auto text-[12px] text-surface-400" }, "?")),

        // Export backup (JSON download of contacts + targets)
        h("button", {
          className: "w-full flex items-center gap-2 px-3 py-2 hover:bg-surface-800/50 text-surface-400 hover:text-surface-300 rounded-md text-xs",
          onClick: function () { downloadStateBackup(contacts[0], targets[0]); }
        },
          h(Icon, { name: "download", className: "w-3.5 h-3.5" }),
          h("span", null, "Export backup")),

        // Import backup (reads a backup JSON file, merges new contacts)
        h("input", {
          id: "crm-import-file",
          type: "file",
          accept: "application/json,.json",
          style: { display: "none" },
          onChange: handleImportFile
        }),
        h("button", {
          className: "w-full flex items-center gap-2 px-3 py-2 hover:bg-surface-800/50 text-surface-400 hover:text-surface-300 rounded-md text-xs",
          onClick: function () {
            var el = document.getElementById("crm-import-file");
            if (el) el.click();
          }
        },
          h(Icon, { name: "upload", className: "w-3.5 h-3.5" }),
          h("span", null, "Import backup")),

        // Profile (click opens the profile form)
        h("button", {
          type: "button",
          className: "pt-3 border-t border-surface-600/60 cursor-pointer w-full text-left bg-transparent",
          title: "Edit profile",
          "aria-label": "Edit profile, " + PROFILE.name,
          onClick: function () { showProfileForm[1](true) }
        },
          h("div", { className: "text-xs font-medium text-surface-300" }, PROFILE.name),
          h("div", { className: "text-[12px] text-surface-400 font-mono mt-0.5" }, profileGradYear() ? ("Class of " + profileGradYear()) : (PROFILE.targetRoles || ""))))),

    // ---- Main Content Area ----
    h("div", { className: "flex-1 flex flex-col overflow-hidden" },
      // Top Bar
      h("header", { className: "bg-surface-900/80 border-b border-surface-600/60 px-6 py-3 flex items-center justify-between shrink-0" },
        h("div", { className: "flex items-center gap-4" },
          h("h1", { className: "text-sm font-medium text-surface-100" }, (navItems.find(function (i) { return i.id === tab[0]; }) || {}).label || tab[0]),
          h("div", { className: "flex items-center gap-2" },
            h("span", { className: "text-[11px] text-surface-400 font-mono whitespace-nowrap" },
              contacts[0].length + " contacts",
              h("span", { className: "hidden sm:inline" },
                h("span", { className: "mx-1.5" }, "·"),
                targets[0].length + " targets")),
            h("button", {
              className: "min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-1 hover:bg-surface-800 text-surface-400 hover:text-brand-500 rounded flex items-center justify-center disabled:opacity-50",
              title: "Sync with disk",
              "aria-label": "Sync with disk",
              disabled: syncing[0],
              onClick: function () {
                syncing[1](true);
                loadFromDiskIntoCache(function (ok) {
                  syncing[1](false);
                  if (ok) {
                    try {
                      contacts[1](initializeData());
                      targets[1](initializeTargets());
                      showToast("Synced with disk");
                    } catch (e) {}
                  }
                });
              }
            }, h(Icon, { name: "refresh", className: "w-3 h-3" + (syncing[0] ? " animate-spin" : "") })),
            h("button", {
              className: "min-h-[44px] min-w-[44px] md:min-h-0 md:min-w-0 p-1 hover:bg-surface-800 text-surface-400 hover:text-brand-500 rounded flex items-center justify-center",
              title: "Download backup (JSON)",
              "aria-label": "Download backup",
              onClick: function () {
                downloadStateBackup(contacts[0], targets[0]);
                showToast("Backup downloaded");
              }
            }, h(Icon, { name: "download", className: "w-3 h-3" })))),

        // Add Contact Button
        h("button", {
          className: "primary-cta px-3 py-1.5 bg-surface-100 hover:bg-surface-200 text-surface-50 rounded-md text-xs font-medium flex items-center gap-1.5",
          onClick: function () {
            dossierContact[1]({
              id: Date.now(),
              name: "",
              role: "Software Engineer",
              company: "",
              tier: 3,
              signal: "",
              status: "not_contacted",
              priority: "medium",
              followUpDate: "",
              notes: "",
              history: [],
              createdAt: todayStr(),
              updatedAt: todayStr()
            });
          }
        },
          h(Icon, { name: "plus", className: "w-3.5 h-3.5" }),
          h("span", { className: "hidden sm:inline" }, "Add contact"))),

      // ---- Tab Content ----
      h("main", { id: "main-content", tabIndex: -1, className: "flex-1 overflow-y-auto" },
        tab[0] === "dashboard" ? h(DashboardView, {
          contacts: contacts[0],
          targets: targets[0],
          onOpenDraft: function (c, tplId) { draftContact[1](c); draftTemplateId[1](tplId || null) },
          onOpenDossier: function (c) { dossierContact[1](c) },
          onEditProfile: function () { showProfileForm[1](true) },
          onReviewNeedsReview: function () {
            try { sessionStorage.setItem("crm_open_needs_review", "1"); } catch (e) {}
            switchTab("directory");
          },
          setTargets: setTargets,
          showToast: showToast,
          setTab: switchTab
        }) :
          tab[0] === "pipeline" ? h(PipelineBoardView, {
            contacts: contacts[0],
            setContacts: setContacts,
            targets: targets[0],
            onOpenDraft: function (c) { draftContact[1](c); draftTemplateId[1](null) },
            onOpenDossier: function (c) { dossierContact[1](c) },
            showToast: showToast
          }) :
            tab[0] === "flow" ? h(PipelineFlowView, {
              contacts: contacts[0],
              targets: targets[0],
              onOpenDossier: function (c) { dossierContact[1](c) }
            }) :
            h(ContactsDirectoryView, {
              contacts: contacts[0],
              setContacts: setContacts,
              targets: targets[0],
              onOpenDraft: function (c) { draftContact[1](c); draftTemplateId[1](null) },
              onOpenDossier: function (c) { dossierContact[1](c) },
              onAddNew: function () {
                dossierContact[1]({
                  id: Date.now(),
                  name: "",
                  role: "Software Engineer",
                  company: "",
                  tier: 3,
                  signal: "",
                  status: "not_contacted",
                  priority: "medium",
                  followUpDate: "",
                  notes: "",
                  history: [],
                  createdAt: todayStr(),
                  updatedAt: todayStr()
                });
              },
              showToast: showToast
            })),

      // ---- Mobile Bottom Nav ----
      h("nav", { className: "mobile-nav bg-surface-900 border-t border-surface-600 px-2 py-2 justify-around relative" },
        navItems.map(function (item) {
          var isActive = tab[0] === item.id;
          return h("button", {
            type: "button",
            key: item.id,
            "aria-current": isActive ? "page" : null,
            className: "flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] rounded-md " + (isActive ? "text-brand-500" : "text-surface-400"),
            onClick: function () { showMobileMenu[1](false); switchTab(item.id); }
          },
            h(Icon, { name: item.icon, className: "w-4 h-4" }),
            h("span", { className: "text-[11px] font-medium" }, item.label));
        }),
        h("button", {
          type: "button",
          "aria-expanded": showMobileMenu[0],
          className: "flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] rounded-md " + (showMobileMenu[0] ? "text-brand-500" : "text-surface-400"),
          onClick: function () { showMobileMenu[1](function (v) { return !v; }); }
        },
          h(Icon, { name: "help", className: "w-4 h-4" }),
          h("span", { className: "text-[11px] font-medium" }, "More"))),

      showMobileMenu[0] ? h("div", {
        className: "md:hidden fixed inset-0 z-40 bg-black/40 flex items-end",
        onClick: function (e) { if (e.target === e.currentTarget) showMobileMenu[1](false); }
      },
        h("div", { className: "w-full bg-surface-800 border-t border-surface-600 rounded-t-[10px] p-4 space-y-2", style: { boxShadow: "var(--shadow-float)" } },
          h("div", { className: "flex items-center justify-between pb-2 border-b border-surface-600/60" },
            h("span", { className: "text-xs font-medium text-surface-300" }, PROFILE.name + " · Tools"),
            h("button", {
              type: "button",
              className: "p-1 text-surface-400 hover:text-surface-100",
              "aria-label": "Close menu",
              onClick: function () { showMobileMenu[1](false); }
            }, h(Icon, { name: "x", className: "w-4 h-4" }))),
          h("button", {
            type: "button",
            className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-surface-100 hover:bg-surface-700 text-left",
            onClick: function () { showMobileMenu[1](false); showProfileForm[1](true); }
          }, h(Icon, { name: "users", className: "w-4 h-4 text-surface-400" }), h("span", null, "Edit profile")),
          h("button", {
            type: "button",
            className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-surface-100 hover:bg-surface-700 text-left",
            onClick: function () { showMobileMenu[1](false); showQuickAssets[1](true); }
          }, h(Icon, { name: "zap", className: "w-4 h-4 text-brand-500" }), h("span", null, "Quick assets")),
          h("button", {
            type: "button",
            className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-surface-100 hover:bg-surface-700 text-left",
            onClick: function () { showMobileMenu[1](false); downloadStateBackup(contacts[0], targets[0]); showToast("Backup downloaded"); }
          }, h(Icon, { name: "download", className: "w-4 h-4 text-surface-400" }), h("span", null, "Export backup")),
          h("button", {
            type: "button",
            className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-surface-100 hover:bg-surface-700 text-left",
            onClick: function () {
              showMobileMenu[1](false);
              var el = document.getElementById("crm-import-file");
              if (el) el.click();
            }
          }, h(Icon, { name: "upload", className: "w-4 h-4 text-surface-400" }), h("span", null, "Import backup")),
          h("button", {
            type: "button",
            className: "w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-surface-100 hover:bg-surface-700 text-left",
            onClick: function () { showMobileMenu[1](false); showShortcuts[1](true); }
          }, h(Icon, { name: "help", className: "w-4 h-4 text-surface-400" }), h("span", null, "Keyboard shortcuts")))) : null),

    // ---- Modals ----
    showProfileForm[0] ? h(ProfileFormModal, {
      onClose: function () { showProfileForm[1](false) },
      showToast: showToast
    }) : null,

    showQuickAssets[0] ? h(QuickAssetsModal, {
      onClose: function () { showQuickAssets[1](false) },
      showToast: showToast
    }) : null,

    showShortcuts[0] ? h(ShortcutsModal, {
      onClose: function () { showShortcuts[1](false) }
    }) : null,

    dossierContact[0] ? h(ContactDossierModal, {
      contact: dossierContact[0],
      targets: targets[0],
      onClose: function () { dossierContact[1](null) },
      onSave: function (updated, keepOpen) {
        handleSaveContact(updated);
        dossierContact[1](keepOpen ? updated : null);
      },
      onDelete: function (c) {
        var before = contacts[0];
        setContacts(contacts[0].filter(function (x) { return x.id !== c.id }));
        dossierContact[1](null);
        showToast("Contact deleted", { label: "Undo", onClick: function () { setContacts(before); } });
      },
      onOpenDraft: function (c) { draftContact[1](c); draftTemplateId[1](null) }
    }) : null,

    draftContact[0] ? h(OutreachDraftModal, {
      contact: draftContact[0],
      defaultTemplateId: draftTemplateId[0],
      targets: targets[0],
      onClose: function () { draftContact[1](null); draftTemplateId[1](null) },
      onMarkMessaged: handleMarkMessaged,
      dailyRemaining: Math.max(0, 5 - contacts[0].filter(function (c) {
        return (c.history || []).some(function (hh) { return hh.action === "messaged" && hh.date === todayStr(); });
      }).length),
      showToast: showToast
    }) : null);
}

// Mount React Root
if (typeof ReactDOM !== "undefined" && typeof document !== "undefined" && document.getElementById("root")) {
  ReactDOM.createRoot(document.getElementById("root")).render(h(App));
}
