<div align="center">

# NetReach CRM

**Local LinkedIn networking CRM (Node.js server, one JSON file) with a Firefox extension for contact capture and an AI agent skill for daily outreach drafts.**

[![License: MIT](https://img.shields.io/badge/License-MIT-64748b?style=flat-square)](LICENSE)
[![Release](https://img.shields.io/github/v/release/prathameshlonare/netreach-crm?style=flat-square&color=22c55e)](https://github.com/prathameshlonare/netreach-crm/releases)

<p>
  <a href="#what-it-does">What It Does</a> ·
  <a href="#quick-start">Quick Start</a> ·
  <a href="#daily-loop">Daily Loop</a> ·
  <a href="#architecture-and-reference">Architecture and Reference</a>
</p>

</div>

Job seekers lose track of who they messaged, who replied, and who is due a follow-up inside the LinkedIn inbox. NetReach CRM keeps that pipeline in one local dashboard, captures contacts from LinkedIn pages with a browser pill, and drafts each day's messages in your AI tool from your own profile file. It runs at $0 on your machine: no account, no cloud database, and no build step. You paste every message into LinkedIn yourself.

## Architecture

```mermaid
flowchart LR
  LI["LinkedIn page"] --> EXT["Extension pill"]
  EXT --> SRV["Local server<br/>localhost:3001"]
  SRV --> STATE[("NETWORKING-STATE.json")]
  STATE --> UI["CRM dashboard"]
  AGENT["AI agent in this folder"] -->|reads| STATE
  AGENT -->|reads| PROF[("js/personal-data.js")]
  AGENT --> DRAFT["Drafts in chat"]
  DRAFT -->|user pastes by hand| LI
  UI -->|user saves status| STATE
```

## What It Does

| Layer | How | Why It Matters |
|---|---|---|
| **CRM dashboard** | `server.js` serves static React pages on port 3001. Views: Dashboard, Pipeline kanban, Flow, Directory. The Dashboard leads with today's date, the due queue, and a weekend or Maharashtra-holiday note when the day is a rest day. | Status, history, tier, and follow-up date for every contact sit in one file you own. |
| **Extension intake** | A pill on every LinkedIn page. Profile pages sync one person. The connections page imports loaded cards. Quick Add covers manual entry. | Names and URLs land in the CRM without retyping. You confirm role and company before sync. |
| **Profile form and templates** | The form saves `js/personal-data.js`. Seven built-in templates insert your first project's bullet points and graduation year at render time. | Edit a project bullet once and every future draft uses the new text. No code edit needed. |
| **Agent daily pack** | `AGENTS.md` and `skills/networking-daily/SKILL.md` read state and profile, ask about replies, then draft up to 5 messages a day. | The routine runs in OpenCode, Claude Code, Codex, or Antigravity without a custom setup per tool. |
| **Guardrails** | Headline and role regex set tier 1 to 3. `needsReview` flags missing role or company. Trust is `guessed`, `confirmed`, or `checked`. One bump after 5 silent days, then closed. Static serving refuses hidden dot-paths, state files, and backups. | Guessed data stays visible for review instead of passing as fact. Follow-up stops by rule. |

`intake-test.js` prints SKIP when the test-only `jsdom` devDependency is not installed (run `npm install` first).

## Quick Start

Prerequisites: Node.js 18 or newer, Firefox.

**Option A: download the pack (fastest).** Download `networking-crm-v0.1.0.zip` from [Releases](https://github.com/prathameshlonare/netreach-crm/releases), unzip it, and on Windows double-click `start.bat`. The terminal way works on every system:

```bash
node server.js
```

**Option B: clone the repo.**

```bash
git clone https://github.com/prathameshlonare/netreach-crm.git
cd netreach-crm
node server.js
```

First run creates `NETWORKING-STATE.json` from `config/state.example.json`. Open `http://localhost:3001` and follow the **Getting started** card:

1. **Add your details.** The form asks for name, graduation year, target roles, skills, and project bullet points. Save writes `js/personal-data.js`. The sidebar name reopens the form later.
2. **Install the extension.** Permanent option: download the signed `networking-crm-extension-v0.1.0.xpi` from Releases, then in Firefox open **Add-ons and themes**, click the gear icon, and choose **Install Add-on From File**. It survives restarts. Quick-test option: `about:debugging` > **This Firefox** > **Load Temporary Add-on** > `extension/manifest.json` (unloads on restart). Reload a LinkedIn tab and confirm the **CRM Intake** pill appears. Maintainer build and AMO signing steps: [docs/SETUP.md](docs/SETUP.md).
3. **Add contacts.** Recommended: sync from a profile page with the pill. Also supported: connections-page import after scrolling to load cards, or Add Contact in the CRM.

Verify the install:

```bash
node tests/run-all.js
```

Stop the server with Ctrl+C in its terminal, or close the `start.bat` window. Full plain-words walkthrough: [SETUP.md](docs/SETUP.md).

> [!WARNING]
> Unofficial LinkedIn tooling carries account risk. The extension reads LinkedIn pages in your browser. The optional Employment Check calls an internal LinkedIn endpoint at most 10 times a day with delays, and LinkedIn can change its pages or limit accounts without notice. Messages are never auto-sent. You paste each one yourself.

## Daily Loop

| Step | You do | Agent and CRM do |
|---|---|---|
| 1 | Start the server, open the dashboard. | Follow-ups due and replied contacts are ready to review. |
| 2 | Say "let's start today's networking" in your AI tool, then report replies from your inbox. | The agent reads state and profile, then asks for replies. It never guesses them. |
| 3 | Approve today's target list (max 5). | The agent drafts each message at 45-65 words, zero links in touch 1, permission ask at the end. |
| 4 | Paste each draft into LinkedIn. | Nothing sends itself. |
| 5 | Save agreed status updates in the CRM. | History, tiers, and the next follow-up date stay consistent for tomorrow. |

| AI tool | Entry point in this folder |
| --- | --- |
| OpenCode | `opencode.json` loads `AGENTS.md`. Open this folder as the project. |
| Claude Code | `CLAUDE.md` points at `AGENTS.md`. |
| Codex | Reads `AGENTS.md` directly. |
| Antigravity | `GEMINI.md` points at `AGENTS.md`. |
| Cursor or other | Open `AGENTS.md` in context, or copy `skills/networking-daily/SKILL.md` into your skills folder. |

Agent rules, templates, and the propose-only write rule are defined in [AGENTS.md](AGENTS.md). The CRM never lets the agent write state on its own. You confirm, then save in the dashboard.

## Architecture and Reference

<details>
<summary><b>Local API endpoints (server.js, port 3001)</b></summary>

| Method and path | Caller | Behavior |
| --- | --- | --- |
| `GET /api/state` | CRM dashboard, extension popup | Returns `NETWORKING-STATE.json` with no-cache headers. |
| `PUT /api/state` | CRM dashboard | Saves contacts and targets with the loaded state revision. A stale revision gets 409 so an old tab cannot overwrite a newer save. Server recomputes stats and daily log, keeps same-day imports a stale tab might miss, writes a rolling backup first, and replaces the state file atomically. |
| `POST /api/contacts/import` | Extension connections import | Validates names, dedupes by URL and name, strips legal suffixes, infers tier, sets trust and needs-review flags. |
| `POST /api/contacts/sync-profile` | Extension profile pill | Updates or creates one contact from typed role and company. Refuses empty submissions. |
| `POST /api/profile` | CRM profile form | Validates the profile, preserves contacts and targets in `personal-data.js`, writes a backup first, then renames a temp file into place. |
| `POST /api/debug/save-html` | Extension tripwire, parser debugging | Writes raw response text to `parser-fixtures/last-fetched.html`. Returns 404 unless the server starts with `CRM_DEBUG=1`. |

</details>

<details>
<summary><b>Configuration and data files</b></summary>

| Variable or file | Default | Required | Purpose |
| --- | --- | --- | --- |
| `CRM_DEBUG` (env) | unset | No | Set to `1` to enable the debug HTML endpoint. Leave unset in normal use. |
| `HOLIDAY_FEED_URL` in `js/crm-data.js` | empty | No | Optional JSON holiday feed shaped `{holidays: [{date: "YYYY-MM-DD", name: "..."}]}`. When set, the app fetches it once per session and caches entries in localStorage. Empty means bundled 2026 to 2028 Maharashtra data only, with no network call. |
| Port | `3001` in `server.js` | Yes | Fixed for server, extension manifest, popup, and background relay. Change every occurrence together or change none. |
| `NETWORKING-STATE.json` | Created from `config/state.example.json` | No | Your contacts, stats, and daily log. Gitignored. This is your backup responsibility. |
| `js/personal-data.js` | Created by the profile form | No | Your profile and project bullets. Gitignored. The example file documents the shape for hand editing. |
| `config/state.example.json` | Cap 5, follow-up 5 days, empty contacts | No | First-run template for state. Edit after first run by hand only if you stop the server first. |

Daily limits are rules, not settings: 5 fresh messages a day, 1 follow-up bump after 5 silent days, 10 employment checks a day in the extension.

</details>

<details>
<summary><b>Design decisions, tradeoffs, and limitations</b></summary>

| Decision | Chose | Rejected | Why |
|---|---|---|---|
| **State storage** | One JSON file on localhost | Cloud database or accounts | A clone runs with zero setup and the user owns the file outright. |
| **Message sending** | Manual paste by the user | Auto-send from the extension | Auto-send risks account limits and sends drafts before a human reads them. |
| **Agent writes** | Agent proposes, user saves in CRM | Agent writes state directly | State stays consistent with what the user actually sent and confirmed. |
| **Profile editing** | CRM form that regenerates `personal-data.js` with contacts preserved | Hand-edit only | Non-coders can set up without touching JS syntax. A broken file refuses the save instead of losing contacts. |
| **Browser target** | Firefox first | Chrome at launch | The extension uses Firefox background scripts today. Chrome needs a service-worker port, tracked as future work. |
| **Frontend stack** | React and Tailwind files in `vendor/`, no build | Bundler project | A fresh clone runs from `node server.js` with no install step. |
| **Holiday calendar** | Bundled Maharashtra holidays for 2026 to 2028, plus an optional JSON feed cached in localStorage | Live holiday API on every load | The day note works offline. Bundled dates cover three years, and a configured feed corrects Islamic festival dates once they are gazetted. |
| **Shell freshness** | Network-first for app JS and CSS, stale-while-revalidate for fonts and vendor files | Cache-first shell | A code edit appears on the next load instead of one load late. The service worker still serves the last cached shell when the server is unreachable. |

**Non-goals:** auto-sending messages, multi-user sync, cloud hosting, and LinkedIn API access. None of these are planned for the current version line.

**Known limitations:**

- Chrome is not supported yet. The manifest uses the Firefox background format.
- Temporary debug loads unload on Firefox restart. Permanent installs use the AMO-signed `.xpi` from Releases. Unsigned packages install only in Firefox Developer Edition or Nightly with signature checks turned off.
- Connections import reads only cards already loaded on screen. Scroll first.
- Tier classification is regex over headlines and roles, tuned for entry-level Cloud and DevOps job seekers. `needsReview` exists because headline guesses are often wrong.
- The Employment Check depends on an internal LinkedIn RSC endpoint. Format changes break it without notice. The profile pill path does not depend on it.
- `intake-test.js` needs `jsdom` (test-only devDependency) and prints SKIP without it. The other sixteen suites need no dependencies. All 17 suites pass on the current tree: 508 assertions by `node tests/run-all.js`.
- Holiday dates are bundled for 2026 to 2028. Islamic festival dates in 2028 are estimates until gazetted, and will not refresh unless `HOLIDAY_FEED_URL` points at a JSON feed. Weekend notes need no data and stay correct in any year.

</details>

<details>
<summary><b>Repository structure</b></summary>

```text
netreach-crm/
├── server.js                 # Local server on port 3001, zero dependencies
├── index.html                # CRM page shell, no build step
├── start.bat                 # Windows double-click starter (calls scripts/start.ps1)
├── README.md / LICENSE       # Project page and MIT license
├── AGENTS.md                 # Canonical agent rules for this folder
├── CLAUDE.md / GEMINI.md     # Tool shims pointing at AGENTS.md
├── opencode.json             # OpenCode instruction pointer
├── css/                      # theme.css tokens and crm.css component styles
├── js/
│   ├── crm-data.js           # Profile helpers, seven templates, Maharashtra holiday calendar
│   ├── crm-app.js            # App shell, sidebar, keyboard shortcuts
│   ├── crm-views.js          # Dashboard, Pipeline, Directory views
│   ├── crm-flow.js           # Flow (Sankey) view
│   ├── crm-modals.js         # Draft composer, dossier, profile form
│   ├── crm-icons.js          # Icons, storage, disk sync
│   └── personal-data.example.js  # Profile shape for hand editing
├── config/
│   └── state.example.json    # Empty first-run state template
├── docs/
│   └── SETUP.md              # Step-by-step first-run guide
├── extension/                # Firefox extension: pill, intake modal, popup
├── scripts/
│   ├── start.ps1             # Server starter used by start.bat
│   ├── pack-release.ps1      # Maintainer script that builds both release zips
│   └── init-state.js         # Manual state seed rebuild (the server auto-creates state)
├── skills/networking-daily/  # Generic daily workflow skill for AI tools
├── tests/                    # Plain-Node regression suites
└── vendor/                   # React, ReactDOM, Tailwind Play build (offline)
```

</details>

<details>
<summary><b>Troubleshooting</b></summary>

| Symptom | Fix |
| --- | --- |
| Extension popup says Offline | Start `node server.js` in this folder. Port must be 3001. |
| CRM pill missing on LinkedIn | Reload the LinkedIn tab. Still missing: reinstall the signed `.xpi` via Install Add-on From File, or Load Temporary Add-on for a quick test. |
| Port 3001 already in use | A CRM server is already running. Open `http://localhost:3001`, or stop the other process. |
| Profile values did not persist | A hand edit broke JS syntax and the CRM fell back to defaults. Fix the file, or re-save through the form. The form refuses to overwrite a file it cannot parse. |
| Import finds no cards | Scroll the connections page to load cards first. |
| Getting started card is gone | It hides when finished or dismissed. Click your sidebar name anytime to reopen the profile form. |

Third-party code in `vendor/`: React and ReactDOM (MIT), Tailwind CSS Play build (MIT, license strings inside the bundle).

</details>

---

**Author:** Prathamesh Lonare ([GitHub](https://github.com/prathameshlonare)) · **License:** [MIT](LICENSE)
