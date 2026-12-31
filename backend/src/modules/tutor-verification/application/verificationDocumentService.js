import VerificationDocumentError from '../domain/VerificationDocumentError.js';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { DOCUMENT_MAX_UPLOAD_BYTES, validateDocumentUpload } from '../presentation/documentUploadValidation.js';
import { documentTypesByCategory } from '../domain/documentTypes.js';

function notFound() {
  return new VerificationDocumentError({
    code: 'DOCUMENT_NOT_FOUND',
    message: 'Document not found.',
    statusCode: 404,
  });
}

function retentionDeletionInProgress() {
  return new VerificationDocumentError({
    code: 'RETENTION_DELETION_IN_PROGRESS',
    message: 'A retention deletion has already started for this tutor.',
    statusCode: 409,
  });
}

function reportRetentionConflict(code) {
  return new VerificationDocumentError({
    code,
    message: 'Document retention changed concurrently. Retry the report transaction.',
    statusCode: 409,
  });
}

function inSession(query, session) {
  return session && typeof query?.session === 'function'
    ? query.session(session)
    : query;
}

const documentRetentionMs = 30 * 24 * 60 * 60_000;

function retentionDeadline(eventAt = new Date()) {
  if (!(eventAt instanceof Date) || Number.isNaN(eventAt.getTime())) {
    throw new TypeError('A valid lifecycle event date is required.');
  }
  return new Date(eventAt.getTime() + documentRetentionMs);
}

function dueRetentionFilter(now) {
  const cutoff = new Date(now.getTime() - documentRetentionMs);
  return {
    $or: [
      { retentionDueAt: { $lte: now } },
      {
        retentionDueAt: { $exists: false },
        $or: [
          {
            status: 'Pending',
            retentionSubmittedAt: { $exists: false },
            uploadedAt: { $lte: cutoff },
          },
          { status: { $in: ['Verified', 'Rejected'] }, decidedAt: { $lte: cutoff } },
        ],
      },
    ],
  };
}

const RETIRED_DOCUMENT_RETENTION_MS = 30 * 24 * 60 * 60_000;
const RETENTION_HOLD_RECHECK_MS = 15 * 60_000;

function fail(code, message, statusCode = 400) {
  throw new VerificationDocumentError({ code, message, statusCode });
}

function validateTutorId(tutorId) {
  if (!mongoose.isValidObjectId(tutorId)) {
    fail('VALIDATION_FAILED', 'A valid tutor profile ID is required.');
  }
}

function validateReportTarget(targetType, targetId) {
  if (!['user', 'review'].includes(targetType) || !mongoose.isValidObjectId(targetId)) {
    fail('VALIDATION_FAILED', 'A valid report target is required.');
  }
}

function canonicalDocumentId(documentId, fieldPath) {
  if (!mongoose.isValidObjectId(documentId)) {
    fail('VALIDATION_FAILED', `${fieldPath} is invalid.`);
  }
  return new mongoose.Types.ObjectId(documentId).toHexString();
}

function normalizeDocumentChanges(changes) {
  if (!Array.isArray(changes)) {
    fail('VALIDATION_FAILED', 'documentChanges must be an array.');
  }

  const usedIds = new Set();
  return changes.map((change, index) => {
    if (!change || typeof change !== 'object' || Array.isArray(change)) {
      fail('VALIDATION_FAILED', `documentChanges[${index}] must be an object.`);
    }
    if (!['add', 'replace', 'remove'].includes(change.operation)) {
      fail('VALIDATION_FAILED', `documentChanges[${index}].operation is invalid.`);
    }

    const allowedFields = change.operation === 'replace'
      ? ['operation', 'documentId', 'replacementDocumentId']
      : ['operation', 'documentId'];
    if (Object.keys(change).some((field) => !allowedFields.includes(field))) {
      fail('VALIDATION_FAILED', `documentChanges[${index}] contains an unsupported field.`);
    }
    const documentId = canonicalDocumentId(
      change.documentId,
      `documentChanges[${index}].documentId`,
    );
    const replacementDocumentId = change.operation === 'replace'
      ? canonicalDocumentId(
        change.replacementDocumentId,
        `documentChanges[${index}].replacementDocumentId`,
      )
      : undefined;
    if (change.operation === 'replace' && documentId === replacementDocumentId) {
      fail('VALIDATION_FAILED', `documentChanges[${index}] cannot replace a document with itself.`);
    }

    for (const normalizedId of [documentId, ...(change.operation === 'replace' ? [replacementDocumentId] : [])]) {
      if (usedIds.has(normalizedId)) {
        fail('VALIDATION_FAILED', `Document ${normalizedId} is referenced more than once in documentChanges.`);
      }
      usedIds.add(normalizedId);
    }

    return {
      ...change,
      documentId,
      ...(change.operation === 'replace' ? { replacementDocumentId } : {}),
    };
  });
}

function toDocumentDto(document) {
  return {
    id: String(document._id ?? document.id),
    documentType: document.documentType,
    status: document.status,
    contentType: document.contentType,
    sizeBytes: document.sizeBytes,
    createdAt: document.createdAt,
  };
}

function storageUnavailable() {
  return new VerificationDocumentError({
    code: 'STORAGE_UNAVAILABLE',
    message: 'Document storage is temporarily unavailable.',
    statusCode: 503,
  });
}

export default function createVerificationDocumentService({
  TutorProfile,
  VerificationDocument,
  StorageCleanupJob,
  ProfileRevision,
  DocumentRetentionHold,
  Report,
  Review,
  AuditLog,
  storage,
  maxUploadBytes,
  withDatabaseTransaction,
  notifications,
}) {
  const isConfigured = () =>
    storage?.isConfigured === true && maxUploadBytes === DOCUMENT_MAX_UPLOAD_BYTES;

  async function dispatchPendingCredentialNotifications(tutorId) {
    if (typeof notifications?.create !== 'function') return;
    try {
      const documents = await VerificationDocument.find({
        tutorId,
        notificationEvents: { $elemMatch: { deliveredAt: null } },
      }).select('_id +notificationEvents').lean().exec();
      for (const document of documents) {
        for (const event of (document.notificationEvents ?? []).filter((item) => !item.deliveredAt)) {
          try {
            await notifications.create(event);
            await VerificationDocument.updateOne(
              {
                _id: document._id,
                notificationEvents: { $elemMatch: { deduplicationKey: event.deduplicationKey, deliveredAt: null } },
              },
              { $set: { 'notificationEvents.$.deliveredAt': new Date() } },
            );
          } catch {
            // Keep the durable event pending so a later administrator request can retry it.
          }
        }
      }
    } catch {
      // Notification replay is best-effort and must not block a credential decision.
    }
  }

  async function getTutor(userId) {
    const tutor = await TutorProfile.findOne({ userId })
      .select('_id category currentRevisionId')
      .lean()
      .exec();
    if (!tutor) {
      throw new VerificationDocumentError({
        code: 'PROFILE_NOT_FOUND',
        message: 'Tutor profile not found.',
        statusCode: 404,
      });
    }
    return tutor;
  }

  async function getUploadCategory(tutor) {
    if (!ProfileRevision || !tutor.currentRevisionId) return tutor.category;
    const revision = await ProfileRevision.findOne({
      _id: tutor.currentRevisionId,
      tutorId: tutor._id,
      revisionType: { $in: ['InitialSubmission', 'MaterialUpdate'] },
      status: { $in: ['Draft', 'CorrectionRequested'] },
    })
      .select('proposedProfile.category')
      .lean()
      .exec();
    return revision?.proposedProfile?.category ?? tutor.category;
  }

  async function listOwnDocuments(userId) {
    const tutor = await getTutor(userId);
    const documents = await VerificationDocument.find({
      tutorId: tutor._id,
      storageState: 'Available',
    })
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    return documents.map(toDocumentDto);
  }

  async function getTutorDocuments(tutorId, { session } = {}) {
    validateTutorId(tutorId);
    const documents = await VerificationDocument.find({
      tutorId,
      storageState: 'Available',
    })
      .sort({ createdAt: -1 })
      .session(session ?? null)
      .lean()
      .exec();
    const hasExpiredDocuments = documents.some((document) => isExpiredForProfileReview(document));
    const retentionHoldActive = hasExpiredDocuments && await hasActiveRetentionHold(tutorId, { session });
    return documents
      .filter((document) => !isExpiredForProfileReview(document) || retentionHoldActive)
      .map((document) => ({
        ...toDocumentDto(document),
        storageState: document.storageState,
      }));
  }

  async function decideDocumentVerification({ tutorId, documentId, actorUserId, status, credentialRevisionId }) {
    validateTutorId(tutorId);
    await dispatchPendingCredentialNotifications(tutorId);
    const normalizedDocumentId = canonicalDocumentId(documentId, 'documentId');
    if (!mongoose.isValidObjectId(actorUserId)) fail('VALIDATION_FAILED', 'A valid administrator ID is required.');
    if (!['Verified', 'Rejected', 'ChangesRequested'].includes(status)) {
      fail('VALIDATION_FAILED', 'status must be Verified, Rejected, or ChangesRequested.');
    }
    if (typeof withDatabaseTransaction !== 'function') {
      throw new TypeError('Credential decisions require a database transaction runner.');
    }

    const correlationId = randomUUID();
    const decision = await withDatabaseTransaction(async (session) => {
      const tutor = await inSession(
        TutorProfile.findById(tutorId).select('_id userId category credentialStatus credentialRevisionId __v'),
        session,
      ).lean().exec();
      if (!tutor) fail('PROFILE_NOT_FOUND', 'Tutor profile not found.', 404);
      if (tutor.credentialRevisionId && credentialRevisionId !== String(tutor.credentialRevisionId)) {
        fail('STALE_CREDENTIAL_REVISION', 'The credential submission changed. Reload the tutor review before deciding.', 409);
      }
      const requiredTypes = documentTypesByCategory[tutor.category];
      if (!requiredTypes) fail('DOCUMENT_NOT_ELIGIBLE', 'The tutor category has no credential review rules.', 409);

      const document = await inSession(
        VerificationDocument.findOne({
          _id: normalizedDocumentId,
          tutorId: tutor._id,
          storageState: 'Available',
          ...(tutor.credentialRevisionId ? { submittedRevisionId: tutor.credentialRevisionId } : {}),
        })
          .select('_id documentType status retentionSubmittedAt submittedRevisionId retentionDueAt uploadedAt decidedAt +notificationEvents'),
        session,
      ).lean().exec();
      if (!document || !document.retentionSubmittedAt) throw notFound();
      if (!requiredTypes.includes(document.documentType)) {
        fail('DOCUMENT_NOT_ELIGIBLE', 'This document does not match the tutor category.', 409);
      }
      const decidedAt = new Date();
      const changed = document.status !== status;
      const priorDeadline = documentRetentionDeadline(document);
      const expired = Boolean(priorDeadline && priorDeadline <= decidedAt);
      const held = expired && await hasActiveRetentionHold(tutor._id, { session });
      if (expired && !held) {
        fail('DOCUMENT_NOT_ELIGIBLE', 'An expired document cannot be reviewed without an active retention hold.', 409);
      }
      const proposedRetentionDueAt = !changed || expired ? priorDeadline : retentionDeadline(decidedAt);
      const submittedRevisionFilter = tutor.credentialRevisionId
        ? { submittedRevisionId: tutor.credentialRevisionId }
        : { retentionSubmittedAt: { $exists: true } };
      const reviewedDocuments = await inSession(
        VerificationDocument.find({
          tutorId: tutor._id,
          storageState: 'Available',
          ...submittedRevisionFilter,
          documentType: { $in: requiredTypes },
        }).select('_id documentType status retentionDueAt retentionSubmittedAt submittedRevisionId uploadedAt decidedAt'),
        session,
      ).lean().exec();
      const aggregateDocuments = reviewedDocuments.map((item) => String(item._id) === String(document._id)
        ? { ...item, status, retentionDueAt: proposedRetentionDueAt }
        : item);
      const aggregateAt = new Date();
      const hasExpiredDocuments = aggregateDocuments.some((item) => isExpiredForProfileReview(item, aggregateAt));
      const retentionHoldActive = hasExpiredDocuments && await hasActiveRetentionHold(tutor._id, { session });
      const statuses = aggregateDocuments
        .filter((item) => !isExpiredForProfileReview(item, aggregateAt) || retentionHoldActive)
        .map((item) => item.status);
      const credentialStatus = statuses.some((value) => value === 'Rejected')
        ? 'Rejected'
        : statuses.some((value) => value === 'ChangesRequested')
          ? 'ChangesRequested'
          : statuses.length > 0 && statuses.every((value) => value === 'Verified')
            ? 'Verified'
            : 'Pending';
      const credentialStatusChanged = tutor.credentialStatus !== credentialStatus;

      const shouldNotify = changed || credentialStatusChanged;
      const notificationEvent = shouldNotify ? {
        eventType: 'CredentialVerificationResult',
        userId: tutor.userId,
        message: 'Your credential verification has been updated.',
        relatedResourceType: 'tutorProfile',
        relatedResourceId: tutor._id,
        deduplicationKey: `credential-review:${normalizedDocumentId}:${correlationId}`,
        createdAt: decidedAt,
      } : null;
      if (changed || notificationEvent) {
        const documentUpdate = {
          ...(changed ? { $set: {
            status,
            reviewedBy: actorUserId,
            decidedAt,
            retentionDueAt: proposedRetentionDueAt,
          } } : {}),
          ...(notificationEvent ? { $push: { notificationEvents: notificationEvent } } : {}),
        };
        const update = await VerificationDocument.updateOne(
          { _id: document._id, tutorId: tutor._id, storageState: 'Available', status: document.status },
          documentUpdate,
          { session },
        );
        if ((update.matchedCount ?? update.modifiedCount ?? 0) !== 1) {
          fail('DOCUMENT_REVIEW_CONFLICT', 'The document changed while it was being reviewed.', 409);
        }
      }

      const profileUpdate = await TutorProfile.updateOne(
        {
          _id: tutor._id,
          credentialStatus: tutor.credentialStatus,
          credentialRevisionId: tutor.credentialRevisionId ?? null,
          __v: tutor.__v ?? null,
        },
        { $set: { credentialStatus }, $inc: { __v: 1 } },
        { session },
      );
      if ((profileUpdate.matchedCount ?? profileUpdate.modifiedCount ?? 0) !== 1) {
        fail('CREDENTIAL_STATUS_CONFLICT', 'The tutor credential status changed during review.', 409);
      }
      if (changed || credentialStatusChanged) {
        if (!AuditLog) throw new TypeError('An audit log is required for credential decisions.');
        await AuditLog.create([{
          actorUserId,
          tutorId: tutor._id,
          action: changed
            ? `CREDENTIAL_DOCUMENT_REVIEW:${status.toUpperCase()}`
            : `CREDENTIAL_STATUS_RESTORED:${credentialStatus.toUpperCase()}`,
          targetType: changed ? 'VerificationDocument' : 'TutorProfile',
          targetId: changed ? document._id : tutor._id,
          outcome: 'Allowed',
          correlationId,
        }], { session });
      }
      return {
        changed,
        credentialStatusChanged,
        documentId: String(document._id),
        documentStatus: status,
        credentialStatus,
      };
    });

    await dispatchPendingCredentialNotifications(tutorId);
    const { userId, changed, credentialStatusChanged, ...result } = decision;
    return result;
  }

  async function validatePendingDocumentChanges(tutorId, changes, { session } = {}) {
    validateTutorId(tutorId);
    const normalizedChanges = normalizeDocumentChanges(changes);
    const documentIds = [...new Set(normalizedChanges.flatMap((change) =>
      change.operation === 'replace'
        ? [String(change.documentId), String(change.replacementDocumentId)]
        : [String(change.documentId)],
    ))];
    if (!documentIds.length) return;

    const documents = await VerificationDocument.find({
      _id: { $in: documentIds },
      tutorId,
      storageState: 'Available',
    })
      .select('_id tutorId documentType status storageState uploadedAt decidedAt retentionDueAt retentionSubmittedAt')
      .session(session ?? null)
      .lean()
      .exec();
    if (documents.length !== documentIds.length) {
      fail('DOCUMENT_NOT_AVAILABLE', 'One or more referenced documents are unavailable.', 404);
    }

    const documentsById = new Map(documents.map((document) => [String(document._id), document]));
    const hasExpiredDocuments = documents.some((document) => isExpiredForProfileReview(document));
    const retentionHoldActive = hasExpiredDocuments && await hasActiveRetentionHold(tutorId, { session });
    for (const change of normalizedChanges) {
      const documentId = change.operation === 'replace'
        ? change.replacementDocumentId
        : change.documentId;
      if (change.operation === 'remove') continue;
      const document = documentsById.get(String(documentId));
      if (!['Pending', 'Verified'].includes(document.status)) {
        fail('DOCUMENT_NOT_ELIGIBLE', 'A referenced document is not eligible for this profile revision.', 409);
      }
      if (isExpiredForProfileReview(document) && !retentionHoldActive) {
        fail('DOCUMENT_NOT_ELIGIBLE', 'An expired document cannot support this profile revision.', 409);
      }
    }
  }

  async function markDocumentsSubmitted(tutorId, documentIds, { submittedAt, revisionId, session } = {}) {
    validateTutorId(tutorId);
    if (!session) fail('TRANSACTION_REQUIRED', 'Submitting document use requires a MongoDB transaction.', 500);
    if (!Array.isArray(documentIds) || !documentIds.length || !(submittedAt instanceof Date) || Number.isNaN(submittedAt.getTime())) {
      fail('VALIDATION_FAILED', 'Submitted documents and a valid submission date are required.');
    }
    if (revisionId != null && !mongoose.isValidObjectId(revisionId)) fail('VALIDATION_FAILED', 'A valid submitted revision ID is required.');
    const ids = [...new Set(documentIds.map((id, index) => canonicalDocumentId(id, `documentIds[${index}]`)))];
    const documents = await VerificationDocument.find({
      _id: { $in: ids },
      tutorId,
      storageState: 'Available',
    })
      .select('_id retentionSubmittedAt')
      .session(session)
      .lean()
      .exec();
    if (documents.length !== ids.length) {
      fail('DOCUMENT_NOT_AVAILABLE', 'One or more submitted documents are unavailable.', 404);
    }
    if (revisionId) {
      await VerificationDocument.updateMany(
        { _id: { $in: ids }, tutorId, storageState: 'Available' },
        { $set: { submittedRevisionId: revisionId } },
        { session },
      );
    }
    const unmarkedIds = documents
      .filter((document) => !document.retentionSubmittedAt)
      .map((document) => document._id);
    if (unmarkedIds.length) {
      await VerificationDocument.updateMany(
        { _id: { $in: unmarkedIds }, tutorId, storageState: 'Available', retentionSubmittedAt: { $exists: false } },
        { $set: { retentionSubmittedAt: submittedAt } },
        { session },
      );
    }
  }

  async function scheduleRetentionAfterRevisionRejection(tutorId, documentIds, { decidedAt, session } = {}) {
    validateTutorId(tutorId);
    const dueAt = retentionDeadline(decidedAt);
    const ids = [...new Set(documentIds.map((id, index) => canonicalDocumentId(id, `documentIds[${index}]`)))];
    if (!ids.length) return;
    if (!session) fail('TRANSACTION_REQUIRED', 'Rejected document retention requires a MongoDB transaction.', 500);
    await VerificationDocument.updateMany(
      { _id: { $in: ids }, tutorId, status: 'Pending', storageState: 'Available' },
      { $set: { retentionDueAt: dueAt } },
      { session },
    );
  }

  async function applyApprovedDocumentChanges(tutorId, changes, { session } = {}) {
    validateTutorId(tutorId);
    const normalizedChanges = normalizeDocumentChanges(changes);
    if (normalizedChanges.length && !session) {
      fail('TRANSACTION_REQUIRED', 'Approved document changes require a MongoDB transaction.', 500);
    }
    await validatePendingDocumentChanges(tutorId, normalizedChanges, { session });

    const retiredDocuments = normalizedChanges.flatMap((change) => {
      if (change.operation === 'remove') {
        return [{ documentId: change.documentId, reason: 'Removal' }];
      }
      if (change.operation === 'replace') {
        return [{ documentId: change.documentId, reason: 'Replacement' }];
      }
      return [];
    });

    for (const { documentId, reason } of retiredDocuments) {
      const retentionDueAt = new Date(Date.now() + RETIRED_DOCUMENT_RETENTION_MS);
      const document = await VerificationDocument.findOneAndUpdate(
        { _id: documentId, tutorId, storageState: 'Available' },
        { $set: { storageState: 'CleanupPending', retentionDueAt } },
        { new: true, session },
      )
        .select('+storageKey')
        .exec();
      if (!document?.storageKey) {
        fail('DOCUMENT_NOT_AVAILABLE', 'A document changed while the approved revision was being applied.', 409);
      }

      const nextAttemptAt = retentionDueAt;
      await StorageCleanupJob.updateOne(
        { objectKey: document.storageKey },
        {
          $setOnInsert: {
            objectKey: document.storageKey,
            reason,
            status: 'Pending',
            attemptCount: 0,
            nextAttemptAt,
          },
        },
        { upsert: true, session },
      );
    }
  }

  async function readContent(document, actorUserId, { administrator = false, allowCleanupPending = false } = {}) {
    if (!document || (document.storageState !== 'Available' &&
      !(allowCleanupPending && document.storageState === 'CleanupPending')) || !document.storageKey) {
      throw notFound();
    }
    const content = await storage.download({ objectKey: document.storageKey });
    if (administrator && AuditLog) {
      await AuditLog.create({
        actorUserId,
        action: `DOCUMENT_CONTENT_READ:${document.documentType}`,
        targetType: 'VerificationDocument',
        targetId: document._id,
        outcome: 'Allowed',
        correlationId: randomUUID(),
      });
    }
    return content;
  }

  async function recordDeniedDocumentRead(actorUserId, targetType, targetId, reason) {
    if (!AuditLog || !actorUserId || !targetId) return;
    await AuditLog.create({
      actorUserId,
      action: `DOCUMENT_CONTENT_READ:${reason}`,
      targetType,
      targetId,
      outcome: 'Denied',
      correlationId: randomUUID(),
    });
  }

  async function hasActiveRetentionHold(tutorId, { session } = {}) {
    const tutorQuery = inSession(TutorProfile.findById(tutorId).select('userId'), session);
    const tutor = await tutorQuery.lean().exec();
    const reportFilter = {
      handlingLevel: { $gte: 2 },
      status: { $nin: ['Resolved', 'Dismissed'] },
      isRetentionHoldActive: true,
    };
    const userHold = tutor && Report
      ? await inSession(Report.exists({ ...reportFilter, targetType: 'user', targetId: tutor.userId }), session)
      : false;
    const reviewIds = tutor && Review
      ? await inSession(Review.distinct('_id', { tutorId: tutor.userId }), session).exec()
      : [];
    const reviewHold = reviewIds.length && Report
      ? await inSession(Report.exists({ ...reportFilter, targetType: 'review', targetId: { $in: reviewIds } }), session)
      : false;
    const authorityHold = DocumentRetentionHold
      ? await inSession(DocumentRetentionHold.exists({ tutorId, releasedAt: { $exists: false } }), session)
      : false;
    return Boolean(userHold || reviewHold || authorityHold);
  }

  async function bumpRetentionHoldRevision(tutorId, session) {
    // Sharing document writes forces hold changes and deletion-boundary transactions to serialize.
    await VerificationDocument.updateMany(
      { tutorId, storageState: { $ne: 'Deleted' } },
      { $inc: { retentionHoldRevision: 1 } },
      { session },
    );
  }

  function validateReportRetentionTarget({ targetType, targetId, session }) {
    if (!session || typeof session !== 'object') {
      throw new TypeError('A MongoDB session is required for report retention operations.');
    }
    if (!['user', 'review'].includes(targetType) || !mongoose.isValidObjectId(targetId)) {
      fail('VALIDATION_FAILED', 'A valid report target is required.');
    }
  }

  async function resolveReportTutorId({ targetType, targetId, session }) {
    let tutorUserId = targetId;
    if (targetType === 'review') {
      if (!Review) throw new TypeError('The Review module model is required for review retention holds.');
      const review = await inSession(
        Review.findById(targetId).select('tutorId'),
        session,
      ).lean().exec();
      if (!review) {
        fail('REPORT_TARGET_NOT_FOUND', 'The review report target was not found.', 404);
      }
      tutorUserId = review.tutorId;
    }

    const tutor = await inSession(
      TutorProfile.findOne({ userId: tutorUserId }).select('_id'),
      session,
    ).lean().exec();
    return tutor?._id ?? null;
  }

  async function findReportRetentionDocuments(tutorId, session, includeStorageKey = false) {
    const selectedFields = includeStorageKey
      ? '_id storageState +retentionDeletionStartedAt +storageKey'
      : '_id storageState +retentionDeletionStartedAt';
    return inSession(
      VerificationDocument.find({ tutorId }).select(selectedFields),
      session,
    ).lean().exec();
  }

  async function auditReportRetentionHold({ tutorId, action, outcome, session }) {
    if (!AuditLog) throw new TypeError('An audit log is required for report retention holds.');
    await AuditLog.create([{
      actorType: 'System',
      action: `DOCUMENT_RETENTION_HOLD_${action}:Report`,
      targetType: 'TutorProfile',
      targetId: tutorId,
      tutorId,
      outcome,
      correlationId: randomUUID(),
    }], { session });
  }

  async function placeReportRetentionHold({ targetType, targetId, session }) {
    validateReportRetentionTarget({ targetType, targetId, session });
    const tutorId = await resolveReportTutorId({ targetType, targetId, session });
    if (!tutorId) {
      return { outcome: 'NoDocuments', tutorId: null, fencedDocumentIds: [] };
    }

    const documents = await findReportRetentionDocuments(tutorId, session);
    if (documents.some((document) => document.retentionDeletionStartedAt)) {
      throw retentionDeletionInProgress();
    }
    const activeDocuments = documents.filter((document) => document.storageState !== 'Deleted');
    if (!activeDocuments.length) {
      return { outcome: 'NoDocuments', tutorId: String(tutorId), fencedDocumentIds: [] };
    }

    const fencedDocumentIds = activeDocuments.map((document) => String(document._id));
    const alreadyHeld = await hasActiveRetentionHold(tutorId, { session });
    const result = await VerificationDocument.updateMany(
      {
        tutorId,
        storageState: { $ne: 'Deleted' },
        retentionDeletionStartedAt: { $exists: false },
      },
      { $inc: { retentionHoldRevision: 1 } },
      { session },
    );
    if ((result.matchedCount ?? result.modifiedCount ?? 0) !== activeDocuments.length) {
      throw reportRetentionConflict('REPORT_RETENTION_HOLD_CONFLICT');
    }
    if (alreadyHeld) {
      return { outcome: 'AlreadyHeld', tutorId: String(tutorId), fencedDocumentIds };
    }
    await auditReportRetentionHold({ tutorId, action: 'PLACED', outcome: 'Success', session });
    return { outcome: 'Held', tutorId: String(tutorId), fencedDocumentIds };
  }

  function cleanupOutcome(document, job) {
    if (document.storageState === 'Deleted') {
      return { cleanupJobStatus: 'NotAvailable', cleanupOutcome: 'Deleted' };
    }
    if (!job) return { cleanupJobStatus: 'Missing', cleanupOutcome: 'CleanupJobMissing' };
    if (job.status === 'NeedsReview' && job.lastErrorCode === 'CLEANUP_FINALIZATION_FAILED') {
      return { cleanupJobStatus: job.status, cleanupOutcome: 'StorageDeletedMetadataPending' };
    }
    if (job.status === 'Completed') {
      return { cleanupJobStatus: job.status, cleanupOutcome: 'MetadataInconsistent' };
    }
    return { cleanupJobStatus: job.status, cleanupOutcome: 'DeletionOutcomeUnknown' };
  }

  async function recoverReportRetentionHold({ targetType, targetId, session }) {
    validateReportRetentionTarget({ targetType, targetId, session });
    const tutorId = await resolveReportTutorId({ targetType, targetId, session });
    if (!tutorId) {
      return {
        outcome: 'NoDocuments',
        tutorId: null,
        fencedDocumentIds: [],
        crossedDeletionBoundaryDocuments: [],
      };
    }

    const documents = await findReportRetentionDocuments(tutorId, session, true);
    if (!documents.length) {
      return {
        outcome: 'NoDocuments',
        tutorId: String(tutorId),
        fencedDocumentIds: [],
        crossedDeletionBoundaryDocuments: [],
      };
    }
    const crossed = documents.filter((document) => (
      document.storageState === 'Deleted' || document.retentionDeletionStartedAt
    ));
    const eligible = documents.filter((document) => (
      document.storageState !== 'Deleted' && !document.retentionDeletionStartedAt
    ));
    const alreadyHeld = await hasActiveRetentionHold(tutorId, { session });

    const keyedBoundaryDocuments = crossed.filter((document) => (
      document.storageState !== 'Deleted' && document.storageKey
    ));
    const cleanupJobs = keyedBoundaryDocuments.length
      ? await inSession(
        StorageCleanupJob.find({
          objectKey: { $in: keyedBoundaryDocuments.map((document) => document.storageKey) },
        }).select('objectKey status lastErrorCode'),
        session,
      ).lean().exec()
      : [];
    const jobsByObjectKey = new Map(cleanupJobs.map((job) => [job.objectKey, job]));
    if (crossed.some((document) => {
      if (document.storageState === 'Deleted') return false;
      const job = document.storageKey ? jobsByObjectKey.get(document.storageKey) : null;
      return !job || !['NeedsReview', 'Completed'].includes(job.status);
    })) {
      throw retentionDeletionInProgress();
    }
    if (eligible.length) {
      const result = await VerificationDocument.updateMany(
        {
          tutorId,
          storageState: { $ne: 'Deleted' },
          retentionDeletionStartedAt: { $exists: false },
        },
        { $inc: { retentionHoldRevision: 1 } },
        { session },
      );
      if ((result.matchedCount ?? result.modifiedCount ?? 0) !== eligible.length) {
        throw reportRetentionConflict('REPORT_RETENTION_RECOVERY_CONFLICT');
      }
    }
    if (!alreadyHeld) {
      await auditReportRetentionHold({
        tutorId,
        action: 'RECOVERED',
        outcome: crossed.length ? 'Partial' : 'Success',
        session,
      });
    }

    return {
      outcome: crossed.length ? 'Partial' : (alreadyHeld ? 'AlreadyHeld' : 'Recovered'),
      tutorId: String(tutorId),
      fencedDocumentIds: eligible.map((document) => String(document._id)),
      crossedDeletionBoundaryDocuments: crossed.map((document) => {
        const job = document.storageKey ? jobsByObjectKey.get(document.storageKey) : null;
        return {
          documentId: String(document._id),
          storageState: document.storageState,
          ...cleanupOutcome(document, job),
        };
      }),
    };
  }

  function documentRetentionDeadline(document) {
    if (document.retentionDueAt) return document.retentionDueAt;
    if (document.status === 'Pending' && !document.retentionSubmittedAt && document.uploadedAt) {
      return new Date(document.uploadedAt.getTime() + documentRetentionMs);
    }
    if (['Verified', 'Rejected'].includes(document.status) && document.decidedAt) {
      return new Date(document.decidedAt.getTime() + documentRetentionMs);
    }
    return null;
  }

  function isExpiredForProfileReview(document, now = new Date()) {
    const deadline = documentRetentionDeadline(document);
    return Boolean(deadline && deadline <= now);
  }

  async function getOwnDocumentContent(userId, documentId) {
    const tutor = await getTutor(userId);
    const document = await VerificationDocument.findOne({
      _id: documentId,
      tutorId: tutor._id,
      storageState: { $in: ['Available', 'CleanupPending'] },
    }).select('+storageKey').lean().exec();
    if (!document) {
      const candidate = await VerificationDocument.findById(documentId)
        .select('documentType').lean().exec();
      await recordDeniedDocumentRead(
        userId,
        candidate ? 'VerificationDocument' : 'TutorProfile',
        candidate?._id ?? tutor._id,
        'NotFoundOrNotOwned',
      );
      throw notFound();
    }
    const retentionDueAt = documentRetentionDeadline(document);
    const retentionHoldActive = (document.storageState === 'CleanupPending' ||
      (retentionDueAt && retentionDueAt <= new Date())) && await hasActiveRetentionHold(tutor._id);
    if ((document.storageState === 'CleanupPending' ||
      (retentionDueAt && retentionDueAt <= new Date())) && !retentionHoldActive) {
      await recordDeniedDocumentRead(userId, 'VerificationDocument', document._id, 'RetentionExpired');
      throw notFound();
    }
    return readContent(document, userId, { allowCleanupPending: retentionHoldActive });
  }

  async function getTutorDocumentContent(tutorId, documentId, actorUserId) {
    const document = await VerificationDocument.findOne({
      _id: documentId,
      tutorId,
      storageState: { $in: ['Available', 'CleanupPending'] },
    }).select('+storageKey').lean().exec();
    if (!document) {
      await recordDeniedDocumentRead(actorUserId, 'TutorProfile', tutorId, 'NotFoundOrNotOwned');
      throw notFound();
    }
    const retentionDueAt = documentRetentionDeadline(document);
    const retentionHoldActive = (document.storageState === 'CleanupPending' ||
      (retentionDueAt && retentionDueAt <= new Date())) && await hasActiveRetentionHold(tutorId);
    if ((document.storageState === 'CleanupPending' ||
      (retentionDueAt && retentionDueAt <= new Date())) && !retentionHoldActive) {
      await recordDeniedDocumentRead(actorUserId, 'VerificationDocument', document._id, 'RetentionExpired');
      throw notFound();
    }
    return readContent(document, actorUserId, { administrator: true, allowCleanupPending: retentionHoldActive });
  }

  async function mutateLawfulRetentionHold(action, actorUserId, mutate) {
    if (!AuditLog) throw new TypeError('An audit log is required for lawful holds.');
    return withDatabaseTransaction(async (session) => {
      const hold = await mutate(session);
      await AuditLog.create([{
        actorUserId,
        action: `DOCUMENT_RETENTION_HOLD_${action}:LawfulAuthority`,
        targetType: 'TutorProfile',
        targetId: hold.tutorId,
        outcome: 'Allowed',
        correlationId: randomUUID(),
      }], { session });
      return hold;
    });
  }

  async function placeLawfulRetentionHold({ tutorId, authorityReference, reason, actorUserId }) {
    if (!DocumentRetentionHold || !authorityReference?.trim() || !reason?.trim()) {
      throw new TypeError('A lawful hold model, authority reference, and reason are required.');
    }
    return mutateLawfulRetentionHold('PLACED', actorUserId, async (session) => {
      const startedDeletion = await inSession(
        VerificationDocument.exists({
          tutorId,
          storageState: { $ne: 'Deleted' },
          retentionDeletionStartedAt: { $exists: true },
        }),
        session,
      );
      if (startedDeletion) throw retentionDeletionInProgress();
      await bumpRetentionHoldRevision(tutorId, session);
      const [hold] = await DocumentRetentionHold.create([{
        tutorId,
        kind: 'LawfulAuthority',
        authorityReference: authorityReference.trim(),
        reason: reason.trim(),
        placedBy: actorUserId,
      }], { session });
      return hold;
    });
  }

  async function releaseLawfulRetentionHold({ holdId, actorUserId }) {
    if (!DocumentRetentionHold) throw new TypeError('A lawful hold model is required.');
    return mutateLawfulRetentionHold('RELEASED', actorUserId, async (session) => {
      const hold = await DocumentRetentionHold.findOneAndUpdate(
        { _id: holdId, kind: 'LawfulAuthority', releasedAt: { $exists: false } },
        { $set: { releasedBy: actorUserId, releasedAt: new Date() } },
        { new: true, session },
      ).exec();
      if (!hold) throw notFound();
      await bumpRetentionHoldRevision(hold.tutorId, session);
      return hold;
    });
  }

  async function scheduleRetention(scope, dueAt, session, update) {
    if (!(dueAt instanceof Date) || Number.isNaN(dueAt.getTime())) {
      throw new TypeError('A valid retention due date is required.');
    }
    const schedule = async (session) => {
      const cancellable = { ...scope, retentionDeletionStartedAt: { $exists: false } };
      const result = await update(
        { ...cancellable, storageState: { $ne: 'Deleted' } },
        { $set: { retentionDueAt: dueAt } },
        { session },
      );
      if (result.matchedCount && dueAt > new Date()) {
        const queued = await VerificationDocument.find({
          ...cancellable, storageState: 'CleanupPending',
        }).select('+storageKey').session(session).lean().exec();
        for (const document of queued) {
          const postponed = await StorageCleanupJob.updateOne({
            objectKey: document.storageKey,
            status: { $in: ['Pending', 'Processing'] },
            claimToken: null,
          }, {
            $set: { status: 'Pending', nextAttemptAt: dueAt, claimToken: null, claimExpiresAt: null },
          }, { session });
          if (postponed.modifiedCount) {
            await VerificationDocument.updateOne(
              { _id: document._id, retentionDeletionStartedAt: { $exists: false } },
              { $set: { storageState: 'Available' } },
              { session },
            );
            continue;
          }
          const cancelled = await StorageCleanupJob.deleteOne({
            objectKey: document.storageKey,
            reason: 'Retention',
            status: { $ne: 'Completed' },
          }, { session });
          if (cancelled.deletedCount) {
            await VerificationDocument.updateOne(
              { _id: document._id },
              { $set: { storageState: 'Available' } },
              { session },
            );
          }
        }
      }
      return result;
    };
    return session ? schedule(session) : withDatabaseTransaction(schedule);
  }

  async function scheduleDocumentRetention({ documentId, dueAt, session }) {
    return scheduleRetention({ _id: documentId }, dueAt, session, (...args) => VerificationDocument.updateOne(...args));
  }

  async function scheduleTutorDocumentRetention({ tutorId, dueAt, session }) {
    return scheduleRetention({ tutorId }, dueAt, session, (...args) => VerificationDocument.updateMany(...args));
  }

  async function scheduleRetentionAfterReview({ documentId, decidedAt, session }) {
    return scheduleDocumentRetention({
      documentId,
      dueAt: retentionDeadline(decidedAt),
      session,
    });
  }

  async function scheduleRetentionAfterReplacement({ documentId, decidedAt, session }) {
    return scheduleDocumentRetention({
      documentId,
      dueAt: retentionDeadline(decidedAt),
      session,
    });
  }

  async function scheduleRetentionAfterTutorClosure({ tutorId, eventAt, session }) {
    return scheduleTutorDocumentRetention({
      tutorId,
      dueAt: retentionDeadline(eventAt),
      session,
    });
  }

  async function markDeleted(documentId) {
    await VerificationDocument.updateOne(
      { _id: documentId },
      {
        $set: {
          storageState: 'Deleted',
          storageKey: null,
          deletedAt: new Date(),
        },
      },
    );
  }

  async function enqueueFailedUploadCleanup(documentId, objectKey) {
    if (typeof withDatabaseTransaction !== 'function') return;
    await withDatabaseTransaction(async (session) => {
      await VerificationDocument.updateOne(
        { _id: documentId },
        { $set: { storageState: 'CleanupPending' } },
        { session },
      );
      await StorageCleanupJob.updateOne(
        { objectKey },
        {
          $set: { status: 'Pending', nextAttemptAt: new Date(), claimToken: null, claimExpiresAt: null },
          $setOnInsert: { objectKey, reason: 'UploadFailure', attemptCount: 0 },
        },
        { upsert: true, session },
      );
    });
  }

  async function compensateUpload(document) {
    try {
      await storage.delete({ objectKey: document.storageKey });
      await markDeleted(document._id);
    } catch {
      try {
        await enqueueFailedUploadCleanup(document._id, document.storageKey);
      } catch {
        // The Uploading reservation remains the durable reconciliation anchor.
      }
    }
  }

  async function runCleanupBatch({ now = new Date(), limit = 25 } = {}) {
    const due = dueRetentionFilter(now);
    let processed = 0;
    let deferred = 0;
    const unreconciled = await StorageCleanupJob.find({
      status: 'NeedsReview',
      lastErrorCode: 'CLEANUP_FINALIZATION_FAILED',
    }).limit(limit).lean().exec();
    for (const job of unreconciled) {
      const document = await VerificationDocument.findOne({ storageKey: job.objectKey })
        .select('_id tutorId storageState').lean().exec();
      if (!document || document.storageState !== 'CleanupPending') continue;
      await withDatabaseTransaction(async (session) => {
        const finalized = await VerificationDocument.updateOne(
          { _id: document._id, storageState: 'CleanupPending' },
          { $set: { storageState: 'Deleted', storageKey: null, deletedAt: now } },
          { session },
        );
        if (finalized.modifiedCount !== 1) return;
        await AuditLog.create([{
          actorType: 'System', action: 'VerificationDocument.Deleted',
          targetType: 'VerificationDocument', targetId: document._id,
          tutorId: document.tutorId, reason: job.reason, outcome: 'Success',
          correlationId: randomUUID(),
        }], { session });
        await StorageCleanupJob.updateOne(
          { _id: job._id, status: 'NeedsReview', lastErrorCode: 'CLEANUP_FINALIZATION_FAILED' },
          { $set: { status: 'Completed', claimToken: null, claimExpiresAt: null } },
          { session },
        );
      });
      deferred += 1;
    }
    const retentionCandidates = await VerificationDocument.find({
      storageState: 'Available',
      ...due,
    })
      .sort({ retentionDueAt: 1, uploadedAt: 1, decidedAt: 1, _id: 1 })
      .select('+storageKey')
      .limit(limit)
      .lean()
      .exec();

    let retentionQueued = 0;
    for (const document of retentionCandidates) {
      if (typeof withDatabaseTransaction !== 'function') {
        throw new Error('A database transaction is required to queue retention cleanup.');
      }
      const queued = await withDatabaseTransaction(async (session) => {
        const changed = await VerificationDocument.updateOne(
          { _id: document._id, storageKey: document.storageKey, storageState: 'Available', ...due },
          { $set: { storageState: 'CleanupPending' } },
          { session },
        );
        if (!changed.modifiedCount) return false;
        await StorageCleanupJob.updateOne(
          { objectKey: document.storageKey },
          {
            $setOnInsert: {
              objectKey: document.storageKey,
              reason: 'Retention',
              status: 'Pending',
              attemptCount: 0,
              nextAttemptAt: now,
            },
          },
          { upsert: true, session },
        );
        return true;
      });
      if (queued) retentionQueued += 1;
    }

    const staleBefore = new Date(now.getTime() - 15 * 60_000);
    const stale = await VerificationDocument.find({
      storageState: 'Uploading',
      createdAt: { $lte: staleBefore },
    }).select('+storageKey').limit(limit).lean().exec();

    for (const document of stale) {
      if (typeof withDatabaseTransaction === 'function') {
        await withDatabaseTransaction(async (session) => {
          const changed = await VerificationDocument.updateOne(
            { _id: document._id, storageState: 'Uploading' },
            { $set: { storageState: 'CleanupPending' } }, { session },
          );
          if (changed.modifiedCount) await StorageCleanupJob.updateOne({ objectKey: document.storageKey }, {
            $setOnInsert: { objectKey: document.storageKey, reason: 'UploadFailure', status: 'Pending', attemptCount: 0, nextAttemptAt: now },
          }, { upsert: true, session });
        });
      } else {
        await StorageCleanupJob.updateOne({ objectKey: document.storageKey }, {
          $setOnInsert: { objectKey: document.storageKey, reason: 'UploadFailure', status: 'Pending', attemptCount: 0, nextAttemptAt: now },
        }, { upsert: true });
        await VerificationDocument.updateOne(
          { _id: document._id, storageState: 'Uploading' },
          { $set: { storageState: 'CleanupPending' } },
        );
      }
    }

    while (processed < limit) {
      const claimTime = new Date();
      const claimToken = randomUUID();
      const claimExpiresAt = new Date(claimTime.getTime() + 5 * 60_000);
      const job = await StorageCleanupJob.findOneAndUpdate(
        { $or: [
          { status: 'Pending', nextAttemptAt: { $lte: claimTime } },
          { status: 'Processing', claimExpiresAt: { $lte: claimTime } },
        ] },
        { $set: { status: 'Processing', lastAttemptAt: claimTime, claimToken, claimExpiresAt } },
        { new: true, sort: { nextAttemptAt: 1 } },
      ).exec();
      if (!job) break;
      const claim = { _id: job._id, status: 'Processing', claimToken };
      let document;
      try {
        document = await VerificationDocument.findOne({ storageKey: job.objectKey })
          .select('tutorId status uploadedAt decidedAt retentionDueAt retentionSubmittedAt').lean().exec();
        if (document && await hasActiveRetentionHold(document.tutorId)) {
          await StorageCleanupJob.updateOne(
            claim,
            {
              $set: {
                status: 'Pending',
                nextAttemptAt: new Date(now.getTime() + 24 * 60 * 60_000),
                lastErrorCode: 'RETENTION_HOLD_ACTIVE',
                claimToken: null,
                claimExpiresAt: null,
              },
            },
          );
          deferred += 1;
          processed += 1;
          continue;
        }
        if (document) {
          const authorized = await withDatabaseTransaction(async (session) => {
            const claimQuery = typeof StorageCleanupJob.exists === 'function'
              ? inSession(StorageCleanupJob.exists(claim), session)
              : null;
            if (claimQuery && !await claimQuery) return false;
            const currentQuery = VerificationDocument.findOne({ storageKey: job.objectKey })
              .select('tutorId status uploadedAt decidedAt retentionDueAt retentionSubmittedAt +retentionDeletionStartedAt +retentionHoldRevision');
            const current = await inSession(currentQuery, session).lean().exec();
            if (!current) return true;
            if (current.retentionDeletionStartedAt) return true;
            if (await hasActiveRetentionHold(current.tutorId, { session })) return false;

            const filter = {
              _id: current._id,
              storageKey: job.objectKey,
              storageState: 'CleanupPending',
              retentionDeletionStartedAt: { $exists: false },
              retentionHoldRevision: current.retentionHoldRevision ?? null,
              ...(job.reason === 'Retention' ? due : {}),
            };
            const matched = await VerificationDocument.updateOne(filter, {
              $set: { retentionDeletionStartedAt: claimTime },
            }, { session });
            return (matched.matchedCount ?? matched.modifiedCount ?? 0) > 0;
          });
          if (!authorized) {
            const deadline = documentRetentionDeadline(document);
            await StorageCleanupJob.updateOne(claim, {
              $set: {
                status: 'Pending',
                nextAttemptAt: new Date(Math.max(deadline?.getTime() ?? 0, claimTime.getTime() + 60_000)),
                claimToken: null,
                claimExpiresAt: null,
              },
            });
            deferred += 1;
            processed += 1;
            continue;
          }
        }
        await storage.delete({ objectKey: job.objectKey });
      } catch {
        const attemptCount = job.attemptCount + 1;
        const terminal = attemptCount >= 8;
        const delayMs = Math.min(2 ** attemptCount * 60_000, 24 * 60 * 60_000);
        await StorageCleanupJob.updateOne(claim, {
          $set: { status: terminal ? 'NeedsReview' : 'Pending', attemptCount,
            nextAttemptAt: new Date(Date.now() + delayMs), lastErrorCode: 'STORAGE_DELETE_FAILED', claimToken: null, claimExpiresAt: null },
        });
        if (terminal) console.error('Document storage cleanup requires operator review.');
        processed += 1;
        continue;
      }
      try {
        if (typeof withDatabaseTransaction !== 'function') {
          throw new Error('A database transaction is required to finalize document cleanup.');
        }
        await withDatabaseTransaction(async (session) => {
          if (document) {
            const documentResult = await VerificationDocument.updateOne(
              { storageKey: job.objectKey, storageState: 'CleanupPending' },
              { $set: { storageState: 'Deleted', storageKey: null, deletedAt: now } },
              { session },
            );
            if (documentResult.modifiedCount !== 1) {
              throw new Error('The deleted document metadata could not be finalized.');
            }
          }
          const jobResult = await StorageCleanupJob.updateOne(
            claim,
            { $set: { status: 'Completed', claimToken: null, claimExpiresAt: null } },
            { session },
          );
          if (jobResult.modifiedCount !== 1) {
            throw new Error('The cleanup job claim changed before completion.');
          }
          if (document) {
            if (!AuditLog) throw new Error('An audit log is required to finalize document cleanup.');
            await AuditLog.create([{
              actorType: 'System',
              action: 'VerificationDocument.Deleted',
              targetType: 'VerificationDocument',
              targetId: document._id,
              tutorId: document.tutorId,
              reason: job.reason,
              outcome: 'Success',
              correlationId: randomUUID(),
            }], { session });
          }
        });
      } catch {
        const attemptCount = job.attemptCount + 1;
        const terminal = attemptCount >= 8;
        const delayMs = Math.min(2 ** attemptCount * 60_000, 24 * 60 * 60_000);
        await StorageCleanupJob.updateOne(claim, {
          $set: { status: terminal ? 'NeedsReview' : 'Pending', attemptCount,
            nextAttemptAt: new Date(Date.now() + delayMs), lastErrorCode: 'CLEANUP_FINALIZATION_FAILED', claimToken: null, claimExpiresAt: null },
        });
        if (terminal) console.error('Document storage cleanup requires operator review.');
      }
      processed += 1;
    }
    const needsReview = await StorageCleanupJob.countDocuments({ status: 'NeedsReview' });
    return { reconciled: stale.length, retentionQueued, processed, deferred, needsReview };
  }

  async function uploadOwnDocument(userId, { file, documentType }) {
    if (!isConfigured()) throw storageUnavailable();
    const tutor = await getTutor(userId);
    const fileMetadata = validateDocumentUpload({
      file,
      documentType,
      category: await getUploadCategory(tutor),
      maxBytes: maxUploadBytes,
    });

    const document = new VerificationDocument({
      tutorId: tutor._id,
      documentType,
      contentType: fileMetadata.contentType,
      sizeBytes: fileMetadata.sizeBytes,
      status: 'Pending',
      storageState: 'Uploading',
    });
    document.storageKey = `tutors/${tutor._id}/${document._id}`;
    await document.save();

    try {
      await storage.upload({
        objectKey: document.storageKey,
        buffer: file.buffer,
        contentType: fileMetadata.contentType,
      });
      const completed = await VerificationDocument.updateOne(
        { _id: document._id, storageState: 'Uploading' },
        { $set: { storageState: 'Available', uploadedAt: new Date() } },
      );
      if (!completed.modifiedCount) {
        throw new Error('Upload reservation was claimed for cleanup.');
      }
      document.storageState = 'Available';
      document.uploadedAt = new Date();
      return toDocumentDto(document);
    } catch {
      await compensateUpload(document);
      throw storageUnavailable();
    }
  }

  return {
    isConfigured,
    listOwnDocuments,
    uploadOwnDocument,
    decideDocumentVerification,
    getTutorDocuments,
    validatePendingDocumentChanges,
    markDocumentsSubmitted,
    scheduleRetentionAfterRevisionRejection,
    applyApprovedDocumentChanges,
    getOwnDocumentContent,
    getTutorDocumentContent,
    placeLawfulRetentionHold,
    releaseLawfulRetentionHold,
    placeReportRetentionHold,
    recoverReportRetentionHold,
    scheduleDocumentRetention,
    scheduleTutorDocumentRetention,
    scheduleRetentionAfterReview,
    scheduleRetentionAfterReplacement,
    scheduleRetentionAfterTutorClosure,
    placeReportRetentionHold,
    recoverReportRetentionHold,
    runCleanupBatch,
  };
}
