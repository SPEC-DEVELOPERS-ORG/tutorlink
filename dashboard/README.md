# TutorLink — Administrator Dashboard (`dashboard/`)

React + Vite administrator web dashboard foundation for TutorLink. Connects to the shared TutorLink backend REST API (`/api/v1`) and is configured for Cloudflare Pages deployment.

## Initial Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables locally (do not commit `.env` files):
   - Set `VITE_API_BASE_URL` to the backend `/api/v1` base URL.
3. Run locally:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start local Vite development server.
- `npm run build` — Build production bundle into `dist/`.
- `npm run preview` — Preview production build locally.
- `npm test` — Run Vitest suite (`src/tests/`).

## Folder Structure (Setup Stage)

- `src/config/` — Environment (`env.js`) and domain/route constants (`constants.js`).
- `src/theme/` — Centralized design tokens and base CSS (`tokens.css`, `tokens.js`, `global.css`).
- `src/i18n/` — Localization foundation (`index.js`, `en.js`).
- `src/services/api/`, `src/context/`, `src/utils/` — Placeholder modules for API client, auth/toast state, and helpers.
- `src/components/ui/`, `src/components/layout/` — Placeholder directories for shared UI and admin layout components.
- `src/features/` — Placeholder feature modules (`auth`, `overview`, `users`, `tutors`, `reports`, `accounts`, `statistics`).
- `src/tests/` — Placeholder test directory.

## R6 Administrative Management

The R6 screens use the documented administrator routes in `docs/tasks.md` and
`docs/TutorLink_Implementation_Technical_Reference.md`. The tutor profile queue
uses the currently mounted `GET /admin/tutors/pending`,
`PATCH /admin/tutors/:id/approval`, and `PATCH /admin/tutors/:id/revision`
routes. Review decisions include the latest `submissionEventId` to reject stale
submissions.

The checked-in backend does not currently mount the other documented R6 routes.
The following screens therefore show the backend error state until those API
dependencies are available; they do not use sample data or report success for a
failed request:

- Users and accounts: `GET /admin/users`, user status updates, and warnings.
- Credential review: `GET /admin/tutors/:id/documents`, protected document
  content, and `PATCH /admin/tutors/:id/verification`.
- Reports and review moderation: `GET /admin/reports`,
  `PATCH /admin/reports/:id`, and `PATCH /admin/reviews/:id`.
- Overview counts: `GET /admin/statistics`.

The technical reference does not define the complete request DTOs for report
decisions and review moderation. Administrator-assisted password reset also
requires the documented manual identity-verification procedure. These flows
need backend owners to publish and mount the matching contracts before they can
be verified end to end. Backend files are outside the R6 dashboard change.
