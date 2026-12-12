# TutorLink Mobile Frontend — Ownership & Conventions

- **Hawetu**: Mobile foundation (`src/config`, `src/theme`, `src/context/AuthContext.js`, `src/navigation`), `src/features/auth`, `src/features/tutor-profile`, `src/features/search`.
- **Robe**: `src/features/parent`, `src/features/requests`, `src/features/reviews`, `src/features/notifications`, `src/context/NotificationContext.js`.
- **Ayana**: Reusable UI (`src/components`), `src/features/request-form`, `src/features/help`, and mobile tests (`tests/`).
- **Backend Boundary**: Communicate strictly via `EXPO_PUBLIC_API_BASE_URL` (`/api/v1`). Never connect directly to MongoDB Atlas or Cloudflare R2.
