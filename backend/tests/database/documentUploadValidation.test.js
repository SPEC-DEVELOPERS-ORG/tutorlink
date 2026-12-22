import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DOCUMENT_MAX_UPLOAD_BYTES,
  validateDocumentUpload,
} from '../../src/modules/tutor-verification/presentation/documentUploadValidation.js';

const validPdf = {
  originalname: 'proof.pdf',
  mimetype: 'application/pdf',
  buffer: Buffer.from('%PDF-1.7 sample'),
  size: 15,
};

const validate = (overrides = {}) => validateDocumentUpload({
  file: { ...validPdf, ...overrides },
  documentType: 'StudentEnrollmentProof',
  category: 'CurrentUniversityStudent',
  maxBytes: DOCUMENT_MAX_UPLOAD_BYTES,
});

test('document upload accepts matching PDF, JPEG, and PNG signatures', () => {
  assert.deepEqual(validate(), {
    contentType: 'application/pdf',
    sizeBytes: validPdf.buffer.length,
  });
  assert.equal(validate({
    originalname: 'proof.jpg',
    mimetype: 'image/jpeg',
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00]),
    size: 4,
  }).contentType, 'image/jpeg');
  assert.equal(validate({
    originalname: 'proof.png',
    mimetype: 'image/png',
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    size: 8,
  }).contentType, 'image/png');
});

test('document upload rejects empty and unsupported or mismatched files', () => {
  assert.throws(() => validate({ buffer: Buffer.alloc(0), size: 0 }), {
    code: 'VALIDATION_FAILED',
  });
  assert.throws(() => validate({ originalname: 'proof.gif' }), {
    code: 'UNSUPPORTED_FILE_TYPE',
  });
  assert.throws(() => validate({ mimetype: 'image/png' }), {
    code: 'UNSUPPORTED_FILE_TYPE',
  });
  assert.throws(() => validate({ buffer: Buffer.from('not a pdf') }), {
    code: 'UNSUPPORTED_FILE_TYPE',
  });
});

test('document upload enforces the configured size limit', () => {
  assert.throws(() => validate({
    buffer: Buffer.from('%PDF-'),
    size: DOCUMENT_MAX_UPLOAD_BYTES + 1,
  }), { code: 'UPLOAD_TOO_LARGE', statusCode: 413 });
  assert.throws(() => validateDocumentUpload({
    file: validPdf,
    documentType: 'StudentEnrollmentProof',
    category: 'CurrentUniversityStudent',
  }), { code: 'STORAGE_UNAVAILABLE', statusCode: 503 });
});

test('document upload enforces the stored tutor category mapping', () => {
  assert.throws(() => validateDocumentUpload({
    file: validPdf,
    documentType: 'TeachingQualificationCertificate',
    category: 'CurrentUniversityStudent',
    maxBytes: DOCUMENT_MAX_UPLOAD_BYTES,
  }), { code: 'DOCUMENT_TYPE_NOT_ALLOWED' });
});