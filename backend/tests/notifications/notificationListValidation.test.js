import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_NOTIFICATION_PAGE_SIZE,
  validateNotificationListQuery,
} from '../../src/modules/notifications/presentation/notificationListValidation.js';

test('notification pagination defaults and accepts a bounded page size', () => {
  assert.equal(MAX_NOTIFICATION_PAGE_SIZE, 50);
  assert.deepEqual(validateNotificationListQuery({}), { value: { page: 1, limit: 20 } });
  assert.deepEqual(
    validateNotificationListQuery({ page: '3', limit: '50' }),
    { value: { page: 3, limit: 50 } },
  );
});

test('notification pagination rejects malformed, excessive, and unsupported query parameters', () => {
  for (const query of [
    { page: '0' },
    { page: '1.5' },
    { limit: '51' },
    { sort: 'oldest' },
    { page: '9007199254740991' },
  ]) {
    assert.ok(validateNotificationListQuery(query).errors?.length);
  }
});
