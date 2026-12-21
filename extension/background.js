// ==========================================================
// Networking CRM Safe Sync — Background Service / Script
// API Relay & Safe Rate-Limited Profile Inspector
// ==========================================================

const INVALID_COMPANY_REGEX = /\b(git|github|docker|kubernetes|aws|azure|gcp|linux|python|bash|sql|ci\/cd|terraform|jenkins|monitoring|devops|cloud|scale|speed|pace|home|work|present|freelance|networking|microservices|agile|ansible|helm|argo|prometheus|grafana|java|c\+\+|react|node|javascript|developer|engineer|certified|architect|joiner|student|fresher|code|infrastructure|iac)\b/i;

function isInvalidCompany(comp) {
  if (!comp) return true;
  const s = comp.toLowerCase().trim();
  if (s.length < 2 || s.length > 40 || s.includes('gfll') || INVALID_COMPANY_REGEX.test(s)) return true;
  const words = s.split(/\s+/);
  return words.length >= 3 && words.every(w => w.length >= 4 && w.length <= 8 && /^[a-z0-9]+$/.test(w)) &&
         (words.some(w => /\d/.test(w)) || words.filter(w => !/[aeiou]/.test(w)).length >= 2);
}

function parseProfileEmployment(html) {
  let currentPosition = null;

  // Method 1: Extract from Meta Tags (og:title, description, og:description)
  const ogTitleMatch = html.match(/<meta[^>]+(?:property|name)=["'](?:og:title|twitter:title)["'][^>]+content=["']([^"']+)["']/i) ||
                       html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:title|twitter:title)["']/i);
  const metaTitle = ogTitleMatch ? ogTitleMatch[1] : '';

  const descMatch = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']+)["']/i) ||
                    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["'](?:description|og:description)["']/i);
  const metaDesc = descMatch ? descMatch[1] : '';

  if (metaTitle || metaDesc) {
    let comp = '';
    let title = '';

    if (metaTitle) {
      const cleanTitle = metaTitle.replace(/\s*\|\s*LinkedIn\s*$/i, '').trim();
      const dashParts = cleanTitle.split(/\s+[-–—]\s+/);
      const afterName = dashParts.length > 1 ? dashParts.slice(1).join(' - ') : cleanTitle;
      const atMatch = afterName.match(/(?:at|@)\s+([A-Za-z0-9&.,\- ]+?)(?:\s*[\|\·\-]|$)/i);
      if (atMatch && atMatch[1] && !isInvalidCompany(atMatch[1].trim())) {
        comp = atMatch[1].trim();
        title = afterName.split(/(?:at|@)/i)[0].trim();
      }
    }

    if (!comp && metaDesc) {
      const expMatch = metaDesc.match(/Experience:\s*([A-Za-z0-9&.,\- ]+?)(?:\s*[·\·\|]|$)/i);
      if (expMatch && expMatch[1] && !isInvalidCompany(expMatch[1].trim())) {
        comp = expMatch[1].trim();
      }
      if (!comp) {
        const atMatch = metaDesc.match(/\b(?:at|@)\s+([A-Za-z0-9&.,\- ]+?)(?:\s*[·\·\|]|$)/i);
        if (atMatch && atMatch[1] && !isInvalidCompany(atMatch[1].trim())) {
          comp = atMatch[1].trim();
        }
      }
    }

    if (comp) {
      currentPosition = { title, company: comp, isCurrent: true };
    }
  }

  // Method 2: Extract from JSON-LD (Schema.org)
  if (!currentPosition) {
    const ldMatches = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
    for (const m of ldMatches) {
      try {
        const json = JSON.parse(m[1].trim());
        const graph = json['@graph'] || (Array.isArray(json) ? json : [json]);
        for (const entity of graph) {
          if (entity && (entity['@type'] === 'Person' || entity.worksFor)) {
            const jobTitle = Array.isArray(entity.jobTitle) ? entity.jobTitle[0] : (entity.jobTitle || '');
            let comp = '';
            if (Array.isArray(entity.worksFor) && entity.worksFor.length > 0) {
              comp = entity.worksFor[0].name || '';
            } else if (entity.worksFor && typeof entity.worksFor === 'object') {
              comp = entity.worksFor.name || '';
            }
            if (comp && !isInvalidCompany(comp)) {
              currentPosition = {
                title: jobTitle || '',
                company: comp,
                isCurrent: true
              };
              break;
            }
          }
        }
      } catch (e) {}
      if (currentPosition) break;
    }
  }

  // Method 3: Extract from embedded Voyager JSON in <code> blocks
  if (!currentPosition) {
    const codeMatches = html.matchAll(/<code[^>]*>([\s\S]*?)<\/code>/gi);
    for (const m of codeMatches) {
      const raw = (m[1] || '').trim();
      if (!raw.startsWith('{') || !raw.includes('Position')) continue;
      try {
        const data = JSON.parse(raw);
        const items = data.included || (Array.isArray(data) ? data : [data]);
        for (const item of items) {
          if (item && item.$type && item.$type.includes('Position') && item.title) {
            const isCurrent = !item.dateRange || !item.dateRange.end;
            if (isCurrent && !currentPosition) {
              const comp = item.companyName || '';
              if (!isInvalidCompany(comp)) {
                currentPosition = {
                  title: item.title || '',
                  company: comp,
                  isCurrent: true
                };
                break;
              }
            }
          }
        }
        if (currentPosition) break;
      } catch (e) {}
    }
  }

  // Method 4: Fallback text search with clean stripped HTML and strict word boundaries
  if (!currentPosition) {
    const cleanText = html
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<svg[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/\s+/g, ' ');

    const presentRegex = /\b([A-Za-z]+\s+\d{4}\s*[-–—]\s*Present|Present\s*·|\bPresent\b)/i;
    const hasPresent = presentRegex.test(cleanText);

    if (hasPresent) {
      const matches = cleanText.matchAll(/\b(?:at|@)\s+([A-Za-z0-9&.,\- ]{2,40})/gi);
      for (const m of matches) {
        const candidate = (m[1] || '').trim();
        if (candidate && !isInvalidCompany(candidate)) {
          currentPosition = {
            title: '',
            company: candidate,
            isCurrent: true
          };
        }
      }
      if (!currentPosition) {
        currentPosition = { title: '', company: '', isCurrent: true };
      }
    }
  }

  let isStudentOrIntern = false;

  if (currentPosition) {
    const titleLower = (currentPosition.title || '').toLowerCase();
    const compLower = (currentPosition.company || '').toLowerCase();
    if (
      /\b(student|intern(?:ship)?|trainee|volunteer|learner|fellow)\b/i.test(titleLower) ||
      /\b(university|college|institute|school|academy)\b/i.test(compLower)
    ) {
      isStudentOrIntern = true;
    }
  } else {
    const topText = html.slice(0, 3000).toLowerCase();
    if (/\b(student at|intern at|seeking internship|aspiring software|learner)\b/.test(topText)) {
      isStudentOrIntern = true;
    }
  }

  return {
    isEmployed: !!currentPosition && !isStudentOrIntern,
    isStudentOrIntern,
    verifiedTitle: currentPosition?.title || '',
    verifiedCompany: currentPosition?.company || ''
  };
}

// Parse LinkedIn's Voyager positionDetails API response. Returns the current
// (ongoing) position if one exists, else falls back to the most recent one.
// A position with no end date is a current/active role.
// Pull every valid JSON object/array out of an arbitrary text payload.
// LinkedIn's SDUI component endpoint answers with a React Server Components
// (RSC) flight stream: newline-framed rows like `12:{...}` with the data
// embedded, not one clean JSON document. This scanner finds balanced
// {...}/[...] spans and keeps only the ones JSON.parse accepts, so the
// position walker below can run over them regardless of surrounding framing.
// If the body actually is plain JSON, it returns that whole object instead.
function extractJsonFromStream(text) {
  const out = [];
  if (!text) return out;
  // The RSC transport hard-wraps long payloads, embedding literal newlines
  // INSIDE string values ("DevOps\nSpecialist"). JSON forbids raw control chars
  // in strings, so those spans throw on JSON.parse. Collapse every whitespace
  // run to a single space first: no newlines remain, tokens stay separated, and
  // this is safe for compact (single-line) responses too.
  const t = String(text).replace(/\s+/g, ' ');
  try { return [JSON.parse(t)]; } catch (e) {}
  const n = t.length;
  let i = 0;
  while (i < n) {
    const c = t[i];
    if (c !== '{' && c !== '[') { i++; continue; }
    let depth = 0, inStr = false, esc = false, end = -1;
    for (let j = i; j < n; j++) {
      const ch = t[j];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
        continue;
      }
      if (ch === '"') { inStr = true; continue; }
      if (ch === '{' || ch === '[') depth++;
      else if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) { end = j + 1; break; }
      }
    }
    if (end === -1) break; // unbalanced remainder
    try {
      out.push(JSON.parse(t.slice(i, end)));
      i = end; // skip the whole parsed span
    } catch (e) {
      i++; // not pure JSON (flight tag) -- step inside and keep scanning
    }
  }
  return out;
}

function parsePositionApi(data) {
  const positions = [];
  const seen = new Set();

  function consider(obj) {
    if (!obj || typeof obj !== 'object') return;
    const title = (obj.title || obj.titleText || '').toString().trim();
    const compRaw = obj.companyName || (obj.company && (obj.company.name || obj.company.localizedName)) || '';
    const comp = (typeof compRaw === 'string' ? compRaw : (compRaw.name || '')).toString().trim();
    const dr = obj.dateRange || obj.dateRangeV2 || null;
    let isCurrent = false;
    if (dr) {
      isCurrent = !dr.end && !dr.endString;
    } else if (obj.isCurrent !== undefined) {
      isCurrent = !!obj.isCurrent;
    }
    if (!title && !comp) return;
    const key = title + '|' + comp;
    if (seen.has(key)) return;
    seen.add(key);
    positions.push({ title: title, company: comp, isCurrent: isCurrent });
  }

  // Positions can live at several depths depending on API version.
  const queue = [data];
  while (queue.length) {
    const node = queue.shift();
    if (Array.isArray(node)) { queue.push(...node); continue; }
    if (!node || typeof node !== 'object') continue;
    if (node.title || node.companyName || node.dateRange) consider(node);
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (v && typeof v === 'object') queue.push(v);
    }
  }

  return classifyPositions(positions);
}

// Shared classification: pick the current (or first) position and decide
// employed vs student. Used by both the JSON path and the RSC path.
function classifyPositions(positions) {
  const current = positions.find(p => p.isCurrent) || positions[0] || null;
  const titleLower = ((current && current.title) || '').toLowerCase();
  const compLower = ((current && current.company) || '').toLowerCase();
  const isStudentOrIntern = /\b(student|intern(?:ship)?|trainee|volunteer|learner|fellow)\b/i.test(titleLower) ||
                            /\b(university|college|institute|school|academy)\b/i.test(compLower);

  return {
    isEmployed: !!current && !isStudentOrIntern,
    isStudentOrIntern: isStudentOrIntern,
    verifiedTitle: (current && current.title) || '',
    verifiedCompany: (current && current.company) || ''
  };
}

// Extract positions from LinkedIn's RSC (React Server Components) flight stream,
// the format the profileCardsExperienceOnly endpoint actually returns. Each
// experience card is its own row: title in a <p>, company as "<Name> · <Type>"
// in the next <p>, date inside a $L13 sibling. We only trust roots holding
// exactly ONE title/company pair, so the big tree row (which stacks every card)
// and layout rows get skipped instead of mis-pairing fields across jobs.
function extractRscPositions(text) {
  const positions = [];
  const seen = new Set();
  const DATE_RE = /\b[A-Z][a-z]{2} \d{4}\s*-\s*(Present|[A-Z][a-z]{2} \d{4})/;
  const TYPE_RE = /^(.+?)\s*·\s*(Full-time|Part-time|Contract|Freelance|Self-employed|Internship|Apprenticeship|Seasonal|Temporary|Volunteer|Military service|Entrepreneur|Board member|Owner|Campus)/;

  const isP = n => Array.isArray(n) && n[0] === '$' && n[1] === 'p';
  function textOf(node) {
    const ch = node && node[3] && node[3].children;
    if (typeof ch === 'string') return ch;
    if (!Array.isArray(ch)) return '';
    const acc = [];
    (function collect(a) {
      for (const x of a) {
        if (typeof x === 'string') acc.push(x);
        else if (Array.isArray(x)) collect(x);
      }
    })(ch);
    return acc.join('');
  }

  function inspect(root) {
    let pair = null, pairs = 0, dateStr = '';
    (function walk(n) {
      if (Array.isArray(n)) {
        for (let i = 0; i < n.length - 1; i++) {
          if (isP(n[i]) && isP(n[i + 1])) {
            const title = textOf(n[i]).trim();
            const comp = textOf(n[i + 1]).trim();
            const m = comp.match(TYPE_RE);
            if (title && m && m[1].trim()) {
              pairs++;
              if (!pair) pair = { title: title, company: m[1].trim() };
            }
          }
        }
        for (const x of n) walk(x);
      } else if (n && typeof n === 'object') {
        for (const k of Object.keys(n)) walk(n[k]);
      }
    })(root);
    (function findDate(n) {
      if (dateStr) return;
      if (typeof n === 'string') { const m = n.match(DATE_RE); if (m) dateStr = m[0]; return; }
      if (Array.isArray(n)) { for (const x of n) { findDate(x); if (dateStr) return; } }
      else if (n && typeof n === 'object') { for (const k of Object.keys(n)) { findDate(n[k]); if (dateStr) return; } }
    })(root);
    return { pair: pair, pairs: pairs, dateStr: dateStr };
  }

  for (const root of extractJsonFromStream(text)) {
    const info = inspect(root);
    if (info.pairs !== 1 || !info.pair) continue;
    const key = info.pair.title + '|' + info.pair.company;
    if (seen.has(key)) continue;
    seen.add(key);
    positions.push({
      title: info.pair.title,
      company: info.pair.company,
      isCurrent: /\bPresent\b/.test(info.dateStr)
    });
  }
  return positions;
}

// Fallback when the position API is unreachable. Captures the fetched HTML for
// debugging, detects blocked/login pages, then runs the HTML parser.
function fallbackHtmlCheck(url, sendResponse, apiError) {
  fetch(url, { cache: 'no-store', credentials: 'include' })
    .then(res => {
      if (res.status === 429 || res.status === 999) throw new Error('CIRCUIT_BREAKER_TRIGGERED: HTTP ' + res.status);
      if (res.url && res.url.includes('/checkpoint/')) throw new Error('CIRCUIT_BREAKER_TRIGGERED: Checkpoint challenge detected');
      if (!res.ok) throw new Error('HTTP error ' + res.status);
      return res.text().then(html => ({ html: html, finalUrl: res.url || url }));
    })
    .then(({ html, finalUrl }) => {
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const pageTitle = (titleMatch ? titleMatch[1] : '').trim();
      const blocked =
        /authwall/i.test(finalUrl) ||
        /log\s*in\s*or\s*sign\s*up|linkedin\s*login|join\s*linkedin|sign\s*up\s*\|\s*linkedin|authwall/i.test(pageTitle) ||
        (!html.includes('og:title') && !html.includes('voyager') && !html.includes('application/ld+json'));
      if (blocked) throw new Error('WRONG_PAGE: LinkedIn served a login/blocked page, not the profile');

      const result = parseProfileEmployment(html);
      sendResponse({ ok: true, result, source: 'html-fallback', apiError: apiError || '' });
    })
    .catch(err => {
      const msgText = (err.message || '');
      const isCb = msgText.includes('CIRCUIT_BREAKER_TRIGGERED');
      const isWrongPage = msgText.includes('WRONG_PAGE');
      sendResponse({ ok: false, isCircuitBreaker: isCb, isWrongPage: isWrongPage, error: msgText, apiError: apiError || '' });
    });
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  const relay = (url, opts) => {
    fetch(url, opts)
      .then(res => res.json()
        .catch(() => ({}))
        .then(body => {
          // Surface the server's own message ("Nothing to sync: ...") instead
          // of a bare "HTTP 400", which tells the user nothing.
          if (!res.ok) throw new Error((body && body.error) || 'HTTP ' + res.status);
          return body;
        }))
      .then(data => sendResponse({ ok: true, data }))
      .catch(err => sendResponse({ ok: false, error: err.message }));
    return true;
  };

  // 1. Fetch CRM state from localhost:3001
  if (msg.type === 'FETCH_STATE') {
    return relay('http://localhost:3001/api/state', { cache: 'no-store' });
  }

  // 2. Import contacts to CRM
  if (msg.type === 'IMPORT_CONTACTS') {
    return relay('http://localhost:3001/api/contacts/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contacts: msg.contacts })
    });
  }

  // 3. Sync / Verify Single Contact Profile
  if (msg.type === 'SYNC_PROFILE') {
    return relay('http://localhost:3001/api/contacts/sync-profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(msg.payload)
    });
  }

  // 4. Stage 2: Deep Profile Employment Check
  if (msg.type === 'CHECK_PROFILE') {
    const url = msg.profileUrl;
    if (!url || !url.startsWith('https://www.linkedin.com/in/')) {
      sendResponse({ ok: false, error: 'Invalid profile URL' });
      return false;
    }

    // PRIMARY: LinkedIn lazy-loads the Experience section, so it is never in the
    // fetched HTML (scraping can never see it) and the old voyager REST paths
    // return 404. The section is actually loaded by an SDUI "component" POST that
    // answers with a React Server Components (RSC) stream, not clean JSON. This
    // mirrors the exact request the LinkedIn front-end itself sends.
    const slug = (url.match(/\/in\/([A-Za-z0-9\-_%]+)/) || [])[1] || '';
    const COMPONENT_ID = 'com.linkedin.sdui.generated.profile.dsl.impl.profileCardsExperienceOnly';
    const TRACK_ID = 'm7Kp2xQvR4oTd8WaYbNc0A==';
    const apiUrl = 'https://www.linkedin.com/flagship-web/rsc-action/actions/component' +
                   '?componentId=' + encodeURIComponent(COMPONENT_ID) +
                   '&sduiid=' + encodeURIComponent(COMPONENT_ID);

    const apiHeaders = {
      'accept': '*/*',
      'content-type': 'application/json',
      'x-li-rsc-stream': 'true',
      'x-li-application-version': '0.2.8097',
      'x-li-anchor-page-key': 'd_flagship3_profile_view_base',
      'x-li-page-instance': 'urn:li:page:d_flagship3_profile_view_base;' + TRACK_ID,
      'x-li-page-instance-tracking-id': TRACK_ID,
      'referer': url,
      'origin': 'https://www.linkedin.com'
    };
    if (msg.csrfToken) apiHeaders['csrf-token'] = msg.csrfToken;

    const requestBody = {
      componentId: COMPONENT_ID,
      clientArguments: {
        payload: { isSelfView: false, vanityName: slug },
        states: [],
        requestMetadata: { $type: 'proto.sdui.common.RequestMetadata' },
        screenId: 'com.linkedin.sdui.flagshipnav.profile.Profile',
        knownTemplateIds: []
      }
    };

    fetch(apiUrl, {
      method: 'POST',
      credentials: 'include',
      headers: apiHeaders,
      body: JSON.stringify(requestBody)
    })
      .then(r => r.text().then(txt => ({ status: r.status, ok: r.ok, url: r.url, txt: txt })))
      .then(({ status, ok, url: finalUrl, txt }) => {
        // Extract experience cards from the RSC stream once, so the tripwire
        // header below can report how many parsed (that count is the break signal).
        const positions = extractRscPositions(txt || '');

        // PERMANENT TRIPWIRE (not temp): every response is written to
        // parser-fixtures/last-fetched.html with a one-line header. When LinkedIn
        // re-shapes the front end the header's `positions=` drops to 0 and the file
        // holds the raw stream, so the parser can be fixed against real data in one
        // pass instead of guessing.
        try {
          fetch('http://localhost:3001/api/debug/save-html', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ html: '===RSC ' + apiUrl + ' -> HTTP ' + status + ' | positions=' + positions.length + '===\n' + (txt || '').slice(0, 30000) })
          }).catch(() => {});
        } catch (e) {}

        if (status === 429 || status === 999) throw new Error('CIRCUIT_BREAKER_TRIGGERED: HTTP ' + status);
        if (finalUrl && finalUrl.includes('/checkpoint/')) throw new Error('CIRCUIT_BREAKER_TRIGGERED: Checkpoint challenge detected');
        if (!ok) throw new Error('API_HTTP_' + status + ' :: ' + (txt || '').slice(0, 160));

        // Classify the cards that were already extracted.
        const parsed = classifyPositions(positions);
        sendResponse({ ok: true, result: parsed, source: 'api' });
      })
      .catch(apiErr => {
        const msgText = (apiErr.message || '');
        if (msgText.includes('CIRCUIT_BREAKER_TRIGGERED')) {
          sendResponse({ ok: false, isCircuitBreaker: true, error: msgText });
          return;
        }
        // API failed (auth, endpoint change, etc). Fall back to HTML parsing so
        // the check still works rather than hard-failing. Carry the API error
        // through so the real cause is visible instead of swallowed.
        fallbackHtmlCheck(url, sendResponse, msgText);
      });

    return true;
  }
});
