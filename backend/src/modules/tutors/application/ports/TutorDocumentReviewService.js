const requiredOperations = [
  'getTutorDocuments',
  'validatePendingDocumentChanges',
  'markDocumentsSubmitted',
  'scheduleRetentionAfterRevisionRejection',
  'applyApprovedDocumentChanges',
];

export function assertTutorDocumentReviewService(service) {
  if (!service) return false;
  const missing = requiredOperations.filter((operation) => typeof service[operation] !== 'function');
  if (missing.length) throw new TypeError(`Tutor document review service is missing operations: ${missing.join(', ')}.`);
  return true;
}

/**
 * A3/A4 application-service contract consumed by B3.
 *
 * getTutorDocuments(tutorId, { session }) -> [{ id, documentType, status, ...safeLifecycleFields }]
 * validatePendingDocumentChanges(tutorId, changes, { session }) -> void
 * markDocumentsSubmitted(tutorId, documentIds, { submittedAt, revisionId, session }) -> void
 * scheduleRetentionAfterRevisionRejection(tutorId, documentIds, { decidedAt, session }) -> void
 * applyApprovedDocumentChanges(tutorId, changes, { session }) -> void
 *
 * Implementations must verify ownership, never return storage keys, and use the
 * supplied MongoDB session for metadata writes. Object cleanup runs after commit.
 */
export const tutorDocumentReviewServiceOperations = Object.freeze(requiredOperations);
