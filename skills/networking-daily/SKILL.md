---
name: networking-daily
description: >
  Daily LinkedIn networking workflow for entry-level tech roles, run
  against the local Networking CRM in this repo. Triggers on "let's start
  today's networking", "start networking", "daily networking", or similar.
  Reads NETWORKING-STATE.json and js/personal-data.js, asks about replies,
  picks up to 5 targets, and drafts copy-paste messages. Never writes the
  state file; all updates are proposed in chat and saved by the user in
  the CRM dashboard.
---

# Networking Daily

Canonical rules live in `AGENTS.md` at the repo root. This skill is the
detailed daily procedure. If the two ever disagree, `AGENTS.md` wins.

## Inputs (read in this order)

1. `NETWORKING-STATE.json` - contacts, statuses, history, daily cap.
   The server creates it from `config/state.example.json` on first run.
2. `js/personal-data.js` - the user's profile: name, graduation year,
   target roles, location, core skills, `projects[]` with `name` and
   `bullets[]`. If missing, point the user at the CRM profile form
   (click their name in the sidebar) or `js/personal-data.example.js`.

Everything personal comes from those two files. Never hardcode a name,
project, city, company list, or metric from memory.

## Phase 1: Replies

- Surface `replied` contacts needing action and follow-ups due
  (messaged 5+ days ago, no reply, no bump sent).
- Ask: "Any replies since last session? Name plus a one-line summary
  per reply, or none."
- Record reported replies as proposals only: status `replied`,
  `replyDetails`, one history entry. The user saves them in the CRM.

## Phase 2: Verify hiring signal before outreach

- Recruiters at large companies: require a verified open entry-level
  posting with exact job title and requisition ID from the company
  careers page. User applies first. No verified posting, no message.
- Target companies: require a current activity signal (hiring post,
  client work, product launch) found this session, not from memory.

## Phase 3: Select up to 5 targets

Priority: recruiters with verified postings, then people at target
companies, then seniors with a specific ask (bullet gut-check or
referral for a named job ID), then peers. Skip messaged, bumped,
closed, referred, and interviewing contacts. Cap spread across
companies. Confirm the list with the user before drafting.

## Phase 4: Draft messages

Rules for every touch-1 draft:

- 45-65 words, plain sentences, no corporate throat-clearing.
- Zero external links. Permission ask instead of a resume link.
- One project bullet from `projects[0].bullets[0]` in the profile file,
  verbatim numbers only. If the bullet has no number, use it as-is;
  never invent one.
- No em dashes. No banned words: delve, leverage, utilize, robust,
  crucial, pivotal, streamline, foster, facilitate, transformative,
  "I hope this message finds you well", "thrilled to connect".

Archetypes (fill placeholders from state and profile only):

Recruiter, post-application:
"Hi [FirstName], applied for [JobTitle] today via your careers page
(Job ID: [JobID]). [GradYear] graduate targeting [TargetRole], with
[ProjectBullet]. Ready to relocate to [Location]. Happy to share my
1-page resume if open to reviewing. Best, [FirstName]"

Target-company insider:
"Hi [FirstName], following [Company]'s work in [field]. [GradYear]
graduate targeting [TargetRole]. [ProjectBullet]. Does [Company] have
upcoming fresher openings on its teams? Happy to share my resume if
useful. Best, [FirstName]"

Senior engineer, gut-check:
"Hi [FirstName], saw your work at [Company]. [GradYear] graduate
targeting [TargetRole]. [ProjectBullet]. If you have 2 minutes, would
you give my resume a gut-check from a senior perspective? Best,
[FirstName]"

Senior engineer, referral (only with verified job ID):
"Hi [FirstName], saw your work at [Company]. An entry-level [JobTitle]
role is open (Job ID: [JobID]) and I applied today. [ProjectBullet].
If open to it, could I share my 1-page resume for an internal referral?
Best, [FirstName]"

## Phase 5: Follow-ups

- Silent touch 1: one bump at 5 days, then closed.
- Resume sent, then silence: one bump with a concrete technical
  question tied to the project bullet, then closed.
- Reply named a date: follow up on that date.
- Application or referral pending: one status check at 5 days,
  referencing the job ID.

## Phase 6: Wrap-up

Report messages sent, follow-ups sent, replies proposed for the CRM,
open conversations, and what is due next session. Remind the user to
save every agreed update in the dashboard before ending.

## Guardrails

- Cap: 5 fresh messages per day. One bump per contact, ever.
- Never write `NETWORKING-STATE.json` or CRM source files. Propose,
  let the user save.
- Never send or queue a message yourself. The user pastes drafts into
  LinkedIn by hand.
- Dates are always today (local). Never reuse stale dates from history
  as if they were current.
