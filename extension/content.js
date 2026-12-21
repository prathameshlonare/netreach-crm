// ==========================================================
// Networking CRM Safe Sync — Content Script
// Editorial Dark Theme (Mercury / Linear Design Standard)
// ==========================================================

(function () {
  'use strict';

  if (window.__crmSyncInitialized) return;
  window.__crmSyncInitialized = true;

  console.log('[Networking CRM] Editorial Safe Sync loaded.');

  // Security: HTML Sanitizer to prevent DOM-based XSS from LinkedIn profile content
  function escapeHtml(str) {
    return (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getLocalDateKey() { return 'sync_checks_' + new Date().toLocaleDateString('en-CA'); }

  // Regex Heuristics
  const REGEX = {
    // Hard student/trainee signals that disqualify immediately
    student: /\b(student|intern(?:ship)?|fresher|trainee|undergrad(?:uate)?)\b/i,
    // Career transition / job-seeking signals (aspirants when not already an established senior/peer)
    transition: /\b(aspiring|learner|enthusiast|open to (?:work|opportunities|internship)|open for (?:work|opportunities|roles?|jobs?|internships?|new\s+opportunities)|actively seeking|actively looking|looking out for|exploring (?:new )?opportunities|seeking\s+(?:new\s+)?(?:career\s+)?(?:opportunities|roles?|jobs?|internships?|entry)|looking for\s+(?:opportunities|roles?|jobs?|internships?|work)|immediate(?:ly)?\s+joiner|immediate(?:ly)?\s+available|available to join|available immediately|serving notice period|on notice period|notice period)\b/i,
    hr: /\b(human resources|hr\b|talent acquisition|technical recruiter|recruiter|recruitment|talent partner|head of talent|hiring manager|recruitment lead|talent scout|sourcer|people operations|people partner|talent lead|talent specialist|talent director|talent manager|talent advisor|talent consultant|recruitment manager|staffing specialist|staffing manager|staffing lead|staffing)\b/i,
    senior: /\b(senior|sr\.?|lead|staff|principal|architect(?!\w)|engineering manager|manager|mgr|assistant manager|deputy manager|solutions manager|product manager|program manager|delivery manager|operations manager|general manager|director|head of|technical head|sre lead|cloud architect|vp|vice president|avp|svp|evp|chief|cto|cio|ciso|ceo|founder|co-founder|partner|owner)\b/i,
    peer: /\b(devops|cloud|support|software|sre|platform|infra(?:structure)?|systems?|network|linux|database|data|security|devsecops|noc|operations|infraops|app(?:lication)?\s+support)\b.*?\b(engineer|developer|sre|sysadmin|administrator|analyst|specialist|consultant|associate)\b|\b(associate|consultant|developer|sysadmin|administrator|cse-?\d*)\b/i
  };

  const INVALID_COMPANY_REGEX = /\b(git|github|docker|kubernetes|aws|azure|gcp|linux|python|bash|sql|ci\/cd|terraform|jenkins|monitoring|devops|cloud|scale|speed|pace|home|work|present|freelance|networking|microservices|agile|ansible|helm|argo|prometheus|grafana|java|c\+\+|react|node|javascript|developer|engineer|certified|architect|joiner|student|fresher|code|infrastructure|iac)\b/i;

  const TAGLINE_REGEX = /^(building|specializing|leading|seeking|helping|creating|driving|enabling|passionate|focused|certified|dedicated|empowering|\d+\+?\s*years?)/i;

  function isInvalidCompany(comp) {
    if (!comp) return true;
    const s = comp.toLowerCase().trim();
    if (s.length < 2 || s.length > 40 || s.includes('gfll') || INVALID_COMPANY_REGEX.test(s) || TAGLINE_REGEX.test(s)) return true;
    const words = s.split(/\s+/);
    if (words.length > 5) return true;
    return words.length >= 3 && words.every(w => w.length >= 4 && w.length <= 8 && /^[a-z0-9]+$/.test(w)) &&
           (words.some(w => /\d/.test(w)) || words.filter(w => !/[aeiou]/.test(w)).length >= 2);
  }

  function classifyHeadline(headline) {
    const text = (headline || '').trim();
    const roleSegment = text.split(/[|·•\n]/)[0].trim();

    // 1. Evaluate HR first so hiring recruiters writing "Looking for talent" aren't caught as aspirants,
    // and HR professionals with senior/manager titles aren't misrouted to technical senior roles
    if (REGEX.hr.test(roleSegment) || REGEX.hr.test(text)) {
      return { tier: 1, category: 'hr', label: 'T1 · Recruiter', isTarget: true };
    }

    // 2. Hard student/intern check: students writing 'Cloud Architecture Student' or 'Senior Year' are aspirants
    if (REGEX.student.test(roleSegment) || REGEX.student.test(text)) {
      return { tier: 3, category: 'aspiring', label: 'T3 · Aspirant', isTarget: false };
    }

    // 3. Evaluate Senior / Leadership BEFORE generic transition tags
    // Real seniors/managers/founders are targets even if they have 'tech enthusiast' or 'open to work' in bio
    if (REGEX.senior.test(roleSegment) || REGEX.senior.test(text)) {
      return { tier: 2, category: 'senior', label: 'T2 · Senior', isTarget: true };
    }

    // 4. Other aspirants (candidates with no senior role who are seeking/transitioning)
    if (REGEX.transition.test(text)) {
      return { tier: 3, category: 'aspiring', label: 'T3 · Aspirant', isTarget: false };
    }

    // 5. Evaluate Technical Peer
    if (REGEX.peer.test(roleSegment) || REGEX.peer.test(text)) {
      return { tier: 3, category: 'peer', label: 'T3 · Peer', isTarget: true };
    }

    return { tier: 3, category: 'ambiguous', label: 'T3 · Needs Check', isTarget: false };
  }

  // Strip corporate legal suffixes only. Words like "services", "solutions",
  // "technologies" and "consultancy" are part of real company names, and
  // treating them as suffixes stored "Tata Consultancy Services" as "Tata" and
  // "Amazon Web Services" as "Amazon Web", neither of which matched any
  // target company.
  //
  // KEEP IN SYNC with cleanCompany() in server.js (tests/classify-test.js
  // fails if the two drift apart).
  function sanitizeCompany(raw) {
    if (!raw) return '';
    return raw
      .replace(/\b(pvt\.?\s*ltd\.?|private\s+limited|limited|ltd\.?|inc\.?|llc|corp\.?|corporation)\b/gi, '')
      // Trailing separators LinkedIn leaves behind, e.g. "Worc Consultancy Pvt Ltd · ".
      .replace(/[\s,.,\-\u00b7\u2022|]+$/, '')
      .trim();
  }

  function sanitizeRole(raw) {
    if (!raw) return 'Unverified';
    return raw
      .replace(/[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '')
      // Leading/trailing separators. LinkedIn headlines are " · "-separated,
      // so a cut segment often leaves the separator behind: "Senior SRE ·".
      // KEEP IN SYNC with cleanRole() in server.js.
      .replace(/^[\s|\-–—:\u00b7\u2022]+/, '')
      .replace(/[\s|\-–—:\u00b7\u2022]+$/, '')
      .trim() || 'Unverified';
  }

  function extractCompany(headline) {
    const text = (headline || '').trim();
    let company = '';
    const atMatch = text.match(/(?:at|@)\s+([A-Za-z0-9&.,\- ]+?)(?:\s*[\|\·\-]|$)/i);
    if (atMatch && atMatch[1]) {
      const cand = atMatch[1].trim();
      if (!/\b(ex|former|past)\b/i.test(cand)) {
        company = cand;
      }
    }

    if (!company) {
        // Only inspect pipe if headline has at least 1 pipe (e.g. "DevOps Engineer | Microsoft")
        // Changed from === 1 to >= 1 to also handle multi-pipe headlines
        const pipeCount = (text.match(/\|/g) || []).length;
        if (pipeCount >= 1) {
          const pipeIndex = text.indexOf('|');
          const candidate = text.substring(pipeIndex + 1).trim();
          // If there are multiple pipes, take only the first segment before the second pipe
          if (candidate.includes('|')) {
            const secondPipeIdx = candidate.indexOf('|');
            company = candidate.substring(0, secondPipeIdx).trim();
          } else {
            company = candidate;
          }
        }
      }

    company = sanitizeCompany(company);
    if (isInvalidCompany(company)) {
      company = '';
    }
    return company;
  }

  function extractRole(headline, category) {
    if (!headline) return 'Unverified';
    const firstPart = headline.split(/[\|@\·]/)[0].trim();
    const atIdx = firstPart.search(/\s+(?:at|@)\s+/i);
    const cleaned = atIdx > 0 ? firstPart.slice(0, atIdx).trim() : firstPart;

    if (category === 'hr') {
      return sanitizeRole(cleaned || 'Technical Recruiter');
    }

    const lower = cleaned.toLowerCase();
    if (
      cleaned.length >= 3 && cleaned.length <= 80 &&
      !lower.startsWith('seeking') && !lower.startsWith('looking') &&
      !lower.startsWith('aspiring') && !lower.startsWith('immediate') &&
      !lower.startsWith('fresher') && !lower.startsWith('student') &&
      !lower.startsWith('open for') && !lower.startsWith('open to') &&
      !lower.startsWith('passionate') && !lower.startsWith('enthusiast') &&
      !lower.includes('student')
    ) {
      return sanitizeRole(cleaned);
    }
    return 'Unverified';
  }

  function normalize(str) {
    return (str || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
  }

  function getInitials(name) {
    return (name || '').split(' ').map(p => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase() || 'IN';
  }

  // Parse card row using line-based rendered text
  function parseCardRow(row, cleanUrl) {
    const rawText = (row.innerText || row.textContent || '').trim();
    const lines = rawText.split('\n')
      .map(l => l.trim())
      .filter(l => {
        if (!l) return false;
        if (l === '1st' || l === '2nd' || l === '3rd') return false;
        if (l.startsWith('View ') && l.endsWith('profile')) return false;
        if (l === 'Message' || l === 'Follow' || l === 'Pending' || l === '...') return false;
        return true;
      });

    if (lines.length === 0) return null;

    let name = lines[0].replace(/·\s*[123]st.*$/i, '').trim();

    let headline = '';
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('Connected on') || line.startsWith('Connected ') || line === 'Message') {
        break;
      }
      if (line !== name && line.length > 3) {
        headline = line;
        break;
      }
    }

    if (!name || name.length < 2) return null;

    if (name.includes('|') && !headline) {
      const parts = name.split('|');
      name = parts[0].trim();
      headline = parts.slice(1).join('|').trim();
    }

    const classification = classifyHeadline(headline);
    const company = extractCompany(headline);
    const role = extractRole(headline, classification.category);

    return {
      name: name,
      role: role,
      headline: headline,
      company: company,
      linkedinUrl: cleanUrl,
      tier: classification.tier,
      category: classification.category,
      categoryLabel: classification.label,
      isTarget: classification.isTarget,
      isVerified: false,
      // Data provenance. 'guessed' = from headline only. Never trusted as fact.
      // Only a successful profile scrape can set 'checked'. Only a human
      // confirming/editing sets 'confirmed'.
      trust: 'guessed',
      employmentStatus: 'Stage 1'
    };
  }

  // Resilient DOM Scraper
  function scrapeConnectionCards() {
    const cards = [];
    const seenUrls = new Set();

    document.querySelectorAll('a[href*="/in/"]').forEach(link => {
      if (link.closest('#global-nav, nav, header, footer, #msg-overlay, .msg-overlay-container, #crm-modal-overlay, #crm-floating-btn, .msg-overlay-bubble-header')) {
        return;
      }

      const href = link.getAttribute('href') || link.href || '';
      const match = href.match(/\/in\/([a-zA-Z0-9\-_%]+)/);
      if (!match) return;

      const slug = match[1];
      if (slug === 'me' || slug.includes('recent-activity')) return;

      const cleanUrl = 'https://www.linkedin.com/in/' + slug;
      if (seenUrls.has(cleanUrl)) return;

      let row = link.closest('li') || link.closest('.scaffold-finite-scroll__content > div') || link.closest('div[class*="entity"]');
      if (!row) {
        let curr = link.parentElement;
        for (let i = 0; i < 4 && curr; i++) {
          if (curr.textContent.includes('Message') || curr.querySelector('button')) {
            row = curr;
            break;
          }
          curr = curr.parentElement;
        }
      }
      if (!row) return;

      const card = parseCardRow(row, cleanUrl);
      if (card) {
        seenUrls.add(cleanUrl);
        cards.push(card);
      }
    });

    return cards;
  }

  // Safe State Fetch via Background Script
  async function fetchCrmState() {
    try {
      if (chrome && chrome.runtime && chrome.runtime.sendMessage) {
        const res = await new Promise(resolve => chrome.runtime.sendMessage({ type: 'FETCH_STATE' }, resolve));
        if (res && res.ok && res.data) return res.data;
      }
    } catch (_) {}
    return fetch('http://localhost:3001/api/state', { cache: 'no-store' })
      .then(r => r.json())
      .catch(() => null);
  }

  // Inject Minimal Floating Launcher Button
  function injectFloatingButton() {
    if (document.getElementById('crm-floating-btn')) return;

    const btn = document.createElement('button');
    btn.id = 'crm-floating-btn';
    btn.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
        <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
      </svg>
      <span>CRM Intake</span>
      <span class="crm-badge" id="crm-btn-badge">Scan</span>
    `;

    btn.addEventListener('click', handleOpenSyncModal);
    document.body.appendChild(btn);
  }

  // Open Modal Handler
  async function handleOpenSyncModal() {
    const btn = document.getElementById('crm-floating-btn');
    if (btn) btn.style.display = 'none';

    // On a profile page, open the profile-sync view (moved out of the cramped
    // extension popup). On any other page, run the intake scrape below
    // (finds cards only on the connections page; elsewhere the modal is
    // mainly for Quick Add).
    if (isProfilePage()) {
      renderProfileSyncModal();
      return;
    }

    let existingUrls = new Set();
    let existingNames = new Set();

    const stateData = await fetchCrmState();
    if (stateData && Array.isArray(stateData.contacts)) {
      stateData.contacts.forEach(c => {
        if (c.linkedinUrl) existingUrls.add(c.linkedinUrl.split('?')[0].replace(/\/+$/, '').toLowerCase());
        if (c.name) existingNames.add(normalize(c.name));
      });
    }

    const scraped = scrapeConnectionCards();

    const newContacts = [];
    let alreadyTrackedCount = 0;

    scraped.forEach(c => {
      const normUrl = (c.linkedinUrl || '').toLowerCase();
      const normName = normalize(c.name);

      if (existingUrls.has(normUrl) || existingNames.has(normName)) {
        alreadyTrackedCount++;
      } else {
        newContacts.push(c);
      }
    });

    renderModal(newContacts, alreadyTrackedCount);
  }

  // Render Intentional Editorial Modal
  function renderModal(contacts, alreadyTrackedCount) {
    const existing = document.getElementById('crm-modal-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'crm-modal-overlay';

    let currentTab = 'targets'; // 'targets' | 'all'
    let isVerifying = false;
    let stopRequested = false;

    overlay.innerHTML = `
      <div id="crm-modal-container">
        <!-- Header -->
        <div class="crm-modal-header">
          <div class="crm-header-left">
            <div class="crm-modal-title">LinkedIn Connection Intake</div>
            <div class="crm-session-pill">
              <span class="crm-session-dot"></span>
              <span>Residential Session Active</span>
            </div>
          </div>
          <button class="crm-modal-close" id="crm-close-btn" title="Close (Esc)">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="crm-modal-body">
          <div id="crm-alert-container" style="display: none;" class="crm-alert-banner"></div>

          <!-- Quick Add (manual entry without scraping) -->
          <div id="crm-quick-add-section" style="display: none; margin-bottom: 14px; padding: 14px; border: 1px solid #e0e0e0; border-radius: 8px; background: #f9fafb;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px;">
              <span style="font-size: 12px; font-weight: 700; color: #191919;">Quick Add Contact</span>
              <button id="crm-quick-add-close" class="crm-quick-add-close" style="border: none; background: none; font-size: 16px; cursor: pointer; color: #666; line-height: 1;">×</button>
            </div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 10px;">
              <div>
                <label style="display: block; font-size: 10px; font-weight: 700; color: #666; margin-bottom: 3px;">Name</label>
                <input id="crm-qad-name" type="text" placeholder="e.g. Aman Kushwaha" style="width: 100%; padding: 6px 8px; font-size: 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff;">
              </div>
              <div>
                <label style="display: block; font-size: 10px; font-weight: 700; color: #666; margin-bottom: 3px;">LinkedIn URL <span style="font-weight: 400; color: #999;">(optional)</span></label>
                <input id="crm-qad-url" type="text" placeholder="https://www.linkedin.com/in/..." style="width: 100%; padding: 6px 8px; font-size: 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff;">
              </div>
              <div>
                <label style="display: block; font-size: 10px; font-weight: 700; color: #666; margin-bottom: 3px;">Job Title / Role</label>
                <input id="crm-qad-role" type="text" placeholder="e.g. DevOps Engineer" style="width: 100%; padding: 6px 8px; font-size: 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff;">
              </div>
              <div>
                <label style="display: block; font-size: 10px; font-weight: 700; color: #666; margin-bottom: 3px;">Company</label>
                <input id="crm-qad-company" type="text" placeholder="e.g. Infosys, TCS, Freelance" style="width: 100%; padding: 6px 8px; font-size: 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff;">
              </div>
              <div>
                <label style="display: block; font-size: 10px; font-weight: 700; color: #666; margin-bottom: 3px;">Tier</label>
                <select id="crm-qad-tier" style="width: 100%; padding: 6px 8px; font-size: 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff;">
                  <option value="3">T3 · Needs Check</option>
                  <option value="2">T2 · Senior</option>
                  <option value="1">T1 · Recruiter</option>
                </select>
              </div>
              <div style="display: flex; align-items: flex-end; gap: 8px;">
                <button id="crm-qad-add-btn" class="crm-btn-primary" style="padding: 6px 14px; font-size: 12px;">Add to List</button>
                <button id="crm-qad-cancel-btn" class="crm-btn-secondary" style="padding: 6px 14px; font-size: 12px;">Cancel</button>
              </div>
            </div>
          </div>

          <!-- Editorial Overview Strip -->
          <div class="crm-overview-strip">
            <div>
              <div class="crm-headline-metric" id="crm-headline-val">0 Targets Detected</div>
              <div class="crm-sub-metric" id="crm-sub-val">0 students filtered out · ${alreadyTrackedCount} existing in CRM</div>
            </div>

            <!-- Segmented Pill Tabs -->
            <div class="crm-segmented-tabs">
              <button class="crm-tab-btn active" id="crm-tab-targets">Actionable Targets (0)</button>
              <button class="crm-tab-btn" id="crm-tab-all">All Discovered (0)</button>
            </div>
          </div>

          <!-- Linear Progress Track -->
          <div id="crm-progress-track" class="crm-progress-track" style="display: none;">
            <div class="crm-progress-info">
              <div>
                <strong id="crm-progress-title" style="color: #191919;">Verifying...</strong>
                <span id="crm-progress-sub" style="color: #666666; margin-left: 8px;"></span>
              </div>
              <button class="crm-btn-cancel-link" id="crm-stop-verify-btn">Cancel</button>
            </div>
            <div class="crm-progress-bar-bg">
              <div id="crm-progress-fill" class="crm-progress-bar-fill" style="width: 0%;"></div>
            </div>
          </div>

          <!-- Action Toolbar -->
          <div class="crm-toolbar">
            <div class="crm-toolbar-left" id="crm-list-summary">
              Showing candidates ready for CRM ingestion
            </div>
            <button class="crm-btn-verify-action" id="crm-start-verify-btn" style="display: none;">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#0a66c2" stroke-width="2.5">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <span id="crm-verify-btn-text">Verify Employment</span>
            </button>
            <button class="crm-btn-verify-action" id="crm-quick-add-btn" style="border-color: #057642;">
              <span style="color: #057642;">+ Quick Add</span>
            </button>
          </div>

          <!-- Dossier List (Replaces generic table) -->
          <div class="crm-list-container" id="crm-dossier-list"></div>
        </div>

        <!-- Footer -->
        <div class="crm-modal-footer">
          <div class="crm-footer-meta" id="crm-footer-meta">
            Safe Mode: 10 deep checks/day limit with 8-12s human delay
          </div>
          <div class="crm-footer-actions">
            <button class="crm-btn-secondary" id="crm-close-modal-btn">Dismiss</button>
            <button class="crm-btn-secondary" id="crm-ingest-all-btn">Import All Targets (0)</button>
            <button class="crm-btn-primary" id="crm-ingest-verified-btn">Import Verified Only (0)</button>
            <button class="crm-btn-secondary" id="crm-ingest-selected-btn" disabled>Import Selected (0)</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Cache elements
    const headlineVal = overlay.querySelector('#crm-headline-val');
    const subVal = overlay.querySelector('#crm-sub-val');
    const tabTargets = overlay.querySelector('#crm-tab-targets');
    const tabAll = overlay.querySelector('#crm-tab-all');
    const listSummary = overlay.querySelector('#crm-list-summary');
    const startVerifyBtn = overlay.querySelector('#crm-start-verify-btn');
    const verifyBtnText = overlay.querySelector('#crm-verify-btn-text');
    const progressTrack = overlay.querySelector('#crm-progress-track');
    const progressTitle = overlay.querySelector('#crm-progress-title');
    const progressSub = overlay.querySelector('#crm-progress-sub');
    const progressFill = overlay.querySelector('#crm-progress-fill');
    const alertBox = overlay.querySelector('#crm-alert-container');
    const dossierList = overlay.querySelector('#crm-dossier-list');
    const ingestVerifiedBtn = overlay.querySelector('#crm-ingest-verified-btn');
    const ingestAllBtn = overlay.querySelector('#crm-ingest-all-btn');
    const ingestSelectedBtn = overlay.querySelector('#crm-ingest-selected-btn');
    const footerMeta = overlay.querySelector('#crm-footer-meta');

    // --- Pre-import review state (audit item #6) --------------------------
    // Declared ahead of updateMetrics() so no call order can hit the temporal
    // dead zone: updateMetrics() disarms a staged batch whenever the row list
    // changes, because a batch that was staged is no longer the batch on
    // screen.
    const CONFIRM_WINDOW_MS = 12000;
    let stagedImport = null;
    let stagedTimer = null;

    function disarmImport() {
      stagedImport = null;
      if (stagedTimer) {
        clearTimeout(stagedTimer);
        stagedTimer = null;
      }
    }

    function describeBatch(subset) {
      const head = subset.slice(0, 6).map(c => c.name).join(', ');
      const more = subset.length > 6 ? ` +${subset.length - 6} more` : '';
      const noCompany = subset.filter(c => !c.company).length;
      const noRole = subset.filter(c => !c.role || c.role === 'Unverified').length;
      const gaps = [];
      if (noCompany) gaps.push(`${noCompany} without a company`);
      if (noRole) gaps.push(`${noRole} without a role`);
      const gapText = gaps.length ? ` · gaps: ${gaps.join(', ')}` : ' · every row has a role and company';
      return `${subset.length} contact${subset.length === 1 ? '' : 's'}: ${head}${more}${gapText}`;
    }

    function isTarget(c) {
      if (c.category === 'aspiring') return false;
      // An ambiguous row is only held back because nobody has looked at it.
      // Once a human edits it (trust === 'confirmed') it is a target.
      if (c.category === 'ambiguous' && !c.isVerified && c.trust !== 'confirmed') return false;
      return true;
    }

    function isHighConfidenceOrVerified(c) {
      if (c.isVerified) return true;
      if (c.category === 'hr') return true;
      if (c.category === 'senior' && c.company) return true;
      return false;
    }

    function updateMetrics() {
      // Any recompute can follow a row edit, a tab switch or a Quick Add, so a
      // staged batch is no longer necessarily the batch on screen. Discard it
      // and let the user stage again.
      disarmImport();

      const targets = contacts.filter(isTarget);
      const aspiring = contacts.filter(c => c.category === 'aspiring');
      const ambiguous = contacts.filter(c => c.category === 'ambiguous' && !c.isVerified);
      const verifiedList = targets.filter(isHighConfidenceOrVerified);
      const unverifiedTargets = targets.filter(c => !c.isVerified);

      headlineVal.textContent = `${targets.length} Outreach Target${targets.length === 1 ? '' : 's'} Identified`;
      subVal.textContent = `${aspiring.length} student/aspirant · ${ambiguous.length} unverified ambiguous · ${alreadyTrackedCount} in CRM`;

      tabTargets.textContent = `Targets (${targets.length})`;
      tabAll.textContent = `All (${contacts.length})`;

      if (unverifiedTargets.length > 0 && !isVerifying) {
        startVerifyBtn.style.display = 'inline-flex';
        verifyBtnText.textContent = `Run Employment Check (${unverifiedTargets.length})`;
      } else {
        startVerifyBtn.style.display = 'none';
      }

      listSummary.textContent = currentTab === 'targets' 
        ? `Showing ${targets.length} actionable candidate${targets.length === 1 ? '' : 's'} (${verifiedList.length} verified/high-confidence)`
        : `Showing all ${contacts.length} connection profile${contacts.length === 1 ? '' : 's'} on screen`;

      ingestVerifiedBtn.textContent = `Import Verified Only (${verifiedList.length})`;
      ingestVerifiedBtn.disabled = verifiedList.length === 0 || isVerifying;

      ingestAllBtn.textContent = `Import All Targets (${targets.length})`;
      ingestAllBtn.disabled = targets.length === 0 || isVerifying;

      const selectedList = contacts.filter(c => c._selected);
      ingestSelectedBtn.textContent = `Import Selected (${selectedList.length})`;
      ingestSelectedBtn.disabled = selectedList.length === 0 || isVerifying;
    }

    function renderList() {
      const list = currentTab === 'targets' ? contacts.filter(isTarget) : contacts;

      if (list.length === 0) {
        dossierList.innerHTML = `
          <div class="crm-empty-state">
            ${contacts.length > 0 && currentTab === 'targets'
              ? 'All on-screen profiles are students or aspirants and were filtered. Switch to "All" to inspect them.'
              : (location.href.includes('/connections')
                  ? 'No untracked connection cards found on screen. Scroll down your connections page to load more.'
                  : 'No connection cards on this page. Use + Quick Add in the toolbar to enter a contact manually.')}
          </div>
        `;
        return;
      }

      dossierList.innerHTML = list.map(c => {
        const rowAttrs = `data-url="${escapeHtml(c.linkedinUrl || '')}" data-name="${escapeHtml(c.name)}"`;

        // Edit mode: labeled form with explicit Save/Cancel
        if (c._editing) {
          return `
          <div class="crm-dossier-row crm-row-editing" ${rowAttrs}>
            <div class="crm-row-edit-form">
              <div class="crm-edit-fields">
                <label>
                  <span>JOB TITLE / ROLE</span>
                  <input type="text" class="crm-edit-role" value="${escapeHtml((c.role && c.role !== 'Unverified') ? c.role : (c.headline || ''))}" placeholder="e.g. DevOps Engineer" data-edit="role">
                </label>
                <label>
                  <span>COMPANY</span>
                  <input type="text" class="crm-edit-company" value="${escapeHtml(c.company || '')}" placeholder="e.g. Infosys, TCS, Freelance" data-edit="company">
                </label>
                <label class="crm-edit-tier-field">
                  <span>TIER</span>
                  <select class="crm-edit-tier" data-edit="tier" data-initial-tier="${escapeHtml(String(c.tier || 3))}">
                    <option value="1" ${c.tier === 1 ? 'selected' : ''}>T1 · Recruiter</option>
                    <option value="2" ${c.tier === 2 ? 'selected' : ''}>T2 · Senior</option>
                    <option value="3" ${c.tier === 3 ? 'selected' : ''}>T3 · Needs Check</option>
                  </select>
                </label>
              </div>
              <div class="crm-edit-actions">
                <button class="crm-btn-secondary crm-edit-cancel" type="button">Cancel</button>
                <button class="crm-btn-primary crm-edit-save" type="button">Save</button>
              </div>
            </div>
          </div>
        `;
        }

        // Display mode: clean row + pencil to enter edit
        return `
        <div class="crm-dossier-row" ${rowAttrs}>
          <div class="crm-row-profile">
            <span class="crm-row-select" title="Tick to build a hand-picked import batch">
              <input type="checkbox" class="crm-row-check" ${c._selected ? 'checked' : ''}>
            </span>
            <div class="crm-avatar-initials">${escapeHtml(getInitials(c.name))}</div>
            <div class="crm-row-meta">
              <div class="crm-row-name-line">
                <span class="crm-row-name">${escapeHtml(c.name)}</span>
                ${c.trust === 'confirmed' && c.role && c.role !== 'Unverified' ? `<span class="crm-company-tag">${escapeHtml(c.role)}</span>` : ''}
                ${c.company ? `<span class="crm-company-tag">${escapeHtml(c.company)}</span>` : ''}
                <button class="crm-row-edit-btn" type="button" title="Edit job title / company">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                </button>
              </div>
              <div class="crm-row-headline" title="${escapeHtml(c.headline)}">${escapeHtml(c.headline || 'No headline available')}</div>
            </div>
          </div>

          <div class="crm-row-badges">
            <span class="crm-tag crm-tag-${escapeHtml(c.category)}">${escapeHtml(c.categoryLabel)}</span>
            ${c.isVerified ? `
              <div class="crm-status-indicator verified">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
                <span>Verified</span>
              </div>
            ` : `
              <div class="crm-status-indicator stage1">
                <span>Stage 1</span>
              </div>
            `}
          </div>
        </div>
      `;
      }).join('');
    }

    function updateProgress(title, sub, pct, show) {
      if (show) {
        progressTrack.style.display = 'block';
        progressTitle.textContent = title;
        progressSub.textContent = sub;
        progressFill.style.width = pct + '%';
      } else {
        progressTrack.style.display = 'none';
      }
    }

    function showAlert(msg, isHtml = false) {
      if (msg) {
        if (isHtml) alertBox.innerHTML = msg;
        else alertBox.textContent = msg;
        alertBox.style.display = 'block';
      } else {
        alertBox.style.display = 'none';
        alertBox.innerHTML = '';
      }
    }

    // Exact CRM Momentum Scroll Physics (Ported from crm-app.js, optimized for Firefox/Zen)
    const momentumState = {
      target: 0,
      current: 0,
      isAnimating: false,
      rafId: null
    };

    // Tab Listeners
    function switchTab(tab) {
      currentTab = tab;
      tabTargets.classList.toggle('active', tab === 'targets');
      tabAll.classList.toggle('active', tab === 'all');
      if (momentumState.rafId) cancelAnimationFrame(momentumState.rafId);
      momentumState.target = momentumState.current = dossierList.scrollTop = 0;
      momentumState.isAnimating = false;
      momentumState.rafId = null;
      updateMetrics();
      renderList();
    }

    tabTargets.addEventListener('click', () => switchTab('targets'));
    tabAll.addEventListener('click', () => switchTab('all'));

    // Row edit flow: pencil → labeled form → explicit Save.
    // Delegated once on the list container; survives renderList() re-renders.
    dossierList.addEventListener('click', (e) => {
      const row = e.target.closest('.crm-dossier-row');
      if (!row) return;
      const url = (row.dataset.url || '').toLowerCase();
      const name = row.dataset.name || '';
      const findContact = () => url
        ? contacts.find(c => c.linkedinUrl && c.linkedinUrl.split('?')[0].replace(/\/+$/, '').toLowerCase() === url)
        : contacts.find(c => c.name === name);

      if (e.target.closest('.crm-row-check')) {
        const contact = findContact();
        if (contact) {
          // The checkbox already toggled visually; keep the model in step so a
          // later re-render does not silently drop the selection.
          contact._selected = !contact._selected;
          updateMetrics();
        }
        return;
      }
      if (e.target.closest('.crm-row-edit-btn')) {
        const contact = findContact();
        if (contact) {
          // One row in edit mode at a time
          contacts.forEach(c => delete c._editing);
          contact._editing = true;
          renderList();
        }
        return;
      }
      if (e.target.closest('.crm-edit-cancel')) {
        const contact = findContact();
        if (contact) { delete contact._editing; renderList(); }
        return;
      }
      if (e.target.closest('.crm-edit-save')) {
        const contact = findContact();
        if (!contact) return;
        const roleVal = row.querySelector('.crm-edit-role').value.trim();
        const compVal = row.querySelector('.crm-edit-company').value.trim();
        const tierSelect = row.querySelector('.crm-edit-tier');
        const chosenTier = tierSelect ? parseInt(tierSelect.value, 10) : NaN;
        const initialTier = tierSelect ? parseInt(tierSelect.getAttribute('data-initial-tier'), 10) : NaN;
        // The select is prefilled from the current tier, so it only differs
        // from `initialTier` when a human actually moved it. Until then the
        // derivation below is free to set the tier.
        const tierWasChanged = (chosenTier >= 1 && chosenTier <= 3) && chosenTier !== initialTier;

        // The human is the source of truth here, so write the field the CRM
        // and the {role} template placeholder actually read. Writing only
        // `headline` meant a correction never reached the CRM.
        contact.role = roleVal || 'Unverified';
        // Unconditional: clearing a wrong company has to be possible.
        contact.company = compVal;

        // Re-derive tier from the corrected title, so template auto-select
        // follows the edit instead of the original regex guess.
        if (roleVal) {
          const cls = classifyHeadline(roleVal);
          contact.tier = cls.tier;
          contact.category = cls.category;
          contact.categoryLabel = cls.label;
        }

        // An explicit tier choice beats the derivation. category/categoryLabel
        // move with it, because the row badge and the "Targets only" filter
        // read those, not `tier` alone.
        if (tierWasChanged) {
          contact.tier = chosenTier;
          const tierMeta = { 1: { category: 'hr', label: 'T1 · Recruiter' }, 2: { category: 'senior', label: 'T2 · Senior' }, 3: { category: 'ambiguous', label: 'T3 · Needs Check' } }[chosenTier];
          contact.category = tierMeta.category;
          contact.categoryLabel = tierMeta.label;
        }

        // Record that a human reviewed this row. Never downgrade a row that
        // the Employment Check actually verified.
        if (contact.trust !== 'checked') contact.trust = 'confirmed';

        delete contact._editing;
        renderList();
        updateMetrics();
        return;
      }
    });

    // Close Listeners
    overlay.querySelectorAll('#crm-close-btn, #crm-close-modal-btn').forEach(btn => {
      btn.addEventListener('click', closeModal);
    });

    // Quick Add: show/hide section
    const quickAddSection = overlay.querySelector('#crm-quick-add-section');
    const qadName = overlay.querySelector('#crm-qad-name');
    const qadUrl = overlay.querySelector('#crm-qad-url');
    const qadRole = overlay.querySelector('#crm-qad-role');
    const qadCompany = overlay.querySelector('#crm-qad-company');
    const qadTier = overlay.querySelector('#crm-qad-tier');
    const qadAddBtn = overlay.querySelector('#crm-qad-add-btn');
    const qadCancelBtn = overlay.querySelector('#crm-qad-cancel-btn');
    const qadCloseBtn = overlay.querySelector('#crm-quick-add-close');

    function showQuickAdd() {
      quickAddSection.style.display = 'block';
      qadName.focus();
    }

    function hideQuickAdd() {
      quickAddSection.style.display = 'none';
      qadName.value = '';
      qadUrl.value = '';
      qadRole.value = '';
      qadCompany.value = '';
      qadTier.value = '3';
    }

    function updateQuickAddTier() {
      const role = qadRole.value.trim();
      const comp = qadCompany.value.trim();
      if (!role && !comp) {
        qadTier.value = '3';
        return;
      }
      const checkText = [role, comp].filter(Boolean).join(' | ');
      const classification = classifyHeadline(checkText);
      qadTier.value = String(classification.tier || 3);
    }

    qadRole.addEventListener('input', updateQuickAddTier);
    qadCompany.addEventListener('input', updateQuickAddTier);

    qadCloseBtn.addEventListener('click', hideQuickAdd);
    qadCancelBtn.addEventListener('click', hideQuickAdd);
    overlay.querySelector('#crm-quick-add-btn').addEventListener('click', showQuickAdd);

    // Add contact to the list
    function addQuickContact() {
      const name = qadName.value.trim();
      const url = qadUrl.value.trim();
      const role = qadRole.value.trim();
      const company = qadCompany.value.trim();
      const tier = parseInt(qadTier.value, 10) || 3;

      if (!name) {
        showAlert('Name is required to quick-add a contact.');
        qadName.focus();
        return;
      }

      const tierMeta = { 1: { category: 'hr', label: 'T1 · Recruiter' }, 2: { category: 'senior', label: 'T2 · Senior' }, 3: { category: 'ambiguous', label: 'T3 · Needs Check' } }[tier];

      const newContact = {
        name: name,
        linkedinUrl: url || undefined,
        company: company || undefined,
        // `role` is the field the CRM imports and the template reads.
        // Storing it only on `headline` made every quick-add arrive as
        // role: "Unverified" at the server.
        role: role || 'Unverified',
        headline: role,
        category: tierMeta.category,
        categoryLabel: tierMeta.label,
        isVerified: false,
        // Hand-typed, so the row is importable instead of sitting behind
        // the ambiguous/not-verified filter.
        trust: 'confirmed',
        tier: tier
      };

      // Add to contacts array and re-render
      contacts.push(newContact);
      renderList();
      updateMetrics();
      hideQuickAdd();
    }

    qadAddBtn.addEventListener('click', addQuickContact);

    // Optional: press Enter in name field to add
    qadName.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') addQuickContact();
    });

    // Deep Verification Runner
    startVerifyBtn.addEventListener('click', runDeepVerification);
    overlay.querySelector('#crm-stop-verify-btn').addEventListener('click', () => {
      stopRequested = true;
      progressTitle.textContent = 'Stopping safely...';
      progressSub.textContent = 'Completing in-flight lookup';
    });

    ingestVerifiedBtn.addEventListener('click', () => {
      const verifiedList = contacts.filter(c => isTarget(c) && isHighConfidenceOrVerified(c));
      runIngest(verifiedList, ingestVerifiedBtn, `Import Verified Only (${verifiedList.length})`);
    });

    ingestAllBtn.addEventListener('click', () => {
      const targetsList = contacts.filter(isTarget);
      runIngest(targetsList, ingestAllBtn, `Import All Targets (${targetsList.length})`);
    });

    ingestSelectedBtn.addEventListener('click', () => {
      const selectedList = contacts.filter(c => c._selected);
      runIngest(selectedList, ingestSelectedBtn, `Import Selected (${selectedList.length})`);
    });

    // Synchronize state if user drags scrollbar thumb or navigates with keys
    dossierList.addEventListener('scroll', function () {
      if (!momentumState.isAnimating) {
        momentumState.target = dossierList.scrollTop;
        momentumState.current = dossierList.scrollTop;
      }
    }, { passive: true });

    dossierList.addEventListener('wheel', function (e) {
      const maxScroll = dossierList.scrollHeight - dossierList.clientHeight;
      if (maxScroll <= 0) return;

      e.preventDefault();

      // Normalize delta across browsers (Firefox DOM_DELTA_LINE vs Chrome DOM_DELTA_PIXEL)
      let delta = e.deltaY;
      if (e.deltaMode === 1) {
        // Firefox line mode: 1 line ~34px
        delta *= 34;
      } else if (e.deltaMode === 2) {
        // Page mode
        delta *= dossierList.clientHeight;
      }

      if (!momentumState.isAnimating) {
        momentumState.target = dossierList.scrollTop;
        momentumState.current = dossierList.scrollTop;
      }

      momentumState.target = Math.max(0, Math.min(momentumState.target + delta, maxScroll));

      if (!momentumState.isAnimating) {
        momentumState.isAnimating = true;

        function updateScroll() {
          const diff = momentumState.target - momentumState.current;
          if (Math.abs(diff) < 0.5) {
            dossierList.scrollTop = momentumState.target;
            momentumState.current = momentumState.target;
            momentumState.isAnimating = false;
            momentumState.rafId = null;
          } else {
            // Smooth lerp deceleration
            momentumState.current += diff * 0.12;
            // Math.round prevents fractional subpixel text oscillation
            dossierList.scrollTop = Math.round(momentumState.current);
            momentumState.rafId = requestAnimationFrame(updateScroll);
          }
        }

        momentumState.rafId = requestAnimationFrame(updateScroll);
      }
    }, { passive: false });

    // Initial View Mount
    updateMetrics();
    renderList();

    async function runDeepVerification(retryList) {
      // Option C — skip logic: spend a daily-check slot only where the company is
      // MISSING or looks fake. isInvalidCompany() is true for empty/garbage, so a
      // real-looking headline company is left as 'guessed' (low-confidence) instead
      // of being auto-checked — the10/day quota goes to genuinely ambiguous profiles.
      // Safety net: the draft composer still shows "Verify Role on LinkedIn" on any
      // unverified contact, so a guessed company is never silently trusted. A retry
      // run bypasses this filter and re-checks whatever failed, company or not.
      const needsCheck = c => isInvalidCompany(c.company);
      const candidates = (retryList && retryList.length > 0)
        ? retryList.slice()
        : (() => {
            const unverifiedTargets = contacts.filter(c => isTarget(c) && !c.isVerified && needsCheck(c));
            if (unverifiedTargets.length > 0) return unverifiedTargets;
            const others = contacts.filter(c => !c.isVerified && c.category !== 'aspiring' && needsCheck(c));
            if (others.length === 0) {
              const skipped = contacts.filter(c => isTarget(c) && !c.isVerified && !needsCheck(c)).length;
              if (skipped > 0) {
                showAlert('Skipped ' + skipped + ' target(s) whose headline already shows a company (kept as guessed, not auto-checked). No ambiguous profile left to check.');
              }
            }
            return others;
          })();
      if (candidates.length === 0) return;

      isVerifying = true;
      stopRequested = false;
      showAlert(null);
      updateMetrics();

      const todayKey = getLocalDateKey();
      let todayCount = 0;
      const fetchFailed = [];    // network / blocked-page failures. Free to retry.
      const inconclusiveList = []; // read the profile but found no usable data
      const errorList = [];        // exceptions thrown before any result arrived
      let confirmedCount = 0;   // real experience found -> checked
      let studentCount = 0;     // student/intern signal found -> checked (as aspirant)
      let inconclusiveCount = 0;
      let haltedOnQuota = false; // daily limit hit before any work ran

      if (chrome && chrome.storage && chrome.storage.local) {
        const stored = await chrome.storage.local.get([todayKey]);
        todayCount = stored[todayKey] || 0;
      }

      for (let i = 0; i < candidates.length; i++) {
        if (stopRequested) break;

        if (todayCount >= 10) {
          haltedOnQuota = true;
          showAlert('Daily safety quota (10 checks) reached to preserve account security. <button id="crm-batch-override-btn" style="margin-left: 10px; padding: 2px 10px; font-size: 11px; cursor: pointer; border-radius: 4px; border: 1px solid #991b1b; background: #ffffff; color: #991b1b; font-weight: 600;">Run Next Batch (+10)</button>', true);
          const overrideBtn = overlay.querySelector('#crm-batch-override-btn');
          if (overrideBtn) {
            overrideBtn.onclick = async () => {
              showAlert(null);
              if (chrome && chrome.storage && chrome.storage.local) {
                await chrome.storage.local.set({ [todayKey]: 0 });
              }
              runDeepVerification();
            };
          }
          break;
        }

        const c = candidates[i];
        const percent = Math.round((i / candidates.length) * 100);

        updateProgress(
          `Inspecting ${c.name} (${i + 1} of ${candidates.length})`,
          'Checking experience section for active ongoing role...',
          percent,
          true
        );

        try {
          // LinkedIn's data API needs a CSRF token: the JSESSIONID cookie value
          // with its quotes stripped. Read it here (page context can see it).
          let csrfToken = '';
          const jsMatch = document.cookie.match(/JSESSIONID="([^"]+)"/) || document.cookie.match(/JSESSIONID=([^;]+)/);
          if (jsMatch) csrfToken = jsMatch[1];

          const res = await new Promise(resolve => {
            chrome.runtime.sendMessage({ type: 'CHECK_PROFILE', profileUrl: c.linkedinUrl, csrfToken: csrfToken }, resolve);
          });

          if (!res || !res.ok) {
            if (res && res.isCircuitBreaker) {
              showAlert('CIRCUIT BREAKER: Checkpoint or rate limit triggered. Queue halted immediately to protect your account.');
              break;
            }
            // Fetch failed or LinkedIn served a blocked/login page. This is
            // NOT evidence about the person. Do not touch their trust, do not
            // consume a safety-quota slot, just queue it for a free retry.
            c.checkFailed = true;
            fetchFailed.push(c);
            renderList();
          } else if (res.result) {
            c.checkFailed = false;
            if (res.result.isEmployed && res.result.verifiedCompany && !isInvalidCompany(res.result.verifiedCompany)) {
              // CONFIRMED. Real current position pulled from Experience section.
              c.isVerified = true;
              c.trust = 'checked';
              c.company = res.result.verifiedCompany;
              if (res.result.verifiedTitle && res.result.verifiedTitle.trim().length >= 3) {
                c.headline = res.result.verifiedTitle;
                c.role = res.result.verifiedTitle;
              }
              c.employmentStatus = 'Employed (Present)';
              c.signal = 'Verified Employed @ ' + c.company;
              c.isTarget = true;
              confirmedCount++;
            } else if (res.result.isStudentOrIntern) {
              // REFUTED. Profile shows student/intern, headline claimed otherwise.
              c.isVerified = false;
              c.trust = 'checked';
              c.category = 'aspiring';
              c.categoryLabel = 'T3 · Aspirant';
              c.isTarget = false;
              c.employmentStatus = 'Unemployed / Student';
              c.signal = 'Profile shows Student / Intern';
              studentCount++;
            } else {
              // INCONCLUSIVE. We read the profile but found nothing usable.
              // NEVER stamp verified from headline data here. That exact
              // shortcut is what promoted a student into T2. Leave trust as
              // guessed, flag it so it shows up for a retry / manual look.
              c.isVerified = false;
              c.employmentStatus = 'Inconclusive';
              // Record WHY: if the API errored, that is the real cause, not the
              // HTML parser. Surface it so the fix targets the right layer.
              const why = res.apiError ? ('API failed (' + res.apiError + '), HTML fallback found nothing')
                                       : 'No experience data found';
              c.signal = why + ' - needs a look';
              inconclusiveCount++;
              inconclusiveList.push({ c: c, why: why });
            }
            todayCount++;
            if (chrome && chrome.storage && chrome.storage.local) {
              chrome.storage.local.set({ [todayKey]: todayCount });
            }
          }

          updateMetrics();
          renderList();
        } catch (e) {
          console.warn('[Networking CRM] Lookup error for', c.name, e);
          errorList.push({ c: c, msg: e.message || String(e) });
          renderList();
        }

        if (i < candidates.length - 1 && !stopRequested) {
          const pauseSec = Math.floor(Math.random() * 5) + 8;
          for (let s = pauseSec; s > 0; s--) {
            if (stopRequested) break;
            updateProgress(
              `Inspected ${c.name}`,
              `Pausing ${s}s before next lookup for human cadence & safety...`,
              Math.round(((i + 1) / candidates.length) * 100),
              true
            );
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      }

      isVerifying = false;
      updateProgress('', '', 100, false);
      updateMetrics();
      renderList();

      // Honest batch report. You should always know what actually happened,
      // not just watch the list silently change.
      // If the daily quota stopped us, keep the quota message (with its
      // override button) on screen instead of overwriting it with counts.
      if (!haltedOnQuota && (!stopRequested || errorList.length > 0)) {
        const parts = [];
        parts.push(`<b>${confirmedCount}</b> confirmed employed`);
        parts.push(`<b>${studentCount}</b> turned out to be students/interns`);
        if (inconclusiveList.length > 0) parts.push(`<b>${inconclusiveList.length}</b> profile read OK but parser found nothing`);
        if (fetchFailed.length > 0) parts.push(`<b>${fetchFailed.length}</b> fetch blocked/failed (free to retry)`);
        if (errorList.length > 0) parts.push(`<b>${errorList.length}</b> threw errors`);

        let html = 'Employment check done: ' + parts.join(' · ') + '.';
        if (errorList.length > 0) {
          const names = errorList.slice(0, 4).map(e => e.c.name + ' (' + e.msg + ')').join(', ');
          console.warn('[Networking CRM] Check errors:', errorList);
          html += '<br><span style="color:#b91c1c;">&#9888; ' + errorList.length + ' check(s) errored before returning: ' + names + '. If the message says "Extension context invalidated", the extension was reloaded but this tab is stale. Press F5 on this LinkedIn tab, reopen the modal, and run again.</span>';
        }
        if (inconclusiveList.length > 0) {
          const reasons = [...new Set(inconclusiveList.map(x => x.why))].join(' | ');
          html += '<br><span style="color:#b45309;">&#9888; No experience data extracted. Reason: ' + reasons + '</span>';
        }
        if (fetchFailed.length > 0) {
          html += '<br>Blocked fetches did NOT use your daily quota. <button id="crm-retry-failed-btn" style="margin-left: 8px; padding: 2px 10px; font-size: 11px; cursor: pointer; border-radius: 4px; border: 1px solid #1f4e79; background: #1f4e79; color: #fff; font-weight: 600;">Retry Blocked (' + fetchFailed.length + ')</button>';
        }
        showAlert(html, true);

        const retryBtn = overlay.querySelector('#crm-retry-failed-btn');
        if (retryBtn) {
          retryBtn.onclick = () => { runDeepVerification(fetchFailed); };
        }
      }
    }

    async function runIngest(subset, btn, label) {
      if (!subset || subset.length === 0) return;

      // Audit item #6: this used to fire the moment the button was clicked,
      // so the only way to see what would be written was to open the CRM
      // afterwards. The first click stages the batch and describes it; only a
      // second click on the same button inside CONFIRM_WINDOW_MS writes.
      const alreadyStaged = stagedImport && stagedImport.btn === btn && stagedImport.count === subset.length;
      if (!alreadyStaged) {
        stagedImport = { btn: btn, count: subset.length };
        btn.textContent = `Confirm import (${subset.length})`;
        showAlert(`Review before writing — ${describeBatch(subset)}. Click this same button again within ${CONFIRM_WINDOW_MS / 1000}s to import, or edit the list to cancel.`);
        if (stagedTimer) clearTimeout(stagedTimer);
        stagedTimer = setTimeout(() => {
          disarmImport();
          btn.textContent = label;
          showAlert('');
        }, CONFIRM_WINDOW_MS);
        return;
      }

      disarmImport();
      showAlert('');

      ingestVerifiedBtn.disabled = true;
      ingestAllBtn.disabled = true;
      ingestSelectedBtn.disabled = true;
      btn.textContent = 'Importing...';

      try {
        const res = await new Promise(resolve => {
          chrome.runtime.sendMessage({ type: 'IMPORT_CONTACTS', contacts: subset }, resolve);
        });

        if (res && res.ok) {
          // Imported rows are no longer a pending batch, so drop their tick
          // and let the counters catch up before marking this button done.
          subset.forEach(c => { delete c._selected; });
          updateMetrics();
          footerMeta.innerHTML = `<span style="color: #057642; font-weight: 600;">✓ Successfully imported ${res.data.importedCount} contact${res.data.importedCount === 1 ? '' : 's'} into CRM${res.data.skippedCount ? `, skipped ${res.data.skippedCount} with no name` : ''}</span>`;
          btn.textContent = 'Imported ✓';
        } else {
          showAlert('Import failed: ' + (res ? res.error : 'Unknown error'));
          btn.textContent = label;
          updateMetrics();
        }
      } catch (e) {
        showAlert('Import error: ' + e.message);
        btn.textContent = label;
        updateMetrics();
      }
    }

    function handleEsc(e) {
      if (e.key === 'Escape') {
        closeModal();
      }
    }

    document.addEventListener('keydown', handleEsc);

    function closeModal() {
      disarmImport();
      document.removeEventListener('keydown', handleEsc);
      if (momentumState.rafId) cancelAnimationFrame(momentumState.rafId);
      overlay.remove();
      const btn = document.getElementById('crm-floating-btn');
      if (btn) btn.style.display = 'flex';
    }
  }

  // ==========================================================
  // Headline detection for the profile sync view.
  //
  // Order of trust:
  //   1. document.title: LinkedIn renders "Name | Headline | LinkedIn" for SEO.
  //   2. the og:description meta tag: server-rendered metadata rather than a
  //      layout class, so it survives redesigns.
  //   3. nothing at all. The fields then stay empty and the badge says so.
  //      That is deliberate: a guess pre-filled into a form gets clicked
  //      straight through to the CRM, which is how bad data gets in.
  //
  // Profile DOM classes are never read here. That coupling is what got the
  // old profile scraper cut.
  // ==========================================================
  function detectProfileIdentity() {
    const raw = (document.title || '')
      .replace(/^\(\d+\)\s*/, '')
      .replace(/\s*\|\s*LinkedIn\s*$/i, '')
      .trim();

    let name = '';
    let headline = '';

    const pipeParts = raw.split(/\s*\|\s*/).filter(Boolean);
    if (pipeParts.length >= 2) {
      name = pipeParts[0].trim();
      headline = pipeParts.slice(1).join(' | ').trim();
    } else {
      const dashIdx = raw.indexOf(' - ');
      if (dashIdx > 0) {
        name = raw.slice(0, dashIdx).trim();
        headline = raw.slice(dashIdx + 3).trim();
      } else {
        name = raw;
      }
    }

    if (!headline) {
      const meta = document.querySelector('meta[property="og:description"], meta[name="description"]');
      const content = meta ? (meta.getAttribute('content') || '').trim() : '';
      // A bio is not a job title, so keep only a headline-sized single line.
      if (content.length >= 8 && content.length <= 220 && !/\n/.test(content)) {
        headline = content.replace(/\s*\|\s*LinkedIn\s*$/i, '').trim();
        // Some meta tags repeat the name first: "Name - Headline".
        if (name && headline.toLowerCase().indexOf(name.toLowerCase()) === 0) {
          headline = headline.slice(name.length).replace(/^[\s|\-:]+/, '').trim();
        }
      }
    }

    return { name: name, headline: headline };
  }

  // ==========================================================
  // Profile Sync view — opens inside the intake modal on /in/* pages.
  // Moved here from the extension popup, which closed the moment focus left
  // it and was too cramped to type into. Name/headline come from
  // detectProfileIdentity() above, so this never reads the profile's DOM
  // classes.
  // ==========================================================
  function renderProfileSyncModal() {
    const existing = document.getElementById('crm-modal-overlay');
    if (existing) existing.remove();

    const detected = detectProfileIdentity();
    const profileName = detected.name;
    const profileHeadline = detected.headline;
    const profileUrl = location.href.split('?')[0].replace(/\/+$/, '');

    // Prefill as a suggestion, never as fact. Role and company are derived
    // from the detected headline with the very functions the connections-page
    // scrape uses, so the form opens with something to correct instead of
    // blank boxes sitting in front of a headline the page already showed us.
    const detectedCls = profileHeadline ? classifyHeadline(profileHeadline) : null;
    const detectedRole = detectedCls ? extractRole(profileHeadline, detectedCls.category) : '';
    const prefillRole = (detectedRole && detectedRole !== 'Unverified') ? detectedRole : '';
    const prefillCompany = profileHeadline ? extractCompany(profileHeadline) : '';

    const overlay = document.createElement('div');
    overlay.id = 'crm-modal-overlay';
    overlay.innerHTML = `
      <div id="crm-modal-container">
        <div class="crm-modal-header">
          <div class="crm-header-left">
            <div class="crm-modal-title">Sync Profile to CRM</div>
            <div class="crm-session-pill">
              <span class="crm-session-dot"></span>
              <span>Residential Session Active</span>
            </div>
          </div>
          <button class="crm-modal-close" id="crm-ps-close-x" title="Close (Esc)">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="crm-modal-body">
          <div id="crm-ps-msg" class="crm-alert-banner" style="display: none;"></div>

          <div class="crm-overview-strip">
            <div>
              <div class="crm-headline-metric">${escapeHtml(profileName) || 'Profile detected'}</div>
              <div class="crm-sub-metric">${escapeHtml(profileHeadline) || 'No headline detected on this page. Enter role and company below, then sync.'}</div>
            </div>
          </div>

          <div style="display: grid; gap: 14px; max-width: 460px;">
            <label style="display: block;">
              <span style="display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #666; margin-bottom: 5px;">JOB TITLE / ROLE</span>
              <input id="crm-ps-role" type="text" value="${escapeHtml(prefillRole)}" placeholder="e.g. DevOps Engineer" autocomplete="off"
                style="width: 100%; box-sizing: border-box; padding: 9px 11px; font-size: 13px; border: 1px solid #ccc; border-radius: 6px; background: #fff; color: #191919;"
                onfocus="this.style.borderColor='#2d72e6'; this.style.background='#f8f9fa'"
                onblur="this.style.borderColor='#ccc'; this.style.background='#fff'"
              >
            </label>
            <label style="display: block;">
              <span style="display: block; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; color: #666; margin-bottom: 5px;">COMPANY</span>
              <input id="crm-ps-company" type="text" value="${escapeHtml(prefillCompany)}" placeholder="e.g. Infosys, TCS, Freelance" autocomplete="off"
                style="width: 100%; box-sizing: border-box; padding: 9px 11px; font-size: 13px; border: 1px solid #ccc; border-radius: 6px; background: #fff; color: #191919;"
                onfocus="this.style.borderColor='#2d72e6'; this.style.background='#f8f9fa'"
                onblur="this.style.borderColor='#ccc'; this.style.background='#fff'"
              >
            </label>
            <div id="crm-ps-tier-badge" style="margin-top: 6px; font-size: 10px; color: #666; text-align: center;">
              Nothing detected: type role and company
            </div>
          </div>
        </div>

        <div class="crm-modal-footer">
          <div class="crm-footer-meta">Live profile detected · adds or updates this contact in your CRM</div>
          <div class="crm-footer-actions">
            <button class="crm-btn-secondary" id="crm-ps-dismiss">Dismiss</button>
            <button class="crm-btn-primary" id="crm-ps-sync">Sync Profile to CRM</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);

    // Close paths: X, Dismiss, backdrop, Esc — mirrors the intake modal so the
    // floating button comes back either way.
    function escHandler(e) { if (e.key === 'Escape') closeProfileSync(); }
    function closeProfileSync() {
      document.removeEventListener('keydown', escHandler);
      overlay.remove();
      const b = document.getElementById('crm-floating-btn');
      if (b) b.style.display = 'flex';
    }
    document.addEventListener('keydown', escHandler);
    overlay.querySelector('#crm-ps-close-x').addEventListener('click', closeProfileSync);
    overlay.querySelector('#crm-ps-dismiss').addEventListener('click', closeProfileSync);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) closeProfileSync(); });

    // Sync — same tier rules + SYNC_PROFILE relay as the old popup card.
    const syncBtn = overlay.querySelector('#crm-ps-sync');
    const msg = overlay.querySelector('#crm-ps-msg');
    const roleInput = overlay.querySelector('#crm-ps-role');
    const compInput = overlay.querySelector('#crm-ps-company');

    // Attach listeners directly. The old inline oninput="updateTierBadge()"
    // resolved in global scope, where this IIFE-scoped function does not
    // exist, so every keystroke threw ReferenceError and the badge stayed
    // frozen on its hardcoded default.
    roleInput.addEventListener('input', updateTierBadge);
    compInput.addEventListener('input', updateTierBadge);
    updateTierBadge();

    syncBtn.addEventListener('click', () => {
      const roleVal = roleInput.value.trim();
      const compVal = compInput.value.trim();

      // Refuse an empty sync before it reaches the server. The old code sent
      // tier 3 anyway and let the server rewrite an existing contact with it.
      if (!roleVal && !compVal) {
        msg.style.display = 'block';
        msg.textContent = 'Enter a job title or company first. Syncing with both fields empty would overwrite the tier and verification we already have.';
        return;
      }

      syncBtn.disabled = true;
      syncBtn.textContent = 'Syncing...';
      msg.style.display = 'none';

      // One classifier for everything: badge, saved tier and CRM template
      // auto-select. Joining with a pipe keeps HR keywords scoped to the
      // role segment and lets the aspiring check run on the full text, so a
      // "Cloud Architecture" student can no longer be saved as T2 here.
      const checkText = [roleVal, compVal].filter(Boolean).join(' | ');
      const tier = checkText ? classifyHeadline(checkText).tier : 3;

      const payload = {
        linkedinUrl: profileUrl,
        name: profileName,
        headline: profileHeadline,
        verifiedRole: roleVal,
        verifiedCompany: compVal,
        tier: tier
      };

      chrome.runtime.sendMessage({ type: 'SYNC_PROFILE', payload }, (res) => {
        const data = res && res.data;
        if (res && res.ok && data) {
          syncBtn.textContent = 'Synced ✓';
          syncBtn.style.background = '#057642';
          syncBtn.style.borderColor = '#057642';
          msg.textContent = data.created ? 'Added new verified contact to CRM!' : 'Updated contact in CRM!';
          msg.style.display = 'block';
        } else {
          syncBtn.disabled = false;
          syncBtn.textContent = 'Retry Sync';
          msg.textContent = (res && res.error) ? res.error : 'Sync failed';
          msg.style.display = 'block';
        }
      });
    });
  }

  // Real-time tier classification for the inline badge.
  // Driven by the same classifier as the intake modal and the save path, so
  // the badge can never promise one tier and save another.
  function updateTierBadge() {
    const roleInput = document.getElementById('crm-ps-role');
    const compInput = document.getElementById('crm-ps-company');
    const tierBadge = document.getElementById('crm-ps-tier-badge');
    if (!roleInput || !compInput || !tierBadge) return;

    const roleVal = roleInput.value.trim();
    const compVal = compInput.value.trim();
    if (!roleVal && !compVal) {
      tierBadge.textContent = 'Nothing detected: type role and company';
      return;
    }
    const text = [roleVal, compVal].filter(Boolean).join(' | ');
    const res = classifyHeadline(text);
    let label = res.label;
    // In manual profile sync, a manually confirmed role is trusted as a Peer (T3)
    // rather than demanding an exact dictionary match or showing "Needs Check"
    if (res.category === 'ambiguous' && roleVal) {
      label = 'T3 · Peer';
    }
    tierBadge.textContent = label;
  }

  // ==========================================================
  // Route Handler — Connections page (intake) + profile pages (profile sync)
  // ==========================================================
  function isProfilePage() {
    return /^\/in\/[a-zA-Z0-9\-_%]+/.test(location.pathname) &&
           !location.pathname.includes('/recent-activity') &&
           !location.pathname.includes('/details/') &&
           !location.pathname.includes('/overlay/');
  }

  function handleRoute() {
    // Audit item #4: button on every LinkedIn page. Profile pages open
    // profile sync; every other page opens intake (scrape finds cards only
    // on the connections page — elsewhere Quick Add is the main action).
    injectFloatingButton();
    const b = document.getElementById('crm-floating-btn');
    if (b && !document.getElementById('crm-modal-overlay')) b.style.display = 'flex';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', handleRoute);
  } else {
    handleRoute();
  }

  // SPA URL change observer (re-inject floating button on navigation)
  let lastUrl = location.href;
  const observer = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      handleRoute();
    } else if (!document.getElementById('crm-floating-btn') && !document.getElementById('crm-modal-overlay')) {
      handleRoute();
    }
  });

  observer.observe(document.body, { childList: true, subtree: true });

  window.addEventListener('popstate', handleRoute);
})();
