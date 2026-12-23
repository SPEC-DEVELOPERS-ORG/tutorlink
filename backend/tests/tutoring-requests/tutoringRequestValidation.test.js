import assert from 'node:assert/strict';
import test from 'node:test';
import { MAX_REQUEST_PAGE_SIZE, validateRequestListQuery } from '../../src/modules/tutoring-requests/presentation/tutoringRequestValidation.js';

test('request list pagination defaults to page 1 and limit 20', () => {
  assert.deepEqual(validateRequestListQuery({}), { page: 1, limit: 20 });
});

test('request list pagination accepts positive integer pages and caps limit at 50', () => {
  assert.equal(MAX_REQUEST_PAGE_SIZE, 50);
  assert.deepEqual(validateRequestListQuery({ page: '3', limit: '50' }), { page: 3, limit: 50 });
});

test('request list pagination rejects malformed, excessive, and unsupported parameters', () => {
  for (const query of [
    { page: '0' },
    { page: '1.5' },
    { limit: '51' },
    { sort: 'newest' },
    { page: '9007199254740991', limit: '50' },
  ]) {
    assert.throws(() => validateRequestListQuery(query), (error) =>
      error.code === 'VALIDATION_FAILED' && error.statusCode === 400);
  }
});
