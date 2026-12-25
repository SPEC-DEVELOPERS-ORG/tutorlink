import assert from 'node:assert/strict';
import test from 'node:test';

import createTutorModule from '../../src/modules/tutors/index.js';
import createTutoringRequestModule from '../../src/modules/tutoring-requests/index.js';

const passMiddleware = () => (_request, _response, next) => next();
const roleMiddleware = () => passMiddleware();
const documentService = Object.fromEntries([
  'getTutorDocuments',
  'validatePendingDocumentChanges',
  'markDocumentsSubmitted',
  'scheduleRetentionAfterRevisionRejection',
  'applyApprovedDocumentChanges',
].map((operation) => [operation, async () => {}]));

test('Tutor module exposes an aggregate count of approved tutor profiles', async () => {
  let filter;
  const module = createTutorModule({
    authenticate: passMiddleware,
    authorizeRoles: roleMiddleware,
    documentService,
    models: {
      TutorProfile: {
        countDocuments(value) {
          filter = value;
          return { exec: async () => 7 };
        },
      },
      User: {},
      AuditLog: {},
      ProfileRevision: {},
    },
  });

  assert.equal(await module.countApprovedTutors(), 7);
  assert.deepEqual(filter, { approvalStatus: 'Approved' });
});

test('Tutoring Request module exposes an aggregate request count', async () => {
  let filter;
  const module = createTutoringRequestModule({
    authenticate: passMiddleware,
    authorizeRoles: roleMiddleware,
    getTutorEligibility: async () => null,
    getRequestContactDetails: async () => null,
    requestNotifications: { create: async () => {} },
    models: {
      TutoringRequest: {
        countDocuments(value) {
          filter = value;
          return { exec: async () => 11 };
        },
      },
    },
  });

  assert.equal(await module.countRequests(), 11);
  assert.deepEqual(filter, {});
});
