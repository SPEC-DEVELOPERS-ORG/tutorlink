import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import createNotificationController from '../../src/modules/notifications/presentation/notificationController.js';
import createNotificationRoutes from '../../src/modules/notifications/presentation/notificationRoutes.js';

function listen(app) {
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
    server.once('error', reject);
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

test('notification routes authenticate, validate pagination, and return the global unread count', async () => {
  const calls = [];
  const service = {
    async listOwnNotifications(userId, query) {
      calls.push({ operation: 'list', userId, query });
      return {
        data: [],
        pagination: { page: query.page, limit: query.limit, totalItems: 0, totalPages: 0 },
        unreadCount: 9,
      };
    },
    async markOwnNotificationRead(notificationId, userId) {
      calls.push({ operation: 'read', notificationId, userId });
      return null;
    },
    async markAllOwnNotificationsRead(userId) {
      calls.push({ operation: 'read-all', userId });
      return { updatedCount: 2 };
    },
  };
  const app = express();
  app.use(createNotificationRoutes({
    controller: createNotificationController({ service }),
    authenticate: () => (request, response, next) => {
      if (request.get('Authorization') !== 'Bearer valid-token') {
        return response.status(401).json({ success: false, code: 'AUTHENTICATION_REQUIRED' });
      }
      request.auth = { userId: 'owner-1' };
      return next();
    },
  }));
  const server = await listen(app);
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  try {
    const unauthorized = await fetch(`${baseUrl}/`);
    assert.equal(unauthorized.status, 401);
    assert.equal(calls.length, 0);

    const listResponse = await fetch(`${baseUrl}/?page=2&limit=5`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    const listBody = await listResponse.json();
    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.headers.get('cache-control'), 'no-store');
    assert.equal(listBody.data.unreadCount, 9);
    assert.deepEqual(listBody.data.data, []);
    assert.deepEqual(calls[0], {
      operation: 'list',
      userId: 'owner-1',
      query: { page: 2, limit: 5 },
    });

    const invalidQuery = await fetch(`${baseUrl}/?sort=oldest`, {
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(invalidQuery.status, 400);
    assert.equal(invalidQuery.headers.get('cache-control'), 'no-store');

    const readAllResponse = await fetch(`${baseUrl}/read-all`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.deepEqual(await readAllResponse.json(), { success: true, data: { updatedCount: 2 } });

    const missingResponse = await fetch(`${baseUrl}/not-owned/read`, {
      method: 'PATCH',
      headers: { Authorization: 'Bearer valid-token' },
    });
    assert.equal(missingResponse.status, 404);
    assert.deepEqual(calls.slice(1), [
      { operation: 'read-all', userId: 'owner-1' },
      { operation: 'read', notificationId: 'not-owned', userId: 'owner-1' },
    ]);
  } finally {
    await close(server);
  }
});
