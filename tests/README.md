# Tests

Regression suite for the networking-crm extension, server and CRM. Written
because the fixes it covers were previously re-checked by hand after every
edit, which does not scale past one edit.

```
node tests/run-all.js      # everything
node tests/classify-test.js    # just one
```

Plain Node, no build step, no test framework. Every suite prints `PASS` /
`FAIL` per assertion and exits non-zero on any failure, so `run-all.js` can
tell green from red without parsing output.

## What each suite covers

| Suite | Covers |
|---|---|
| `classify-test.js` | The intake classification table (hr/senior/peer/ambiguous/aspiring, tier, target flag), the company sanitizer, and a drift check that `content.js sanitizeCompany()` and `server.js cleanCompany()` produce identical output. |
| `detect-test.js` | `detectProfileIdentity()`: title parsing, the `og:description` fallback, rejection of bios and multi-line metas, and the honest "Nothing detected" prefill. |
| `boundary-test.js` | `/api/contacts/import` and `/api/contacts/sync-profile`: name validation, legal-suffix stripping, tier clamping, the `needsReview` rule, and the `checked` / `confirmed` / `guessed` trust rules. |
| `profile-test.js` | `POST /api/profile`: creates `personal-data.js` from nothing, preserves contacts/targets across a save, refuses to overwrite a file that fails to parse, and enforces validation caps. |
| `views-test.js` | `isReviewNeeded()` against synthetic contacts, plus renders of `ContactsDirectoryView`, `PipelineBoardView`, and `DashboardView` (onboarding card and empty states) confirming the "Needs review (N)" control exists. |
| `modal-test.js` | The three send-time guards in the composer: role-not-verified, the lost company name, and the clickable verify badge. |
| `intake-test.js` | The intake modal in a real DOM: tier selector precedence, per-row selection, and the two-step staged import. |

## Rules the suite is built around

- **The project state file is never read or written.** `boundary-test.js` and
  `profile-test.js` copy `server.js` into a temp directory and point it at a
  throwaway state file. `views-test.js`, `modal-test.js`, and `flow-test.js`
  use synthetic contacts in-process. A fresh clone with no state file and no
  `personal-data.js` runs the whole suite.
- **Suspicious results get a fidelity gate.** The A/B of the old and new
  company sanitizers reproduced five behaviours measured against the original
  file before it was edited, and aborted when the reconstruction was wrong. A
  wrong harness produced a plausible-looking number, which is the failure mode
  this suite exists to prevent.

## jsdom

`intake-test.js` needs `jsdom` to run the intake modal in a real DOM. Without
it, that suite prints `SKIP` and exits 0, and `run-all.js` says so in the
summary rather than passing silently. Install it only if you want that suite:

```
npm install jsdom
```

No `package.json` is checked in on purpose, so nothing else in the project
starts depending on node_modules.
