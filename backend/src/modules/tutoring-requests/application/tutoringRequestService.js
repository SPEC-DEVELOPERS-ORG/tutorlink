import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import TutoringRequestError from '../domain/TutoringRequestError.js';
import { canDecideCompletion, canStartCompletion } from '../domain/completionRules.js';
import { canReadAccountPhoneNumber, canReadRequestContactDetails } from '../domain/requestAccessRules.js';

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
  CompletionConfirmationRequested: 'The other party asked you to confirm completion.',
  CompletionRejected: 'The other party rejected the completion confirmation.',
  CompletionConfirmedAutomatically: 'The arrangement was completed after the response period ended.',
  ReviewAvailable: 'You can now review this completed arrangement.',
};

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
    };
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
      update.$unset = { completionPendingAt: 1, completionPendingBy: 1 };
    }
    const updated = await TutoringRequest.findOneAndUpdate(
      { _id: request._id, status: { $in: fromStatuses }, ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }) },
      update,
      { new: true, runValidators: true },
    ).exec();
    if (!updated) fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
    await dispatchPendingNotifications(updated);
    return requestDto(updated);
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
    const changedAt = now();
    const updated = await TutoringRequest.findOneAndUpdate(
      {
        _id: request._id,
        status: 'Accepted',
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
      },
      {
        $set: {
          status: 'Completion Pending',
          completionPendingAt: changedAt,
          completionPendingBy: userId,
        },
        $push: {
          statusHistory: {
            fromStatus: 'Accepted',
            toStatus: 'Completion Pending',
            actorType: role,
            actorUserId: userId,
            changedAt,
          },
          notificationEvents: addNotificationEvent(
            'CompletionConfirmationRequested',
            role === 'parent' ? request.tutorId : request.parentId,
            request._id,
            `completion-requested-${changedAt.getTime()}`,
          ),
        },
      },
      { new: true, runValidators: true },
    ).exec();
    if (!updated) fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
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
    update.$push.notificationEvents = addNotificationEvent(
      confirmed ? 'ReviewAvailable' : 'CompletionRejected',
      recipientUserId,
      request._id,
      `${confirmed ? 'completion-confirmed' : 'completion-rejected'}-${changedAt.getTime()}`,
    );
    const updated = await TutoringRequest.findOneAndUpdate(
      {
        _id: request._id,
        status: 'Completion Pending',
        completionPendingBy: { $ne: userId },
        ...(role === 'parent' ? { parentId: userId } : { tutorId: userId }),
      },
      update,
      { new: true, runValidators: true },
    ).exec();
    if (!updated) fail('INVALID_STATE_TRANSITION', 'This request changed before the operation could be applied.', 409);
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
    requestCompletion,
    confirmCompletion,
    rejectCompletion,
  };
}
