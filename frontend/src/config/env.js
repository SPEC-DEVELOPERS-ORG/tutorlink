const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;

export const ENV = {
  API_BASE_URL: (rawBaseUrl && rawBaseUrl.trim().replace(/\/+$/, '')) || 'http://localhost:5000/api/v1',
  REQUEST_TIMEOUT_MS: 15000,
};
