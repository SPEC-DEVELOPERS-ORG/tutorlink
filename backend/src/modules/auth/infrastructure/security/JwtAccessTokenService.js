import { SignJWT, jwtVerify } from 'jose';
import AccessTokenService from '../../application/ports/AccessTokenService.js';

function parseExpirationSeconds(value) {
  const match = /^(\d+)(s|m|h|d)$/.exec(value);
  if (!match) {
    throw new TypeError('Access-token expiry must use seconds, minutes, hours, or days.');
  }

  const multiplier = { s: 1, m: 60, h: 3_600, d: 86_400 }[match[2]];
  const seconds = Number(match[1]) * multiplier;
  if (!Number.isSafeInteger(seconds) || seconds <= 0) {
    throw new TypeError('Access-token expiry must be a positive finite duration.');
  }

  return seconds;
}

export default class JwtAccessTokenService extends AccessTokenService {
  constructor({ secret, expiresIn = '15m', clock = () => new Date() }) {
    super();
    if (typeof secret !== 'string' || Buffer.byteLength(secret, 'utf8') < 32) {
      throw new TypeError('The JWT access-token secret must contain at least 32 bytes.');
    }

    this.key = new TextEncoder().encode(secret);
    this.expiresInSeconds = parseExpirationSeconds(expiresIn);
    this.clock = clock;
  }

  async issue({ userId, role, sessionId, issuedAt = this.clock() }) {
    return new SignJWT({ role, sid: sessionId })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setSubject(userId)
      .setIssuedAt(Math.floor(issuedAt.getTime() / 1000))
      .setExpirationTime(
        Math.floor(issuedAt.getTime() / 1000) + this.expiresInSeconds,
      )
      .sign(this.key);
  }

  async verify(accessToken) {
    const { payload } = await jwtVerify(accessToken, this.key, {
      algorithms: ['HS256'],
      currentDate: this.clock(),
    });

    return {
      userId: payload.sub,
      role: payload.role,
      sessionId: payload.sid,
    };
  }
}
