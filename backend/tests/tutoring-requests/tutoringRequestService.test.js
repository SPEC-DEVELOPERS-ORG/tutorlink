import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import createTutoringRequestService from '../../src/modules/tutoring-requests/application/tutoringRequestService.js';
import { MAX_STATUS_HISTORY_ENTRIES } from '../../src/modules/tutoring-requests/infrastructure/models/TutoringRequest.js';

const parentId = new mongoose.Types.ObjectId().toString();
const tutorId = new mongoose.Types.ObjectId().toString();
const otherId = new mongoose.Types.ObjectId().toString();
const requestId = () => new mongoose.Types.ObjectId().toString();

function comparable(value) {
  if (value instanceof Date) return value.toISOString();
  if (value instanceof mongoose.Types.ObjectId) return value.toHexString();
  if (Array.isArray(value)) return value.map(comparable);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, comparable(item)]));
  }
  return value;
}

function matches(request, filter) {
  if (filter._id && String(request._id) !== String(filter._id)) return false;
  if (filter.status && (Array.isArray(filter.status.$in)
    ? !filter.status.$in.includes(request.status)
    : request.status !== filter.status)) return false;
  if (filter.parentId && String(request.parentId) !== String(filter.parentId)) return false;
  if (filter.tutorId && String(request.tutorId) !== String(filter.tutorId)) return false;
  if (filter.completionPendingBy?.$eq && String(request.completionPendingBy) !== String(filter.completionPendingBy.$eq)) return false;
  if (filter.completionPendingBy?.$ne && String(request.completionPendingBy) === String(filter.completionPendingBy.$ne)) return false;
  if (filter.completionAttemptId?.$exists === false && request.completionAttemptId !== undefined) return false;
  if (filter.completionAttemptId !== undefined && typeof filter.completionAttemptId !== 'object' && request.completionAttemptId !== filter.completionAttemptId) return false;
  if (filter.completionPendingAt?.$lte && new Date(request.completionPendingAt ?? 0) > filter.completionPendingAt.$lte) return false;
  if (filter.completionPendingAt instanceof Date && new Date(request.completionPendingAt).getTime() !== filter.completionPendingAt.getTime()) return false;
  for (const field of ['statusHistory', 'notificationEvents']) {
    if (filter[field] === undefined) continue;
    const expected = filter[field];
    if (expected?.$elemMatch) continue;
    const actual = request[field] ?? [];
    if (expected?.$in) {
      if (!expected.$in.some((candidate) => JSON.stringify(comparable(actual)) === JSON.stringify(comparable(candidate))) &&
        !(expected.$in.includes(null) && request[field] === undefined)) return false;
    } else if (JSON.stringify(comparable(actual)) !== JSON.stringify(comparable(expected))) return false;
  }
  if (filter.notificationEvents?.$elemMatch && !(request.notificationEvents ?? []).some((event) =>
    Object.entries(filter.notificationEvents.$elemMatch).every(([key, value]) =>
      key === 'deliveredAt' && value === null ? event.deliveredAt == null : event[key] === value))) return false;
  if (filter.$or && !filter.$or.some((condition) =>
    Object.entries(condition).every(([key, value]) => String(request[key]) === String(value)))) return false;
  return true;
}

class MemoryRequest {
  static documents = [];
  static beforeUpdate = null;

  constructor(fields) {
    Object.assign(this, fields);
    this._id ??= requestId();
    this.notificationEvents ??= [];
  }

  async save() {
    if (this.status === 'Pending' && MemoryRequest.documents.some((request) =>
      request.status === 'Pending' && String(request.parentId) === String(this.parentId) && String(request.tutorId) === String(this.tutorId))) {
      const error = new Error('duplicate');
      error.code = 11000;
      throw error;
    }
    MemoryRequest.documents.push(this);
    return this;
  }

  static findOne(filter) {
    return { exec: async () => MemoryRequest.documents.find((request) => matches(request, filter)) ?? null };
  }

  static find(filter) {
    const query = { offset: 0, pageSize: Infinity, sortFields: null };
    query.sort = (fields) => { query.sortFields = fields; return query; };
    query.skip = (value) => { query.offset = value; return query; };
    query.limit = (value) => { query.pageSize = value; return query; };
    query.exec = async () => {
      const requests = MemoryRequest.documents.filter((request) => matches(request, filter));
      if (query.sortFields) {
        requests.sort((left, right) => {
          for (const [field, direction] of Object.entries(query.sortFields)) {
            const a = left[field] == null ? 0 : new Date(left[field]).getTime();
            const b = right[field] == null ? 0 : new Date(right[field]).getTime();
            if (a !== b) return (a - b) * direction;
          }
          return String(left._id).localeCompare(String(right._id));
        });
      }
      return requests.slice(query.offset, query.offset + query.pageSize);
    };
    return query;
  }

  static countDocuments(filter) {
    return { exec: async () => MemoryRequest.documents.filter((request) => matches(request, filter)).length };
  }

  static findOneAndUpdate(filter, update) {
    return {
      exec: async () => {
        if (MemoryRequest.beforeUpdate) {
          const beforeUpdate = MemoryRequest.beforeUpdate;
          MemoryRequest.beforeUpdate = null;
          beforeUpdate(filter, update);
        }
        const request = MemoryRequest.documents.find((entry) => matches(entry, filter));
        if (!request) return null;
        Object.assign(request, update.$set ?? {});
        for (const [field, value] of Object.entries(update.$push ?? {})) {
          if (field === 'statusHistory' || field === 'notificationEvents') {
            if (value?.$each) request[field].push(...value.$each);
            else request[field].push(value);
          }
        }
        for (const field of Object.keys(update.$unset ?? {})) delete request[field];
        return request;
      },
    };
  }

  static updateOne(filter, update) {
    return {
      exec: async () => {
        if (update.$set?.notificationRetryAt) {
          const request = MemoryRequest.documents.find((entry) => String(entry._id) === String(filter._id));
          if (request) request.notificationRetryAt = update.$set.notificationRetryAt;
          return;
        }
        const request = MemoryRequest.documents.find((entry) =>
          String(entry._id) === String(filter._id) &&
          entry.notificationEvents.some((event) => event.deduplicationKey === filter.notificationEvents.$elemMatch.deduplicationKey && !event.deliveredAt));
        if (request) {
          const event = request.notificationEvents.find((item) => item.deduplicationKey === filter.notificationEvents.$elemMatch.deduplicationKey);
          event.deliveredAt = update.$set['notificationEvents.$.deliveredAt'];
        }
      },
    };
  }
}

function setup({ eligible = true, failNotifications = false, now = () => new Date('2026-12-23T10:00:00.000Z') } = {}) {
  MemoryRequest.documents = [];
  const delivered = [];
  const auditEntries = [];
  let shouldFailNotifications = failNotifications;
  const service = createTutoringRequestService({
    TutoringRequest: MemoryRequest,
    getTutorEligibility: async (id) => eligible && String(id) === tutorId ? { userId: tutorId } : null,
    notifications: {
      create: async (event) => {
        if (shouldFailNotifications) throw new Error('temporary notification failure');
        delivered.push(event);
      },
    },
    AuditLog: { create: async (records) => { auditEntries.push(...records); } },
    withDatabaseTransaction: async (work) => work({}),
    now,
  });
  return { service, delivered, auditEntries, setNotificationFailure: (value) => { shouldFailNotifications = value; } };
}

const submission = {
  tutorId,
  learnerGradeLevel: 'Grade 8',
  subjects: ['Mathematics'],
  academicNeeds: 'Algebra support',
  neighborhood: 'Jimma Center',
  preferredSchedule: 'Weekends',
  serviceAddress: 'must be ignored',
};

test('parent creates a Pending request and only allow-listed request fields are returned', async () => {
  const { service, delivered } = setup();
  const result = await service.createRequest(parentId, submission);

  assert.equal(result.status, 'Pending');
  assert.equal(result.parentId, parentId);
  assert.equal(result.tutorId, tutorId);
  assert.equal(Object.hasOwn(result, 'serviceAddress'), false);
  assert.equal(delivered.length, 1);
  assert.equal(delivered[0].eventType, 'NewTutoringRequest');
});

test('request creation requires the documented fields and an eligible tutor', async () => {
  const { service } = setup();
  await assert.rejects(service.createRequest(parentId, { tutorId }), (error) =>
    error.code === 'VALIDATION_FAILED' && error.errors.length === 5);

  const ineligible = setup({ eligible: false }).service;
  await assert.rejects(ineligible.createRequest(parentId, submission), (error) =>
    error.code === 'TUTOR_NOT_ELIGIBLE' && error.statusCode === 409);
});

test('a parent cannot create a second pending request for the same tutor', async () => {
  const { service } = setup();
  await service.createRequest(parentId, submission);
  await assert.rejects(service.createRequest(parentId, submission), (error) =>
    error.code === 'DUPLICATE_RESOURCE' && error.statusCode === 409);
});

test('only the addressed tutor may accept or decline a Pending request', async () => {
  const { service } = setup();
  const pending = await service.createRequest(parentId, submission);

  await assert.rejects(service.acceptRequest(pending.id, otherId), (error) => error.statusCode === 404);
  const accepted = await service.acceptRequest(pending.id, tutorId);
  assert.equal(accepted.status, 'Accepted');
  await assert.rejects(service.declineRequest(pending.id, tutorId), (error) => error.code === 'INVALID_STATE_TRANSITION');
});

test('parent can withdraw Pending, parties can cancel Accepted, and terminal transitions conflict', async () => {
  const { service, delivered } = setup();
  const pending = await service.createRequest(parentId, submission);
  const result = await service.withdrawRequest(pending.id, parentId);
  assert.equal(result.status, 'Withdrawn');
  const withdrawalNotification = delivered.find((event) => event.eventType === 'RequestWithdrawn');
  assert.equal(String(withdrawalNotification.userId), tutorId);
  await assert.rejects(service.withdrawRequest(pending.id, parentId), (error) => error.statusCode === 409);

  const setupAccepted = setup({ eligible: true });
  const acceptedRequest = await setupAccepted.service.createRequest(parentId, submission);
  await setupAccepted.service.acceptRequest(acceptedRequest.id, tutorId);
  const cancelled = await setupAccepted.service.cancelRequest(acceptedRequest.id, tutorId, 'tutor');
  assert.equal(cancelled.status, 'Cancelled');
  assert.equal(cancelled.cancelledBy, 'tutor');
  assert.ok(cancelled.cancelledAt instanceof Date);
});

test('a failed notification remains pending and is retried on a later request read', async () => {
  const state = setup({ failNotifications: true });
  const pending = await state.service.createRequest(parentId, submission);
  assert.equal(MemoryRequest.documents[0].notificationEvents[0].deliveredAt, undefined);

  state.setNotificationFailure(false);
  await state.service.listOwnRequests(parentId, 'parent');
  const request = MemoryRequest.documents.find((item) => String(item._id) === pending.id);
  assert.ok(request);
  assert.ok(request.notificationEvents[0].deliveredAt instanceof Date);
  assert.equal(state.delivered.length, 1);
});

test('completion confirmation is requested by either party and only the other party can confirm or reject', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
  assert.equal(completionPending.status, 'Completion Pending');
  assert.ok(completionPending.completionPendingAt instanceof Date);
  assert.equal(typeof completionPending.completionAttemptId, 'string');
  assert.equal(state.delivered.at(-1).eventType, 'CompletionConfirmationRequested');
  assert.equal(state.delivered.at(-1).completionAttemptId, completionPending.completionAttemptId);
  assert.equal(String(state.delivered.at(-1).userId), tutorId);
  await assert.rejects(state.service.confirmCompletion(pending.id, tutorId, 'tutor'), (error) =>
    error.code === 'VALIDATION_FAILED' && error.statusCode === 400);
  await assert.rejects(state.service.confirmCompletion(
    pending.id, parentId, 'parent', completionPending.completionAttemptId,
  ), (error) => error.statusCode === 409);

  const completed = await state.service.confirmCompletion(
    pending.id, tutorId, 'tutor', completionPending.completionAttemptId,
  );
  assert.equal(completed.status, 'Completed');
  assert.equal(Object.hasOwn(completed, 'completionPendingAt'), false);
  assert.deepEqual(state.delivered.slice(-2).map((event) => event.eventType), ['CompletionConfirmed', 'ReviewAvailable']);
  assert.equal(String(state.delivered.at(-1).userId), parentId);
});

test('completion rejection returns the arrangement to Accepted and notifies the requester', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completionPending = await state.service.requestCompletion(pending.id, tutorId, 'tutor');
  const rejected = await state.service.rejectCompletion(
    pending.id, parentId, 'parent', completionPending.completionAttemptId,
  );
  assert.equal(rejected.status, 'Accepted');
  assert.equal(Object.hasOwn(rejected, 'completionPendingAt'), false);
  assert.equal(state.delivered.at(-1).eventType, 'CompletionRejected');
  assert.equal(String(state.delivered.at(-1).userId), tutorId);
});

test('repeated completion attempts keep status and notification histories within their bounds', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);

  for (let attempt = 0; attempt < MAX_STATUS_HISTORY_ENTRIES; attempt += 1) {
    const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
    await state.service.rejectCompletion(pending.id, tutorId, 'tutor', completionPending.completionAttemptId);
  }

  const request = MemoryRequest.documents[0];
  assert.equal(request.status, 'Accepted');
  assert.equal(request.statusHistory.length, MAX_STATUS_HISTORY_ENTRIES);
  assert.ok(request.notificationEvents.length <= MAX_STATUS_HISTORY_ENTRIES);
  assert.equal(request.notificationEvents.filter((event) => !event.deliveredAt).length, 0);
});

test('a full undelivered notification queue is retained and blocks a completion response', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  state.setNotificationFailure(true);
  const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
  const request = MemoryRequest.documents[0];
  request.notificationEvents.push(...Array.from({ length: MAX_STATUS_HISTORY_ENTRIES - 1 }, (_, index) => ({
    eventType: 'CompletionConfirmationRequested',
    recipientUserId: tutorId,
    deduplicationKey: `request:${request._id}:backlog-${index}`,
  })));
  const beforeKeys = request.notificationEvents.map((event) => event.deduplicationKey);

  await assert.rejects(state.service.rejectCompletion(
    pending.id, tutorId, 'tutor', completionPending.completionAttemptId,
  ), (error) => error.statusCode === 409);

  assert.equal(request.status, 'Completion Pending');
  assert.deepEqual(request.notificationEvents.map((event) => event.deduplicationKey), beforeKeys);
  assert.equal(request.notificationEvents.length, MAX_STATUS_HISTORY_ENTRIES);
  assert.equal(request.notificationEvents.filter((event) => !event.deliveredAt).length, MAX_STATUS_HISTORY_ENTRIES);
});

test('a completion response retries a full notification queue before rejecting the response', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
  const request = MemoryRequest.documents[0];
  state.setNotificationFailure(true);
  request.notificationEvents.push(...Array.from({ length: MAX_STATUS_HISTORY_ENTRIES - request.notificationEvents.length }, (_, index) => ({
    eventType: 'CompletionConfirmationRequested',
    recipientUserId: tutorId,
    deduplicationKey: `backlog-${index}`,
  })));

  state.setNotificationFailure(false);
  const result = await state.service.rejectCompletion(
    pending.id, tutorId, 'tutor', completionPending.completionAttemptId,
  );

  assert.equal(result.status, 'Accepted');
  assert.ok(request.notificationEvents.every((event) => event.deliveredAt instanceof Date));
});

test('a delayed response cannot decide a newer completion attempt', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
  const request = MemoryRequest.documents[0];
  const staleAttempt = completionPending.completionAttemptId;
  MemoryRequest.beforeUpdate = () => {
    request.completionAttemptId = 'newer-completion-attempt';
    request.completionPendingBy = parentId;
  };

  await assert.rejects(state.service.confirmCompletion(pending.id, tutorId, 'tutor', staleAttempt), (error) => error.statusCode === 409);
  assert.notEqual(request.completionAttemptId, staleAttempt);
  assert.equal(request.status, 'Completion Pending');
});

test('completion responses continue to work for a pending attempt without an attempt ID', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  await state.service.requestCompletion(pending.id, parentId, 'parent');
  delete MemoryRequest.documents[0].completionAttemptId;

  const legacy = await state.service.getRequest(pending.id, tutorId);
  assert.match(legacy.completionAttemptId, /^legacy-/);
  const completed = await state.service.confirmCompletion(pending.id, tutorId, 'tutor', legacy.completionAttemptId);
  assert.equal(completed.status, 'Completed');
  assert.equal(state.delivered.at(-1).eventType, 'ReviewAvailable');
});

test('a party may cancel while completion is pending and the pending completion fields are cleared', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
  const cancelled = await state.service.cancelRequest(pending.id, tutorId, 'tutor');
  assert.equal(cancelled.status, 'Cancelled');
  assert.equal(Object.hasOwn(cancelled, 'completionPendingAt'), false);
  assert.equal(state.delivered.at(-1).eventType, 'ArrangementCancelled');
  await assert.rejects(state.service.confirmCompletion(
    pending.id, tutorId, 'tutor', completionPending.completionAttemptId,
  ), (error) => error.statusCode === 409);
});

test('a cancellation conflicts when the observed status becomes terminal', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const request = MemoryRequest.documents[0];
  MemoryRequest.beforeUpdate = () => { request.status = 'Completed'; };

  await assert.rejects(state.service.cancelRequest(pending.id, tutorId, 'tutor'), (error) => error.statusCode === 409);
  assert.equal(request.status, 'Completed');
  assert.notEqual(request.statusHistory.at(-1).toStatus, 'Cancelled');
});

test('cancellation retries against Completion Pending when that state wins the first race', async () => {
  const state = setup();
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const request = MemoryRequest.documents[0];
  MemoryRequest.beforeUpdate = () => {
    request.status = 'Completion Pending';
    request.completionPendingAt = new Date('2026-12-23T10:01:00.000Z');
    request.completionPendingBy = parentId;
    request.completionAttemptId = 'active-attempt';
  };

  const cancelled = await state.service.cancelRequest(pending.id, tutorId, 'tutor');

  assert.equal(cancelled.status, 'Cancelled');
  assert.equal(request.statusHistory.at(-1).fromStatus, 'Completion Pending');
  assert.equal(request.statusHistory.at(-1).toStatus, 'Cancelled');
});

test('automatic completion is seven-day bounded, sends deduplicated outcomes, and is repeat safe', async () => {
  const current = new Date('2026-12-23T10:00:00.000Z');
  const state = setup({ now: () => current });
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  await state.service.requestCompletion(pending.id, parentId, 'parent');
  const due = MemoryRequest.documents[0];
  due.completionPendingAt = new Date(current.getTime() - 7 * 24 * 60 * 60 * 1000);

  const result = await state.service.runAutomaticCompletionBatch();
  assert.deepEqual(result, { examined: 1, completed: 1 });
  assert.equal(due.status, 'Completed');
  assert.deepEqual(state.delivered.slice(-3).map((event) => event.eventType), [
    'CompletionConfirmedAutomatically', 'CompletionConfirmedAutomatically', 'ReviewAvailable',
  ]);
  assert.equal(new Set(state.delivered.slice(-3).map((event) => event.deduplicationKey)).size, 3);
  assert.equal(state.auditEntries.length, 1);
  assert.equal(state.auditEntries[0].action, 'TUTORING_REQUEST_AUTO_COMPLETED');
  assert.equal(state.auditEntries[0].actorType, 'System');
  assert.deepEqual(await state.service.runAutomaticCompletionBatch(), { examined: 0, completed: 0 });
});

test('automatic completion processes an older pending attempt without an attempt ID', async () => {
  const current = new Date('2026-12-23T10:00:00.000Z');
  const state = setup({ now: () => current });
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  await state.service.requestCompletion(pending.id, parentId, 'parent');
  const due = MemoryRequest.documents[0];
  delete due.completionAttemptId;
  due.completionPendingAt = new Date(current.getTime() - 7 * 24 * 60 * 60 * 1000);

  assert.deepEqual(await state.service.runAutomaticCompletionBatch(), { examined: 1, completed: 1 });
  assert.equal(due.status, 'Completed');
});

test('the scheduler retries retained completion notifications for already-completed requests', async () => {
  const current = new Date('2026-12-23T10:00:00.000Z');
  const state = setup({ now: () => current });
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completionPending = await state.service.requestCompletion(pending.id, parentId, 'parent');
  const due = MemoryRequest.documents[0];
  due.completionPendingAt = new Date(current.getTime() - 7 * 24 * 60 * 60 * 1000);
  state.setNotificationFailure(true);
  await state.service.runAutomaticCompletionBatch();
  const autoEvents = due.notificationEvents.filter((event) => event.eventType === 'CompletionConfirmedAutomatically' ||
    event.eventType === 'ReviewAvailable').map((event) => event.deduplicationKey);
  assert.equal(due.status, 'Completed');
  assert.equal(autoEvents.length, 3);
  assert.ok(autoEvents.every((key) => due.notificationEvents.some((event) => event.deduplicationKey === key && !event.deliveredAt)));

  state.setNotificationFailure(false);
  assert.deepEqual(await state.service.runAutomaticCompletionBatch(), { examined: 1, completed: 0 });
  assert.deepEqual(state.delivered.slice(-3).map((event) => event.deduplicationKey), autoEvents);
  assert.ok(due.notificationEvents.filter((event) => autoEvents.includes(event.deduplicationKey))
    .every((event) => event.deliveredAt instanceof Date));
  assert.equal(completionPending.status, 'Completion Pending');
});

test('completed notification retries get a separate batch allowance when due requests fill the batch', async () => {
  const current = new Date('2026-12-23T10:00:00.000Z');
  const state = setup({ now: () => current });
  const due = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(due.id, tutorId);
  const dueRecord = MemoryRequest.documents.find((item) => String(item._id) === due.id);
  await state.service.requestCompletion(due.id, parentId, 'parent');
  dueRecord.completionPendingAt = new Date(current.getTime() - 7 * 24 * 60 * 60 * 1000);

  const alreadyCompleted = await state.service.createRequest(parentId, submission);
  const retryRecord = MemoryRequest.documents.find((item) => String(item._id) === alreadyCompleted.id);
  retryRecord.status = 'Completed';
  retryRecord.notificationEvents.push({
    eventType: 'ReviewAvailable', recipientUserId: parentId, deduplicationKey: 'retained-completed-event',
  });
  state.setNotificationFailure(true);

  const batch = await state.service.runAutomaticCompletionBatch({ limit: 1 });

  assert.deepEqual(batch, { examined: 2, completed: 1 });
  assert.equal(dueRecord.status, 'Completed');
  assert.equal(retryRecord.notificationEvents.at(-1).deliveredAt, undefined);
  assert.ok(retryRecord.notificationRetryAt instanceof Date);
});

test('repeated notification failures rotate through completed requests', async () => {
  let tick = new Date('2026-12-23T10:00:00.000Z').getTime();
  const state = setup({ failNotifications: true, now: () => new Date(tick++) });
  const first = await state.service.createRequest(parentId, submission);
  const firstRecord = MemoryRequest.documents.find((item) => String(item._id) === first.id);
  firstRecord.status = 'Completed';
  const second = await state.service.createRequest(parentId, submission);
  const secondRecord = MemoryRequest.documents.find((item) => String(item._id) === second.id);
  secondRecord.status = 'Completed';

  await state.service.runAutomaticCompletionBatch({ limit: 1 });
  await state.service.runAutomaticCompletionBatch({ limit: 1 });

  assert.ok(firstRecord.notificationRetryAt instanceof Date);
  assert.ok(secondRecord.notificationRetryAt instanceof Date);
});

test('the scheduler leaves a due completion pending while its undelivered event queue has no room', async () => {
  const current = new Date('2026-12-23T10:00:00.000Z');
  const state = setup({ failNotifications: true, now: () => current });
  const pending = await state.service.createRequest(parentId, submission);
  await state.service.acceptRequest(pending.id, tutorId);
  const completion = await state.service.requestCompletion(pending.id, parentId, 'parent');
  const request = MemoryRequest.documents[0];
  request.completionPendingAt = new Date(current.getTime() - 7 * 24 * 60 * 60 * 1000);
  request.notificationEvents.push(...Array.from({ length: MAX_STATUS_HISTORY_ENTRIES - request.notificationEvents.length }, (_, index) => ({
    eventType: 'CompletionConfirmationRequested', recipientUserId: tutorId, deduplicationKey: `blocked-${index}`,
  })));

  const result = await state.service.runAutomaticCompletionBatch();

  assert.equal(result.completed, 0);
  assert.equal(request.status, 'Completion Pending');
  assert.equal(request.completionAttemptId, completion.completionAttemptId);
});

test('request lists are owner-scoped and return effective pagination metadata', async () => {
  const { service } = setup();
  await service.createRequest(parentId, submission);
  const result = await service.listOwnRequests(parentId, 'parent', { page: 1, limit: 1 });

  assert.equal(result.data.length, 1);
  assert.deepEqual(result.pagination, { page: 1, limit: 1, totalItems: 1, totalPages: 1 });
  assert.deepEqual(await service.listOwnRequests(otherId, 'parent'), {
    data: [],
    pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 0 },
  });
});
