# TutorLink — Mobile Application (`frontend/`)

React Native + Expo mobile application foundation for Parents/Guardians and Tutors in Jimma city, Ethiopia. Connects to the shared TutorLink backend REST API (`/api/v1`).

## Initial Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Configure environment variables locally (do not commit `.env` files):
   - Set `EXPO_PUBLIC_API_BASE_URL` to the backend `/api/v1` base URL.
3. Start Expo:
   ```bash
   npm start
   ```
   - Android: `npm run android`
   - iOS: `npm run ios`
   - Web: `npm run web`

## Scripts

- `npm test` — Run Jest + React Native Testing Library suite (`tests/`).

## Folder Structure (Setup Stage)

- `src/config/` — Environment (`env.js`) and domain constants (`constants.js`).
- `src/theme/` — Design tokens, typography, and common styles (`tokens.js`, `typography.js`, `commonStyles.js`).
- `src/i18n/` — Localization foundation (`index.js`, `en.js`).
- `src/context/`, `src/services/`, `src/utils/` — Placeholder modules for auth/notification contexts, API/storage services, and validators/formatters.
- `src/components/` — Placeholder shared reusable mobile UI components.
- `src/navigation/` — Placeholder navigators (`RootNavigator`, `AuthNavigator`, `ParentNavigator`, `TutorNavigator`).
- `src/features/` — Placeholder feature modules (`auth`, `tutor-profile`, `search`, `parent`, `request-form`, `requests`, `reviews`, `notifications`, `help`).
- `tests/` — Placeholder mobile test directory.
