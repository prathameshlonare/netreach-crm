# Setup Guide: Networking CRM in 10 Minutes

Follow these steps in order. Each step says what you should see before you
move on. Everything stays on your own computer.

You need:

- A computer (Windows, Mac, or Linux)
- Node.js 18 or newer (free at https://nodejs.org, choose the LTS button)
- Firefox (for the extension in this version)

## Step 1: Get the pack

Either download `networking-crm-v0.1.0.zip` from the GitHub Releases page
and unzip it anywhere (for example, your Documents folder), or clone the
repo with git and open the folder.

You should see files like `server.js`, `README.md`, this `SETUP.md`, and
folders named `js`, `extension`, `skills`, and `tests`.

## Step 2: Start the CRM

Windows easiest way: double-click `start.bat`. A black window opens saying
the CRM is at `http://localhost:3001`, and your browser opens the dashboard.
Keep that black window open while you use the CRM. Closing it stops the CRM.

Terminal way (any system):

```
node server.js
```

First run also prints a line about creating `NETWORKING-STATE.json`. That
file is your contact database. It starts empty.

If you see an error about the port already being in use, a CRM server is
already running. Open `http://localhost:3001` in your browser instead of
starting a second copy.

## Step 3: Fill your profile (2 minutes)

On the dashboard, the **Getting started** card has an **Add your details**
button. (Later you can reopen the same form by clicking your name at the
bottom of the left sidebar.)

Fill in:

- **Name**: your full name as you sign messages.
- **Graduation Year**: four digits, for example `2026`. Leave blank if it
  does not apply to you.
- **Target Roles**: what you are applying for. The first role listed is the
  one drafts mention, so put your main target first.
- **Core Skills**: comma-separated skills.
- **Projects**: one block per project. A project name, then bullet points.
  One bullet per achievement. Add a real number where you have one.
  Good: "Handled 200+ support requests per week with under 5% reopen rate."
  Weak: "Worked on support tickets." The first project in the list is the
  one drafts feature, so put your strongest project first.
- Email, phone, LinkedIn, GitHub, portfolio, resume file name: optional.
  These only appear in the Quick Assets copy list. They are never put in
  a first message automatically.

Click **Save Profile**. The page reloads. Your name and class year now show
at the bottom of the sidebar. Red messages under a field mean that field
needs fixing before saving works.

## Step 4: Install the browser extension (Firefox)

Two install methods. The signed `.xpi` method is permanent. The temporary
method needs no signing and works right away, but unloads on restart.

### Option A: Permanent install from the signed `.xpi` (recommended)

1. On the GitHub Releases page, download
   `networking-crm-extension-v0.1.0.xpi` (the signed build).
2. In Firefox, open the menu and choose **Add-ons and themes**.
3. Click the gear icon at the top of the add-ons tab and choose
   **Install Add-on From File**.
4. Select the downloaded `.xpi` and click Open, then confirm **Add**.
5. Open a LinkedIn tab. A small **CRM Intake** pill appears at the bottom
   corner. That means it worked, and it keeps working after restarts.
6. Click the extension toolbar icon. It should say the server is online.
   If it says offline, your `node server.js` window is not running.

Updating later: download the newer `.xpi` and repeat steps 3 to 4.
Firefox replaces the old version in place.

### Option B: Temporary install (debug load, no signing needed)

1. Open Firefox and go to `about:debugging`.
2. Click **This Firefox** on the left.
3. Click **Load Temporary Add-on**.
4. In the file picker, open the CRM folder, go into the `extension`
   folder, and select `manifest.json`. Click Open.
5. Open LinkedIn in a tab and confirm the pill appears.

Good to know: temporary add-ons unload when Firefox restarts. After a
restart, repeat these steps. That takes 30 seconds. Use this option for
testing, or while no signed `.xpi` asset is published yet.

### How the signed `.xpi` gets built (maintainers)

Firefox requires add-ons installed from file to carry an AMO signature.
An unsigned `.xpi` only installs in Firefox Developer Edition or Nightly
after setting `xpinstall.signatures.required` to `false` in `about:config`.

1. Build the unsigned package from this folder:
   `powershell -ExecutionPolicy Bypass -File .\scripts\pack-release.ps1`
   builds `networking-crm-extension-v0.1.0.xpi` next to the pack zips.
   The `.xpi` is a zip with `extension/manifest.json` at its root.
2. Sign it at https://addons.mozilla.org/developer (developer account):
   **Submit a New Add-on**, upload the `.xpi`, choose the
   **self-distribution** distribution option (unlisted, install from your
   own download link only). Automated signing returns a signed `.xpi`.
3. Replace or add the signed `.xpi` as a GitHub Release asset with the
   same file name. Users then install it with Option A above.

Do not commit the built `.xpi` to git. The `*.xpi` ignore rule keeps it
out of the repo. The signed file lives only on the Release page.

## Step 5: Add your first contacts

Pick any path:

- **One LinkedIn profile at a time (recommended):** open a person's
  profile, click the CRM pill, check the job title and company fields,
  fix anything wrong, click **Sync Profile to CRM**. They are now in
  your CRM.
- **Many at once:** open your LinkedIn connections page, scroll down to
  load the cards you want, click the pill, then import all targets or
  tick the people you want and import the selection.
- **By hand:** use **Add Contact** in the CRM. No LinkedIn tab needed.

After importing, open **Directory** and turn on the **Needs review**
filter once. Fix any blank role or company there. Guessed rows are normal
after a bulk import.

## Step 6: Connect your AI tool (daily networking)

Open the CRM folder in your AI tool, then type:

```
let's start today's networking
```

| Tool | What to open |
| --- | --- |
| OpenCode | This folder as the project. It reads `opencode.json` and `AGENTS.md`. |
| Claude Code | This folder. It reads `CLAUDE.md`, which points at `AGENTS.md`. |
| Codex | This folder. It reads `AGENTS.md` directly. |
| Antigravity | This folder. It reads `GEMINI.md`, which points at `AGENTS.md`. |
| Cursor or other | Open `AGENTS.md` in the chat context, or copy `skills/networking-daily/SKILL.md` into your skills folder. |

The agent asks who replied since your last session. Answer from your
LinkedIn inbox (names plus one line each, or "none"). It then proposes
today's targets and drafts. You paste each draft into LinkedIn yourself.
Nothing is ever sent automatically, and the agent never edits your CRM
data on its own. You save agreed updates in the dashboard.

## Your daily loop (2 minutes to start)

1. Server running, dashboard open.
2. AI tool: "let's start today's networking".
3. Report replies, approve targets, copy-paste drafts into LinkedIn.
4. Mark people as messaged in the CRM. Cap is 5 new messages a day.
5. One follow-up bump after 5 silent days, then that contact is done.

## Where your data lives

- `NETWORKING-STATE.json`: all your contacts and history. Private, local.
- `js/personal-data.js`: your profile. Created by the form in Step 3.
  The server keeps `js/personal-data.backup.js` from before each save.
- Both files are excluded from git. Back them up yourself before moving
  computers: copy the whole folder, or just those two files.

## If something goes wrong

| Problem | Fix |
| --- | --- |
| `node` is not recognized | Install Node.js LTS from https://nodejs.org, close and reopen the terminal, try again. |
| Port 3001 already in use | A CRM server is already running. Open http://localhost:3001 instead of starting another. |
| Extension popup says Offline | Start the server (`node server.js` or `start.bat`). Port must be 3001. |
| No CRM pill on LinkedIn | Reload the LinkedIn tab. Still missing: redo Step 4. |
| Import finds no contacts | Scroll the connections page first. Only loaded cards are read. |
| Profile values did not save | The form shows red errors. Fix the highlighted field and save again. |
| Getting started card is gone | It hides when dismissed or finished. Your name at the sidebar bottom always reopens the profile form. |

## Updating or removing

Stop the server (close its window or press Ctrl+C in its terminal).
To update, replace the folder with a newer pack, but copy your
`NETWORKING-STATE.json`, `js/personal-data.js`, and
`js/personal-data.backup.js` into the new folder first. To remove,
delete the folder. Nothing else on your computer is touched.
