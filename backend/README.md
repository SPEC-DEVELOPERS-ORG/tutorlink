# TutorLink Backend

The centralized Node.js and Express API used by the TutorLink mobile app and administrator dashboard. It uses MongoDB through Mongoose and is organized as a modular monolith.

## Current implementation

Implemented backend areas:

- Authentication and account management: registration, login, refresh, logout, current-user retrieval, password change, role authorization, dashboard CSRF protection, and rate limits.
- Parent profiles: authenticated profile retrieval, creation, and partial update.
- Tutor profiles: authenticated profile retrieval and creation, including profile-field validation and picture input validation.
- Runtime support: environment validation, MongoDB connection handling, CORS/security headers, liveness and readiness endpoints, and graceful server lifecycle handling.

Mounted API areas:

| Prefix | Current routes |
| --- | --- |
| `/health`, `/ready` | Liveness and database readiness |
| `/api/v1/auth` | Authentication operations |
| `/api/v1/users` | Current-user and account operations |
| `/api/v1/parents` | `GET /me`, `POST /me`, `PATCH /me` |
| `/api/v1/tutors` | `GET /me`, `POST /me` |

Tutor document upload and retrieval, administrative profile review, search, tutoring requests, reviews, notifications, and moderation are not yet implemented as backend routes. Their existing model files or contracts do not mean those features are complete.

## Local setup

Use Node.js and npm, then install dependencies from this directory:

```sh
npm install
```

Copy `.env.example` to `.env` and configure the required local MongoDB and authentication values. Keep real credentials out of version control. Start the API with:

```sh
npm run dev
```

The default port is `5000`. Check `GET /health` for liveness and `GET /ready` for readiness; readiness returns an error until MongoDB is connected.

Available scripts:

```sh
npm run dev   # Watch and restart the server
npm start     # Start the server
npm test      # Run the Node.js test suite
```

The administrator dashboard origin must match `ADMIN_DASHBOARD_ORIGIN`. For deployed setups, set `TRUST_PROXY_HOPS` to the actual trusted proxy chain and configure the refresh-cookie settings for the deployment's HTTPS and site arrangement.

## Storage and A3 status

Document upload is not implemented yet. Supabase Storage is selected for initial development; production approval remains open. The backend environment uses `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_STORAGE_BUCKET`. Keep the service-role key on the backend and out of version control and client applications.

The upload size, document type/category mapping, final upload API details, and durable recovery approach for failed cleanup remain open in the storage contract. No upload route or storage adapter should be inferred from the existing `VerificationDocument` model or configuration alone.

## Project references

- [`../docs/tasks.md`](../docs/tasks.md) — project task plan
- [`../docs/shared-backend-contracts/README.md`](../docs/shared-backend-contracts/README.md) — shared backend contract index
- [`../docs/shared-backend-contracts/04-Infrastructure-and-File-Storage-Contract.md`](../docs/shared-backend-contracts/04-Infrastructure-and-File-Storage-Contract.md) — storage decision and unresolved implementation decisions
- [`../docs/shared-backend-contracts/B3_A3_A4_Profile_Revision_Integration_Contract.md`](../docs/shared-backend-contracts/B3_A3_A4_Profile_Revision_Integration_Contract.md) — profile/document integration boundary
