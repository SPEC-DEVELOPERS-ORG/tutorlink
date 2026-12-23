# TutorLink — Git Workflow & Collaboration Standard

**Project:** TutorLink — A Home-Based Tutoring Connection Platform  
**Team:** JDEVELOPER Team (SPEC Club — Development Division, Jimma University)  
**Repository:** [Repository URL]  
**Version:** 1.2  
**Last updated:** 2026-12-03

---

## 1. Purpose

This document defines how the five-person TutorLink team uses Git and GitHub to build the mobile application, the administrator dashboard, and the shared backend as **one coherent product**.

Goals:

- Keep `main` releasable and `staging` always integrable.
- Trace every change to a task ID (Section 2).
- Prevent two people from silently overwriting the same module, schema, or API contract.
- Route each pull request (PR) to the teammate who owns the affected area.
- Protect sensitive data (phone numbers, service addresses, documents, secrets) from ever reaching the repository.
- Make rollback of a backend deploy, dashboard deploy, or Expo build possible.

This document is **self-contained**. Everything needed to follow the workflow is defined here: the team, task IDs, milestones, review rules, and environment variables. Detailed technical designs, such as the database model and API specification, live in the repository's `docs/` folder.

### Project at a glance

TutorLink connects parents and guardians in Jimma city with local tutors who teach in the student's home. It has three applications:

| Application | Technology | Users |
|---|---|---|
| Mobile app | React Native + Expo | Parents/guardians and tutors |
| Admin dashboard | React (web) | Administrators |
| Backend API | Node.js + Express, MongoDB Atlas (Mongoose), Supabase Storage for documents | Used by both frontends |

Both frontends talk **only** to the backend API. Neither may connect to the database or file storage directly.

## 2. Team Roles and Git Responsibilities

| Member | Primary area | Owned directories | App prefix in branch names | Reviews PRs for | Merge rights |
|---|---|---|---|---|---|
| **Bilisomsa** | Backend — database, auth, tutor profiles/approval, search, request lifecycle, completion/contact rules, reviews (B1–B8) | `backend/src/modules/{auth,tutors,tutor-verification,tutor-search,tutoring-requests,reviews}` | `be` | All Anwar backend PRs; any API contract change | `staging` (backend) |
| **Anwar** | Backend — server foundation, profile APIs, Supabase Storage, admin services, notifications, scheduler, deployment (A1–A8) | `backend/src/{app.js,server.js,config,shared}`, `backend/src/modules/{parents,notifications,administration}`, storage adapter, scheduler endpoint | `be`, `infra` | All Bilisomsa backend PRs; deployment/config PRs | `staging` (backend); **`main` release manager (backend)** |
| **Hawetu** | Mobile — foundation, navigation, auth screens, tutor screens, discovery screens (H1–H4, H6); admin dashboard with Robe (H5) | `mobile/src/{navigation,features/auth,features/tutor-*,features/search}`, shared parts of `admin-dashboard/` | `mobile`, `admin` | Robe's and Ayana's mobile PRs; Robe's dashboard PRs | `staging` (frontend); **`main` release manager (frontend)** |
| **Robe** | Mobile — parent profile, requests, arrangements, reviews, notifications (R1–R4, R8); admin dashboard with Hawetu (R5–R7) | `mobile/src/features/{parent,requests,reviews,notifications}`, `admin-dashboard/src/features/*` | `mobile`, `admin` | Hawetu's mobile and dashboard PRs; Ayana's parent-flow PRs | `staging` (frontend); **`main` release manager (frontend)** |
| **Ayana** | Supporting frontend — reusable components, parent request form, help screens, UI testing (AY1–AY4) | `mobile/src/components/`, `mobile/src/features/{help,request-form}` | `mobile` | Frontend PRs as a second reviewer for usability and test coverage | `staging` — own PRs only, after approval from Hawetu or Robe |
| **Obsa** (Advisor / Mentor; technical lead / architecture) | Technical guidance and architecture review | `docs/architecture/` (ADRs) | — (does not implement tasks) | Release PRs to `main`; architecture decisions; optional reviewer on high-impact PRs (Section 15) | None — approves, does not merge |

### Ownership rules

- **Ownership means accountability, not isolation.** Anyone may open a PR anywhere, but it must be approved by the area's assigned reviewer (Section 15). No one approves their own PR.
- Bilisomsa and Anwar **jointly own** database schemas, API contracts, business rules, and backend integration (S2–S3).
- Hawetu and Robe **jointly own** the administrator dashboard. Agree on which screens each person builds (H5 / R5–R6) before branching.
- Ayana's tasks sit inside Hawetu's and Robe's areas: component work (AY1, AY3) is reviewed by **Hawetu**; parent request-form work (AY2) is reviewed by **Robe**.
- **Obsa (mentor)** reviews at milestones and on architectural decisions, not on everyday PRs, so his availability never blocks daily work (Section 15).

### Task IDs

Every issue, branch, and PR refers to one of these IDs. The letter shows the owner.

| ID | Task | Owner |
|---|---|---|
| **B1** | Database design and Mongoose models | Bilisomsa |
| **B2** | Authentication and authorization | Bilisomsa |
| **B3** | Tutor profile management and approval logic | Bilisomsa |
| **B4** | Tutor search, filtering, sorting, and ranking | Bilisomsa |
| **B5** | Tutoring request and arrangement lifecycle | Bilisomsa |
| **B6** | Completion and contact-access rules | Bilisomsa |
| **B7** | Reviews and ratings | Bilisomsa |
| **B8** | Backend validation, error handling, and technical review | Bilisomsa |
| **A1** | Backend server and infrastructure foundation | Anwar |
| **A2** | Parent and tutor profile API operations | Anwar |
| **A3** | Supabase Storage document upload | Anwar |
| **A4** | Secure document access, retention, and deletion | Anwar |
| **A5** | Administrative user and account management | Anwar |
| **A6** | Administrative reports, moderation, and statistics | Anwar |
| **A7** | In-app notification services | Anwar |
| **A8** | Scheduled processes and backend deployment | Anwar |
| **H1** | Mobile app foundation and navigation | Hawetu |
| **H2** | Mobile authentication screens | Hawetu |
| **H3** | Tutor profile and document submission screens | Hawetu |
| **H4** | Tutor discovery and profile viewing screens | Hawetu |
| **H5** | Admin dashboard development (with Robe) | Hawetu |
| **H6** | Mobile integration, testing, and Expo build | Hawetu |
| **R1** | Parent profile and account screens | Robe |
| **R2** | Tutoring request submission screens | Robe |
| **R3** | Request and arrangement management screens | Robe |
| **R4** | Reviews, ratings, and notification screens | Robe |
| **R5** | Admin dashboard foundation, layout, login, and navigation (with Hawetu) | Robe |
| **R6** | Admin management, profile review, reports, moderation, and overview screens (with Hawetu) | Robe |
| **R7** | Dashboard API integration, testing, and deployment support | Robe |
| **R8** | Mobile integration, testing, and bug fixing | Robe |
| **AY1** | Reusable mobile UI components and form elements | Ayana |
| **AY2** | Parent tutoring-request form | Ayana |
| **AY3** | Help and information screens | Ayana |
| **AY4** | Mobile form and UI testing, defect reports, and fixes | Ayana |
| **S1** | Requirements and scope agreement | Whole team |
| **S2** | Backend architecture and API contract agreement | Bilisomsa, Anwar |
| **S3** | Backend integration | Bilisomsa, Anwar |
| **S4** | Mobile and dashboard integration with the backend | Whole team (Hawetu and Robe coordinate the frontends) |
| **S5** | Quality and release review | Whole team |
| **S6** | Documentation and deployment review | Whole team (Anwar backend; Hawetu and Robe frontends) |

### Priorities

| Priority | Meaning |
|---|---|
| **P0** | Critical: required for the first usable release |
| **P1** | High: needed for a complete, reliable release |
| **P2** | Medium: valuable, but can follow core features |
| **P3** | Low: optional or future work |

## 3. Repository Structure

TutorLink uses a single repository with three independent applications.

```text
tutorlink/
├── mobile/              # React Native + Expo — parents and tutors
├── admin-dashboard/     # React — administrators
├── backend/             # Node.js + Express Modular Monolith (Clean Architecture)
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/             # OpenAPI spec — single source of truth for API contracts
│   ├── security/
│   ├── testing/
│   └── deployment/
├── .github/
│   ├── CODEOWNERS
│   ├── pull_request_template.md
│   └── workflows/
├── README.md
└── git-workflow.md      # this document
```

Neither frontend may contain code that connects directly to MongoDB Atlas or Cloudflare R2. Reviewers reject any PR that adds such a dependency to `mobile/` or `admin-dashboard/`.

## 4. Branch Structure

TutorLink uses a stable `main`, an integration branch `staging`, and short-lived task branches.

```text
main                     ← tagged releases only (milestones, Section 28)
└── staging              ← integration branch; all task work merges here
    ├── feature/...
    ├── fix/...
    ├── refactor/...
    ├── test/...
    ├── docs/...
    └── chore/...
hotfix/...               ← branches from main for urgent production fixes
release/...              ← optional stabilization branch before a tag
```

| Branch | Purpose | Branches from | Merges into | Who merges |
|---|---|---|---|---|
| `main` | Released, deployed, tagged code | — | `staging` (after hotfixes, via sync PR) | Release managers only (Anwar, Hawetu, Robe) |
| `staging` | Continuous integration of all three apps | `main` | `main` (via release PR) | PR author, after required approvals |
| `feature/*`, `fix/*`, `refactor/*`, `test/*`, `docs/*`, `chore/*` | One task or one logical change | `staging` | `staging` | PR author, after required approvals |
| `release/*` | Final stabilization for a milestone | `staging` | `main` and back into `staging` | Release managers |
| `hotfix/*` | Urgent fix to deployed code | `main` | `main` and back into `staging` | Release managers |

Rules:

- Do not commit directly to `main` or `staging`.
- Do not force-push to `main` or `staging`.
- Keep `staging` buildable for **all three** apps: a backend change that breaks the mobile build is not ready.
- Use one branch per task (or per sub-task for large tasks such as B5 or R6).
- Delete the branch after it is merged.

## 5. Branch Naming

Format: `<type>/<app>-<short-description>`, lowercase kebab-case.  
Add the task ID when practical: `<type>/<task-id>-<app>-<short-description>`.

| App prefix | Directory |
|---|---|
| `be` | `backend/` |
| `mobile` | `mobile/` |
| `admin` | `admin-dashboard/` |
| `infra` | CI, deployment, scheduler Worker, environment configuration |
| `repo` | Root files and `docs/` spanning several apps |

| Branch type | Purpose | TutorLink example | Typical owner |
|---|---|---|---|
| `feature/` | New functionality | `feature/b2-be-auth-registration-login` | Bilisomsa |
| `feature/` | New functionality | `feature/a3-be-document-upload-stack` | Anwar |
| `feature/` | New functionality | `feature/h3-mobile-tutor-profile-form` | Hawetu |
| `feature/` | New functionality | `feature/r2-mobile-request-submission` | Robe |
| `feature/` | New functionality | `feature/r6-admin-report-queue` | Robe / Hawetu |
| `feature/` | New functionality | `feature/ay1-mobile-form-components` | Ayana |
| `fix/` | Bug fixes | `fix/be-accept-request-race-condition` | Bilisomsa |
| `fix/` | Bug fixes | `fix/mobile-login-error-display` | Hawetu |
| `refactor/` | Behavior-preserving restructuring | `refactor/be-request-repository` | Bilisomsa |
| `test/` | Tests only | `test/be-authorization-matrix` | Bilisomsa / Anwar |
| `test/` | Tests only | `test/ay4-mobile-form-validation` | Ayana |
| `docs/` | Documentation | `docs/repo-api-request-endpoints` | Bilisomsa / Anwar |
| `chore/` | Tooling, CI, dependencies | `chore/infra-configure-ci` | Anwar |
| `hotfix/` | Urgent production fix | `hotfix/be-cron-secret-validation` | Anwar |
| `release/` | Milestone stabilization | `release/v0.3.0` | Release managers |

Avoid vague names such as `work`, `hawetu-branch`, `updates`, or `final`.

## 6. Branch Ownership

- One person owns each task branch: the task owner in Section 2.
- Pairing on a branch (for example, Hawetu and Robe on the dashboard foundation R5/H5) is allowed only when the owner coordinates who changes which files.
- Agree in writing (issue comment or team chat) before two people touch:
  - Mongoose schemas in `backend/src/modules/*/infrastructure/`
  - `docs/api/` (API contracts)
  - `mobile/src/navigation/` or `admin-dashboard` routing
  - `mobile/src/components/` (shared components)
  - `.env.example` files and CI workflows

## 7. Create a Branch

Always start from the latest `staging`:

```bash
git switch staging
git pull origin staging
git switch -c feature/b2-be-auth-registration-login
```

## 8. Before Starting Work

```bash
git status
git branch
git switch staging
git pull origin staging
git switch feature/b2-be-auth-registration-login
git merge staging
```

Confirm that:

- You are on the correct branch.
- Your working directory is clean.
- The task's dependencies are merged into `staging` (for example, H2 needs B2's auth endpoints, or an agreed mock).

## 9. Commit Convention

Format:

```text
type(scope): short description
```

### Commit types

| Type | Meaning |
|---|---|
| `feat` | New functionality |
| `fix` | Bug fix |
| `refactor` | Behavior-preserving restructuring |
| `test` | Adding or updating tests |
| `docs` | Documentation changes |
| `chore` | Tooling or maintenance |
| `perf` | Performance improvement |
| `build` | Build, Expo configuration, or dependency changes |

### Scopes

| App | Scopes |
|---|---|
| Backend (module names) | `auth`, `users`, `parents`, `tutors`, `verification`, `search`, `requests`, `reviews`, `notifications`, `admin`, `storage`, `scheduler`, `audit`, `config` |
| Mobile | `mobile-auth`, `mobile-nav`, `mobile-tutor`, `mobile-search`, `mobile-parent`, `mobile-requests`, `mobile-reviews`, `mobile-notifications`, `mobile-ui`, `mobile-help` |
| Dashboard | `admin-auth`, `admin-users`, `admin-tutors`, `admin-documents`, `admin-reports`, `admin-reviews`, `admin-stats` |
| Repository | `ci`, `deploy`, `docs`, `deps` |

Examples:

```text
feat(auth): hash passwords and issue refresh-token cookie
feat(requests): enforce Pending -> Accepted conditional update
feat(storage): add private Supabase upload adapter
feat(scheduler): add idempotent seven-day auto-completion
fix(requests): return 409 when accepting a withdrawn request
feat(mobile-tutor): add supporting-document picker
feat(mobile-requests): show service address only when Accepted
feat(admin-reports): add level 2/3 priority report queue
test(auth): add authorization matrix tests for /requests
docs(api): document suspension-review endpoint
chore(ci): run backend tests on pull requests
build(mobile-ui): configure Expo app version 0.3.0
```

Avoid messages such as `update`, `changes`, `final`, `fix stuff`, or `everything`.

## 10. Commit Size

Prefer small commits that each represent one logical change:

```text
feat(requests): add tutoringRequest schema and indexes
feat(requests): implement submit request use case
feat(requests): add accept and decline transitions
test(requests): cover invalid status transitions
```

Do not mix backend, mobile, and dashboard changes in one commit. If a feature spans apps, use separate commits, or better, separate PRs linked to the same issue.

## 11. Task-to-PR Workflow

```text
Task in tracker (e.g. B5, R3)
    ↓
Confirm dependencies and API contract
    ↓
Create branch from staging
    ↓
Implement change
    ↓
Run local checks (lint, tests, app starts)
    ↓
Commit
    ↓
Push branch
    ↓
Open PR into staging
    ↓
Review by area owner (and second reviewer if high-impact)
    ↓
Address feedback
    ↓
Squash and merge into staging
    ↓
Delete branch, update task status
```

## 12. Push Changes

First push:

```bash
git push -u origin feature/r2-mobile-request-submission
```

Later pushes from the same branch:

```bash
git push
```

Push unfinished work at least once a day as a **draft PR** so teammates can see progress and dependencies.

## 13. Pull Request Requirements

### Title

Use the commit convention:

```text
feat(requests): implement tutoring request lifecycle
```

### Description template

Save this as `.github/pull_request_template.md`:

```markdown
## What
What was implemented or changed?

## Why
Which task does this address? (e.g. B5, H3, R6)

## App(s) affected
- [ ] backend  - [ ] mobile  - [ ] admin-dashboard  - [ ] docs/infra

## How
Briefly explain the implementation.

## Testing
Checks and tests performed, with results.
For mobile/dashboard: device, emulator, or browser used; screenshots for UI changes.

## API / schema changes
- [ ] None
- [ ] Yes — `docs/api/` updated and frontend owners notified

## Dependencies
Does this depend on another task or PR?

## Risks / Notes
Limitations, migration steps, or areas needing special attention.

## Related task
Closes #[issue-number]
```

## 14. Pull Request Checklist

General:

- [ ] The affected app builds and starts (`backend`, Expo app, or dashboard).
- [ ] Relevant tests pass.
- [ ] Linting and formatting pass.
- [ ] No secrets, `.env` files, or Expo/signing credentials are committed.
- [ ] No unrelated files are included.
- [ ] API, schema, or interface changes are documented in `docs/`.
- [ ] Loading, empty, error, and success states are handled (frontend PRs).
- [ ] The change meets the acceptance criteria written in the issue.

TutorLink-specific:

- [ ] Every new or changed endpoint is in the **authorization matrix** (the table in `docs/api/` of who may call each endpoint) and has tests for: allowed caller, wrong role (403), non-owner (404), and wrong status (409).
- [ ] No log, notification, or error message contains passwords, tokens, phone numbers, service addresses, identity numbers, document file names, or review/report text.
- [ ] Phone numbers and `serviceAddress` are returned only by `GET /requests/:id`, only to the parties, only while Accepted or Completion Pending.
- [ ] Sensitive reads write the audit record **before** returning data.
- [ ] Scheduled-process changes are idempotent and batch-bounded.
- [ ] The UI never presents profile approval as credential verification, and avoids "safe", "trusted", "vetted", or "certified".
- [ ] Test data and screenshots use synthetic names, phone numbers, and addresses only.

## 15. Review Rules

Every PR into `staging` needs **at least one approval from the area owner**. The author may not approve their own PR.

| Change area | Required reviewer(s) | Approvals |
|---|---|---|
| Backend module owned by Bilisomsa | Anwar | 1 |
| Backend module owned by Anwar | Bilisomsa | 1 |
| Mobile — Hawetu's features | Robe | 1 |
| Mobile — Robe's features | Hawetu | 1 |
| Mobile — Ayana's components / help screens (AY1, AY3) | Hawetu | 1 |
| Mobile — Ayana's request form (AY2) | Robe | 1 |
| Admin dashboard | The other dashboard developer (Hawetu ↔ Robe) | 1 |
| Documentation only | Any teammate | 1 |

### High-impact changes — two approvals

The following changes need **two approvals**, as listed:

| High-impact change | Required approvals |
|---|---|
| Authentication, tokens, password reset, RBAC middleware | Bilisomsa **and** Anwar |
| Mongoose schemas, indexes, or data migrations | Bilisomsa **and** Anwar |
| API contract changes (request/response shape, status codes, error codes) | One backend developer **and** one frontend consumer (Hawetu or Robe) |
| Contact-detail / service-address access, audit logging, document access | Bilisomsa **and** Anwar |
| Scheduled processes (auto-completion, address clearing, document deletion) | Anwar **and** Bilisomsa |
| Mobile navigation or auth-state handling | Hawetu **and** Robe |
| CI workflows, deployment, environment configuration, CORS | Anwar **and** one frontend release manager |

### Mentor review (Obsa)

| Situation | Mentor role | Blocking? |
|---|---|---|
| Release PR `staging` → `main` at a milestone (`v0.1.0`–`v1.0.0`, Section 28) | Required approval and milestone sign-off | **Yes** |
| New or changed architecture decision (ADR in `docs/architecture/`), e.g. module boundaries, a new provider, a change to the request state machine | Required approval | **Yes** |
| High-impact PRs (table above) | Requested as an extra reviewer (`@obsa`) | No — the team's two approvals are enough to merge; mentor comments are addressed in a follow-up PR |
| Everyday feature, fix, test, and docs PRs | Not requested | No |

Rules:

- Request the mentor's review early — open the release PR at least **3 working days** before the planned milestone date.
- If a required mentor approval is still pending at the deadline, the release waits; no one bypasses it.
- The mentor approves but does not merge. Merging stays with the release managers.

Reviewers check correctness, security, privacy, architectural boundaries (no cross-module database access; controllers contain no business logic), tests, and scope. Explain requested changes clearly and respectfully. Aim to review within **one working day**.

### What GitHub enforces vs. what the team enforces

GitHub can require a **number** of approvals and **one approval from any listed code owner**. It cannot require a specific *second* person, or require the mentor on some PRs to `main` but not others. So:

| Rule | Enforced by |
|---|---|
| PR required, minimum approval count, passing checks, no force-push | GitHub branch protection (Section 32) |
| At least one reviewer from the right area | GitHub CODEOWNERS |
| Second approval on high-impact PRs | Team rule — the author applies the `privacy-sensitive` or `contract-change` label, and the merger confirms both approvals before merging |
| Mentor approval on release and ADR PRs | Team rule — the release manager does not merge without Obsa's approval |

### CODEOWNERS

Save as `.github/CODEOWNERS` (replace the handles with real GitHub usernames).

How CODEOWNERS behaves, and why every line below lists at least two people:

- One approval from **any** listed owner satisfies the rule.
- The **last** matching line wins, so a more specific line replaces the general one.
- The author's own approval never counts. A line listing only the author would block that person's PRs.
- Every code owner needs **Write** access to the repository.

```text
# Backend — either backend developer may review
/backend/                                       @bilisomsa @anwar

# Mobile — the other mobile developer reviews
/mobile/                                        @hawetu @robe
/mobile/src/components/                         @hawetu @ayana
/mobile/src/features/request-form/              @robe @ayana

# Admin dashboard
/admin-dashboard/                               @hawetu @robe

# Architecture decisions (Obsa's approval is also a team rule — Section 15)
/docs/architecture/                             @obsa @bilisomsa @anwar

# API contracts — a backend AND a frontend approval is a team rule (Section 15)
/docs/api/                                      @bilisomsa @anwar @hawetu @robe

# Infrastructure and process
/.github/                                       @anwar @hawetu @robe
/README.md                                      @bilisomsa @anwar @hawetu @robe @ayana
/git-workflow.md                                @bilisomsa @anwar @hawetu @robe @ayana
```

> Ayana is listed with Hawetu on `components/` so either can review the other's work. If Ayana authors a PR there, Hawetu's approval satisfies the rule.

## 16. Merge Strategy and Permissions

| Merge | Strategy | Who may merge | Conditions |
|---|---|---|---|
| Task branch → `staging` | **Squash and merge** | PR author | Required approvals; all checks pass; no unresolved critical comments |
| `staging` → `main` (release) | **Merge commit** (keeps release history) | One release manager, after approvals from one backend release manager (Anwar) and one frontend release manager (Hawetu or Robe) who did not open the PR | Milestone checklist met (Section 28); smoke tests pass; **mentor (Obsa) approval**; whole-team sign-off for `v1.0.0` |
| `hotfix/*` → `main` | Squash and merge | Release managers | Two approvals as `main` requires (area owner + a release manager); Obsa notified the same day and reviews afterwards; then synced back into `staging` |
| `main` → `staging` (sync after hotfix) | Merge commit | Release managers | Opened as a PR, never pushed directly |

Unless otherwise stated, a PR author who is also a release manager cannot count as one of the approvals; GitHub ignores self-approval.

Resulting `staging` history example:

```text
staging
├── feat(auth): implement registration and login (#12)
├── feat(mobile-auth): add login and registration screens (#15)
├── feat(requests): implement request lifecycle (#21)
├── fix(requests): return 409 on accepting withdrawn request (#24)
└── docs(api): document request endpoints (#25)
```

Do not merge a PR with failing required checks, unresolved critical review comments, or an undocumented API change.

## 17. Keeping a Feature Branch Updated

Merge the latest `staging` into your branch at least daily:

```bash
git fetch origin
git switch staging
git pull origin staging
git switch feature/r3-mobile-arrangement-management
git merge staging
```

Experienced developers may rebase a branch that only they use:

```bash
git fetch origin
git rebase origin/staging
git push --force-with-lease
```

Never rebase or force-push a branch someone else is also working on.

## 18. Merge Conflicts

When a conflict occurs:

1. Stop and inspect the conflicting changes.
2. Understand what each change is meant to do.
3. Do not blindly choose `ours` or `theirs`.
4. Resolve the conflict logically. For schema, API, or navigation files, ask the owner.
5. Run the affected app and its tests.
6. Review the final diff.
7. Commit the resolution.

```bash
git status
git diff
git add <resolved-files>
git commit
```

Conflicts in `package-lock.json`: accept the version from `staging`, re-run `npm install` in that app, and commit the regenerated lock file.

## 19. Commands and Actions to Avoid

Never force-push to protected branches:

```bash
git push --force origin main
git push --force origin staging
```

Do not use `git reset --hard`, `git clean -fd`, or force-push unless you know exactly what will be lost and have coordinated with affected teammates.

Never commit:

```text
.env files (any app)
MongoDB Atlas connection strings
JWT signing secrets
Cloudflare R2 access keys
Cron/scheduler shared secret
Administrator credentials or provisioning passwords
Expo / app-signing credentials (credentials.json, *.jks, *.keystore, *.p8, *.p12, *.mobileprovision)
Real user data: phone numbers, addresses, identity documents, screenshots containing them
```

If a secret is committed accidentally, deleting it in a later commit is **not enough**. Tell Anwar immediately, rotate the secret in MongoDB Atlas / Cloudflare / Render, and record the incident.

## 20. Environment Variables

Environment variables are settings an app reads when it starts: database address, secret keys, allowed origins, the API URL. They are kept **outside the code**. Secrets therefore never reach GitHub, and the same code runs locally and in production with different values.

### 20.1 The two files

| File | Committed to Git? | Contents |
|---|---|---|
| `.env.example` | ✅ Yes | Every variable **name**, with empty or safe example values. This is the template. |
| `.env` | ❌ Never (blocked by `.gitignore`) | Your **real** values, on your own computer only |

Each app (`backend/`, `mobile/`, `admin-dashboard/`) has its own pair.

### 20.2 Local setup (once per app)

```bash
cd backend
cp .env.example .env          # Windows: copy .env.example .env
# open .env and fill in the values
```

Repeat in `mobile/` and `admin-dashboard/`. Anwar shares the development values **privately**, for example in a direct message. Never paste them into an issue, a PR, or the team chat.

### 20.3 Backend — `backend/.env`

| Variable | Secret? | Example (development) | Purpose |
|---|---|---|---|
| `NODE_ENV` | No | `development` | `development`, `test`, or `production` |
| `PORT` | No | `5000` | Port the API listens on. In production, Render sets it automatically. |
| `MONGODB_URI` | **Yes** | `mongodb+srv://<user>:<password>@<cluster>/tutorlink` | MongoDB Atlas connection string |
| `JWT_ACCESS_SECRET` | **Yes** | *long random string* | Signs login (access) tokens |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | How long an access token is valid |
| `REFRESH_TOKEN_EXPIRES_IN` | No | `30d` | How long the refresh cookie is valid |
| `R2_ACCOUNT_ID` | No | `<cloudflare-account-id>` | Builds the Cloudflare R2 endpoint |
| `R2_ACCESS_KEY_ID` | **Yes** | — | R2 access key for the backend |
| `R2_SECRET_ACCESS_KEY` | **Yes** | — | R2 secret key for the backend |
| `R2_BUCKET_NAME` | No | `tutorlink-documents-dev` | Private bucket for tutor documents |
| `SCHEDULER_SECRET` | **Yes** | *long random string* | Proves a scheduled-job call came from the Cloudflare Worker |
| `ADMIN_DASHBOARD_ORIGIN` | No | `http://localhost:5173` | The only website allowed to call the API from a browser (CORS) |

`backend/.env.example`:

```env
# --- Server ---
NODE_ENV=development
PORT=5000

# --- Database (MongoDB Atlas) ---
MONGODB_URI=

# --- Authentication ---
JWT_ACCESS_SECRET=
JWT_ACCESS_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN=30d

# --- Private document storage (Cloudflare R2) ---
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET_NAME=

# --- Scheduled jobs (called by Cloudflare Worker) ---
SCHEDULER_SECRET=

# --- CORS ---
ADMIN_DASHBOARD_ORIGIN=http://localhost:5173
```

Generate a random secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 20.4 Mobile app — `mobile/.env`

| Variable | Secret? | Example (development) | Purpose |
|---|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | No | `http://192.168.1.10:5000/api/v1` | Backend API address |

When testing on a real phone, use your computer's local IP address. `localhost` would point to the phone itself.

### 20.5 Admin dashboard — `admin-dashboard/.env`

| Variable | Secret? | Example (development) | Purpose |
|---|---|---|---|
| `VITE_API_BASE_URL` | No | `http://localhost:5000/api/v1` | Backend API address |

The `VITE_` prefix assumes the dashboard is built with Vite. If another build tool is chosen, use its required prefix (for example, `REACT_APP_` for Create React App).

> ⚠️ **Frontend variables are public.** Anything starting with `EXPO_PUBLIC_` or `VITE_` is built into the app, and anyone can read it. Put only the API URL there. Secrets belong **only** in the backend.

### 20.6 Reading variables in code

```js
// backend — load once, at the top of server.js
import 'dotenv/config';
const mongoUri = process.env.MONGODB_URI;

// mobile — Expo loads EXPO_PUBLIC_ variables automatically
const apiUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

// admin dashboard — Vite
const apiUrl = import.meta.env.VITE_API_BASE_URL;
```

The backend checks at startup that every required variable is set, and refuses to start if one is missing. Check them in one place, `backend/src/config/`. Other modules import settings from there, never from `process.env` directly.

### 20.7 Production values

Production never uses a `.env` file. Values are entered in each hosting service's settings, and production uses **different secrets** from development.

| App | Where production values are set | Managed by |
|---|---|---|
| Backend | Render → Service → Environment | Anwar |
| Admin dashboard | Cloudflare Pages → Settings → Environment variables | Hawetu, Robe |
| Scheduler Worker | Cloudflare Worker secrets (`SCHEDULER_SECRET`, same value as the backend) and the backend URL | Anwar |
| Mobile build | EAS build environment variables | Hawetu |

### 20.8 Rules

1. Adding, renaming, or removing a variable means updating `.env.example` **in the same PR** and telling the team (Section 30).
2. Never put a real value in `.env.example`, code, a commit message, an issue, or a screenshot.
3. Never log environment values.
4. If a secret is ever committed or shared publicly, deleting it is **not enough**. Tell Anwar immediately and replace the secret at its source (MongoDB Atlas, Cloudflare, or Render).

## 21. `.gitignore`

Root `.gitignore`:

```gitignore
node_modules/
.env
.env.*
!.env.example
coverage/
*.log
.DS_Store
.vscode/
.idea/
```

`mobile/.gitignore` additions:

```gitignore
.expo/
dist/
web-build/
credentials.json
*.jks
*.keystore
*.p8
*.p12
*.key
*.mobileprovision
# If native folders are generated by `npx expo prebuild` (Continuous Native Generation), also ignore:
# /android
# /ios
```

`admin-dashboard/.gitignore` additions:

```gitignore
dist/
build/
```

## 22. Issues and Task Tracking

Track every task from Section 2 as a GitHub Issue. Put the task ID in the title:

```text
[B5][Feature] Tutoring request and arrangement lifecycle
[H3][Feature] Tutor profile and document submission screens
[AY4][Testing] Mobile form and UI testing
```

Each issue includes:

- Goal and context.
- Acceptance criteria: how the reviewer can tell it works.
- Priority (P0–P3, Section 2).
- Owner and contributors.
- Dependencies (for example, "R2 blocked by B5 request API").

Example:

```text
[B2][Feature] Authentication and authorization

Goal:
Parents and tutors can register and log in with phone number and password.

Acceptance criteria:
- Phone numbers are normalized to +2517XXXXXXXX (Safaricom) or +2519XXXXXXXX (Ethio Telecom) before storage; local 07 and 09 formats are accepted.
- Public registration rejects the administrator role.
- Protected endpoints require a valid access token.
- Suspended or deactivated accounts are refused.
- Authorization matrix tests pass.

Owner: Bilisomsa   Reviewer: Anwar   Priority: P0
Unblocks: H2 (mobile auth screens), R5 (dashboard auth)
```

## 23. Task-to-Code Traceability

```text
Issue #12 [B2] Authentication and authorization
    ↓
Branch feature/b2-be-auth-registration-login
    ↓
Commits feat(auth): ...
    ↓
PR #18 → staging   (Closes #12)
    ↓
Review by Anwar, squash merge
    ↓
Issue closed automatically; project board updated
```

Use `Closes #12` in the PR description so the issue closes on merge.

## 24. Development Records

Record meaningful decisions and completed work accurately:

- Date and contributor.
- Task ID and what changed.
- Why it changed.
- Related issue or PR.
- Important decisions (for example, an API contract change agreed with frontend owners).
- Tests or evidence.

Do not manufacture commits, progress records, test results, or project history. The records must reflect work actually performed.

## 25. Daily Git Routine

Start of a task:

```bash
git switch staging
git pull origin staging
git switch -c feature/h4-mobile-tutor-search
```

During work:

```bash
git status
git diff
```

Commit focused changes:

```bash
git add mobile/src/features/search/
git commit -m "feat(mobile-search): add subject and grade filters"
```

Push:

```bash
git push -u origin feature/h4-mobile-tutor-search
```

Before opening a PR, review the complete diff and run the checks for every app you touched.

## 26. End-of-Day Routine

- [ ] Push work that is ready to share (draft PR if unfinished).
- [ ] Use clear commit messages.
- [ ] Update task status in the tracker.
- [ ] Post the team progress update (format below).
- [ ] Record blockers and who you need something from.
- [ ] Tell teammates about integration dependencies (for example, "request API ready on `staging` for R2/R3").
- [ ] Do not leave important work only on one computer.

Progress update format (post in the team chat):

```text
Person:
Date:

Completed:  - work finished, with task ID
Next:       - planned work
Blockers:   - current blocker, or "None"
Need from:  - person or decision you are waiting on
Evidence:   - issue, PR, commit, or test link
```

## 27. Hotfix Workflow

For an urgent issue in the deployed backend, dashboard, or Expo build:

```text
Identify issue
    ↓
Create hotfix/<app>-short-description from main
    ↓
Implement focused fix
    ↓
Run relevant tests
    ↓
Open expedited PR into main (area owner + release manager approval)
    ↓
Release manager merges, redeploys, and notifies Obsa
    ↓
Verify health check / smoke test
    ↓
Open a sync PR main → staging
```

```bash
git switch main
git pull origin main
git switch -c hotfix/be-cron-secret-validation
# fix, commit, push, open PR into main

# after the hotfix is merged — sync main into staging through a PR
# (staging is protected, so never push to it directly)
git fetch origin
git switch -c chore/sync-main-into-staging origin/staging
git merge origin/main
git push -u origin chore/sync-main-into-staging
# open PR: chore/sync-main-into-staging → staging
```

## 28. Release Tags

Tag only verified milestones on `main`. A tag is allowed only when every item in its checklist is true.

| Tag | Milestone | Checklist before tagging |
|---|---|---|
| `v0.1.0` | Foundation | All three apps start locally; backend connects to the development database; architecture, data model, and API contracts are agreed and in `docs/` |
| `v0.2.0` | Accounts and tutor profiles | Registration and login work; roles are enforced; tutors can submit profiles and documents; administrators can approve profiles and verify credentials separately; parents can search approved tutors |
| `v0.3.0` | Requests and arrangements | Requests can be submitted, accepted, declined, withdrawn, cancelled, and completed; contact details and service addresses follow the access rules; core screens are connected to the backend; unit and integration tests pass |
| `v0.4.0` | Integrated product | Reviews, notifications, reports, moderation, and statistics work; private document access works; scheduled jobs are tested and safe to repeat; parent, tutor, and administrator journeys work end to end; authorization tests pass |
| `v1.0.0` | TutorLink MVP — Jimma City | No release-blocking defects; security and privacy rules reviewed; backend and dashboard deployed; Expo build tested; deployment and rollback steps documented; whole-team sign-off |

```bash
git switch main
git pull origin main
git tag -a v0.3.0 -m "Requests, arrangements, and completion workflow"
git push origin v0.3.0
```

A tag is pushed only after Obsa has approved the release PR and the checklist above is complete.

Keep the Expo `version` in `mobile/app.json` (or `app.config.js`) in step with the tag. Write release notes listing known limitations for every tag.

## 29. Labels

Every issue and PR gets **one priority, one type, and at least one area** label. Add a flag label when it applies.

| Group | Labels | When to use |
|---|---|---|
| Priority | `priority:p0` · `priority:p1` · `priority:p2` · `priority:p3` | Use the task's priority (Section 2) |
| Type | `type:feature` · `type:bug` · `type:testing` · `type:documentation` · `type:research` | What kind of work it is |
| Area | `area:backend` · `area:mobile` · `area:admin-dashboard` · `area:api` · `area:database` · `area:security` · `area:scheduler` · `area:deployment` | Which part of the system changes |
| Status | `status:in-progress` · `status:needs-review` · `status:blocked` · `status:ready` | Current state of the work |
| Flags | `contract-change` | Changes an API request, response, status code, or error code |
| | `privacy-sensitive` | Touches phone numbers, service addresses, documents, or audit logs |
| | `needs-mentor` | Needs Obsa's approval (release or architecture PR) |

The issue's assignee shows the owner, so no `owner:*` labels are needed.

## 30. Shared Files and API Contracts

Some files are used by everyone. Before changing them, agree on the change first and tell the people affected.

| Shared item | Source of truth | Owners | Tell before changing |
|---|---|---|---|
| API endpoints, request/response bodies, error codes | `docs/api/` (OpenAPI) | Bilisomsa, Anwar | Hawetu, Robe, Ayana |
| Status values (approval, credential, request, account) | Backend domain constants, documented in `docs/api/` | Bilisomsa, Anwar | Hawetu, Robe, Ayana |
| Mongoose schemas and indexes | `backend/src/modules/*/infrastructure/` | Bilisomsa, Anwar | The other backend developer |
| Shared backend code (errors, middleware) | `backend/src/shared/` | Anwar, Bilisomsa | The other backend developer |
| Mobile navigation and shared components | `mobile/src/navigation/`, `mobile/src/components/` | Hawetu | Robe, Ayana |
| Dashboard routing and layout | `admin-dashboard/` | Hawetu, Robe | Each other |
| Environment variables | `.env.example` in each app (Section 20) | Anwar | Whole team |
| CI, deployment, CORS, scheduler | `.github/`, Render, Cloudflare | Anwar | Whole team |
| Neighborhoods, subjects, grade levels | `GET /api/v1/reference` | Bilisomsa, Anwar | — (frontends fetch at runtime; never hard-code) |

### API contract rule

Before a frontend task depends on an endpoint, the backend owners publish it in `docs/api/` with:

- Method and path.
- Request body and response body.
- Authentication, role, ownership, and status rules.
- Status codes (400, 401, 403, 404, 409, 422, 429) and machine-readable error codes.
- Validation rules.

When the contract changes:

1. Label the PR `contract-change`.
2. Get one backend **and** one frontend approval (Section 15).
3. Announce a breaking change in team chat **before** merging.
4. Frontend owners update their API service and mirrored constants in a linked PR.

Frontend developers may build against a mock that follows the published contract, but must replace it before the `v0.4.0` milestone.

## 31. Notification Events

TutorLink has no real-time messaging in the MVP. Backend modules create in-app notifications, and both frontends fetch them from `GET /notifications`.

| Event name | Created when |
|---|---|
| `request.created` | A parent submits a tutoring request |
| `request.accepted` / `request.declined` | The tutor responds to a request |
| `request.withdrawn` (`RequestWithdrawn`) | The parent withdraws a Pending request |
| `request.cancelled` | Either party (or the system) cancels |
| `request.completion_requested` | One party marks the arrangement completed |
| `request.completion_rejected` | The other party rejects completion |
| `request.completed` | The other party confirms completion |
| `request.auto_completed` | The scheduler completes it after seven days |
| `review.available` | The parent can now leave a review |
| `profile.approval_updated` | An administrator changes a tutor's profile approval |
| `credential.status_updated` | An administrator changes a tutor's credential status |

Rules:

- Modules create notifications through the Notification module's interface. They never write to the `notifications` collection directly.
- Only the operation that actually changes the status creates the notification. This way, retries and repeated scheduler runs never create duplicates.
- Adding or renaming an event is a `contract-change`.

## 32. Repository Protection and CI

### Branch protection (GitHub settings)

| Setting | `staging` | `main` |
|---|---|---|
| Pull request required | Yes | Yes |
| Required approvals | 1 | 2 |
| Code owner review required | Yes | Yes |
| Dismiss stale approvals on new commits | Yes | Yes |
| Required CI checks must pass | Yes | Yes |
| Force push and branch deletion | Blocked | Blocked |
| Who can merge | PR author (after approval) | Anwar, Hawetu, Robe |
| Who can push tags | — | Anwar, Hawetu, Robe |

Also:

- Give Obsa **Write** access so his approvals count, and leave him off the list of people who can merge into `main`. His approval on release PRs is a team rule (Section 15).
- Turn on secret scanning and Dependabot alerts.

> **Plan check:** these protections are free on **public** repositories. A **private** repository needs a paid GitHub plan or the GitHub Student Developer Pack. Without one, these rules depend on team discipline only.

### CI checks (GitHub Actions)

Each app is checked only when its folder changes:

| Folder changed | Checks |
|---|---|
| `backend/**` | Install, lint, unit tests, integration tests, authorization-matrix tests |
| `mobile/**` | Install, lint, component tests, Expo config check |
| `admin-dashboard/**` | Install, lint, component tests, production build |

## 33. Definition of Done

A task is **done** only when every applicable item is true:

- [ ] The code is merged into `staging` through a reviewed PR.
- [ ] Tests pass, including authorization-matrix tests for any endpoint change.
- [ ] High-impact changes have both approvals required by Section 15.
- [ ] API, schema, or setup changes are documented in `docs/`.
- [ ] The mobile app and dashboard still work against `staging`.
- [ ] Security, authorization, and privacy rules that apply to the task are verified.
- [ ] Another teammate can understand and use the result.
- [ ] The issue is closed, and the project board shows the correct status.

Writing the code is not the same as finishing the task.

## 34. Final Principle

> **Make the repository tell the truth about how TutorLink was built.**

Anyone reading the history should be able to follow each feature from its issue, through its branch, commits, review, and merge, to a tagged release on `main`.
