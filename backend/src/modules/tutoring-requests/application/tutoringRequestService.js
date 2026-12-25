import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import TutoringRequestError from '../domain/TutoringRequestError.js';
<<<<<<< feature/a7-be-in-app-notification-services-integration
import { MAX_STATUS_HISTORY_ENTRIES } from '../infrastructure/models/TutoringRequest.js';
=======
import { canDecideCompletion, canStartCompletion } from '../domain/completionRules.js';
import { canReadAccountPhoneNumber, canReadRequestContactDetails } from '../domain/requestAccessRules.js';
import {
  MAX_NOTIFICATION_EVENTS,
  MAX_STATUS_HISTORY_ENTRIES,
} from '../domain/requestLimits.js';
>>>>>>> staging

const requestInputFields = [
  'learnerGradeLevel',
  'subjects',
  'academicNeeds',
  'neighborhood',
  'preferredSchedule',
  'languagePreference',
  'tutorGenderPreference',
  'additionalRequirements',
];

const notificationDetails = {
  NewTutoringRequest: 'You have a new tutoring request.',
  RequestAccepted: 'Your tutoring request was accepted.',
  RequestDeclined: 'Your tutoring request was declined.',
  RequestWithdrawn: 'A tutoring request was withdrawn.',
  ArrangementCancelled: 'A tutoring arrangement was cancelled.',
  CompletionConfirmationRequested: 'Your tutoring arrangement was marked complete and needs your confirmation.',
  CompletionRejected: 'The other party rejected the completion request.',
  CompletionConfirmed: 'The other party confirmed that your tutoring arrangement is complete.',
  CompletionConfirmedAutomatically: 'Your tutoring arrangement was marked complete after the response period.',
  ReviewAvailable: 'You can now leave a review for this tutoring arrangement.',
  CompletionConfirmationRequested: 'The other party asked you to confirm completion.',
  CompletionRejected: 'The other party rejected the completion confirmation.',
  CompletionConfirmedAutomatically: 'The arrangement was completed after the response period ended.',
  ReviewAvailable: 'You can now review this completed arrangement.',
};

const COMPLETION_RESPONSE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_AUTOMATIC_COMPLETION_BATCH = 100;

function fail(code, message, statusCode = 400, errors) {
  throw new TutoringRequestError({ code, message, statusCode, errors });
}

function idString(value) {
  return value == null ? undefined : String(value._id ?? value.id ?? value);
}

function legacyCompletionAttemptId(request) {
  const pendingAt = request.completionPendingAt == null ? null : new Date(request.completionPendingAt);
  if (!pendingAt || Number.isNaN(pendingAt.getTime())) return null;
  return `legacy-${pendingAt.getTime()}-${String(request.completionPendingBy ?? 'system')}`;
}

function plainArray(values) {
  return Array.isArray(values)
    ? values.map((value) => (typeof value?.toObject === 'function' ? value.toObject() : { ...value }))
    : [];
}

function exactArrayCondition(values) {
  return values.length ? values : { $in: [[], null] };
function appendBounded(push, field, value, limit) {
  push[field] = { $each: [value], $slice: -limit };
}

function notificationArrayCapacityFilter() {
  return {
    $expr: {
      $lt: [
        {
          $size: { $ifNull: ['$notificationEvents', []] },
        },
        MAX_NOTIFICATION_EVENTS,
      ],
    },
  };
}

function requestDto(request) {
  if (!request) return null;
  const value = typeof request.toObject === 'function' ? request.toObject() : request;
  const dto = {
    id: idString(value._id ?? value.id),
    parentId: idString(value.parentId),
    tutorId: idString(value.tutorId),
    status: value.status,
    learnerGradeLevel: value.learnerGradeLevel,
    subjects: value.subjects,
    academicNeeds: value.academicNeeds,
    neighborhood: value.neighborhood,
    preferredSchedule: value.preferredSchedule,
    createdAt: value.createdAt,
    updatedAt: value.updatedAt,
  };
  for (const field of ['languagePreference', 'tutorGenderPreference', 'additionalRequirements']) {
    if (value[field] !== undefined) dto[field] = value[field];
  }
  if (value.cancelledBy !== undefined) dto.cancelledBy = value.cancelledBy;
  if (value.cancelledAt !== undefined) dto.cancelledAt = value.cancelledAt;
  if (value.cancellationReason !== undefined) dto.cancellationReason = value.cancellationReason;
  if (value.completionPendingAt !== undefined) dto.completionPendingAt = value.completionPendingAt;
  if (value.status === 'Completion Pending') {
    const completionAttemptId = value.completionAttemptId || legacyCompletionAttemptId(value);
    if (completionAttemptId) dto.completionAttemptId = String(completionAttemptId);
  }
  if (Array.isArray(value.statusHistory)) {
    dto.statusHistory = value.statusHistory.map((entry) => ({
      ...(entry.fromStatus ? { fromStatus: entry.fromStatus } : {}),
      toStatus: entry.toStatus,
      actorType: entry.actorType,
      ...(entry.actorUserId ? { actorUserId: idString(entry.actorUserId) } : {}),
      changedAt: entry.changedAt,
    }));
  }
  return dto;
}

function validateSubmission(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    fail('VALIDATION_FAILED', 'A request object is required.');
  }
  const errors = [];
  for (const field of ['learnerGradeLevel', 'academicNeeds', 'neighborhood', 'preferredSchedule']) {
    if (typeof input[field] !== 'string' || !input[field].trim()) {
      errors.push({ field, message: 'This field is required.' });
    }
  }
  if (!Array.isArray(input.subjects) || input.subjects.length === 0 || input.subjects.some((subject) => typeof subject !== 'string' || !subject.trim())) {
    errors.push({ field: 'subjects', message: 'At least one subject is required.' });
  }
  for (const field of ['languagePreference', 'tutorGenderPreference', 'additionalRequirements']) {
    if (input[field] !== undefined && typeof input[field] !== 'string') {
      errors.push({ field, message: 'This field must be a string.' });
    }
  }
  if (errors.length) fail('VALIDATION_FAILED', 'Request data is invalid.', 400, errors);
  return Object.fromEntries(requestInputFields
    .filter((field) => input[field] !== undefined)
    .map((field) => [field, Array.isArray(input[field]) ? input[field].map((item) => item.trim()) : input[field].trim()]));
}

export default function createTutoringRequestService({
  TutoringRequest,
  getTutorEligibility,
  getRequestContactDetails,
  AuditLog,
  notifications,
  now = () => new Date(),
}) {
  async function dispatchPendingNotifications(request) {
    const pending = (request.notificationEvents ?? []).filter((event) => !event.deliveredAt);
    for (const event of pending) {
      try {
        await notifications.create({
          userId: event.recipientUserId,
          eventType: event.eventType,
          message: notificationDetails[event.eventType],
          relatedResourceType: 'tutoringRequest',
          relatedResourceId: request._id,
          deduplicationKey: event.deduplicationKey,
        });
        await TutoringRequest.updateOne(
          { _id: request._id, notificationEvents: { $elemMatch: { deduplicationKey: event.deduplicationKey, deliveredAt: null } } },
          { $set: { 'notificationEvents.$.deliveredAt': now() } },
        ).exec();
      } catch {
        // Keep the durable event pending. A later request operation retries it.
      }
    }
  }

  function addNotificationEvent(eventType, recipientUserId, requestId, eventKey) {
    return {
      eventType,
      recipientUserId,
      deduplicationKey: `request:${requestId}:${eventKey}:${recipientUserId}`,
      createdAt: now(),
    };
  }

  function getCompletionAttemptId(request) {
    return request.completionAttemptId || legacyCompletionAttemptId(request);
  }

  function completionAttemptFilter(request) {
    return {
      completionPendingBy: request.completionPendingBy,
      completionPendingAt: request.completionPendingAt,
      completionAttemptId: request.completionAttemptId ?? { $exists: false },
    };
  }

  async function prepareNotificationAppend(request) {
    await dispatchPendingNotifications(request);
    await TutoringRequest.updateOne(
      { _id: request._id },
      { $pull: { notificationEvents: { deliveredAt: { $exists: true } } } },
    ).exec();
  }

  async function updateWithNotificationCapacity({
    requestId,
    userId,
    filter,
    update,
    expectedStatus,
    completionPendingAt,
    completionPendingBy,
    retryCount = 0,
  }) {
    const updated = await TutoringRequest.findOneAndUpdate(
      { ...filter, ...notificationArrayCapacityFilter() },
      update,
      { new: true, runValidators: true },
    ).exec();
    if (updated) return updated;

    let latest;
    try {
      latest = await getOwnedRequest(requestId, userId);
    } catch (error) {
      if (error?.statusCode === 404) return null;
      throw error;
    }
    const sameState = latest.status === expectedStatus &&
      (completionPendingAt === undefined || new Date(latest.completionPendingAt).getTime() === new Date(completionPendingAt).getTime()) &&
      (completionPendingBy === undefined || idString(latest.completionPendingBy) === idString(completionPendingBy));
    if (!sameState) return null;

    const events = latest.notificationEvents ?? [];
    if (events.length >= MAX_NOTIFICATION_EVENTS) {
      if (!events.some((event) => event.deliveredAt)) {
        fail('NOTIFICATION_QUEUE_FULL', 'Pending request notifications must be retried before another transition can be recorded.', 503);
      }
      if (retryCount >= 2) {
        fail('NOTIFICATION_QUEUE_FULL', 'Pending request notifications must be retried before another transition can be recorded.', 503);
      }
      await prepareNotificationAppend(latest);
      return updateWithNotificationCapacity({
        requestId,
        userId,
        filter,
        update,
        expectedStatus,
        completionPendingAt,
        completionPendingBy,
        retryCount: retryCount + 1,
      });
    }
    return null;
  }

  async function getOwnedRequest(requestId, userId, { includeAddress = false, status } = {}) {
    if (!mongoose.isValidObjectId(requestId)) fail('RESOURCE_NOT_FOUND', 'Tutoring request not found.', 404);
    const filter = {
      _id: requestId,
      $or: [{ parentId: userId }, { tutorId: userId }],
      ...(status ? { status } : {}),
    };
    let query = TutoringRequest.findOne(filter);
    if (includeAddress) query = query.select('+serviceAddress');
    const request = await query.exec();
    if (!request) fail('RESOURCE_NOT_FOUND', 'Tutoring request not found.', 404);
    return request;
  }

  async function transition({ requestId, userId, role, fromStatuses, toStatus, notificationEventType, cancellation = false }, retryCount = 0) {
    const request = await getOwnedRequest(requestId, userId);
    if (role === 'tutor' && toStatus === 'Accepted') {
      const tutor = await getTutorEligibility(userId);
      if (!tutor) fail('TUTOR_NOT_ELIGIBLE', 'The tutor is not eligible to accept requests.', 409);
    }
    const currentStatus = request.status;
    if (!fromStatuses.includes(currentStatus)) fail('INVALID_STATE_TRANSITION', 'This request cannot make that status transition.', 409);
    if (notificationEventType) await prepareNotificationAppend(request);
    const changedAt = now();
    const update = {
      $set: { status: toStatus, ...(cancellation ? { cancelledBy: role, cancelledAt: changedAt } : {}) },
      $push: {
        statusHistory: {
          $each: [{
            fromStatus: currentStatus,
            toStatus,
            actorType: role,
            actorUserId: userId,
            changedAt,
          }],
          $slice: -MAX_STATUS_HISTORY_ENTRIES,
        },
      },
    };
    if (notificationEventType) {
      appendBounded(update.$push, 'notificationEvents', addNotificationEvent(
        notificationEventType,
        role === 'parent' ? request.tutorId : request.parentId,
        request._id,
        `${toStatus.toLowerCase().replaceAll(' ', '-')}-${changedAt.getTime()}`,
      ), MAX_NOTIFICATION_EVENTS);
    }
    if (cancellation) {
      update.$unset = { completionPendingAt: 1, completionPendingBy: 1, completionAttemptId: 1 };
    }
    const updated = await TutoringRequest.findOneAndUpdate(
      {
        _id: request._id,
        status: cancellation ? currentStatus : { $in: fromStatuses },
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
      },
      update,
      { new: true, runValidators: true },
    ).exec();
    if (!updated) fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
    await dispatchPendingNotifications(updated);
    return requestDto(updated);
  }

  async function transitionCompletion({ requestId, userId, role, action, completionAttemptId: suppliedAttemptId }) {
    const request = await getOwnedRequest(requestId, userId);
    const changedAt = now();
    const completionAttemptId = action === 'request' ? randomUUID() : getCompletionAttemptId(request);
    if (action !== 'request' && (typeof suppliedAttemptId !== 'string' || !suppliedAttemptId.trim())) {
      fail('VALIDATION_FAILED', 'completionAttemptId is required to respond to a completion request.', 400);
    }
    if (action !== 'request' && suppliedAttemptId !== completionAttemptId) {
      fail('INVALID_STATE_TRANSITION', 'The completion request changed before the response was applied.', 409);
    }
    let update;
    let requiredStatus;
    let statusHistoryEntry;
    let newEvents;
    let nextStatus;
    if (action === 'request') {
      requiredStatus = 'Accepted';
      nextStatus = 'Completion Pending';
      statusHistoryEntry = {
        fromStatus: 'Accepted', toStatus: nextStatus, actorType: role, actorUserId: userId, changedAt,
      };
      newEvents = [addNotificationEvent('CompletionConfirmationRequested',
        role === 'parent' ? request.tutorId : request.parentId, request._id, `completion-requested-${completionAttemptId}`)];
    } else {
      requiredStatus = 'Completion Pending';
      if (!request.completionPendingBy || !completionAttemptId) {
        fail('INVALID_STATE_TRANSITION', 'The completion request is missing its initiating party.', 409);
      }
      if (String(request.completionPendingBy) === String(userId)) {
        fail('INVALID_STATE_TRANSITION', 'The other party must respond to the completion request.', 409);
      }
      const originalRequester = request.completionPendingBy;
      nextStatus = action === 'confirm' ? 'Completed' : 'Accepted';
      newEvents = action === 'confirm'
        ? [
          addNotificationEvent(
            'CompletionConfirmed', originalRequester, request._id, `completion-confirmed-${completionAttemptId}`,
          ),
          addNotificationEvent('ReviewAvailable', request.parentId, request._id, `review-available-${completionAttemptId}`),
        ]
        : [addNotificationEvent('CompletionRejected', originalRequester, request._id, `completion-rejected-${completionAttemptId}`)];
      statusHistoryEntry = {
        fromStatus: 'Completion Pending', toStatus: nextStatus, actorType: role, actorUserId: userId, changedAt,
      };
    }
    const statusHistory = plainArray(request.statusHistory);
    const notificationEvents = plainArray(request.notificationEvents);
    const pendingEvents = notificationEvents
      .filter((event) => !event.deliveredAt)
      .map((event) => ({ ...event, createdAt: event.createdAt ?? changedAt }));
    if (pendingEvents.length + newEvents.length > MAX_STATUS_HISTORY_ENTRIES) {
      fail('INVALID_STATE_TRANSITION', 'Pending notifications must be delivered before this completion transition can continue.', 409);
    }
    update = {
      $set: {
        status: nextStatus,
        statusHistory: [...statusHistory, statusHistoryEntry].slice(-MAX_STATUS_HISTORY_ENTRIES),
        notificationEvents: [...pendingEvents, ...newEvents],
        ...(action === 'request' ? {
          completionPendingAt: changedAt,
          completionPendingBy: userId,
          completionAttemptId,
        } : {}),
      },
      ...(action === 'request' ? {} : {
        $unset: { completionPendingAt: 1, completionPendingBy: 1, completionAttemptId: 1 },
      }),
    };
    const updated = await TutoringRequest.findOneAndUpdate(
      {
        _id: request._id,
        status: requiredStatus,
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
        statusHistory: exactArrayCondition(statusHistory),
        notificationEvents: exactArrayCondition(notificationEvents),
        ...(action !== 'request' ? {
          ...completionAttemptFilter(request),
          completionPendingBy: { $eq: request.completionPendingBy, $ne: userId },
        } : {}),
      },
      update,
      { new: true, runValidators: true },
    ).exec();
    if (!updated) fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
    const filter = {
      _id: request._id,
      status: currentStatus,
      ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
    };
    const updated = notificationEventType
      ? await updateWithNotificationCapacity({
        requestId,
        userId,
        filter,
        update,
        expectedStatus: currentStatus,
      })
      : await TutoringRequest.findOneAndUpdate(filter, update, { new: true, runValidators: true }).exec();
    if (!updated) {
      try {
        const latest = await getOwnedRequest(requestId, userId);
        if (retryCount < 2 && latest.status !== currentStatus && fromStatuses.includes(latest.status)) {
          return transition({ requestId, userId, role, fromStatuses, toStatus, notificationEventType, cancellation }, retryCount + 1);
        }
      } catch (error) {
        if (error?.statusCode !== 404) throw error;
      }
      fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
    }
    await dispatchPendingNotifications(updated);
    return requestDto(updated);
  }

  async function runAutomaticCompletionBatch({ limit = MAX_AUTOMATIC_COMPLETION_BATCH } = {}) {
    if (!Number.isSafeInteger(limit) || limit < 1 || limit > MAX_AUTOMATIC_COMPLETION_BATCH) {
      fail('VALIDATION_FAILED', `Batch limit must be an integer from 1 to ${MAX_AUTOMATIC_COMPLETION_BATCH}.`);
    }
    const completedAt = now();
    const cutoff = new Date(completedAt.getTime() - COMPLETION_RESPONSE_WINDOW_MS);
    const dueRequests = await TutoringRequest.find({
      status: 'Completion Pending',
      completionPendingAt: { $lte: cutoff },
    }).sort({ completionPendingAt: 1, _id: 1 }).limit(limit).exec();
    const retryLimit = limit - dueRequests.length;
    const completedWithPendingNotifications = retryLimit > 0
      ? await TutoringRequest.find({
        status: 'Completed',
        notificationEvents: { $elemMatch: { deliveredAt: null } },
      }).sort({ updatedAt: 1, _id: 1 }).limit(retryLimit).exec()
      : [];
    let completed = 0;
    for (const request of dueRequests) {
      const completionAttemptId = getCompletionAttemptId(request);
      if (!completionAttemptId) continue;
      const eventKey = `auto-completed-${completionAttemptId}`;
      const updated = await TutoringRequest.findOneAndUpdate({
        _id: request._id,
        status: 'Completion Pending',
        ...completionAttemptFilter(request),
      }, {
        $set: { status: 'Completed' },
        $unset: { completionPendingAt: 1, completionPendingBy: 1, completionAttemptId: 1 },
        $push: {
          statusHistory: { fromStatus: 'Completion Pending', toStatus: 'Completed', actorType: 'SYSTEM', changedAt: completedAt },
          notificationEvents: { $each: [
            addNotificationEvent('CompletionConfirmedAutomatically', request.parentId, request._id, eventKey),
            addNotificationEvent('CompletionConfirmedAutomatically', request.tutorId, request._id, eventKey),
            addNotificationEvent('ReviewAvailable', request.parentId, request._id, `review-available-${eventKey}`),
          ] },
        },
      }, { new: true, runValidators: true }).exec();
      if (!updated) continue;
      completed += 1;
      await dispatchPendingNotifications(updated);
    }
    for (const request of completedWithPendingNotifications) {
      await dispatchPendingNotifications(request);
    }
    return { examined: dueRequests.length + completedWithPendingNotifications.length, completed };
  }

  async function createRequest(parentId, input) {
    const data = validateSubmission(input);
    const tutorId = input.tutorId;
    if (!mongoose.isValidObjectId(tutorId)) {
      fail('VALIDATION_FAILED', 'A valid tutorId is required.', 400, [{ field: 'tutorId', message: 'A valid tutor ID is required.' }]);
    }
    if (String(parentId) === String(tutorId)) fail('VALIDATION_FAILED', 'A parent cannot request tutoring from their own account.');
    const tutor = await getTutorEligibility(tutorId);
    if (!tutor) fail('TUTOR_NOT_ELIGIBLE', 'The tutor is not available for requests.', 409);
    const createdAt = now();
    const request = new TutoringRequest({
      ...data,
      parentId,
      tutorId,
      status: 'Pending',
      statusHistory: [{ toStatus: 'Pending', actorType: 'parent', actorUserId: parentId, changedAt: createdAt }],
    });
    request.notificationEvents = [addNotificationEvent('NewTutoringRequest', tutorId, request._id, 'created')];
    try {
      await request.save();
    } catch (error) {
      if (error?.code === 11000) fail('DUPLICATE_RESOURCE', 'A pending request already exists for this tutor.', 409);
      throw error;
    }
    await dispatchPendingNotifications(request);
    return requestDto(request);
  }

  async function listOwnRequests(userId, role, { page = 1, limit = 20 } = {}) {
    const filter = role === 'parent' ? { parentId: userId } : { tutorId: userId };
    const [requests, totalItems] = await Promise.all([
      TutoringRequest.find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      TutoringRequest.countDocuments(filter).exec(),
    ]);
    for (const request of requests) await dispatchPendingNotifications(request);
    return {
      data: requests.map(requestDto),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
      },
    };
  }

  async function getRequest(requestId, userId, role) {
    let request = await getOwnedRequest(requestId, userId);
    if (canReadRequestContactDetails(request.status)) {
      try {
        request = await getOwnedRequest(requestId, userId, {
          includeAddress: true,
          status: request.status,
        });
      } catch (error) {
        if (error?.statusCode !== 404) throw error;
        request = await getOwnedRequest(requestId, userId);
      }
    }
    await dispatchPendingNotifications(request);
    const result = requestDto(request);
    const otherPartyId = role === 'parent' ? request.tutorId : request.parentId;
    const otherParty = await getRequestContactDetails(otherPartyId);
    if (otherParty) {
      result.otherParty = { fullName: otherParty.fullName };
      if (
        canReadRequestContactDetails(request.status) &&
        canReadAccountPhoneNumber(otherParty.accountStatus) &&
        otherParty.phoneNumber
      ) {
        result.otherParty.phoneNumber = otherParty.phoneNumber;
      }
    }
    if (
      canReadRequestContactDetails(request.status) &&
      request.serviceAddress != null
    ) {
      await AuditLog.create({
        actorUserId: userId,
        action: 'REQUEST_SERVICE_ADDRESS_READ',
        targetType: 'tutoringRequest',
        targetId: request._id,
        outcome: 'success',
        correlationId: randomUUID(),
      });
      result.serviceAddress = request.serviceAddress;
    }
    return result;
  }

  async function acceptRequest(requestId, userId) {
    return transition({ requestId, userId, role: 'tutor', fromStatuses: ['Pending'], toStatus: 'Accepted', notificationEventType: 'RequestAccepted' });
  }

  async function declineRequest(requestId, userId) {
    return transition({ requestId, userId, role: 'tutor', fromStatuses: ['Pending'], toStatus: 'Declined', notificationEventType: 'RequestDeclined' });
  }

  async function withdrawRequest(requestId, userId) {
    return transition({ requestId, userId, role: 'parent', fromStatuses: ['Pending'], toStatus: 'Withdrawn', notificationEventType: 'RequestWithdrawn' });
  }

  async function cancelRequest(requestId, userId, role) {
    return transition({ requestId, userId, role, fromStatuses: ['Accepted', 'Completion Pending'], toStatus: 'Cancelled', notificationEventType: 'ArrangementCancelled', cancellation: true });
  }

    return transition({
      requestId,
      userId,
      role,
      fromStatuses: ['Accepted', 'Completion Pending'],
      toStatus: 'Cancelled',
      notificationEventType: 'ArrangementCancelled',
      cancellation: true,
    });
  }

  async function requestCompletion(requestId, userId, role) {
    const request = await getOwnedRequest(requestId, userId);
    if (!canStartCompletion(request.status)) {
      fail('INVALID_STATE_TRANSITION', 'Only an accepted arrangement can enter completion confirmation.', 409);
    }
    await prepareNotificationAppend(request);
    const changedAt = now();
    const statusHistoryEntry = {
      fromStatus: 'Accepted',
      toStatus: 'Completion Pending',
      actorType: role,
      actorUserId: userId,
      changedAt,
    };
    const notificationEvent = addNotificationEvent(
      'CompletionConfirmationRequested',
      role === 'parent' ? request.tutorId : request.parentId,
      request._id,
      `completion-requested-${changedAt.getTime()}`,
    );
    const updated = await updateWithNotificationCapacity({
      requestId,
      userId,
      expectedStatus: 'Accepted',
      filter: {
        _id: request._id,
        status: 'Accepted',
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
      },
      update: {
        $set: {
          status: 'Completion Pending',
          completionPendingAt: changedAt,
          completionPendingBy: userId,
        },
        $push: {
          statusHistory: { $each: [statusHistoryEntry], $slice: -MAX_STATUS_HISTORY_ENTRIES },
          notificationEvents: { $each: [notificationEvent], $slice: -MAX_NOTIFICATION_EVENTS },
        },
      },
    });
    if (!updated) {
      fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
    }
    await dispatchPendingNotifications(updated);
    return requestDto(updated);
  }

  async function decideCompletion(requestId, userId, role, decision) {
    const request = await getOwnedRequest(requestId, userId);
    if (!canDecideCompletion({
      status: request.status,
      completionPendingBy: request.completionPendingBy,
      userId,
    })) {
      fail('INVALID_STATE_TRANSITION', 'Only the other party may decide a pending completion.', 409);
    }
    const confirmed = decision === 'confirm';
    const toStatus = confirmed ? 'Completed' : 'Accepted';
    const changedAt = now();
    const update = {
      $set: { status: toStatus },
      $push: {
        statusHistory: {
          fromStatus: 'Completion Pending',
          toStatus,
          actorType: role,
          actorUserId: userId,
          changedAt,
        },
      },
    };
    if (!confirmed) update.$unset = { completionPendingAt: 1, completionPendingBy: 1 };
    const recipientUserId = confirmed
      ? request.parentId
      : request.completionPendingBy;
    const notificationEvent = addNotificationEvent(
      confirmed ? 'ReviewAvailable' : 'CompletionRejected',
      recipientUserId,
      request._id,
      `${confirmed ? 'completion-confirmed' : 'completion-rejected'}-${changedAt.getTime()}`,
    );
    update.$push.statusHistory = {
      $each: [update.$push.statusHistory],
      $slice: -MAX_STATUS_HISTORY_ENTRIES,
    };
    update.$push.notificationEvents = { $each: [notificationEvent], $slice: -MAX_NOTIFICATION_EVENTS };
    await prepareNotificationAppend(request);
    const updated = await updateWithNotificationCapacity({
      requestId,
      userId,
      expectedStatus: 'Completion Pending',
      completionPendingAt: request.completionPendingAt,
      completionPendingBy: request.completionPendingBy,
      filter: {
        _id: request._id,
        status: 'Completion Pending',
        completionPendingBy: request.completionPendingBy,
        completionPendingAt: request.completionPendingAt,
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
      },
      update,
    });
    if (!updated) {
      fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
    }
    await dispatchPendingNotifications(updated);
    return requestDto(updated);
  }

  async function confirmCompletion(requestId, userId, role) {
    return decideCompletion(requestId, userId, role, 'confirm');
  }

  async function rejectCompletion(requestId, userId, role) {
    return decideCompletion(requestId, userId, role, 'reject');
  }

  return {
    createRequest,
    listOwnRequests,
    getRequest,
    acceptRequest,
    declineRequest,
    withdrawRequest,
    cancelRequest,
    requestCompletion: (requestId, userId, role) => transitionCompletion({ requestId, userId, role, action: 'request' }),
    confirmCompletion: (requestId, userId, role, completionAttemptId) => transitionCompletion({
      requestId, userId, role, action: 'confirm', completionAttemptId,
    }),
    rejectCompletion: (requestId, userId, role, completionAttemptId) => transitionCompletion({
      requestId, userId, role, action: 'reject', completionAttemptId,
    }),
    runAutomaticCompletionBatch,
    requestCompletion,
    confirmCompletion,
    rejectCompletion,
  };
}
