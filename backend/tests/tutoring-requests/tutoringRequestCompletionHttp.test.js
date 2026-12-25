import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import express from 'express';
import { handleAppError } from '../../src/app.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';
import createTutoringRequestController from '../../src/modules/tutoring-requests/presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from '../../src/modules/tutoring-requests/presentation/tutoringRequestRoutes.js';
import createScheduledCompletionRoutes from '../../src/modules/tutoring-requests/presentation/scheduledCompletionRoutes.js';

const identities = new Map([
  ['parent-token', { userId: 'parent-user', role: 'parent' }],
  ['tutor-token', { userId: 'tutor-user', role: 'tutor' }],
  ['admin-token', { userId: 'admin-user', role: 'administrator' }],
]);
const calls = [];
let server;
let baseUrl;

function authenticate() {
  return (request, response, next) => {
    const identity = identities.get(request.get('authorization')?.replace(/^Bearer /, ''));
    if (!identity) return response.status(401).json({ success: false });
    request.auth = identity;
    return next();
  };
}

const service = {
  requestCompletion: async (...args) => { calls.push(['request', ...args]); return { status: 'Completion Pending' }; },
  confirmCompletion: async (...args) => { calls.push(['confirm', ...args]); return { status: 'Completed' }; },
  rejectCompletion: async (...args) => { calls.push(['reject', ...args]); return { status: 'Accepted' }; },
  runAutomaticCompletionBatch: async () => ({ examined: 2, completed: 2 }),
};

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/requests', createTutoringRequestRoutes({
    controller: createTutoringRequestController({ service }),
    authenticate,
    authorizeRoles,
  }));
  app.use('/api/v1/internal/scheduled', createScheduledCompletionRoutes({ service, secret: 'scheduler-secret' }));
  app.use(handleAppError);
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('completion request endpoints require a party role and pass authenticated identity', async () => {
  const denied = await fetch(`${baseUrl}/api/v1/requests/request-1/completion/request`, {
    method: 'PATCH', headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(denied.status, 403);

  const requested = await fetch(`${baseUrl}/api/v1/requests/request-1/completion/request`, {
    method: 'PATCH', headers: { Authorization: 'Bearer parent-token' },
  });
  assert.equal(requested.status, 200);
  assert.equal(calls.at(-1)[0], 'request');
  assert.equal(calls.at(-1)[2], 'parent-user');

  const confirmed = await fetch(`${baseUrl}/api/v1/requests/request-1/completion/confirm`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer tutor-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ completionAttemptId: 'attempt-1' }),
  });
  assert.equal(confirmed.status, 200);
  assert.equal(calls.at(-1)[0], 'confirm');
  assert.equal(calls.at(-1)[2], 'tutor-user');
  assert.equal(calls.at(-1)[4], 'attempt-1');

  const rejected = await fetch(`${baseUrl}/api/v1/requests/request-1/completion/reject`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer parent-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ completionAttemptId: 'attempt-2' }),
  });
  assert.equal(rejected.status, 200);
  assert.equal(calls.at(-1)[0], 'reject');
  assert.equal(calls.at(-1)[2], 'parent-user');
  assert.equal(calls.at(-1)[4], 'attempt-2');
});

test('scheduled completion endpoint requires its bearer secret', async () => {
  const denied = await fetch(`${baseUrl}/api/v1/internal/scheduled/request-completion`, { method: 'POST' });
  assert.equal(denied.status, 401);
  const allowed = await fetch(`${baseUrl}/api/v1/internal/scheduled/request-completion`, {
    method: 'POST', headers: { Authorization: 'Bearer scheduler-secret' },
  });
  assert.equal(allowed.status, 200);
  assert.deepEqual((await allowed.json()).data, { examined: 2, completed: 2 });
});
