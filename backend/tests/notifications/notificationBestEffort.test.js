import assert from 'node:assert/strict';
import test from 'node:test';
import createRequestNotificationService from '../../src/modules/notifications/application/requestNotificationService.js';

test('best-effort notification creation reports failure without throwing', async () => {
  const logged = [];
  const service = createRequestNotificationService({
    Notification: {
      async create() { throw Object.assign(new Error('database unavailable'), { code: 'DB_UNAVAILABLE' }); },
    },
    logger: { error: (...args) => logged.push(args) },
  });
  const result = await service.createBestEffort({
    eventType: 'WarningIssued',
    userId: 'private-user-id',
    message: 'Private notification message.',
  });
  assert.equal(result, null);
  assert.deepEqual(logged, [[
    'In-app notification delivery failed.',
    { eventType: 'WarningIssued', code: 'DB_UNAVAILABLE' },
  ]]);
  assert.equal(JSON.stringify(logged).includes('private-user-id'), false);
  assert.equal(JSON.stringify(logged).includes('Private notification message.'), false);
});
