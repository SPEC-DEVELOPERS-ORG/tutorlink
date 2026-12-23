import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import createTutoringRequestService from '../../src/modules/tutoring-requests/application/tutoringRequestService.js';

const parentId = new mongoose.Types.ObjectId().toString();
const tutorId = new mongoose.Types.ObjectId().toString();
const otherId = new mongoose.Types.ObjectId().toString();
const requestId = () => new mongoose.Types.ObjectId().toString();

function matches(request, filter) {
  if (filter._id && String(request._id) !== String(filter._id)) return false;
  if (filter.status && (Array.isArray(filter.status.$in)
    ? !filter.status.$in.includes(request.status)
    : request.status !== filter.status)) return false;
  if (filter.parentId && String(request.parentId) !== String(filter.parentId)) return false;
  if (filter.tutorId && String(request.tutorId) !== String(filter.tutorId)) return false;
  if (filter.completionPendingBy?.$ne && String(request.completionPendingBy) === String(filter.completionPendingBy.$ne)) return false;
  if (filter.completionPendingBy && !filter.completionPendingBy.$ne && String(request.completionPendingBy) !== String(filter.completionPendingBy)) return false;
  if (filter.$or && !filter.$or.some((condition) =>
    Object.entries(condition).every(([key, value]) => String(request[key]) === String(value)))) return false;
  return true;
}

class MemoryRequest {
  static documents = [];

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
    const query = {
      select: () => query,
      exec: async () => MemoryRequest.documents.find((request) => matches(request, filter)) ?? null,
    };
    return query;
  }

  static find(filter) {
    const query = { offset: 0, pageSize: Infinity };
    query.sort = () => query;
    query.skip = (value) => { query.offset = value; return query; };
    query.limit = (value) => { query.pageSize = value; return query; };
    query.exec = async () => MemoryRequest.documents
      .filter((request) => matches(request, filter))
      .slice(query.offset, query.offset + query.pageSize);
    return query;
  }

  static countDocuments(filter) {
    return { exec: async () => MemoryRequest.documents.filter((request) => matches(request, filter)).length };
  }

  static findOneAndUpdate(filter, update) {
    return {
      exec: async () => {
        const request = MemoryRequest.documents.find((entry) => matches(entry, filter));
        if (!request) return null;
        Object.assign(request, update.$set ?? {});
        for (const [field, value] of Object.entries(update.$push ?? {})) {
          if (field === 'statusHistory' || field === 'notificationEvents') request[field].push(value);
        }
        for (const field of Object.keys(update.$unset ?? {})) delete request[field];
        return request;
      },
    };
  }

  static updateOne(filter, update) {
    return {
      exec: async () => {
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

function setup({ eligible = true, failNotifications = false, failAudit = false } = {}) {
  MemoryRequest.documents = [];
  const delivered = [];
  const audits = [];
  let shouldFailNotifications = failNotifications;
  let shouldFailAudit = failAudit;
  const service = createTutoringRequestService({
    TutoringRequest: MemoryRequest,
    getTutorEligibility: async (id) => eligible && String(id) === tutorId ? { userId: tutorId } : null,
    getRequestContactDetails: async (id) => {
      if (String(id) === parentId) return { fullName: 'Parent Example', accountStatus: 'active', phoneNumber: '+251911111111' };
      if (String(id) === tutorId) return { fullName: 'Tutor Example', accountStatus: 'active', phoneNumber: '+251922222222' };
      return null;
    },
    AuditLog: {
      create: async (audit) => {
        if (shouldFailAudit) throw new Error('audit unavailable');
        audits.push(audit);
      },
    },
    notifications: {
      create: async (event) => {
        if (shouldFailNotifications) throw new Error('temporary notification failure');
        delivered.push(event);
      },
    },
    now: () => new Date('2026-12-23T10:00:00.000Z'),
  });
  return {
    service,
    delivered,
    audits,
    setNotificationFailure: (value) => { shouldFailNotifications = value; },
    setAuditFailure: (value) => { shouldFailAudit = value; },
  };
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

test('either party can request completion, but only the other party may confirm or reject it', async () => {
  const { service, delivered } = setup();
  const pending = await service.createRequest(parentId, submission);
  await service.acceptRequest(pending.id, tutorId);

  const requested = await service.requestCompletion(pending.id, parentId, 'parent');
  assert.equal(requested.status, 'Completion Pending');
  assert.equal(requested.completionPendingBy, undefined);
  const record = MemoryRequest.documents.find((item) => String(item._id) === pending.id);
  assert.equal(String(record.completionPendingBy), parentId);
  assert.ok(record.completionPendingAt instanceof Date);
  assert.equal(delivered.some((event) => event.eventType === 'CompletionConfirmationRequested'), true);

  await assert.rejects(service.confirmCompletion(pending.id, parentId, 'parent'), (error) =>
    error.code === 'INVALID_STATE_TRANSITION' && error.statusCode === 409);
  const rejected = await service.rejectCompletion(pending.id, tutorId, 'tutor');
  assert.equal(rejected.status, 'Accepted');
  assert.equal(record.completionPendingAt, undefined);
  assert.equal(record.completionPendingBy, undefined);
  assert.equal(delivered.some((event) => event.eventType === 'CompletionRejected'), true);

  await service.requestCompletion(pending.id, tutorId, 'tutor');
  const completed = await service.confirmCompletion(pending.id, parentId, 'parent');
  assert.equal(completed.status, 'Completed');
  assert.equal(delivered.some((event) => event.eventType === 'ReviewAvailable'), true);
  await assert.rejects(service.confirmCompletion(pending.id, parentId, 'parent'), (error) => error.statusCode === 409);
});

test('either party may cancel during Completion Pending and the pending confirmation is cleared', async () => {
  const { service } = setup();
  const pending = await service.createRequest(parentId, submission);
  await service.acceptRequest(pending.id, tutorId);
  await service.requestCompletion(pending.id, parentId, 'parent');

  const cancelled = await service.cancelRequest(pending.id, tutorId, 'tutor');
  const record = MemoryRequest.documents.find((item) => String(item._id) === pending.id);
  assert.equal(cancelled.status, 'Cancelled');
  assert.equal(record.completionPendingAt, undefined);
  assert.equal(record.completionPendingBy, undefined);
});

test('request details reveal the other party phone and address only while access is active and audit address reads first', async () => {
  const { service, audits } = setup();
  const pending = await service.createRequest(parentId, submission);
  const waiting = await service.getRequest(pending.id, parentId, 'parent');
  assert.deepEqual(waiting.otherParty, { fullName: 'Tutor Example' });
  assert.equal(Object.hasOwn(waiting, 'serviceAddress'), false);

  await service.acceptRequest(pending.id, tutorId);
  const record = MemoryRequest.documents.find((item) => String(item._id) === pending.id);
  record.serviceAddress = 'Synthetic address, Jimma';
  const detail = await service.getRequest(pending.id, parentId, 'parent');

  assert.deepEqual(detail.otherParty, {
    fullName: 'Tutor Example',
    phoneNumber: '+251922222222',
  });
  assert.equal(detail.serviceAddress, 'Synthetic address, Jimma');
  assert.equal(audits.length, 1);
  assert.equal(audits[0].action, 'REQUEST_SERVICE_ADDRESS_READ');
  assert.equal(audits[0].targetId, record._id);
  assert.equal(Object.hasOwn(audits[0], 'serviceAddress'), false);
});

test('address access fails closed when the required audit write fails', async () => {
  const { service } = setup({ failAudit: true });
  const pending = await service.createRequest(parentId, submission);
  await service.acceptRequest(pending.id, tutorId);
  const record = MemoryRequest.documents.find((item) => String(item._id) === pending.id);
  record.serviceAddress = 'Synthetic address, Jimma';

  await assert.rejects(service.getRequest(pending.id, parentId, 'parent'), /audit unavailable/);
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
