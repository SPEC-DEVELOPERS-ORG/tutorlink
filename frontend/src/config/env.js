const rawBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
const rawUseMocks = process.env.EXPO_PUBLIC_USE_MOCKS;
const isProduction = process.env.NODE_ENV === 'production';
const normalized = rawBaseUrl ? rawBaseUrl.trim().replace(/\/+$/, '') : null;
const useMocks = String(rawUseMocks || '').trim().toLowerCase() === 'true';

if (isProduction && useMocks) {
  throw new Error('EXPO_PUBLIC_USE_MOCKS cannot be enabled in production builds.');
}

let apiBaseUrl;
if (normalized) {
  if (isProduction && !normalized.startsWith('https://')) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL must use https:// in production builds.');
  }
  apiBaseUrl = normalized;
} else if (isProduction) {
  throw new Error('EXPO_PUBLIC_API_BASE_URL is required in production builds.');
} else {
  apiBaseUrl = 'http://localhost:5000/api/v1';
}

export const ENV = {
  API_BASE_URL: apiBaseUrl,
  REQUEST_TIMEOUT_MS: 15000,
  USE_MOCKS: useMocks,
};
