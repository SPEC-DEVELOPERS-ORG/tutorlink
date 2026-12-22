import VerificationDocumentError from '../domain/VerificationDocumentError.js';
import { randomUUID } from 'node:crypto';
import { DOCUMENT_MAX_UPLOAD_BYTES, validateDocumentUpload } from '../presentation/documentUploadValidation.js';

function notFound() {
  return new VerificationDocumentError({
    code: 'DOCUMENT_NOT_FOUND',
    message: 'Document not found.',
    statusCode: 404,
  });
}

const documentRetentionMs = 30 * 24 * 60 * 60_000;

function retentionDeadline(eventAt = new Date()) {
  if (!(eventAt instanceof Date) || Number.isNaN(eventAt.getTime())) {
    throw new TypeError('A valid lifecycle event date is required.');
  }
  return new Date(eventAt.getTime() + documentRetentionMs);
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
  DocumentRetentionHold,
  Report,
  AuditLog,
  storage,
  maxUploadBytes,
  withDatabaseTransaction,
}) {
  const isConfigured = () =>
    storage?.isConfigured === true && maxUploadBytes === DOCUMENT_MAX_UPLOAD_BYTES;

  async function getTutor(userId) {
    const tutor = await TutorProfile.findOne({ userId })
      .select('_id category')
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

  async function readContent(document, actorUserId, { administrator = false } = {}) {
    if (!document || document.storageState !== 'Available' || !document.storageKey) {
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

  async function hasActiveRetentionHold(tutorId) {
    const tutor = await TutorProfile.findById(tutorId).select('userId').lean().exec();
    const reportHold = tutor && Report
      ? await Report.exists({
        targetType: 'user',
        targetId: tutor.userId,
        handlingLevel: { $gte: 2 },
        status: { $nin: ['Resolved', 'Dismissed'] },
        isRetentionHoldActive: true,
      })
      : false;
    const authorityHold = DocumentRetentionHold
      ? await DocumentRetentionHold.exists({ tutorId, releasedAt: { $exists: false } })
      : false;
    return Boolean(reportHold || authorityHold);
  }

  function documentRetentionDeadline(document) {
    if (document.retentionDueAt) return document.retentionDueAt;
    if (document.status === 'Pending' && document.uploadedAt) {
      return new Date(document.uploadedAt.getTime() + documentRetentionMs);
    }
    if (['Verified', 'Rejected'].includes(document.status) && document.decidedAt) {
      return new Date(document.decidedAt.getTime() + documentRetentionMs);
    }
    return null;
  }

  async function getOwnDocumentContent(userId, documentId) {
    const tutor = await getTutor(userId);
    const document = await VerificationDocument.findOne({
      _id: documentId,
      tutorId: tutor._id,
      storageState: 'Available',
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
    if (retentionDueAt && retentionDueAt <= new Date() && !await hasActiveRetentionHold(tutor._id)) {
      await recordDeniedDocumentRead(userId, 'VerificationDocument', document._id, 'RetentionExpired');
      throw notFound();
    }
    return readContent(document, userId);
  }

  async function getTutorDocumentContent(tutorId, documentId, actorUserId) {
    const document = await VerificationDocument.findOne({
      _id: documentId,
      tutorId,
      storageState: 'Available',
    }).select('+storageKey').lean().exec();
    if (!document) {
      await recordDeniedDocumentRead(actorUserId, 'TutorProfile', tutorId, 'NotFoundOrNotOwned');
      throw notFound();
    }
    const retentionDueAt = documentRetentionDeadline(document);
    if (retentionDueAt && retentionDueAt <= new Date() && !await hasActiveRetentionHold(tutorId)) {
      await recordDeniedDocumentRead(actorUserId, 'VerificationDocument', document._id, 'RetentionExpired');
      throw notFound();
    }
    return readContent(document, actorUserId, { administrator: true });
  }

  async function placeLawfulRetentionHold({ tutorId, authorityReference, reason, actorUserId }) {
    if (!DocumentRetentionHold || !authorityReference?.trim() || !reason?.trim()) {
      throw new TypeError('A lawful hold model, authority reference, and reason are required.');
    }
    const hold = await DocumentRetentionHold.create({
      tutorId,
      kind: 'LawfulAuthority',
      authorityReference: authorityReference.trim(),
      reason: reason.trim(),
      placedBy: actorUserId,
    });
    if (AuditLog) await AuditLog.create({
      actorUserId,
      action: 'DOCUMENT_RETENTION_HOLD_PLACED:LawfulAuthority',
      targetType: 'TutorProfile',
      targetId: tutorId,
      outcome: 'Allowed',
      correlationId: randomUUID(),
    });
    return hold;
  }

  async function releaseLawfulRetentionHold({ holdId, actorUserId }) {
    if (!DocumentRetentionHold) throw new TypeError('A lawful hold model is required.');
    const hold = await DocumentRetentionHold.findOneAndUpdate(
      { _id: holdId, kind: 'LawfulAuthority', releasedAt: { $exists: false } },
      { $set: { releasedBy: actorUserId, releasedAt: new Date() } },
      { new: true },
    ).exec();
    if (!hold) throw notFound();
    if (AuditLog) await AuditLog.create({
      actorUserId,
      action: 'DOCUMENT_RETENTION_HOLD_RELEASED:LawfulAuthority',
      targetType: 'TutorProfile',
      targetId: hold.tutorId,
      outcome: 'Allowed',
      correlationId: randomUUID(),
    });
    return hold;
  }

  async function scheduleDocumentRetention({ documentId, dueAt, session }) {
    if (!(dueAt instanceof Date) || Number.isNaN(dueAt.getTime())) {
      throw new TypeError('A valid retention due date is required.');
    }
    return VerificationDocument.updateOne(
      { _id: documentId, storageState: { $ne: 'Deleted' } },
      { $set: { retentionDueAt: dueAt } },
      session ? { session } : undefined,
    );
  }

  async function scheduleTutorDocumentRetention({ tutorId, dueAt, session }) {
    if (!(dueAt instanceof Date) || Number.isNaN(dueAt.getTime())) {
      throw new TypeError('A valid retention due date is required.');
    }
    return VerificationDocument.updateMany(
      { tutorId, storageState: { $ne: 'Deleted' } },
      { $set: { retentionDueAt: dueAt } },
      session ? { session } : undefined,
    );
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
    const retentionCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60_000);
    const retentionCandidates = await VerificationDocument.find({
      storageState: 'Available',
      $or: [
        { status: 'Pending', uploadedAt: { $lte: retentionCutoff } },
        { status: { $in: ['Verified', 'Rejected'] }, decidedAt: { $lte: retentionCutoff } },
        { retentionDueAt: { $lte: now } },
      ],
    }).select('+storageKey').limit(limit).lean().exec();

    let retentionQueued = 0;
    for (const document of retentionCandidates) {
      const tutor = await TutorProfile.findById(document.tutorId).select('userId').lean().exec();
      const reportHold = tutor && Report
        ? await Report.exists({
          targetType: 'user',
          targetId: tutor.userId,
          handlingLevel: { $gte: 2 },
          status: { $nin: ['Resolved', 'Dismissed'] },
          isRetentionHoldActive: true,
        })
        : false;
      const authorityHold = DocumentRetentionHold
        ? await DocumentRetentionHold.exists({ tutorId: document.tutorId, releasedAt: { $exists: false } })
        : false;
      if (reportHold || authorityHold) continue;

      const enqueue = async (session) => {
        const changed = await VerificationDocument.updateOne(
          { _id: document._id, storageState: 'Available' },
          { $set: { storageState: 'CleanupPending' } },
          session ? { session } : undefined,
        );
        if (changed.modifiedCount) {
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
            { upsert: true, ...(session ? { session } : {}) },
          );
          retentionQueued += 1;
        }
      };
      if (typeof withDatabaseTransaction === 'function') {
        await withDatabaseTransaction(enqueue);
      } else {
        await enqueue(null);
      }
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

    let processed = 0;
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
      try {
        const document = await VerificationDocument.findOne({ storageKey: job.objectKey })
          .select('tutorId').lean().exec();
        const tutor = document
          ? await TutorProfile.findById(document.tutorId).select('userId').lean().exec()
          : null;
        const reportHold = tutor && Report
          ? await Report.exists({
            targetType: 'user',
            targetId: tutor.userId,
            handlingLevel: { $gte: 2 },
            status: { $nin: ['Resolved', 'Dismissed'] },
            isRetentionHoldActive: true,
          })
          : false;
        const authorityHold = document && DocumentRetentionHold
          ? await DocumentRetentionHold.exists({
            tutorId: document.tutorId,
            releasedAt: { $exists: false },
          })
          : false;
        if (reportHold || authorityHold) {
          await StorageCleanupJob.updateOne(
            { _id: job._id, status: 'Processing', claimToken },
            {
              $set: {
                status: 'Pending',
                nextAttemptAt: new Date(now.getTime() + 24 * 60 * 60_000),
                claimToken: null,
                claimExpiresAt: null,
              },
            },
          );
          processed += 1;
          continue;
        }
        await storage.delete({ objectKey: job.objectKey });
        await VerificationDocument.updateOne(
          { storageKey: job.objectKey },
          { $set: { storageState: 'Deleted', storageKey: null, deletedAt: now } },
        );
        await StorageCleanupJob.updateOne({ _id: job._id, status: 'Processing', claimToken },
          { $set: { status: 'Completed', claimToken: null, claimExpiresAt: null } });
      } catch {
        const attemptCount = job.attemptCount + 1;
        const terminal = attemptCount >= 8;
        const delayMs = Math.min(2 ** attemptCount * 60_000, 24 * 60 * 60_000);
        await StorageCleanupJob.updateOne({ _id: job._id, status: 'Processing', claimToken }, {
          $set: { status: terminal ? 'NeedsReview' : 'Pending', attemptCount,
            nextAttemptAt: new Date(Date.now() + delayMs), lastErrorCode: 'STORAGE_DELETE_FAILED', claimToken: null, claimExpiresAt: null },
        });
        if (terminal) console.error('Document storage cleanup requires operator review.');
      }
      processed += 1;
    }
    const needsReview = await StorageCleanupJob.countDocuments({ status: 'NeedsReview' });
    return { reconciled: stale.length, retentionQueued, processed, needsReview };
  }

  async function uploadOwnDocument(userId, { file, documentType }) {
    if (!isConfigured()) throw storageUnavailable();
    const tutor = await getTutor(userId);
    const fileMetadata = validateDocumentUpload({
      file,
      documentType,
      category: tutor.category,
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
    getOwnDocumentContent,
    getTutorDocumentContent,
    placeLawfulRetentionHold,
    releaseLawfulRetentionHold,
    scheduleDocumentRetention,
    scheduleTutorDocumentRetention,
    scheduleRetentionAfterReview,
    scheduleRetentionAfterReplacement,
    scheduleRetentionAfterTutorClosure,
    runCleanupBatch,
  };
}
