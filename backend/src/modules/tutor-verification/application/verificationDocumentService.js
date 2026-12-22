import VerificationDocumentError from '../domain/VerificationDocumentError.js';
import { DOCUMENT_MAX_UPLOAD_BYTES, validateDocumentUpload } from '../presentation/documentUploadValidation.js';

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
          $setOnInsert: {
            objectKey,
            reason: 'UploadFailure',
            status: 'Pending',
            attemptCount: 0,
            nextAttemptAt: new Date(),
          },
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
      document.storageState = 'Available';
      document.uploadedAt = new Date();
      await document.save();
      return toDocumentDto(document);
    } catch {
      await compensateUpload(document);
      throw storageUnavailable();
    }
  }

  return { isConfigured, listOwnDocuments, uploadOwnDocument };
}