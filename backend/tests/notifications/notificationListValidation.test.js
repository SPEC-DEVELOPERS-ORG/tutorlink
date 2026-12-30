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

test('pagination checks the safe offset boundary and reports both invalid fields', () => {
  assert.deepEqual(validateNotificationListQuery({ page: '4503599627370496', limit: '2' }), {
    value: { page: 4503599627370496, limit: 2 },
  });
  assert.deepEqual(validateNotificationListQuery({ page: '4503599627370497', limit: '2' }), {
    errors: [{ field: 'page', message: 'Use a smaller page number.' }],
  });
  assert.deepEqual(validateNotificationListQuery({ page: '-1', limit: '51' }), {
    errors: [
      { field: 'page', message: 'Use a positive integer.' },
      { field: 'limit', message: 'Use a positive integer no greater than 50.' },
    ],
  });
  for (const page of ['', '01', ' 1', '+1', ['1', '2'], '9007199254740992']) {
    assert.equal(validateNotificationListQuery({ page }).errors[0].field, 'page');
  }
});
