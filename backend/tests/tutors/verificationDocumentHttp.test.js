import assert from 'node:assert/strict';
import test, { after, before } from 'node:test';
import express from 'express';
import { Readable } from 'node:stream';
import { handleAppError } from '../../src/app.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';
import createAdminVerificationDocumentRoutes from '../../src/modules/tutor-verification/presentation/adminVerificationDocumentRoutes.js';
import createVerificationDocumentController from '../../src/modules/tutor-verification/presentation/verificationDocumentController.js';
import createVerificationDocumentRoutes from '../../src/modules/tutor-verification/presentation/verificationDocumentRoutes.js';

const identities = new Map([
  ['tutor-token', { userId: 'tutor-user', role: 'tutor' }],
  ['parent-token', { userId: 'parent-user', role: 'parent' }],
  ['admin-token', { userId: 'admin-user', role: 'administrator' }],
]);
const adminAudit = [];
const credentialDecisions = [];
let server;
let baseUrl;

function authenticate() {
  return (request, response, next) => {
    const token = request.get('authorization')?.replace(/^Bearer /, '');
    const identity = identities.get(token);
    if (!identity) {
      return next(Object.assign(new Error('Authentication is required.'), {
        name: 'AuthError', code: 'AUTHENTICATION_REQUIRED',
      }));
    }
    request.auth = identity;
    return next();
  };
}

const service = {
  isConfigured: () => true,
  listOwnDocuments: async () => [],
  uploadOwnDocument: async () => ({}),
  getOwnDocumentContent: async (userId, documentId) => ({
    stream: Readable.from('owned-file'), contentType: 'application/pdf', sizeBytes: 10,
  }),
  getTutorDocumentContent: async (tutorId, documentId, actorUserId) => ({
    stream: Readable.from('review-file'), contentType: 'application/pdf', sizeBytes: 11,
  }),
  decideDocumentVerification: async (decision) => {
    credentialDecisions.push(decision);
    return { documentId: decision.documentId, documentStatus: decision.status, credentialStatus: 'Verified' };
  },
};

before(async () => {
  const app = express();
  app.use(express.json());
  const controller = createVerificationDocumentController({ service });
  app.use('/api/v1/tutors', createVerificationDocumentRoutes({
    controller, service, authenticate, authorizeRoles, maxUploadBytes: 10_485_760,
  }));
  app.use('/api/v1/admin/tutors', createAdminVerificationDocumentRoutes({
    controller,
    authenticate,
    authorizeRoles,
    AuditLog: { create: async (entry) => adminAudit.push(entry) },
  }));
  app.use(handleAppError);
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('owner content route requires a tutor and streams the owned document', async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/v1/tutors/me/documents/doc-1/content`);
  assert.equal(unauthenticated.status, 401);

  const wrongRole = await fetch(`${baseUrl}/api/v1/tutors/me/documents/doc-1/content`, {
    headers: { Authorization: 'Bearer parent-token' },
  });
  assert.equal(wrongRole.status, 403);

  const response = await fetch(`${baseUrl}/api/v1/tutors/me/documents/doc-1/content`, {
    headers: { Authorization: 'Bearer tutor-token' },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'application/pdf');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(await response.text(), 'owned-file');
});

test('admin content route is administrator-only and audits role denial', async () => {
  const response = await fetch(`${baseUrl}/api/v1/admin/tutors/0123456789abcdef01234567/documents/doc-1/content`, {
    headers: { Authorization: 'Bearer tutor-token' },
  });
  assert.equal(response.status, 403);
  assert.equal(adminAudit.at(-1).outcome, 'Denied');
  assert.equal(adminAudit.at(-1).action, 'DOCUMENT_CONTENT_READ:RoleDenied');

  const allowed = await fetch(`${baseUrl}/api/v1/admin/tutors/tutor-profile/documents/doc-1/content`, {
    headers: { Authorization: 'Bearer admin-token' },
  });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.headers.get('cache-control'), 'no-store');
  assert.equal(await allowed.text(), 'review-file');
});

test('credential document decisions are administrator-only and pass the tutor, document, actor, and outcome', async () => {
  const denied = await fetch(`${baseUrl}/api/v1/admin/tutors/0123456789abcdef01234567/documents/abcdefabcdefabcdefabcdef/verification`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer tutor-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Verified' }),
  });
  assert.equal(denied.status, 403);

  const allowed = await fetch(`${baseUrl}/api/v1/admin/tutors/0123456789abcdef01234567/documents/abcdefabcdefabcdefabcdef/verification`, {
    method: 'PATCH',
    headers: { Authorization: 'Bearer admin-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Verified', credentialRevisionId: '65a000000000000000000020' }),
  });
  assert.equal(allowed.status, 200);
  assert.deepEqual(credentialDecisions.at(-1), {
    tutorId: '0123456789abcdef01234567',
    documentId: 'abcdefabcdefabcdefabcdef',
    actorUserId: 'admin-user',
    status: 'Verified',
    credentialRevisionId: '65a000000000000000000020',
  });
});
