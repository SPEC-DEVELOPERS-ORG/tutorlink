<div align="center">

# TutorLink

### A trusted home-tutoring connection platform for Jimma city

[![GitHub repo](https://img.shields.io/badge/GitHub-SPEC--DEVELOPERS--ORG%2Ftutorlink-181717?logo=github)](https://github.com/SPEC-DEVELOPERS-ORG/tutorlink)
[![Status](https://img.shields.io/badge/status-active%20development-orange)](docs/tasks.md)
[![License](https://img.shields.io/badge/license-not%20yet%20declared-lightgrey)](#license)

[Explore the platform](#product-at-a-glance) · [Run locally](#quick-start) · [View documentation](#documentation) · [Contribute](#contributing)

</div>

TutorLink connects parents and guardians with local tutors who provide in-person academic support in the student's home. A role-based mobile application, administrator dashboard, and secure REST API bring tutor discovery, verification, requests, feedback, and administration into one platform.

> [!IMPORTANT]
> This is an active MVP repository. The backend has modular implementation, but several planned mobile and dashboard experiences remain in progress or reserved for future integration. Feature status is described explicitly below.

## Table of contents

- [Product at a glance](#product-at-a-glance)
- [User journeys](#user-journeys)
- [System architecture](#system-architecture)
- [Repository map](#repository-map)
- [Implementation status](#implementation-status)
- [Quick start](#quick-start)
- [Environment configuration](#environment-configuration)
- [Common commands](#common-commands)
- [API overview](#api-overview)
- [Security and privacy](#security-and-privacy)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Team](#team)
- [License](#license)

## Product at a glance

| Parent or guardian | Tutor | Administrator |
| --- | --- | --- |
| Find and review approved tutor profiles | Create and maintain a tutor profile | Manage accounts and platform access |
| Submit and track tutoring requests | Submit verification documents | Review tutor profiles and documents |
| Confirm arrangements and completed sessions | Respond to tutoring requests | Moderate reports and reviews |
| Leave ratings and written reviews | Receive in-app notifications | View platform statistics |

The MVP is intentionally focused on **Jimma city**, **in-person home tutoring**, and the essential journey from discovery to completed arrangement. It does not include payments, live chat, SMS or email notifications, online tutoring, or calendar booking.

## User journeys

```mermaid
flowchart LR
    A[Parent registers] --> B[Browse approved tutors]
    B --> C[Submit tutoring request]
    C --> D{Tutor responds}
    D -->|Accept| E[Arrange session details]
    D -->|Decline| F[Request ends]
    E --> G[Confirm completion]
    G --> H[Parent leaves review]
    H --> I[Tutor rating updates]

    J[Tutor registers] --> K[Build profile]
    K --> L[Upload verification documents]
    L --> M[Admin review]
    M -->|Approve| N[Profile becomes discoverable]
    M -->|Revision or reject| O[Tutor receives feedback]
```

## System architecture

```mermaid
flowchart TB
    P[React Native + Expo mobile app]
    D[React + Vite administrator dashboard]
    W[Cloudflare scheduled Worker]
    B[Express REST API]
    M[(MongoDB Atlas)]
    S[Private Supabase Storage]

    P -->|HTTPS / JSON| B
    D -->|HTTPS / JSON| B
    W -->|Scheduled authenticated API calls| B
    B --> M
    B --> S

    subgraph Frontend
        P
        D
    end

    subgraph Shared services
        B
        W
    end
```

The backend is the single source of truth for authentication, authorization, business rules, persistence, and private document access. Mobile and dashboard clients must not connect directly to MongoDB or Supabase Storage.

### Technology stack

| Area | Technology |
| --- | --- |
| Mobile application | React Native 0.76, Expo 52 |
| Administrator dashboard | React 18, Vite 5, React Router |
| Backend API | Node.js, Express 5 |
| Database | MongoDB with Mongoose 9 |
| Private storage | Supabase Storage |
| Scheduled operations | Cloudflare Worker with Wrangler |
| Authentication | JWT access tokens and refresh sessions |
| Testing | Node test runner, Jest, Vitest, Testing Library |

## Repository map

```text
tutorlink/
├── frontend/              # React Native + Expo mobile application
├── dashboard/             # React + Vite administrator dashboard
├── backend/               # Shared Express modular-monolith API
├── scheduler/             # Cloudflare Worker for scheduled backend work
├── docs/                  # Contracts, architecture, database, and delivery docs
├── README.md              # Repository overview
└── README-INSTALL.md      # Agent-pack installation notes
```

| Component | Purpose | Start here |
| --- | --- | --- |
| [frontend](frontend/) | Parent and tutor mobile experience | [frontend/README.md](frontend/README.md) |
| [dashboard](dashboard/) | Administrator web experience | [dashboard/README.md](dashboard/README.md) |
| [backend](backend/) | Central API and business logic | [backend/README.md](backend/README.md) |
| [scheduler](scheduler/) | Scheduled cleanup and completion triggers | [scheduler/README.md](scheduler/README.md) |
| [docs](docs/) | Shared contracts and implementation plans | [docs/shared-backend-contracts/README.md](docs/shared-backend-contracts/README.md) |

## Implementation status

| Capability | Current state |
| --- | --- |
| Authentication and role authorization | Implemented in the backend |
| Parent profile API | Implemented in the backend |
| Tutor profile API | Implemented in the backend |
| Document submission and verification | Backend modules implemented; production storage decisions remain part of the contract |
| Tutoring request lifecycle | Backend modules implemented |
| Reviews and ratings | Backend modules implemented |
| In-app notifications | Backend modules implemented |
| Administration and moderation | Backend modules implemented |
| Mobile product flows | React Native foundation and role flows exist; integration remains ongoing |
| Administrator dashboard | Authentication, overview, and profile foundations exist; several management screens are placeholders |
| Tutor search | Planned; not yet a complete public route in every documented contract |

For a task-level checklist, see [docs/tasks.md](docs/tasks.md).

## Quick start

### Prerequisites

- Node.js with npm
- MongoDB or MongoDB Atlas
- Expo tooling for Android, iOS, or web development
- Cloudflare Wrangler only if running or deploying scheduled jobs

### 1. Start the backend

From the repository root:

```sh
cd backend
npm install
cp .env.example .env
npm run dev
```

Windows PowerShell:

```powershell
cd backend
npm install
Copy-Item .env.example .env
npm run dev
```

Configure `MONGODB_URI`, `JWT_ACCESS_SECRET`, and the other required values before starting against a real database.

Default endpoints:

- `http://localhost:5000/health` — liveness
- `http://localhost:5000/ready` — database readiness
- `http://localhost:5000/api/v1` — API base

### 2. Start the administrator dashboard

Open a second terminal:

```sh
cd dashboard
npm install
npm run dev
```

Copy `dashboard/.env.example` to `dashboard/.env` and keep `VITE_API_BASE_URL=http://localhost:5000/api/v1`.

### 3. Start the mobile application

Open a third terminal:

```sh
cd frontend
npm install
npm start
```

Then select Android, iOS, or web in Expo.

For a physical phone, use the PC's LAN IP in `EXPO_PUBLIC_API_BASE_URL` instead of `localhost`. The emulator addresses and JSON Server option are documented in [frontend/.env.example](frontend/.env.example).

## Environment configuration

Environment files are local only and must not be committed.

| File | Purpose |
| --- | --- |
| [backend/.env.example](backend/.env.example) | API, database, authentication, CORS, storage, and scheduler settings |
| [dashboard/.env.example](dashboard/.env.example) | Dashboard API base URL |
| [frontend/.env.example](frontend/.env.example) | Expo API URL and mock-mode configuration |
| [scheduler/wrangler.toml](scheduler/wrangler.toml) | Cloudflare Worker configuration |

### Backend values that require attention

- `MONGODB_URI` — MongoDB Atlas or local MongoDB connection
- `JWT_ACCESS_SECRET` — strong, private access-token signing secret
- `ADMIN_DASHBOARD_ORIGIN` — exact dashboard browser origin
- `TRUST_PROXY_HOPS` — actual trusted proxy count in production
- `AUTH_REFRESH_COOKIE_*` — secure refresh-session cookie behavior
- `SUPABASE_*` — private document-storage credentials
- `SCHEDULER_SECRET` — shared secret for authorized scheduled API calls

Never expose `JWT_ACCESS_SECRET`, Supabase service-role credentials, or scheduler secrets to a frontend application.

## Common commands

Run commands from the component directory unless noted otherwise.

| Component | Install | Development | Test | Build |
| --- | --- | --- | --- | --- |
| Backend | `npm install` | `npm run dev` | `npm test` | — |
| Dashboard | `npm install` | `npm run dev` | `npm test` | `npm run build` |
| Mobile app | `npm install` | `npm start` | `npm test` | Use Expo build tooling |

Backend production-style start:

```sh
cd backend
npm start
```

Mobile JSON Server:

```sh
cd frontend
npm run mock:server
```

## API overview

All application routes use the shared `/api/v1` namespace.

| Area | Base path |
| --- | --- |
| Authentication | `/api/v1/auth` |
| User accounts | `/api/v1/users` |
| Parent profiles | `/api/v1/parents` |
| Tutor profiles and verification | `/api/v1/tutors` |
| Tutoring requests | `/api/v1/requests` |
| Reviews | `/api/v1/reviews` |
| Notifications | `/api/v1/notifications` |
| Administration | `/api/v1/admin` |
| Public reports | `/api/v1/reports` |
| Internal scheduled work | `/api/v1/internal/scheduled` |

Detailed contracts are maintained in [docs/shared-backend-contracts/](docs/shared-backend-contracts/). Implementation details may advance faster than UI integration, so use the contracts and route registration in [backend/src/app.js](backend/src/app.js) as the source for mounted behavior.

## Security and privacy

- Keep MongoDB and Supabase Storage credentials off client devices.
- Restrict backend CORS to an exact administrator-dashboard origin.
- Configure trusted proxy hops explicitly in production.
- Use HTTPS and secure refresh cookies for deployed cross-origin or cross-site environments.
- Apply role authorization and sensitive-data access rules in backend modules.
- Do not store passwords, access tokens, service-role keys, or refresh secrets in source control.
- Treat phone numbers, exact addresses, verification documents, reports, and moderation records as sensitive information.

For scheduled jobs, the backend and Cloudflare Worker share `SCHEDULER_SECRET`; the secret must never be committed or placed in `wrangler.toml`.

## Documentation

- [Backend guide](backend/README.md)
- [Mobile application guide](frontend/README.md)
- [Administrator dashboard guide](dashboard/README.md)
- [Scheduler guide](scheduler/README.md)
- [Project task plan](docs/tasks.md)
- [Git workflow and collaboration](docs/gitworkflow.md)
- [Shared backend contracts](docs/shared-backend-contracts/README.md)
- [Implementation technical reference](docs/TutorLink_Implementation_Technical_Reference.md)
- [Database schema reference](docs/TutorLink_Database_Schema%20(1).md)

## Contributing

1. Start from the latest `staging` branch.
2. Create one focused, task-based branch.
3. Keep backend API changes synchronized with both frontend expectations and shared contracts.
4. Add or update focused tests with every behavior change.
5. Run the relevant component test suite before opening a pull request.
6. Protect environment files and sensitive information.
7. Obtain the required area reviewer approval before merge.

Use the [Git workflow](docs/gitworkflow.md) for branch naming, ownership, review rules, and release procedures.

## Team

TutorLink is developed by the [SPEC Developers](https://github.com/SPEC-DEVELOPERS-ORG) team at SPEC Club, Jimma University.

The project uses cross-area ownership across backend, mobile application, administrator dashboard, infrastructure, documentation, and quality integration.

## License

A license has not yet been declared for this repository. Until a license is added, default copyright restrictions apply and reuse may require explicit permission from the maintainers.
