import { ENV } from '../config/env';
import { ApiError } from '../services/apiClient';
import { simulateDelay } from './mockStore';

const handlers = new Map();

function buildHandlerKey(method, path) {
  const normalizedMethod = String(method || 'GET').toUpperCase();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${normalizedMethod} ${normalizedPath}`;
}

export function isMockModeEnabled() {
  return Boolean(ENV.USE_MOCKS);
}

/**
 * Registers a mock handler for a documented API route.
 * Kept strictly separate from src/services/apiClient.js.
 */
export function registerMockHandler(method, path, handler) {
  if (typeof handler !== 'function') {
    throw new TypeError('Mock handler must be a function.');
  }
  handlers.set(buildHandlerKey(method, path), handler);
}

export function clearMockHandlers() {
  handlers.clear();
}

export async function handleMockRequest(path, options = {}) {
  const { method = 'GET', delayMs = 0 } = options;
  await simulateDelay(delayMs);

  const key = buildHandlerKey(method, path);
  const handler = handlers.get(key);

  if (!handler) {
    throw new ApiError({
      status: 404,
      code: 'ENDPOINT_UNAVAILABLE',
      message: `No mock handler registered for ${key}.`,
      isEndpointUnavailable: true,
    });
  }

  const result = await handler(options);

  if (result && typeof result === 'object' && 'success' in result) {
    if (!result.success) {
      throw new ApiError({
        status: result.status || 400,
        code: result.code || 'VALIDATION_ERROR',
        message: result.message || 'Mock request failed.',
        details: result.errors,
      });
    }
    return result.data;
  }

  return result;
}
