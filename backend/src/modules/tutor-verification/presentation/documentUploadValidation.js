import { extname } from 'node:path';
import VerificationDocumentError from '../domain/VerificationDocumentError.js';
import { documentTypesByCategory } from '../domain/documentTypes.js';

export const DOCUMENT_MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const supportedFormats = Object.freeze({
  '.pdf': {
    contentType: 'application/pdf',
    signature: (buffer) => buffer.subarray(0, 5).equals(Buffer.from('%PDF-')),
  },
  '.jpg': {
    contentType: 'image/jpeg',
    signature: (buffer) =>
      buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  '.jpeg': {
    contentType: 'image/jpeg',
    signature: (buffer) =>
      buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  '.png': {
    contentType: 'image/png',
    signature: (buffer) =>
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
});

function invalidUpload(message, code = 'VALIDATION_FAILED', statusCode = 400) {
  return new VerificationDocumentError({
    code,
    message,
    statusCode,
    errors: [{ field: 'file', message }],
  });
}

export function validateDocumentUpload({ file, documentType, category, maxBytes }) {
  if (!Number.isSafeInteger(maxBytes) || maxBytes !== DOCUMENT_MAX_UPLOAD_BYTES) {
    throw new VerificationDocumentError({
      code: 'STORAGE_UNAVAILABLE',
      message: 'Document upload is not configured.',
      statusCode: 503,
    });
  }
  if (!file?.buffer || file.buffer.length === 0) {
    throw invalidUpload('A non-empty file is required.');
  }
  if (file.size > maxBytes || file.buffer.length > maxBytes) {
    throw invalidUpload('The file exceeds the 10 MiB limit.', 'UPLOAD_TOO_LARGE', 413);
  }

  const extension = extname(file.originalname ?? '').toLowerCase();
  const format = supportedFormats[extension];
  if (!format || file.mimetype !== format.contentType || !format.signature(file.buffer)) {
    throw invalidUpload(
      'Only matching PDF, JPEG, and PNG files are accepted.',
      'UNSUPPORTED_FILE_TYPE',
      415,
    );
  }

  const allowedTypes = documentTypesByCategory[category] ?? [];
  if (!allowedTypes.includes(documentType)) {
    throw new VerificationDocumentError({
      code: 'DOCUMENT_TYPE_NOT_ALLOWED',
      message: 'The document type is not allowed for this tutor category.',
      statusCode: 400,
      errors: [{ field: 'documentType', message: 'Choose a document type allowed for the tutor category.' }],
    });
  }

  return { contentType: format.contentType, sizeBytes: file.buffer.length };
}