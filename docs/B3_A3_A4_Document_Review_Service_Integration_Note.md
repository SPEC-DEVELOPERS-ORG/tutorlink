# B3–A3/A4 Document Review Service Integration Note

**For:** Anwar (A3/A4 document module owner)
**From:** Bilisomsa (B3 tutor profile and approval owner)
**Purpose:** Record the B3-facing implementation added while integrating A3, for Anwar's review.

## Implemented integration

`backend/src/server.js` now creates the tutor-verification module first and injects its service into the B3 tutor module. The existing B3 profile submission and approval workflow therefore uses the real A3/A4 application service instead of returning `503 DOCUMENT_SERVICE_UNAVAILABLE`.

The service implements the three agreed B3 operations in `backend/src/modules/tutor-verification/application/verificationDocumentService.js`:

- `getTutorDocuments` returns only available, owned, safe document metadata and forwards the MongoDB session.
- `validatePendingDocumentChanges` verifies operation shape, document availability, and tutor ownership without changing metadata.
- `applyApprovedDocumentChanges` requires a MongoDB transaction session. It retires approved replacement/removal sources in metadata and creates a cleanup outbox job in the same transaction. The object is retained for the documented 30-day period before cleanup.

The service does not expose storage keys. `add` keeps the already-uploaded document available; `replace` and `remove` retire only the old document after B3 approves the revision. A rejected revision does not call the apply operation.

The implementation is covered by `backend/tests/tutor-verification/documentReviewService.test.js` and database index startup coverage in `backend/tests/config/database.test.js`.

## Review points

Please review that document transitions and cleanup scheduling match A3/A4 expectations, especially the 30-day retention of replaced and removed storage objects. Profile approval and document credential verification remain separate: these methods never mark a credential as `Verified`.
