# Networking CRM

A local LinkedIn networking CRM for job seekers, plus a browser extension
that feeds it contacts, plus an agent pack that runs your daily outreach
routine. Everything runs on your own machine. No account, no cloud, no
build step. Data never leaves your folder except the LinkedIn messages
you paste by hand.

## What you get

- **CRM dashboard** at `http://localhost:3001`: Dashboard, Pipeline
  (kanban), Flow, and Directory. Your contacts live in one JSON file,
  `NETWORKING-STATE.json`, on your disk.
- **Browser extension** (Firefox): a pill on every LinkedIn page. On a
  profile it syncs that person into the CRM. On the connections page it
  imports the cards loaded on screen.
- **Agent pack**: `AGENTS.md` plus a daily networking skill. Open this
  folder in your AI tool, say "let's start today's networking", and it
  asks who replied, picks up to 5 targets, and drafts messages in chat
  for you to paste.

## Setup (10 minutes)

New here? Follow the step-by-step guide in [SETUP.md](SETUP.md). It walks
through install, first profile fill, extension install, and the daily
loop with expected results at each step.

Easiest on Windows: download `networking-crm-v0.1.0.zip` from Releases,
unzip it anywhere, and double-click `start.bat`. Your browser opens the
dashboard. Keep that window open while you use the CRM.

You need Node.js 18 or newer and Firefox.

1. Clone this repo (or unzip the release pack) and open the folder.
2. Start the server:

   ```
   node server.js
   ```

   First run creates `NETWORKING-STATE.json` from the empty template.
3. Open `http://localhost:3001`. The **Getting started** card walks you
   through setup:
   - **Add your details**: name, graduation year, target roles, skills,
     and project bullet points. The form saves to
     `js/personal-data.js` on your disk. Draft templates read from it,
     so one edit updates every future draft.
   - **Add contacts** (next step below).
4. Install the extension in Firefox:
   - Open `about:debugging`, choose **This Firefox**,
     **Load Temporary Add-on**, and pick `extension/manifest.json`.
   - Keep `node server.js` running while you use the extension.
   - The extension popup shows server online/offline and today's
     employment-check quota.
   - Permanent install: temporary add-ons unload on Firefox restart.
     A signed build is a later step. Chrome is not supported yet; the
     manifest uses the Firefox background format.
5. Add your first contacts, any way you like:
   - **Profile pill (recommended):** open a LinkedIn profile, click the
     CRM pill, correct job title and company, hit Sync.
   - **Connections page:** scroll to load contact cards, click the
     pill, import targets or a hand-picked selection.
   - **Manual:** Add Contact in the CRM.

## Daily use

1. Open this folder in your AI tool (see table below) and say:
   **let's start today's networking**
2. The agent asks who replied since last session. Answer with names and
   one-line summaries, or "none".
3. It proposes today's 5 targets and copy-paste drafts (45-65 words, no
   links in the first message, permission ask at the end).
4. You paste each draft into LinkedIn yourself. Nothing is auto-sent.
5. Save the agreed status updates in the CRM. One follow-up bump after
   5 silent days, then the contact closes.

| Tool | How it reads the rules |
| --- | --- |
| OpenCode | Folder contains `opencode.json` pointing at `AGENTS.md`. Open the folder as the project. |
| Claude Code | `CLAUDE.md` shim points at `AGENTS.md`. |
| Codex | Reads `AGENTS.md` by convention. |
| Antigravity | `GEMINI.md` shim points at `AGENTS.md`. |
| Cursor / others | Open `AGENTS.md` in context, or copy `skills/networking-daily/SKILL.md` into your skills folder. |

The full daily procedure is in `skills/networking-daily/SKILL.md`.

## Privacy and your data

- `NETWORKING-STATE.json` (contacts) and `js/personal-data.js` (your
  profile) are gitignored. They are never committed. Back them up
  yourself; the server keeps one rolling backup of the state file.
- The extension talks only to `linkedin.com` and to
  `localhost:3001`. The server listens on `127.0.0.1` only.
- The debug endpoint that dumps LinkedIn page text to disk is off
  unless you start the server with `CRM_DEBUG=1`.

## LinkedIn warning

This is unofficial tooling. The extension reads LinkedIn pages in your
browser and, for the optional Employment Check, calls an internal
LinkedIn endpoint with a strict daily limit (10 checks) and delays.

- LinkedIn can change its pages at any time. Scraping and the
  Employment Check can break without notice.
- Excessive automated checks can limit your account. The limits in the
  extension exist to reduce that risk. Use the profile pill (manual
  sync) as your main path.
- Messages are never auto-sent. You paste every message yourself.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Extension popup says Offline | Start `node server.js` in this folder. Port must be 3001. |
| CRM pill missing on LinkedIn | Reload the LinkedIn tab. Still missing: reinstall with Load Temporary Add-on. |
| Profile form fields do not persist | You edited by hand and broke JS syntax. The CRM falls back to defaults. Fix the file, or re-save through the form. |
| Save Profile says server unreachable | The server process stopped. Restart `node server.js` and retry. |
| Port 3001 already in use | Another CRM server is running. Stop it, or edit `PORT` in `server.js`. |
| Imports find no cards | Scroll the connections page to load cards first. Only loaded cards are read. |

## Tests

```
node tests/run-all.js
```

Plain Node, no dependencies. One suite (`intake-test.js`) needs `jsdom`
and prints SKIP without it. That is expected. Install it only if you
want that suite: `npm install jsdom`.

## Project structure

```
SETUP.md                   step-by-step first-run guide
start.bat / start.ps1      Windows one-double-click server starter
pack-release.ps1           maintainer script that builds the release zips
server.js                  local server, port 3001, zero dependencies
index.html                 CRM page (React + Tailwind from vendor/, no build)
js/crm-*.js                dashboard, pipeline, flow, directory, drafts
js/personal-data.js        YOUR profile (gitignored, created by the form)
state.example.json         empty state template for first run
NETWORKING-STATE.json      YOUR contacts (gitignored)
extension/                 Firefox extension source
AGENTS.md                  canonical agent rules
CLAUDE.md / GEMINI.md      tool shims pointing at AGENTS.md
opencode.json              OpenCode instructions pointer
skills/networking-daily/   daily workflow skill (generic)
tests/                     regression suites
```

Third-party code in `vendor/`: React and ReactDOM (MIT), Tailwind CSS
Play build (MIT, license strings inside the bundle).

## Roadmap

Not in this version: Chrome extension build, signed Firefox build,
agent auto-writing CRM status (by design it proposes, you save),
cloud sync or accounts.
