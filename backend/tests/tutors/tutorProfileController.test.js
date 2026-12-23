import test from 'node:test';
import assert from 'node:assert/strict';
import createTutorRevisionController from '../../src/modules/tutors/presentation/tutorRevisionController.js';

function response() {
  return {
    statusCode: undefined,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test('controller preserves omitted and explicitly empty documentChanges', async () => {
  const calls = [];
  const controller = createTutorRevisionController({
    service: { update: async (...args) => { calls.push(args); return {}; } },
  });

  await controller.update({ auth: { userId: 'tutor-1' }, body: { description: 'Bio' } }, response(), (error) => { throw error; });
  await controller.update({ auth: { userId: 'tutor-1' }, body: { documentChanges: [] } }, response(), (error) => { throw error; });

  assert.equal(calls[0][2], undefined);
  assert.deepEqual(calls[1][2], []);
});

test('both administrative handlers forward the reviewed submission event ID', async () => {
  const calls = [];
  const controller = createTutorRevisionController({
    service: {
      decide: async (...args) => { calls.push(args); return {}; },
      decideRevision: async (...args) => { calls.push(args); return {}; },
    },
  });
  const req = { auth: { userId: 'admin-1' }, params: { id: 'tutor-1' }, body: { decision: 'approve', submissionEventId: 'event-7' } };
  const next = (error) => { throw error; };

  await controller.decide(req, response(), next);
  await controller.decideRevision(req, response(), next);

  assert.equal(calls[0][4], 'event-7');
  assert.equal(calls[1][4], 'event-7');
});
