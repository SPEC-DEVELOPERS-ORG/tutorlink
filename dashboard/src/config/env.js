const rawBaseUrl = import.meta.env.VITE_API_BASE_URL;

export const ENV = {
  API_BASE_URL: (rawBaseUrl && rawBaseUrl.trim().replace(/\/+$/, '')) || 'http://localhost:5000/api/v1',
  APP_NAME: 'TutorLink Admin',
  REQUEST_TIMEOUT_MS: 15000,
};
