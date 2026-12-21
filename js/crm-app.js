// --- MAIN APP ROOT COMPONENT ---
function App() {
  var tab = S("pipeline");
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

    window.addEventListener("focus", refreshFromDisk);
    document.addEventListener("visibilitychange", handleVisibility);
    return function () {
      window.removeEventListener("focus", refreshFromDisk);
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

  E(function () { ss("contacts", contacts[0]) }, [contacts[0]]);
  E(function () { ss("targets", targets[0]) }, [targets[0]]);

  function switchTab(newTab) {
    tab[1](newTab);
  }

  function showToast(msg) {
    toast[1](msg);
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
        if (dossierContact[0]) dossierContact[1](null);
        if (draftContact[0]) draftContact[1](null);
        if (showQuickAssets[0]) showQuickAssets[1](false);
        if (showShortcuts[0]) showShortcuts[1](false);
        return;
      }

      if (isInput) return;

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
          role: "DevOps / Cloud Engineer",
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
      else if (e.key === "4") switchTab("contacts");
      else if (e.key === "5") switchTab("targets");
      else if (e.key === "6") switchTab("templates");
      else if (e.key === "7") switchTab("backup");
    }

    window.addEventListener("keydown", handleKeyDown);
    return function () { window.removeEventListener("keydown", handleKeyDown) };
  }, [dossierContact[0], draftContact[0], showQuickAssets[0], showShortcuts[0]]);

  // Sidebar navigation items with live dynamic counts
  var activePipelineCount = contacts[0].filter(function (c) {
    return c.status !== "not_contacted" && c.status !== "closed";
  }).length;

  var customTemplatesCount = (ls("custom_templates", []) || []).length;
  var totalTemplatesCount = (typeof DEFAULT_TEMPLATES !== "undefined" ? DEFAULT_TEMPLATES.length : 7) + customTemplatesCount;

  var navItems = [
    { id: "dashboard", label: "Dashboard", icon: "flame", badge: null },
    { id: "pipeline", label: "Pipeline", icon: "kanban", badge: activePipelineCount },
    { id: "flow", label: "Flow", icon: "flow", badge: null },
    { id: "contacts", label: "Directory", icon: "users", badge: contacts[0].length },
    { id: "targets", label: "Targets", icon: "building", badge: targets[0].length },
    { id: "templates", label: "Templates", icon: "send", badge: totalTemplatesCount },
    { id: "backup", label: "Data", icon: "download", badge: null }
  ];

  return h("div", { className: "flex h-screen overflow-hidden bg-surface-950 text-slate-200" },
    // Toast Alert
    toast[0] ? h(ToastNotification, { message: toast[0], onClose: function () { toast[1](null) } }) : null,

    // ---- Sidebar Navigation ----
    h("aside", { className: "sidebar-nav" },
      // Logo / Brand
      h("div", { className: "px-4 py-5 border-b border-surface-800/60" },
        h("div", { className: "flex items-center gap-3" },
          h("div", { className: "w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center" },
            h(Icon, { name: "users", className: "w-4 h-4 text-white" })),
          h("div", null,
            h("div", { className: "text-sm font-semibold text-white" }, "Networking CRM"),
            h("div", { className: "text-[10px] text-slate-500 font-mono" }, "Cloud & DevOps")))),

      // Nav Items
      h("nav", { className: "flex-1 py-3 overflow-y-auto" },
        navItems.map(function (item, idx) {
          var isActive = tab[0] === item.id;
          return h("div", {
            key: item.id,
            className: "sidebar-nav-item " + (isActive ? "active" : ""),
            title: item.label + " (" + (idx + 1) + ")",
            onClick: function () { switchTab(item.id) }
          },
            h(Icon, { name: item.icon, className: "w-4 h-4" }),
            h("span", null, item.label),
            item.badge !== null ? h("span", {
              className: "ml-auto text-[10px] px-1.5 py-0.2 rounded-full font-mono font-medium " +
                (isActive ? "bg-brand-500/30 text-brand-200" : "bg-surface-800 text-slate-400")
            }, item.badge) : null);
        })),

      // Bottom Section — Quick Actions & Profile
      h("div", { className: "border-t border-surface-800/60 p-4 space-y-3" },
        // Quick Assets Button
        h("button", {
          className: "w-full flex items-center gap-2 px-3 py-2 bg-surface-800/50 hover:bg-surface-800 text-amber-400/90 rounded-lg text-xs font-medium transition-colors",
          onClick: function () { showQuickAssets[1](true) }
        },
          h(Icon, { name: "zap", className: "w-3.5 h-3.5" }),
          h("span", null, "Quick Assets")),

        // Shortcuts Button
        h("button", {
          className: "w-full flex items-center gap-2 px-3 py-2 hover:bg-surface-800/50 text-slate-500 hover:text-slate-300 rounded-lg text-xs transition-colors",
          onClick: function () { showShortcuts[1](true) }
        },
          h(Icon, { name: "help", className: "w-3.5 h-3.5" }),
          h("span", null, "Shortcuts"),
          h("span", { className: "ml-auto text-[10px] text-surface-600 font-mono" }, "?")),

        // Profile (click opens the profile form)
        h("div", {
          className: "pt-3 border-t border-surface-800/60 cursor-pointer",
          title: "Edit profile",
          onClick: function () { showProfileForm[1](true) }
        },
          h("div", { className: "text-xs font-medium text-slate-300" }, PROFILE.name),
          h("div", { className: "text-[10px] text-slate-500 font-mono mt-0.5" }, profileGradYear() ? ("Class of " + profileGradYear()) : (PROFILE.targetRoles || ""))))),

    // ---- Main Content Area ----
    h("div", { className: "flex-1 flex flex-col overflow-hidden" },
      // Top Bar
      h("header", { className: "bg-surface-900/80 border-b border-surface-800/60 px-6 py-3 flex items-center justify-between shrink-0" },
        h("div", { className: "flex items-center gap-4" },
          h("h2", { className: "text-sm font-semibold text-white capitalize" }, tab[0]),
          h("div", { className: "flex items-center gap-2" },
            h("span", { className: "text-[11px] text-slate-500 font-mono" },
              contacts[0].length + " contacts",
              h("span", { className: "mx-1.5" }, "·"),
              targets[0].length + " targets"),
            h("button", {
              className: "p-1 hover:bg-surface-800 text-slate-500 hover:text-brand-400 rounded transition-colors",
              title: "Sync with disk",
              onClick: function () {
                loadFromDiskIntoCache(function (ok) {
                  if (ok) {
                    try {
                      contacts[1](initializeData());
                      targets[1](initializeTargets());
                      showToast("Synced with disk");
                    } catch (e) {}
                  }
                });
              }
            }, h(Icon, { name: "sparkles", className: "w-3 h-3" })))),

        // Add Contact Button
        h("button", {
          className: "primary-cta px-3 py-1.5 bg-brand-600 hover:bg-brand-500 text-white rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors",
          onClick: function () {
            dossierContact[1]({
              id: Date.now(),
              name: "",
              role: "DevOps / Cloud Engineer",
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
          h("span", { className: "hidden sm:inline" }, "Add Contact"))),

      // ---- Tab Content ----
      h("main", { className: "flex-1 overflow-y-auto" },
        tab[0] === "dashboard" ? h(DashboardView, {
          contacts: contacts[0],
          targets: targets[0],
          onOpenDraft: function (c, tplId) { draftContact[1](c); draftTemplateId[1](tplId || null) },
          onOpenDossier: function (c) { dossierContact[1](c) },
          onEditProfile: function () { showProfileForm[1](true) },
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
            tab[0] === "contacts" ? h(ContactsDirectoryView, {
              contacts: contacts[0],
              setContacts: setContacts,
              targets: targets[0],
              onOpenDraft: function (c) { draftContact[1](c); draftTemplateId[1](null) },
              onOpenDossier: function (c) { dossierContact[1](c) },
              onAddNew: function () {
                dossierContact[1]({
                  id: Date.now(),
                  name: "",
                  role: "DevOps / Cloud Engineer",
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
            }) :
              tab[0] === "targets" ? h(TargetCompaniesView, {
                targets: targets[0],
                setTargets: setTargets,
                contacts: contacts[0],
                onOpenDraft: function (c, tplId) { draftContact[1](c); draftTemplateId[1](tplId) },
                showToast: showToast
              }) :
                tab[0] === "templates" ? h(TemplateStudioView, {
                  contacts: contacts[0],
                  targets: targets[0],
                  showToast: showToast
                }) :
                  h(DataBackupView, {
                    contacts: contacts[0],
                    setContacts: setContacts,
                    targets: targets[0],
                    setTargets: setTargets,
                    showToast: showToast
                  })),

      // ---- Mobile Bottom Nav ----
      h("nav", { className: "mobile-nav bg-surface-900 border-t border-surface-800 px-2 py-2 justify-around" },
        navItems.slice(0, 5).map(function (item) {
          var isActive = tab[0] === item.id;
          return h("button", {
            key: item.id,
            className: "flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg " + (isActive ? "text-brand-400" : "text-slate-500"),
            onClick: function () { switchTab(item.id) }
          },
            h(Icon, { name: item.icon, className: "w-4 h-4" }),
            h("span", { className: "text-[9px] font-medium" }, item.label));
        }))),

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
        setContacts(contacts[0].filter(function (x) { return x.id !== c.id }));
        dossierContact[1](null);
        showToast("Contact deleted");
      },
      onOpenDraft: function (c) { draftContact[1](c); draftTemplateId[1](null) }
    }) : null,

    draftContact[0] ? h(OutreachDraftModal, {
      contact: draftContact[0],
      defaultTemplateId: draftTemplateId[0],
      targets: targets[0],
      onClose: function () { draftContact[1](null); draftTemplateId[1](null) },
      onMarkMessaged: handleMarkMessaged,
      showToast: showToast
    }) : null);
}

// Mount React Root
if (typeof ReactDOM !== "undefined" && typeof document !== "undefined" && document.getElementById("root")) {
  ReactDOM.createRoot(document.getElementById("root")).render(h(App));
}

// Global Smooth Scroll Physics
(function initGlobalMomentumScroll() {
  var stateMap = new WeakMap();

  window.addEventListener("wheel", function(e) {
    // Find the nearest scrollable parent
    var el = e.target;
    var scrollableEl = null;
    
    while (el && el !== document) {
      if (el.scrollHeight > el.clientHeight) {
        var style = window.getComputedStyle(el);
        if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
          scrollableEl = el;
          break;
        }
      }
      el = el.parentNode;
    }

    if (!scrollableEl) return;

    // We found a scrollable element, hijack the scroll
    e.preventDefault();

    var state = stateMap.get(scrollableEl);
    if (!state) {
      state = {
        target: scrollableEl.scrollTop,
        current: scrollableEl.scrollTop,
        isAnimating: false
      };
      stateMap.set(scrollableEl, state);
    }

    if (!state.isAnimating) {
      state.target = scrollableEl.scrollTop;
      state.current = scrollableEl.scrollTop;
    }

    state.target += e.deltaY;
    state.target = Math.max(0, Math.min(state.target, scrollableEl.scrollHeight - scrollableEl.clientHeight));

    if (!state.isAnimating) {
      state.isAnimating = true;
      
      function updateScroll() {
        state.current += (state.target - state.current) * 0.08;
        if (Math.abs(state.target - state.current) < 0.5) {
          scrollableEl.scrollTop = state.target;
          state.isAnimating = false;
        } else {
          scrollableEl.scrollTop = state.current;
          requestAnimationFrame(updateScroll);
        }
      }
      
      requestAnimationFrame(updateScroll);
    }
  }, { passive: false });
})();
