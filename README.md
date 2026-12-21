# CampusFix

**Incident management for a campus: report, deduplicate, triage by risk, assign, resolve, confirm.** CampusFix blocks duplicate complaints, turns them into votes, and ranks every issue by an explainable risk score so the most urgent problem is fixed first.

![Tests](https://img.shields.io/badge/tests-48%20passing-brightgreen)
![Stack](https://img.shields.io/badge/stack-MERN-blue)
<!-- Uncomment after the GitHub Actions workflow is green:
![CI](https://github.com/Shravani348/campusfix/actions/workflows/ci.yml/badge.svg)
-->

![Risk score breakdown](docs/screenshots/01-risk-breakdown.png)
*An exposed-wire report scored 52 / 75. The safety override forces Critical priority, and the breakdown shows exactly why.*

**Demo video:** <!-- TODO: paste link -->  
**Jump to:** [See it work](#see-it-work) · [Problems I solved](#problems-i-solved) · [How it works](#how-the-main-logic-works) · [Setup](#setup) · [AI with Code0](#ai-development-with-code0) · [DEVLOG](DEVLOG.md)

## Why this project

Campus problems (a broken lift, a leaking pipe, sparking wiring) are reported over chat or on paper, so nobody knows what is already reported, who is fixing it, or what is most dangerous. That is the same problem DevOps teams solve with incident management, so CampusFix follows the same loop:

| Incident management | CampusFix |
|---|---|
| Alert deduplication | Duplicate detection with a similarity score |
| Many reporters, one incident | Voting on the existing ticket |
| Severity levels (SEV1 to SEV4) | Risk score and priority (Critical, High, Medium, Low) |
| Paging rule for urgent incidents | Safety override: dangerous keywords force Critical |
| On-call assignment | Admin assigns a technician |
| Resolve and verify | Technician resolves, reporter confirms |
| Audit trail | Activity log on every state change |

## Features

**Reporter (student or staff)**
- Register and log in (public registration always creates a `reporter`).
- Report an issue with building, room, asset type, issue type, category and visibility (community or restricted).
- Similar-issue check while reporting. A duplicate is blocked with a panel showing the matching ticket and a **Vote instead** button.
- Vote once on other people's community issues (voting on your own or restricted tickets is refused). The vote state survives a page refresh.
- Track tickets, view the risk breakdown, and confirm resolution to close a ticket.

**Technician**
- Sees only tickets assigned to them.
- Moves tickets Assigned, In Progress, Resolved, with confirmation dialogs.

**Admin**
- Dashboard with ticket counts, recent complaints and high-risk issues.
- All-complaints list with search and filters, sorted by highest risk by default.
- Assigns tickets to technicians and sees technician workload.
- Risk breakdown (safety, votes, age) and vote counts on every ticket.

## See it work

### 1. Duplicates are blocked and turned into votes
![Duplicate panel](docs/screenshots/02-duplicate-panel.png)
A new report in the same room is compared with open community tickets. Matches are shown with a similarity score (62% and 50% here). Building and room are normalised, so "Main building" still matches "Main Building". The user votes on the existing ticket instead of filing a second one.

### 2. The community votes, once each
![Community voting](docs/screenshots/03-community-voting.png)
One vote per person, enforced by a unique database index. Your own tickets are disabled, and the vote state survives a refresh.

### 3. Admin triage ranked by risk
![Admin dashboard](docs/screenshots/04-admin-dashboard.png)
Tickets are ranked by risk score, with votes and priority beside each one. Unassigned tickets are flagged.

### 4. Assignment and role-scoped work
![Assign technician](docs/screenshots/05-assign.png)
![Technician view](docs/screenshots/06-technician.png)
The admin assigns a technician and sees their workload. The technician sees only assigned tickets and can only move them Assigned → In Progress → Resolved. The reporter then confirms to close the ticket.

## Problems I solved

1. **Duplicates never fired in the live app.** I measured real similarity scores and found that reworded complaints scored 0.19 to 0.29 against a 0.35 threshold. I added asset type and issue type to the comparison, normalised building and room, and lowered the threshold to 0.25, with positive and negative tests.
2. **Old accounts stopped logging in.** After a password rotation the connection string lost its database name, so the app connected to `test` instead of `campusfix`. I found it with a read-only diagnostic script and added a startup log of the connected database name.
3. **A database credential was committed by mistake.** GitHub secret scanning detected it. I rotated the Atlas password, rewrote history with `git-filter-repo`, confirmed the alert shows Fixed, and scanned history for leftovers.
4. **A fresh clone could not install or test.** `package.json` did not declare its dependencies, and tests needed a `JWT_SECRET`. A clean-clone test caught both. I declared the dependencies and added a test-only fallback, so `npm test` passes with no `.env`.
5. **Atlas refused connections with a TLS error.** The cause was the IP allow-list, not the code. I diagnosed it from the error pattern (DNS and TCP fine, handshake dropped) and fixed it in Network Access.

## How the main logic works

### Risk score (explainable, not machine learning)

| Factor | Points | Rule |
|---|---|---|
| Safety | 0 to 40 | Keyword rules on title and description (critical 40, high 30, medium 20, low 10) |
| Votes | 0 to 25 | 2 points per vote, capped at 25 |
| Age | 0 to 10 | Rises with the time a ticket stays open, capped at 10 |

- Maximum score is **75**.
- Priority thresholds: **Critical 75+, High 50+, Medium 25+, Low below 25**.
- **Safety override:** critical keywords (for example fire, gas leak, trapped, sparks) force priority to Critical whatever the total.
- The breakdown is stored on each ticket, so admins can see why it ranked where it did.
- `location` and `recurrence` fields exist in the schema but are not used (see Future work).

### Duplicate detection (NLP and rules, not machine learning)

- Candidates are open, assigned or in-progress **community** tickets in the same building and room. Building and room are normalised, so `Room 204` matches `204` and case is ignored.
- Text from title, description, asset type and issue type is compared with **Jaccard word similarity**.
- A match needs similarity of at least `SIMILARITY_THRESHOLD = 0.25` (a named constant in `backend/services/duplicateDetection.js`).
- Limitation: Jaccard matches exact words only, so "leak" and "leaking" do not match. Stemming or TF-IDF would improve it.

### Ticket lifecycle

`open` → `assigned` → `in_progress` → `resolved` → `closed`

Each step is checked on the server. A ticket cannot jump from open to closed, only the assigned technician can update status, and only the original reporter can confirm resolution.

### Visibility rules

- Reporters see community tickets, plus their own restricted tickets.
- Technicians see only tickets assigned to them.
- Admins see everything.
- A ticket you are not allowed to see returns "not found", so ticket IDs cannot be probed.

### Error handling

A 404 handler and a global error handler in `backend/app.js` return JSON errors (`{ success: false, message }`). In production, server error details are hidden.

## Tech stack

- **Frontend:** React 19, Vite, React Router, Axios, Lucide icons, custom CSS
- **Backend:** Node.js, Express 5, Mongoose
- **Database:** MongoDB Atlas
- **Auth and security:** JWT, bcryptjs, Helmet, CORS, express-validator
- **Testing:** Jest, Supertest, MongoDB Memory Server
- **Tools:** Git and GitHub, VS Code, Code0 extension

## Architecture

```
React (Vite)  ──/api proxy──▶  Express REST API  ──▶  MongoDB Atlas
 pages, components,            routes → middleware →      Users, Tickets,
 AuthContext, api.js           controllers → services     Votes, ActivityLogs
```

```
backend/
  config/       database connection
  controllers/  auth, ticket, vote, admin, assignment, status, confirmation
  middleware/   authMiddleware, authorizeRoles, validateRequest
  models/       User, Ticket, Vote, ActivityLog
  routes/       authRoutes, ticketRoutes, voteRoutes, adminRoutes
  services/     duplicateDetection.js, riskScoring.js
  tests/        10 suites, 48 tests
frontend/src/
  pages/        Login, Register, reporter, technician and admin pages
  components/   VoteButton, RiskBreakdown, Toast, shared UI
  context/      AuthContext
  services/     api.js (Axios, adds the JWT)
```

### API endpoints

| Method | Endpoint | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | Public | Register (always a reporter) |
| POST | `/api/auth/login` | Public | Log in, returns a JWT |
| GET | `/api/auth/me` | Logged in | Current user |
| POST | `/api/tickets` | Reporter | Create a ticket (409 on duplicate) |
| POST | `/api/tickets/suggest` | Logged in | Check for similar tickets |
| GET | `/api/tickets` | Logged in | Role-filtered list, sorted by risk |
| GET | `/api/tickets/:id` | Logged in | Ticket detail, same visibility rules |
| PATCH | `/api/tickets/:id/assign` | Admin | Assign a technician |
| PATCH | `/api/tickets/:id/status` | Technician | Update status |
| PATCH | `/api/tickets/:id/confirm` | Reporter (owner) | Confirm resolution |
| POST | `/api/votes/:id/vote` | Logged in | Vote once on a community ticket |
| GET | `/api/admin/analytics` | Admin | Dashboard statistics |
| GET | `/api/admin/technicians` | Admin | Technician list |
| GET | `/api/health` | Public | Health check |

## Setup

**Prerequisites:** Node.js 22 or later and a MongoDB Atlas cluster (free tier is enough).

```bash
git clone https://github.com/Shravani348/campusfix.git
cd campusfix

# Backend
cd backend
npm install
cp .env.example .env        # then edit .env (PowerShell: Copy-Item .env.example .env)
```

Edit `backend/.env`:

- `MONGODB_URI`: your Atlas connection string. **Include `/campusfix` after the host**, otherwise MongoDB uses the default `test` database.
- `JWT_SECRET`: a long random string.
- In Atlas, add your IP under **Network Access**, or the connection fails with a TLS error.

```bash
# Create the admin and technician accounts (existing users are skipped)
node create-test-users.js

npm run dev                 # API on http://localhost:5000
```

The terminal should show `MongoDB connected successfully` and `Connected database: campusfix`.

```bash
# Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to port 5000)
```

## Demo accounts

<!-- TODO (tomorrow): confirm each login works, then fill this in -->

| Role | Email | Password |
|---|---|---|
| Admin | | |
| Technician | | |
| Reporter 1 | | |
| Reporter 2 | | |

**Suggested demo path:** as Reporter 1, report "Sparks from exposed switchboard" (it ranks Critical). As Reporter 2, report a near-identical water leak and see the duplicate panel, then vote instead. As Admin, assign a technician. As Technician, resolve. As Reporter 1, confirm.

## Testing

```bash
cd backend
npm test
```

**10 suites, 48 tests, all passing.** Tests use an in-memory MongoDB, so no Atlas connection or `.env` is needed (a fallback `JWT_SECRET` is set for tests only). Verified on a fresh clone from GitHub with no `.env`.

Covered: authentication, role-based visibility, assignment, status transitions and ownership checks, resolution confirmation, voting (one vote per user, `hasVoted`), duplicate detection (positive and negative cases), risk score boundaries (24/25, 49/50, 74/75), the critical override, and admin analytics.

The frontend passes ESLint and `npm run build`.

## AI development with Code0

Code0 was used for code review, security checks and diff review. The full log is in [DEVLOG.md](DEVLOG.md). Each entry records what I asked, what Code0 produced, what I verified myself, and the outcome.

1. **Codebase analysis:** architecture, modules, endpoints and gaps. Some of its claims were stale, and I checked them myself.
2. **Structured backend and security review:** a first shallow report, then a follow-up prompt with explicit checks (ownership, transitions, score boundaries). I rejected one wrong finding.
3. **Error-handler change:** I caught a wrong middleware order and a stray `next()` after a response, and Code0 corrected the diff. The final handlers are in `app.js`.
4. **Voting code review:** Code0 wrongly claimed the backend never returned `hasVoted`. I proved it wrong with the code and tests, and it corrected itself.
5. **Pagination, JWT expiry and `maxlength` diffs:** I reviewed several diffs and caught a dropped `.lean()` and a missing `reportedBy`. They were **not applied**, so they remain in Known limitations.

**My rule for AI-generated code:** I verify every claim against the code or a test before accepting it. Code0 was sometimes confidently wrong, and catching that is documented in the DEVLOG.

Other assistants (Antigravity and ChatGPT) were also used for parts of the build, such as the frontend, debugging and planning. Those are not counted as Code0 activities. I reviewed all generated code and can explain it.

## DevOps practices

- Git workflow with small commits.
- **Secrets management:** `.env` is ignored, and `.env.example` holds placeholders only. A leaked database URI was handled with a password rotation, a history rewrite, and a clean scan.
- 48 automated tests, verified on a clean clone with no `.env`.
- Environment-based configuration, a `/api/health` endpoint, request logging with Morgan, and a startup log showing the connected database name.
- A global error handler and a 404 handler that return JSON and hide server details in production.
- Operational problems diagnosed: a wrong-database connection and an Atlas TLS failure caused by the IP allow-list.

## Known limitations

- No pagination on `GET /api/tickets` (the list returns all visible tickets).
- JWT expiry is fixed at 1 day, and `description` length is limited by route validation (2000 characters) but not by the schema.
- Duplicate detection uses Jaccard word matching, so reworded text can be missed. It is NLP and rule-based, not machine learning.
- The maximum risk score is 75, and Critical priority mostly comes from the safety override.
- No rate limiting on login and register.
- No frontend automated tests (for example for `VoteButton`).
- No guest or parent reporting, and no QR codes.
- Not deployed.

## Future work

- QR codes per location that open the report form pre-filled, with guest and parent reporting by OTP.
- Naive Bayes category suggestion and TF-IDF with cosine similarity for duplicates.
- Pagination, rate limiting, env-driven JWT expiry and a schema-level `maxlength`.
- Location criticality and recurrence factors in the risk score.
- Notifications, SLA escalation up the staff hierarchy, and per-designation dashboards.
- GitHub Actions CI, Docker, and cloud deployment.
