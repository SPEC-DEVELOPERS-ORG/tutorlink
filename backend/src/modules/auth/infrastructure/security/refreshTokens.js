import { createHash, randomBytes } from 'node:crypto';

export function createRefreshToken() {
  return randomBytes(32).toString('base64url');
}

export function hashRefreshToken(refreshToken) {
  if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
    throw new TypeError('A refresh token is required.');
  }

  return createHash('sha256').update(refreshToken, 'utf8').digest('hex');
}
