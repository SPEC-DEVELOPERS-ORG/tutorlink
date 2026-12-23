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

function retentionDeletionInProgress() {
  return new VerificationDocumentError({
    code: 'RETENTION_DELETION_IN_PROGRESS',
    message: 'A retention deletion has already started for this tutor.',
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
          { status: 'Pending', uploadedAt: { $lte: cutoff } },
          { status: { $in: ['Verified', 'Rejected'] }, decidedAt: { $lte: cutoff } },
        ],
      },
    ],
  };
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

  async function hasActiveRetentionHold(tutorId, { session } = {}) {
    const tutorQuery = inSession(TutorProfile.findById(tutorId).select('userId'), session);
    const tutor = await tutorQuery.lean().exec();
    const reportHold = tutor && Report
      ? await inSession(Report.exists({
        targetType: 'user',
        targetId: tutor.userId,
        handlingLevel: { $gte: 2 },
        status: { $nin: ['Resolved', 'Dismissed'] },
        isRetentionHoldActive: true,
      }), session)
      : false;
    const authorityHold = DocumentRetentionHold
      ? await inSession(
        DocumentRetentionHold.exists({ tutorId, releasedAt: { $exists: false } }),
        session,
      )
      : false;
    return Boolean(reportHold || authorityHold);
  }

  async function bumpRetentionHoldRevision(tutorId, session) {
    // Sharing document writes forces hold changes and deletion-boundary transactions to serialize.
    await VerificationDocument.updateMany(
      { tutorId, storageState: { $ne: 'Deleted' } },
      { $inc: { retentionHoldRevision: 1 } },
      { session },
    );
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
      const claim = { _id: job._id, status: 'Processing', claimToken };
      try {
        const document = await VerificationDocument.findOne({ storageKey: job.objectKey })
          .select('tutorId status uploadedAt decidedAt retentionDueAt').lean().exec();
        if (document && await hasActiveRetentionHold(document.tutorId)) {
          await StorageCleanupJob.updateOne(
            claim,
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
        if (document) {
          const authorized = await withDatabaseTransaction(async (session) => {
            if (!await StorageCleanupJob.exists(claim).session(session)) return false;
            const currentQuery = VerificationDocument.findOne({ storageKey: job.objectKey })
              .select('tutorId status uploadedAt decidedAt retentionDueAt +retentionDeletionStartedAt +retentionHoldRevision');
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
            return matched.matchedCount > 0;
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
            processed += 1;
            continue;
          }
        }
        await storage.delete({ objectKey: job.objectKey });
        await VerificationDocument.updateOne(
          { storageKey: job.objectKey },
          { $set: { storageState: 'Deleted', storageKey: null, deletedAt: now } },
        );
        await StorageCleanupJob.updateOne(claim,
          { $set: { status: 'Completed', claimToken: null, claimExpiresAt: null } });
      } catch {
        const attemptCount = job.attemptCount + 1;
        const terminal = attemptCount >= 8;
        const delayMs = Math.min(2 ** attemptCount * 60_000, 24 * 60 * 60_000);
        await StorageCleanupJob.updateOne(claim, {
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
