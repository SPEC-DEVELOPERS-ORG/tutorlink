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
  return {
    select: () => query(value),
    session: () => query(value),
    lean: () => query(value),
    exec: async () => value,
  };
}

function setup() {
  const updates = [];
  const audits = [];
  const aggregatePipelines = [];
  const events = [];
  const reportCollection = { name: 'reports' };
  const reviewCollection = { name: 'reviews' };
  const service = createServiceAddressCleanupService({
    TutoringRequest: {
      aggregate: (pipeline) => {
        aggregatePipelines.push(pipeline);
        return { exec: async () => candidates };
      },
      updateOne: (filter, update, options) => ({
        exec: async () => {
          updates.push({ filter, update, options });
          return { matchedCount: 1, modifiedCount: 1 };
        },
      }),
    },
    Report: {
      collection: reportCollection,
      findOne: (filter) => {
        events.push('hold-check');
        const targets = filter.$or.flatMap((condition) => condition.targetId.$in);
        const heldTarget = targets.find((id) => String(id) === parentTwo || String(id) === 'review-1');
        return query(heldTarget ? { _id: 'active-report' } : null);
      },
    },
    Review: {
      collection: reviewCollection,
      find: (filter) => query(filter.requestId === 'request-review-hold'
        ? [{ _id: 'review-1' }]
        : []),
    },
    ServiceAddressRetentionFence: {
      updateOne: (filter, update, options) => ({
        exec: async () => {
          events.push('write-fence');
          assert.equal(filter._id, 'service-address-retention');
          assert.deepEqual(update, { $inc: { revision: 1 } });
          assert.equal(options.session?.id, 'session');
          return { matchedCount: 1, modifiedCount: 1 };
        },
      }),
    },
    AuditLog: { create: async (entries, options) => audits.push({ entries, options }) },
    withTransaction: async (work) => work({ id: 'session' }),
    now: () => new Date('2026-12-26T00:00:00Z'),
  });
  return { service, updates, audits, aggregatePipelines, events };
}

test('service-address cleanup clears expired addresses, audits them, and respects report holds', async () => {
  const { service, updates, audits, aggregatePipelines, events } = setup();

  assert.deepEqual(await service.runBatch(), { examined: 3, cleared: 1, held: 2 });
  const limitIndex = aggregatePipelines[0].findIndex((stage) => stage.$limit === 100);
  const heldFilterIndex = aggregatePipelines[0].findIndex((stage) => stage.$match?.$expr?.$and?.some((condition) => condition.$eq?.[0]?.$size));
  assert.ok(heldFilterIndex >= 0 && heldFilterIndex < limitIndex);
  assert.deepEqual(events.slice(0, 2), ['write-fence', 'hold-check']);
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
