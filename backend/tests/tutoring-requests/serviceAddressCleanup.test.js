import assert from 'node:assert/strict';
import test from 'node:test';
import createServiceAddressCleanupService from '../../src/modules/tutoring-requests/application/serviceAddressCleanupService.js';
import createScheduledServiceAddressCleanupRoutes from '../../src/modules/tutoring-requests/presentation/scheduledServiceAddressCleanupRoutes.js';

const parentOne = 'parent-1';
const parentTwo = 'parent-2';
const tutor = 'tutor-1';
const candidates = [
  { _id: 'request-clear', status: 'Completed', parentId: parentOne, tutorId: tutor, serviceAddressClosedAt: new Date('2026-10-01T00:00:00Z') },
  { _id: 'request-user-hold', status: 'Cancelled', parentId: parentTwo, tutorId: tutor, serviceAddressClosedAt: new Date('2026-10-02T00:00:00Z') },
  { _id: 'request-review-hold', status: 'Completed', parentId: 'parent-3', tutorId: 'tutor-3', serviceAddressClosedAt: new Date('2026-10-03T00:00:00Z') },
];

function query(value) {
  return { select: () => query(value), lean: () => query(value), exec: async () => value };
}

function setup() {
  const updates = [];
  const audits = [];
  const aggregatePipelines = [];
  const service = createServiceAddressCleanupService({
    TutoringRequest: {
      aggregate: (pipeline) => {
        aggregatePipelines.push(pipeline);
        return { exec: async () => candidates };
      },
      updateOne: (filter, update, options) => ({
        exec: async () => {
          updates.push({ filter, update, options });
          return { modifiedCount: 1 };
        },
      }),
    },
    Report: {
      find: () => query([
        { targetType: 'user', targetId: parentTwo },
        { targetType: 'review', targetId: 'review-1' },
      ]),
    },
    Review: {
      find: () => query([{ _id: 'review-1', requestId: 'request-review-hold' }]),
    },
    AuditLog: { create: async (entries, options) => audits.push({ entries, options }) },
    withTransaction: async (work) => work({ id: 'session' }),
    now: () => new Date('2026-12-26T00:00:00Z'),
  });
  return { service, updates, audits, aggregatePipelines };
}

test('service-address cleanup clears expired addresses, audits them, and respects report holds', async () => {
  const { service, updates, audits, aggregatePipelines } = setup();

  assert.deepEqual(await service.runBatch(), { examined: 3, cleared: 1, held: 2 });
  assert.equal(aggregatePipelines[0].some((stage) => stage.$limit === 100), true);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].filter._id, 'request-clear');
  assert.deepEqual(updates[0].update, { $unset: { serviceAddress: 1 } });
  assert.equal(audits.length, 1);
  assert.equal(audits[0].entries[0].action, 'SERVICE_ADDRESS_CLEARED_AFTER_RETENTION');
  assert.equal(Object.hasOwn(audits[0].entries[0], 'reason'), false);
});

test('service-address cleanup rejects invalid batch sizes', async () => {
  const { service } = setup();
  await assert.rejects(service.runBatch({ limit: 0 }), /Batch limit/);
  await assert.rejects(service.runBatch({ limit: 101 }), /Batch limit/);
});

test('the scheduled cleanup route requires its scheduler bearer secret', async () => {
  let runs = 0;
  const router = createScheduledServiceAddressCleanupRoutes({
    service: { runBatch: async () => { runs += 1; return { examined: 1, cleared: 1, held: 0 }; } },
    secret: 'maintenance-secret',
  });
  const handler = router.stack.find((layer) => layer.route)?.route.stack.at(-1).handle;
  const response = {
    statusCode: 200,
    status(value) { this.statusCode = value; return this; },
    json(value) { this.body = value; return this; },
  };
  const request = (authorization) => ({ get: () => authorization });
  let forwarded;

  await handler(request('Bearer wrong'), response, (error) => { forwarded = error; });
  assert.equal(response.statusCode, 401);
  assert.equal(runs, 0);
  await handler(request('Bearer maintenance-secret'), response, (error) => { forwarded = error; });
  assert.equal(forwarded, undefined);
  assert.equal(response.statusCode, 200);
  assert.equal(runs, 1);
  assert.deepEqual(response.body.data, { examined: 1, cleared: 1, held: 0 });
});
