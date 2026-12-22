# Networking CRM: Agent Rules

This folder is a self-contained LinkedIn networking workspace: a local CRM
(`server.js` on port 3001), a browser extension (`extension/`), and this
agent pack. Everything runs on the user's machine. Nothing leaves it except
the LinkedIn messages the user pastes by hand.

## Server and data contract

- Start: `node server.js`, dashboard at `http://localhost:3001`.
- Single source of truth: `NETWORKING-STATE.json` in this folder. The server
  creates it from `config/state.example.json` on first run.
- Your profile (name, graduation year, target roles, skills, projects with
  bullet points) lives in `js/personal-data.js`. It is gitignored and local
  only. If it is missing, the user fills it through the CRM profile form
  (sidebar name opens it), or copies `js/personal-data.example.js`.
- Daily cap: 5 fresh outbound messages. Follow-up: one bump after 5 silent
  days, then the contact is closed.

## Write rule (CRM integrity)

- Never write `NETWORKING-STATE.json` or CRM source files on your own.
- Propose every update in chat (status, reply summary, follow-up note).
  The user confirms and saves in the CRM dashboard. The one exception is
  profile data, saved through the CRM profile form or by hand in
  `js/personal-data.js`, never by editing state.

## Daily session: "let's start today's networking"

Run these phases in order. Wait for the user at each gate.

### Phase 1: Replies first

1. Read `NETWORKING-STATE.json` and `js/personal-data.js` (or the example).
2. List contacts with status `replied` that still need action, and any
   follow-ups due (messaged 5+ days ago, no reply, no bump sent yet).
3. Ask exactly this: "Any replies since last session? Name plus a one-line
   summary per reply, or none." Do not guess replies. The user reads their
   LinkedIn inbox; you record what they report, as a proposal.

### Phase 2: Verify before outreach

- Enterprise recruiters: never message without a verified, currently open
  entry-level posting. Record the exact job title and requisition ID from
  the company careers page. The user applies there first; your message
  references that application.
- Target companies: confirm the company is active in the user's field
  (recent posts, hiring announcements, client work) before selecting anyone
  there.

### Phase 3: Pick today's targets (max 5)

Priority order:

1. Recruiters / talent roles at companies with a verified open posting
2. Decision makers and engineers at the user's target companies
3. Senior engineers, only with a specific ask: a 2-minute gut-check of one
   project bullet, or a referral for a specific verified job ID
4. Peers, only if slots remain

Skip anyone already messaged, bumped, closed, referred, or interviewing.
Do not send all 5 to one company. Present the list for confirmation.

### Phase 4: Drafts

One draft per approved target, in chat, copy-paste ready:

- 45-65 words for touch 1. Short sentences. Mobile-first.
- Zero external links in touch 1. No resume link, no portfolio link.
  End with a permission ask instead: "Happy to share my 1-page resume
  if useful."
- One concrete project bullet from `projects[0]` in the profile file,
  with a real number. Never invent metrics, dates, or openings.
- No em dashes. Use commas, colons, or periods.
- Banned words and openers: delve, leverage, utilize, robust, crucial,
  pivotal, streamline, foster, facilitate, "I hope this message finds
  you well", "In today's fast-paced world", "thrilled to connect".
- Never ask a senior engineer broadly whether their company hires
  freshers. Ask the specific thing from Phase 3.

Output format per target:

```text
Name @ Company (Tier, Role)
<draft in a code block>

CRM note: status messaged, template [template-id], follow-up in 5 days
```

### Phase 5: Follow-ups

- No reply to touch 1: one bump at 5 days, then closed. No second bump.
- Resume sent, then silence: one short bump with a concrete technical
  question, then closed.
- If a reply named a date ("ping me Tuesday"), follow up on that date.
- If a referral or application is pending, check its status at 5 days
  and reference the job ID once.

### Phase 6: Wrap-up

Summarize: messages sent today, follow-ups sent, replies recorded
(proposed), open conversations needing action, follow-ups due next
session. Remind the user to save all agreed updates in the CRM.

## Templates

The CRM has seven built-in templates (ids: `job_inquiry_hr`,
`job_inquiry_devops`, `resume_review_senior`, `resume_review_hr`,
`fresher_inquiry_review`, `followup_bump`, `thank_you`). They read the
profile file dynamically. Your chat drafts follow the same rules as
Phase 4 and should match them in length and tone. When the user reports
sending a draft, name the template id in the CRM note so CRM history
stays readable.
