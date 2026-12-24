import { en } from './en';

export const messages = en;

function resolveKey(source, key) {
  if (!source || typeof key !== 'string') return undefined;
  if (Object.prototype.hasOwnProperty.call(source, key)) {
    return source[key];
  }
  const parts = key.split('.');
  let current = source;
  for (const part of parts) {
    if (current && typeof current === 'object' && Object.prototype.hasOwnProperty.call(current, part)) {
      current = current[part];
    } else {
      return undefined;
    }
  }
  return current;
}

function interpolate(template, params) {
  if (typeof template !== 'string' || !params || typeof params !== 'object') {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (_, token) => {
    if (params[token] === undefined || params[token] === null) return '';
    return String(params[token]);
  });
}

export function t(key, paramsOrFallback = '') {
  const value = resolveKey(messages, key);
  if (typeof value === 'string') {
    if (paramsOrFallback && typeof paramsOrFallback === 'object') {
      return interpolate(value, paramsOrFallback);
    }
    return value;
  }
  if (typeof paramsOrFallback === 'string' && paramsOrFallback) {
    return paramsOrFallback;
  }
  return key;
}

export function getErrorMessage(code, fallback) {
  if (code) {
    const mapped = resolveKey(messages, `errors.${code}`);
    if (typeof mapped === 'string') {
      return mapped;
    }
  }
  if (typeof fallback === 'string' && fallback) {
    return fallback;
  }
  return resolveKey(messages, 'errors.DEFAULT') || 'Something went wrong. Please try again.';
}
