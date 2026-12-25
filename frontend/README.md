# TutorLink Mobile App

The React Native and Expo mobile application for TutorLink parents, guardians, and tutors in Jimma city, Ethiopia.

The app provides role-aware authentication, parent account and profile flows, tutor profile and document workflows, tutor discovery, tutoring requests, reviews, and notifications. It uses the shared TutorLink REST API and must not connect directly to MongoDB or private document storage.

## Table of contents

- [Technology](#technology)
- [User experience](#user-experience)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Local setup](#local-setup)
- [Environment configuration](#environment-configuration)
- [Backend and mock modes](#backend-and-mock-modes)
- [Available scripts](#available-scripts)
- [Testing](#testing)
- [Platform notes](#platform-notes)
- [Security notes](#security-notes)
- [Project references](#project-references)

## Technology

| Area | Technology |
| --- | --- |
| Framework | React Native 0.76 |
| Development platform | Expo 52 |
| Navigation | React Navigation 7 |
| State and context | React Context |
| Secure storage | Expo SecureStore |
| API communication | Fetch with the TutorLink API client |
| HTTP mock server | JSON Server |
| Testing | Jest, Jest Expo, React Native Testing Library |

## User experience

The application selects its navigation flow from the authenticated user's role.

| Role | Current mobile experience |
| --- | --- |
| Guest | Login and registration |
| Parent or guardian | Profile management, account settings, password changes, tutor discovery, and request-related flows |
| Tutor | Profile management, document submission and status, account settings, and password changes |
| Administrator | Redirected to the administrator web dashboard rather than supported by the mobile app |

The mobile app also restores saved sessions, refreshes expired access tokens, supports mandatory password changes, and handles network, timeout, authorization, and session-expiration states through shared API and context utilities.

## Architecture

```text
frontend/
├── App.js                 # Application providers and status bar
├── index.js               # Expo entry point
├── src/
│   ├── components/        # Shared mobile UI components
│   ├── config/            # Environment and domain constants
│   ├── context/           # Authentication context
│   ├── features/          # Auth, profile, search, request, review, and notification flows
│   ├── navigation/        # Role-aware React Navigation stacks
│   ├── services/          # API client, storage, and reference services
│   ├── theme/             # Colors, spacing, typography, and shared styles
│   ├── i18n/              # Localization foundation
│   ├── utils/             # Shared validation and formatting helpers
│   └── mocks/             # Local mock data
├── mock-server/
├── tests/
└── assets/
```

`App.js` initializes the safe-area provider and authentication context. `RootNavigator` chooses authentication, parent, tutor, administrator, or session-recovery navigation based on the current session.

API requests pass through `src/services/apiClient.js`, which:

- Builds `/api/v1` request URLs
- Adds bearer access tokens
- Adds the mobile client header
- Attempts an access-token refresh after supported authentication failures
- Converts network, timeout, endpoint, and HTTP errors into `ApiError`
- Coordinates unauthorized-session handling

## Project structure

| Directory | Purpose |
| --- | --- |
| `src/features/auth/` | Login, registration, password change, and authentication API |
| `src/features/parent/` | Parent profile, account, and profile validation |
| `src/features/tutor-profile/` | Tutor profile, document, status, and profile API |
| `src/features/search/` | Tutor search, filters, tutor cards, and detail screens |
| `src/features/request-form/` | Tutoring-request form and validation |
| `src/features/reviews/` | Review submission and tutor review screens |
| `src/features/notifications/` | Notification screens, API, and labels |
| `src/navigation/` | Guest, parent, and tutor navigators |
| `src/components/` | Shared buttons, containers, loading states, and UI elements |
| `src/theme/` | Design tokens and shared styles |
| `src/services/` | API, authentication storage, and reference data |
| `mock-server/` | Standalone JSON Server for local profile and API testing |
| `tests/` | Jest and React Native Testing Library suites |

## Prerequisites

- Node.js with npm
- Expo CLI support from the installed Expo package
- Android Studio and an emulator, or a physical Android device
- Xcode only for iOS development on macOS
- The TutorLink backend, or JSON Server for supported standalone mock flows

No separate Expo global CLI installation is required by this package; use the npm scripts or `npx expo`.

## Local setup

From the repository root:

```sh
cd frontend
npm install
cp .env.example .env
npm start
```

Windows PowerShell:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm start
```

Expo will display the available launch targets. Start a specific platform directly with:

```sh
npm run android
npm run ios
npm run web
```

If a physical phone is used, set `EXPO_PUBLIC_API_BASE_URL` to the PC's LAN IP instead of `localhost`.

## Environment configuration

Copy [`.env.example`](.env.example) to `.env` and configure the local API mode.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_API_BASE_URL` | Public API base URL, including `/api/v1` |
| `EXPO_PUBLIC_USE_MOCKS` | Enables the in-memory mock implementation where supported |
| `MOCK_SERVER_PORT` | Optional JSON Server port override |
| `MOCK_SERVER_HOST` | Optional JSON Server host override |

### Device-specific real-backend addresses

| Environment | Example API URL |
| --- | --- |
| Web or iOS simulator | `http://localhost:5000/api/v1` |
| Android emulator | `http://10.0.2.2:5000/api/v1` |
| Physical phone on the same Wi-Fi network | `http://<YOUR-PC-WIFI-IP>:5000/api/v1` |

The API URL must use HTTPS in production builds. `EXPO_PUBLIC_USE_MOCKS=true` is rejected in production builds.

Never put backend secrets, MongoDB credentials, Supabase service-role keys, or scheduler secrets in an Expo public environment variable.

## Backend and mock modes

### Real TutorLink backend

Configure the backend API URL and start the backend:

```sh
cd backend
npm install
npm run dev
```

Then configure `frontend/.env`:

```dotenv
EXPO_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
EXPO_PUBLIC_USE_MOCKS=false
```

For a physical Android device or emulator, use the appropriate URL described above.

### Local JSON Server

Start JSON Server in one terminal:

```sh
cd frontend
npm run mock:server
```

In `frontend/.env`, use a matching API URL:

```dotenv
EXPO_PUBLIC_API_BASE_URL=http://localhost:3001/api/v1
EXPO_PUBLIC_USE_MOCKS=false
```

JSON Server is intended for standalone local profile testing. Its supported surface is limited and it is not a substitute for backend authorization, database persistence, document storage, or production state rules.

The mock server listens on port `3001` by default. Pre-seeded and local test credentials are development-only fixtures and must not be used as real accounts.

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start Expo |
| `npm run android` | Start Expo and launch Android |
| `npm run ios` | Start Expo and launch iOS |
| `npm run web` | Start Expo and launch web |
| `npm test` | Run Jest tests once |
| `npm run test:watch` | Run Jest in watch mode |
| `npm run mock:server` | Start the local JSON Server |

Run all mobile commands from `frontend/`.

## Testing

Run the complete mobile test suite:

```sh
npm test
```

Run it in watch mode during development:

```sh
npm run test:watch
```

Tests cover API client behavior, authentication, navigation, parent and tutor profiles, tutoring-request forms, reviews, notifications, shared components, and role flows.

When changing a screen or feature, verify:

- Loading, empty, success, and error states
- Missing or expired authentication
- Parent-only and tutor-only navigation
- API validation failures
- Network and timeout failures
- Secure-session behavior
- Android, iOS, and web compatibility where applicable

## Platform notes

- Expo SecureStore is used for mobile session storage; web support and storage behavior should be checked against the configured Expo runtime.
- Physical devices require the PC and device to be reachable on the same network.
- Android emulator and physical-phone URLs are not interchangeable.
- iOS development requires macOS and Xcode for native simulator workflows.
- Web is supported for development and testing, but the primary product experience is React Native mobile.
- Administrator accounts use the TutorLink web dashboard and are intentionally not given a mobile administrator navigator.

## Security notes

- Never commit `.env` or real session credentials
- Treat public Expo environment variables as visible to the client
- Keep API secrets and private storage credentials in the backend
- Do not store passwords or service secrets in source-controlled mock data
- Let the backend enforce role and resource authorization
- Clear or rotate sessions after logout and password changes
- Verify any physical-device API URL over the correct trusted network

## Project references

- [`../backend/README.md`](../backend/README.md) — backend setup and API
- [`../dashboard/README.md`](../dashboard/README.md) — administrator web dashboard
- [`../docs/tasks.md`](../docs/tasks.md) — project task plan
- [`../docs/gitworkflow.md`](../docs/gitworkflow.md) — branches, ownership, reviews, and releases
- [`../docs/shared-backend-contracts/README.md`](../docs/shared-backend-contracts/README.md) — shared backend contracts
- [`../docs/shared-backend-contracts/01-API-Contract.md`](../docs/shared-backend-contracts/01-API-Contract.md) — API conventions
