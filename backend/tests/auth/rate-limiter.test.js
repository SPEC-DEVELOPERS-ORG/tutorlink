import assert from 'node:assert/strict';
import test from 'node:test';

import createRateLimiter from '../../src/modules/auth/presentation/middleware/createRateLimiter.js';

test('rate limiter reports an error after the configured number of attempts', async () => {
  const rateLimiter = createRateLimiter({ windowMs: 60_000, limit: 1 });
  const invoke = () => {
    const request = {
      app: { get: () => false },
      headers: {},
      ip: '127.0.0.1',
      method: 'POST',
      originalUrl: '/auth/login',
      path: '/auth/login',
      socket: { remoteAddress: '127.0.0.1' },
    };
    const response = {
      headers: new Map(),
      statusCode: 200,
      writableEnded: false,
      getHeader(name) {
        return this.headers.get(name);
      },
      append(name, value) {
        const previous = this.headers.get(name);
        this.headers.set(name, previous ? `${previous}, ${value}` : value);
      },
      setHeader(name, value) {
        this.headers.set(name, value);
      },
      status(statusCode) {
        this.statusCode = statusCode;
        return this;
      },
      send() {
        this.writableEnded = true;
      },
    };

    return new Promise((resolve, reject) => {
      rateLimiter(request, response, (error) => {
        if (error) return resolve({ error, response });
        return resolve({ error: null, response });
      }).catch(reject);
    });
  };

  const first = await invoke();
  const second = await invoke();

  assert.equal(first.error, null);
  assert.equal(second.error.code, 'RATE_LIMIT_EXCEEDED');
  assert.equal(second.response.getHeader('Retry-After') != null, true);
});

test('rate limiter refuses invalid configuration', () => {
  assert.throws(
    () => createRateLimiter({ windowMs: 0, limit: 1 }),
    /positive integer/,
  );
  assert.throws(
    () => createRateLimiter({ windowMs: 1_000, limit: 0 }),
    /positive integer/,
  );
});
