import assert from 'node:assert/strict';
import test from 'node:test';
import createTutoringRequestController from '../../src/modules/tutoring-requests/presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from '../../src/modules/tutoring-requests/presentation/tutoringRequestRoutes.js';

function responseRecorder() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    status(value) { this.statusCode = value; return this; },
    set(name, value) { this.headers[name] = value; return this; },
    json(value) { this.body = value; return this; },
  };
}

test('request route table applies the documented roles to lifecycle operations', () => {
  const controller = Object.fromEntries([
    'create', 'list', 'get', 'accept', 'decline', 'withdraw', 'cancel',
    'requestCompletion', 'confirmCompletion', 'rejectCompletion',
  ]
  const controller = Object.fromEntries(['create', 'list', 'get', 'accept', 'decline', 'withdraw', 'cancel', 'complete', 'confirmCompletion', 'rejectCompletion']
    .map((name) => [name, () => {}]));
  const authenticate = () => () => {};
  const authorizeRoles = (...roles) => Object.assign(() => {}, { allowedRoles: roles });
  const router = createTutoringRequestRoutes({ controller, authenticate, authorizeRoles });
  const routes = new Map(router.stack.filter((layer) => layer.route).map((layer) => [
    `${Object.keys(layer.route.methods)[0].toUpperCase()} ${layer.route.path}`,
    layer.route.stack.find((item) => item.handle.allowedRoles)?.handle.allowedRoles,
  ]));

  assert.deepEqual(routes.get('POST /'), ['parent']);
  assert.deepEqual(routes.get('GET /'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/accept'), ['tutor']);
  assert.deepEqual(routes.get('PATCH /:id/decline'), ['tutor']);
  assert.deepEqual(routes.get('PATCH /:id/withdraw'), ['parent']);
  assert.deepEqual(routes.get('PATCH /:id/cancel'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/completion/request'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/completion/confirm'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/completion/reject'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/complete'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/complete/confirm'), ['parent', 'tutor']);
  assert.deepEqual(routes.get('PATCH /:id/complete/reject'), ['parent', 'tutor']);
});

test('create controller returns a no-store 201 response with the new request', async () => {
  const calls = [];
  const controller = createTutoringRequestController({
    service: {
      createRequest: async (...args) => {
        calls.push(args);
        return { id: 'request-1', status: 'Pending' };
      },
    },
  });
  const response = responseRecorder();
  let forwardedError;

  await controller.create({ auth: { userId: 'parent-1' }, body: { tutorId: 'tutor-1' } }, response, (error) => {
    forwardedError = error;
  });

  assert.equal(forwardedError, undefined);
  assert.equal(response.statusCode, 201);
  assert.equal(response.headers['Cache-Control'], 'no-store');
  assert.deepEqual(response.body, { success: true, data: { id: 'request-1', status: 'Pending' } });
  assert.deepEqual(calls, [['parent-1', { tutorId: 'tutor-1' }]]);
});
