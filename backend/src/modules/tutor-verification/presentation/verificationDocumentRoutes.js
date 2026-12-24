import express from 'express';
import multer from 'multer';
import VerificationDocumentError from '../domain/VerificationDocumentError.js';

function createUploadMiddleware(maxUploadBytes) {
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: Number.isSafeInteger(maxUploadBytes) ? maxUploadBytes : 1,
      files: 1,
      fields: 1,
      // Busboy counts the terminating multipart boundary toward `parts`.
      // A file plus documentType therefore needs a limit of three.
      parts: 3,
    },
  }).single('file');

  return (request, response, next) => {
    if (!request.is('multipart/form-data')) {
      return next(new VerificationDocumentError({
        code: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'A multipart/form-data request is required.',
        statusCode: 415,
      }));
    }
    if (!request.verificationDocumentService.isConfigured()) {
      return next(new VerificationDocumentError({
        code: 'STORAGE_UNAVAILABLE',
        message: 'Document upload is not configured.',
        statusCode: 503,
      }));
    }
    return parser(request, response, (error) => {
      if (!error) return next();
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        return next(new VerificationDocumentError({
          code: 'UPLOAD_TOO_LARGE',
          message: 'The file exceeds the 10 MiB limit.',
          statusCode: 413,
        }));
      }
      return next(new VerificationDocumentError({
        code: 'VALIDATION_FAILED',
        message: 'The multipart upload is invalid.',
        statusCode: 400,
      }));
    });
  };
}

function validateFields(request, response, next) {
  const fieldNames = Object.keys(request.body ?? {});
  if (!request.file || fieldNames.length !== 1 || fieldNames[0] !== 'documentType') {
    return next(new VerificationDocumentError({
      code: 'VALIDATION_FAILED',
      message: 'Provide one file and one documentType field.',
      statusCode: 400,
    }));
  }
  if (typeof request.body.documentType !== 'string' || !request.body.documentType.trim()) {
    return next(new VerificationDocumentError({
      code: 'VALIDATION_FAILED',
      message: 'A documentType is required.',
      statusCode: 400,
    }));
  }
  request.body.documentType = request.body.documentType.trim();
  return next();
}

export default function createVerificationDocumentRoutes({
  controller,
  service,
  authenticate,
  authorizeRoles,
  maxUploadBytes,
}) {
  const router = express.Router();
  const requireTutor = authenticate();
  const tutorRole = authorizeRoles('tutor');
  const upload = createUploadMiddleware(maxUploadBytes);
  router.use((request, response, next) => {
    request.verificationDocumentService = service;
    return next();
  });

  router.get('/me/documents', requireTutor, tutorRole, controller.listOwnDocuments);
  router.get('/me/documents/:docId/content', requireTutor, tutorRole, controller.streamOwnDocument);
  router.post(
    '/me/documents',
    requireTutor,
    tutorRole,
    upload,
    validateFields,
    controller.uploadOwnDocument,
  );

  return router;
}
