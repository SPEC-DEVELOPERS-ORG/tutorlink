import { en } from './en';

export const messages = en;

export function t(key, fallback = '') {
  return messages[key] || fallback || key;
}
