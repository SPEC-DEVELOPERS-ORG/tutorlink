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
