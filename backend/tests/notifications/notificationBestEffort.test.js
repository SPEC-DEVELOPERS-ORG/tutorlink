import assert from 'node:assert/strict';
import test from 'node:test';
import createRequestNotificationService from '../../src/modules/notifications/application/requestNotificationService.js';

test('notification creation forwards transaction options and returns the created record', async () => {
  const event = { eventType: 'WarningIssued', userId: 'user-1' };
  const options = { session: { id: 'session-1' } };
  const created = { ...event, id: 'notification-1' };
  const calls = [];
  const service = createRequestNotificationService({
    Notification: { async create(...args) { calls.push(args); return [created]; } },
  });

  assert.equal(await service.create(event, options), created);
  assert.deepEqual(calls, [[[event], options]]);
});

test('duplicate notification writes are idempotent while other failures propagate', async () => {
  const duplicate = Object.assign(new Error('duplicate'), { code: 11000 });
  const unavailable = Object.assign(new Error('database unavailable'), { code: 'DB_UNAVAILABLE' });
  let failure = duplicate;
  const logged = [];
  const service = createRequestNotificationService({
    Notification: { async create() { throw failure; } },
    logger: { error: (...args) => logged.push(args) },
  });
  const event = { eventType: 'WarningIssued' };

  assert.equal(await service.create(event), null);
  assert.equal(await service.createBestEffort(event), null);
  assert.deepEqual(logged, []);
  failure = unavailable;
  await assert.rejects(service.create(event), (error) => error === unavailable);
});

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
