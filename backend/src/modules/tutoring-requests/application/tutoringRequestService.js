import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import TutoringRequestError from '../domain/TutoringRequestError.js';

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
};

const COMPLETION_RESPONSE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_AUTOMATIC_COMPLETION_BATCH = 100;

function fail(code, message, statusCode = 400, errors) {
  throw new TutoringRequestError({ code, message, statusCode, errors });
}

function idString(value) {
  return value == null ? undefined : String(value._id ?? value.id ?? value);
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
    };
  }

  function getCompletionAttemptId(request) {
    if (request.completionAttemptId) return request.completionAttemptId;
    if (!(request.completionPendingAt instanceof Date) || Number.isNaN(request.completionPendingAt.getTime())) return null;
    return `legacy-${request.completionPendingAt.getTime()}-${String(request.completionPendingBy ?? 'system')}`;
  }

  function completionAttemptFilter(request) {
    return {
      completionPendingBy: request.completionPendingBy,
      completionPendingAt: request.completionPendingAt,
      completionAttemptId: request.completionAttemptId ?? { $exists: false },
    };
  }

  async function getOwnedRequest(requestId, userId) {
    if (!mongoose.isValidObjectId(requestId)) fail('RESOURCE_NOT_FOUND', 'Tutoring request not found.', 404);
    const request = await TutoringRequest.findOne({
      _id: requestId,
      $or: [{ parentId: userId }, { tutorId: userId }],
    }).exec();
    if (!request) fail('RESOURCE_NOT_FOUND', 'Tutoring request not found.', 404);
    return request;
  }

  async function transition({ requestId, userId, role, fromStatuses, toStatus, notificationEventType, cancellation = false }) {
    const request = await getOwnedRequest(requestId, userId);
    if (role === 'tutor' && toStatus === 'Accepted') {
      const tutor = await getTutorEligibility(userId);
      if (!tutor) fail('TUTOR_NOT_ELIGIBLE', 'The tutor is not eligible to accept requests.', 409);
    }
    const currentStatus = request.status;
    if (!fromStatuses.includes(currentStatus)) fail('INVALID_STATE_TRANSITION', 'This request cannot make that status transition.', 409);
    const changedAt = now();
    const update = {
      $set: { status: toStatus, ...(cancellation ? { cancelledBy: role, cancelledAt: changedAt } : {}) },
      $push: {
        statusHistory: {
          fromStatus: currentStatus,
          toStatus,
          actorType: role,
          actorUserId: userId,
          changedAt,
        },
      },
    };
    if (notificationEventType) {
      update.$push.notificationEvents = addNotificationEvent(
        notificationEventType,
        role === 'parent' ? request.tutorId : request.parentId,
        request._id,
        `${toStatus.toLowerCase().replaceAll(' ', '-')}-${changedAt.getTime()}`,
      );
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

  async function transitionCompletion({ requestId, userId, role, action }) {
    const request = await getOwnedRequest(requestId, userId);
    const changedAt = now();
    const completionAttemptId = action === 'request' ? randomUUID() : getCompletionAttemptId(request);
    let update;
    let requiredStatus;
    if (action === 'request') {
      requiredStatus = 'Accepted';
      update = {
        $set: {
          status: 'Completion Pending',
          completionPendingAt: changedAt,
          completionPendingBy: userId,
          completionAttemptId,
        },
        $push: {
          statusHistory: { fromStatus: 'Accepted', toStatus: 'Completion Pending', actorType: role, actorUserId: userId, changedAt },
          notificationEvents: addNotificationEvent('CompletionConfirmationRequested',
            role === 'parent' ? request.tutorId : request.parentId, request._id, `completion-requested-${completionAttemptId}`),
        },
      };
    } else {
      requiredStatus = 'Completion Pending';
      if (!request.completionPendingBy || !completionAttemptId) {
        fail('INVALID_STATE_TRANSITION', 'The completion request is missing its initiating party.', 409);
      }
      if (String(request.completionPendingBy) === String(userId)) {
        fail('INVALID_STATE_TRANSITION', 'The other party must respond to the completion request.', 409);
      }
      const originalRequester = request.completionPendingBy;
      const status = action === 'confirm' ? 'Completed' : 'Accepted';
      const events = action === 'confirm'
        ? [
          addNotificationEvent(
            'CompletionConfirmed', originalRequester, request._id, `completion-confirmed-${completionAttemptId}`,
          ),
          addNotificationEvent('ReviewAvailable', request.parentId, request._id, `review-available-${completionAttemptId}`),
        ]
        : [addNotificationEvent('CompletionRejected', originalRequester, request._id, `completion-rejected-${completionAttemptId}`)];
      update = {
        $set: { status },
        $unset: { completionPendingAt: 1, completionPendingBy: 1, completionAttemptId: 1 },
        $push: {
          statusHistory: { fromStatus: 'Completion Pending', toStatus: status, actorType: role, actorUserId: userId, changedAt },
          notificationEvents: { $each: events },
        },
      };
    }
    const updated = await TutoringRequest.findOneAndUpdate(
      {
        _id: request._id,
        status: requiredStatus,
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
        ...(action !== 'request' ? {
          ...completionAttemptFilter(request),
          completionPendingBy: { $eq: request.completionPendingBy, $ne: userId },
        } : {}),
      },
      update,
      { new: true, runValidators: true },
    ).exec();
    if (!updated) fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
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

  async function getRequest(requestId, userId) {
    const request = await getOwnedRequest(requestId, userId);
    await dispatchPendingNotifications(request);
    return requestDto(request);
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

  return {
    createRequest,
    listOwnRequests,
    getRequest,
    acceptRequest,
    declineRequest,
    withdrawRequest,
    cancelRequest,
    requestCompletion: (requestId, userId, role) => transitionCompletion({ requestId, userId, role, action: 'request' }),
    confirmCompletion: (requestId, userId, role) => transitionCompletion({ requestId, userId, role, action: 'confirm' }),
    rejectCompletion: (requestId, userId, role) => transitionCompletion({ requestId, userId, role, action: 'reject' }),
    runAutomaticCompletionBatch,
  };
}
