# Development Log: Code0 Usage

Each entry records what I asked Code0, what it produced, what I checked myself, and the outcome. Entries 1 to 5 were done in Code0. Other tools (Antigravity, ChatGPT) were used separately and are not logged here.

---

## Entry 1: Understanding the codebase and finding gaps

- **Ask:** Inspect the repo and explain the architecture, backend modules, API endpoints, test setup, and what is still needed. No file changes.
- **Code0 produced:** An architecture summary, a module table, an endpoint list, 35/35 passing tests, and a gap list (frontend, `.env.example`, error handler, rate limiting, deployment).
- **What I verified myself:**
  - I ran `npm test` and got 10 suites and 35 tests passing, matching Code0.
  - Some of Code0's gaps were doubtful because several of its commands were blocked. I checked `.env.example` and `app.js` myself rather than trusting the report. The frontend gap was true at that time and became my next task.
- **What I changed:** Used the list to plan the work: error handler, pagination, then the frontend.
- **Outcome:** Confirmed the backend was complete and tested, and set priorities.

---

## Entry 2: Structured backend and security review

- **Ask:** A senior-engineer review of auth, authorization, tickets, voting, duplicate detection, risk scoring, assignment and status, with specific checks (privilege escalation, `passwordHash` exposure, ownership, transitions, score boundaries) and a safe way to check for committed secrets without reading `.env`.
- **Code0 produced:** First a shallow report, which skipped most of my checks and gave no line evidence. After a follow-up prompt, a detailed answer with file and line references.
- **What I verified myself:**
  - Confirmed `/register` forces the role to `reporter`.
  - Confirmed a technician can only update assigned tickets, and only the original reporter can confirm resolution.
  - Confirmed `Open → Closed` is blocked.
  - Confirmed votes are capped at 25 and age at 10, and that the boundary tests exist at 24/25, 49/50 and 74/75.
  - Confirmed `.env` is ignored and never committed.
  - **Code0 was wrong** to call "Ticket not found" for both 404 and 403 an information leak. Using the same message is intentional, so IDs cannot be probed. I did not change it.
- **What I changed:** Nothing from this entry directly. It produced the list of real gaps: error handler, pagination, JWT expiry from env, and schema `maxlength`.
- **Outcome:** Security checks passed and the backend was confirmed sound. Code0 was most useful once I asked explicit, specific questions.

---

## Entry 3: Error-handler diff

- **Ask:** Add a global error handler and a 404 handler to `app.js` without leaking stack traces in production.
- **Code0 produced:** Several diffs. The first had the error handler before the 404 handler and called `next()` after sending a 404 response.
- **What I verified myself:**
  - I read each diff before approving it. Express runs middleware in order, and calling `next()` after responding can cause "headers already sent" errors.
  - I asked for the 404 handler first, no `next()`, `err.status || 500`, and hiding messages only for 5xx errors in production.
  - The later diff added `if (res.headersSent) return next(err);`, which I confirmed is the standard safeguard.
- **What I changed:** Rejected the first version and required the corrected structure.
- **Outcome:** The 404 and global error handlers are present in `app.js`, confirmed by a file search (`Select-String` for `err, req, res, next` and `Not found`) and by opening an unknown route.

---

## Entry 4: Review of the voting code

- **Ask:** A read-only review of `VoteButton.jsx` and the `hasVoted` logic in `getTickets` and `getTicketById`, listing bugs, race conditions and missing tests.
- **Code0 produced:** 11 findings. Several claimed the backend never returned `hasVoted` and that no test covered it.
- **What I verified myself:**
  - Those claims were false. I found `hasVoted` in both endpoints (a `Vote.find` with `$in` for the list and `Vote.exists` for the detail), and two tests in `voting.test.js` that assert it. `npm test` passed 48/48.
  - Code0 had reused stale context and had not re-read the files.
  - Valid findings: no frontend tests for `VoteButton`, and a harmless extra click after a 403.
- **What I changed:** Asked Code0 to re-read the files. It corrected findings 1, 7, 8 and 11, and it confirmed that pagination does not exist. I listed missing frontend tests under Known Limitations.
- **Outcome:** Voting confirmed working end to end. This showed me to check AI claims against the code and the tests.

---

## Entry 5: Pagination, JWT expiry and `maxlength` diffs

- **Ask:** Add `limit` and `page` to `GET /api/tickets`, read JWT expiry from `JWT_EXPIRES_IN`, add `maxlength: 2000` to the ticket description, with tests.
- **Code0 produced:** Several diffs.
- **What I verified myself:**
  - The first test versions created tickets through the API, so duplicate detection would have rejected them. I asked for `Ticket.insertMany`.
  - I asked for the exact lifetime check `exp - iat toBe(7200)` instead of an approximate check, and for the limit cap test to assert exactly 100 tickets.
  - The latest `getTickets` diff **dropped `.lean()`**, which would break the `hasVoted` spread, and the cap test dropped `reportedBy`, which is required. I flagged both.
- **What I changed:** Nothing was applied. I stopped because untested edits to `getTickets` could break the working `hasVoted` flow, and I was out of free requests. I confirmed with a file search that none of the three changes is in the code.
- **Outcome:** Not applied. Pagination, env-driven JWT expiry and the schema limit are listed as Known Limitations.

---

## Summary

- Final test count: **48 tests, 10 suites, passing**, also verified on a clean clone from GitHub with no `.env`.
- Code0 worked best with narrow, read-only tasks and explicit checks. It was sometimes confidently wrong (stale context, an unsafe diff), so I verified its claims against the code and the tests.
