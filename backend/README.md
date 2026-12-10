# TutorLink — Backend

The centralized backend API for TutorLink. Both the [frontend](../frontend) and [dashboard](../dashboard) connect to this same backend. Separate backends must not be created.

## Responsibilities

The backend is the single source of truth for shared application services and business logic.

- **Database:** Data models, migrations, and persistence.
- **Authentication & authorization:** Identity, sessions, and permission checks.
- **Shared services:** Reusable domain and infrastructure logic.
- **APIs:** Interfaces consumed by the frontend and dashboard.
- **Business logic:** Centralized application rules and workflows.

These responsibilities describe the overall backend scope; not all modules have been implemented yet.

## Technology

- Node.js
- Express
- ES Modules
- Helmet — security headers
- CORS — allowed client origins
- dotenv — environment configuration

## Prerequisites

- Node.js 24 or compatible supported version
- npm

## Setup

From the `backend/` directory, install dependencies:

```bash
npm install
```

Create a `.env` file using `.env.example` as a reference.

Configure the environment:

```env
NODE_ENV=development
PORT=3000
FRONTEND_ORIGIN=http://localhost:5173
DASHBOARD_ORIGIN=http://localhost:5174
```

Keep `.env` and all credentials out of version control.

## Running the Backend

Start the server:

```bash
npm start
```

Start in development mode with automatic restarts:

```bash
npm run dev
```

The default development server runs at:

`http://localhost:3000`

## Health Check

Endpoint:

`GET /health`

Example response:

```json
{
  "status": "success",
  "message": "TutorLink backend is running"
}
```

## Development Configuration

Default local development ports:

| Application | Port |
|---|---:|
| Backend | 3000 |
| Frontend | 5173 |
| Dashboard | 5174 |

CORS allows the configured frontend and dashboard origins. JSON request bodies are limited to 10 KB.

## Architecture Rule

The frontend and dashboard must use the same centralized backend for APIs, authentication, authorization, and shared business logic. Neither application should create a separate backend or bypass the backend to access the database directly.

## Current Status

The initial backend infrastructure is established, including the Express server, environment configuration, security headers, CORS, health endpoint, request-size limit, error handling, and graceful shutdown.

Database integration, authentication, and application-specific API modules remain part of subsequent development work.