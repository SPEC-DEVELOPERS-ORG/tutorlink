import { en } from './en';

export const messages = en;

export function t(path, fallback = '') {
  const parts = path.split('.');
  let cur = messages;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in cur) {
      cur = cur[part];
    } else {
      return fallback || path;
    }
  }
  return typeof cur === 'string' ? cur : fallback || path;
}
