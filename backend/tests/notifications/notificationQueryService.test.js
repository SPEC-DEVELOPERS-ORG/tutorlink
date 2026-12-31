import assert from 'node:assert/strict';
import test from 'node:test';
import createNotificationQueryService from '../../src/modules/notifications/application/notificationQueryService.js';

function makeQuery(result, calls, name) {
  const query = {
    select(value) {
      calls[`${name}Projection`] = value;
      return this;
    },
    sort(value) {
      calls.sort = value;
      return this;
    },
    skip(value) {
      calls.skip = value;
      return this;
    },
    limit(value) {
      calls.limit = value;
      return this;
    },
    lean() {
      calls.lean = true;
      return this;
    },
    exec: async () => result,
  };
  return query;
}

test('notification listing scopes queries to the owner and returns global unread count with an allow-listed DTO', async () => {
  const userId = 'parent-1';
  const calls = { countFilters: [] };
  const Notification = {
    find(filter) {
      calls.findFilter = filter;
      return makeQuery([{
        _id: 'notification-1',
        userId,
        eventType: 'NewTutoringRequest',
        message: 'A new request is available.',
        relatedResourceType: 'tutoringRequest',
        relatedResourceId: 'request-1',
        completionAttemptId: 'completion-attempt-1',
        isRead: false,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        deduplicationKey: 'private-key',
      }], calls, 'find');
    },
    countDocuments(filter) {
      calls.countFilters.push(filter);
      return makeQuery(calls.countFilters.length === 1 ? 12 : 7, calls, `count${calls.countFilters.length}`);
    },
  };
  const service = createNotificationQueryService({ Notification });

  const result = await service.listOwnNotifications(userId, { page: 2, limit: 5 });

  assert.deepEqual(calls.findFilter, { userId });
  assert.deepEqual(calls.countFilters, [{ userId }, { userId, isRead: false }]);
  assert.deepEqual(calls.sort, { createdAt: -1, _id: -1 });
  assert.equal(calls.skip, 5);
  assert.equal(calls.limit, 5);
  assert.deepEqual(result.pagination, { page: 2, limit: 5, totalItems: 12, totalPages: 3 });
  assert.equal(result.unreadCount, 7);
  assert.deepEqual(result.data[0], {
    id: 'notification-1',
    eventType: 'NewTutoringRequest',
    message: 'A new request is available.',
    isRead: false,
    createdAt: new Date('2025-01-01T00:00:00.000Z'),
    relatedResourceType: 'tutoringRequest',
    relatedResourceId: 'request-1',
    completionAttemptId: 'completion-attempt-1',
  });
  assert.equal('userId' in result.data[0], false);
  assert.equal('deduplicationKey' in result.data[0], false);
});

test('mark-read scopes the update to the owner and is safe to repeat', async () => {
  const userId = 'parent-1';
  const calls = {};
  const Notification = {
    findOneAndUpdate(filter, update, options) {
      calls.update = { filter, update, options };
      return makeQuery({
        _id: '0123456789abcdef01234567',
        userId,
        eventType: 'ReviewAvailable',
        message: 'A review is available.',
        isRead: true,
        createdAt: new Date('2025-01-01T00:00:00.000Z'),
        deduplicationKey: 'private-key',
      }, calls, 'update');
    },
  };
  const service = createNotificationQueryService({ Notification });

  const result = await service.markOwnNotificationRead('0123456789abcdef01234567', userId);
  const repeatedResult = await service.markOwnNotificationRead('0123456789abcdef01234567', userId);

  assert.deepEqual(calls.update, {
    filter: { _id: '0123456789abcdef01234567', userId },
    update: { $set: { isRead: true } },
    options: { new: true },
  });
  assert.equal(result.isRead, true);
  assert.equal(repeatedResult.isRead, true);
  assert.equal('deduplicationKey' in result, false);
});

test('mark-read returns not found for invalid or non-owned notification IDs', async () => {
  let updateCalls = 0;
  const Notification = {
    findOneAndUpdate() {
      updateCalls += 1;
      return makeQuery(null, {}, 'update');
    },
  };
  const service = createNotificationQueryService({ Notification });

  assert.equal(await service.markOwnNotificationRead('invalid-id', 'parent-1'), null);
  assert.equal(await service.markOwnNotificationRead('0123456789abcdef01234567', 'parent-1'), null);
  assert.equal(updateCalls, 1);
});

test('mark-all updates only the owner’s unread notifications and reports the modified count', async () => {
  const calls = {};
  let modifiedCount = 1;
  const Notification = {
    updateMany(filter, update) {
      calls.update = { filter, update };
      const result = makeQuery({ modifiedCount }, calls, 'update');
      modifiedCount = 0;
      return result;
    },
  };
  const service = createNotificationQueryService({ Notification });

  assert.deepEqual(await service.markAllOwnNotificationsRead('parent-1'), { updatedCount: 1 });
  assert.deepEqual(await service.markAllOwnNotificationsRead('parent-1'), { updatedCount: 0 });
  assert.deepEqual(calls.update, {
    filter: { userId: 'parent-1', isRead: false },
    update: { $set: { isRead: true } },
  });
});

test('empty notification inbox uses default pagination and has no pages', async () => {
  const calls = { countFilters: [] };
  const service = createNotificationQueryService({
    Notification: {
      find: () => makeQuery([], calls, 'find'),
      countDocuments(filter) {
        calls.countFilters.push(filter);
        return makeQuery(0, calls, 'count');
      },
    },
  });

  assert.deepEqual(await service.listOwnNotifications('owner'), {
    data: [],
    pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 0 },
    unreadCount: 0,
  });
  assert.equal(calls.skip, 0);
  assert.equal(calls.limit, 20);
  assert.deepEqual(calls.countFilters, [{ userId: 'owner' }, { userId: 'owner', isRead: false }]);
});
