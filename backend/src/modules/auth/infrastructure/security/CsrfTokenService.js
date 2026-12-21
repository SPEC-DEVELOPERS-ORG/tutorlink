import { createHmac, timingSafeEqual } from 'node:crypto';

export default class CsrfTokenService {
  constructor(accessTokenSecret) {
    if (typeof accessTokenSecret !== 'string' || accessTokenSecret.length < 32) {
      throw new TypeError('The CSRF signing secret is not configured.');
    }

    this.key = createHmac('sha256', accessTokenSecret)
      .update('tutorlink:dashboard-csrf:v1', 'utf8')
      .digest();
  }

  create(refreshToken) {
    if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
      throw new TypeError('A refresh token is required to create a CSRF token.');
    }

    return createHmac('sha256', this.key)
      .update(refreshToken, 'utf8')
      .digest('base64url');
  }

  verify(refreshToken, candidate) {
    if (typeof candidate !== 'string' || candidate.length === 0) return false;

    const expected = Buffer.from(this.create(refreshToken), 'base64url');
    const received = Buffer.from(candidate, 'base64url');
    return expected.length === received.length && timingSafeEqual(expected, received);
  }
}
