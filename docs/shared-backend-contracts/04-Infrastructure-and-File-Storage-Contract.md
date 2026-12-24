# TutorLink — Infrastructure and File Storage Contract

**Version:** 0.2
**Status:** Supabase selected for initial development; production approval remains open
**Scope:** Phase 1 Backend Infrastructure and File Storage
**Storage Provider:** Supabase Storage (development)
**Backend:** Node.js / Express
**Database:** MongoDB / Mongoose

## 1. Purpose

This document defines the shared infrastructure and file-storage integration requirements for TutorLink. It establishes storage responsibilities, Supabase integration boundaries, file-upload handling, document metadata ownership, secure file access, file lifecycle management, failure handling, cleanup, and integration with B3.

The agreed B3/A3/A4 Profile Revision Integration Contract governs ownership and profile/document transaction behavior. This document defines provider-specific infrastructure behavior without changing that contract.

## 2. Infrastructure Architecture

MongoDB stores application data and document metadata. Supabase Storage stores uploaded file contents in a private bucket.

```text
Frontend
   |
   v
TutorLink Backend API
   |
   v
Document Management Module (A3/A4)
   |
   +----------------------+
   |                      |
   v                      v
MongoDB               Storage Interface
Metadata                    |
                            v
                   Supabase Storage Adapter
                            |
                            v
                    Private Supabase Bucket
```

The backend remains responsible for authorization, validation, and document lifecycle management. The frontend must not receive the Supabase service-role key or directly access the private bucket.

## 3. Provider Decision and Status

Supabase Storage is selected for initial A3/A4 development. This does not constitute production approval or guarantee that the team's account can be operated without billing details.

Before relying on it for a deployed demonstration or production environment, verify:

- Whether the team's account/project setup requires billing information.
- Current free-plan storage, bandwidth, file-size, and project limits.
- Project inactivity and pause behavior.
- Region and data-handling acceptability.
- Backup, recovery, retention, and operational monitoring.

Plan quotas and limitations can change. Check current Supabase documentation before deployment; do not encode plan quotas as application business rules.

Official references:

- https://supabase.com/pricing
- https://supabase.com/docs/guides/storage
- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/reference/javascript/storage-from-createsignedurl

## 4. Module Ownership

### 4.1 Document Management (A3/A4)

A3/A4 owns document upload, metadata, file ownership, storage references, file-access authorization, document replacement/removal, document lifecycle, verification-document information, and storage cleanup coordination.

### 4.2 Tutor Profile (B3)

B3 owns tutor profile submission, revision lifecycle, administrative profile approval, publication decisions, and decisions about whether submitted document changes are accepted as part of a profile revision.

B3 must use the A3/A4 application service rather than directly manipulating Supabase objects, private storage references, or internal document repositories.

### 4.3 Infrastructure Configuration

Backend infrastructure configuration owns storage credentials, environment configuration, storage-client initialization, shared connection settings, and storage-related operational logging. Sensitive credentials remain server-side.

## 5. Storage Design

### 5.1 Object Storage

Supabase Storage is selected for initial development of uploaded document contents. MongoDB does not store complete binary file contents for ordinary verification-document storage. MongoDB stores document metadata and an opaque private reference to the corresponding storage object.

### 5.2 Provider-Independent Adapter

The A3/A4 application layer depends on a provider-independent storage interface. Supabase SDK calls, bucket names, URL formats, and credentials belong only in the infrastructure adapter.

Required capabilities include:

- Upload a private object.
- Delete an object idempotently.
- Check object existence when needed for recovery.
- Download an object for backend-authorized streaming.
- Translate provider errors without exposing credentials or internal details.

Illustrative provider-independent port:

```js
storage.upload({ objectKey, fileStream, contentType });
storage.delete({ objectKey });
storage.exists({ objectKey });
storage.download({ objectKey });
```

The adapter must not expose provider URLs or credentials to application services.

### 5.3 Storage References

A3/A4 maintains the internal storage reference required to retrieve the file. Internal metadata may include provider, bucket reference, object key, content type, and file size.

These values are implementation details and must not automatically become public API response fields. B3 must not store storage keys or private storage references in client-facing data.

### 5.4 Storage Credentials

Illustrative environment configuration:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=tutorlink-documents-dev
DOCUMENT_MAX_UPLOAD_BYTES=10485760
```

- Keep the service-role key exclusively on the backend.
- Never commit it to Git or expose it to frontend applications.
- Never return it in API responses or write it to logs.
- Use a dedicated private bucket.
- Validate required configuration at startup.
- Use separate environment credentials when development and production environments are established.
- Rotate exposed credentials.

The service-role key can bypass Storage RLS. The backend must enforce TutorLink authentication, role permissions, ownership, and document eligibility before every privileged operation. RLS is additional protection, not a replacement for backend authorization.

## 6. Verification Document Metadata

### 6.1 Document Ownership

Every VerificationDocument must belong to the relevant tutor or another explicitly authorized owner. A3/A4 checks ownership before allowing document access or modification.

### 6.2 Metadata Separation

The system distinguishes between:

- Document metadata.
- File-storage references.
- Document verification status.
- Document lifecycle status.
- Profile revision status.

These concepts must not be combined into one status field. The exact schema and lifecycle enums belong to A3/A4 and must follow the agreed data model.

## 7. Upload Handling

### 7.1 Upload Responsibility

Document uploads are handled by A3/A4:

1. The authenticated user submits an upload request.
2. The backend verifies authentication and authorization.
3. A3/A4 validates the submitted file.
4. The file is uploaded to the private storage bucket.
5. Document metadata is recorded in MongoDB.
6. The backend returns authorized application-level document information.

### 7.2 Validation

The allowed formats are PDF, JPEG, and PNG. Validate file signatures, detected MIME type, extension consistency, and non-empty content. The maximum size is **10 MiB (10,485,760 bytes) per file**, configured as `DOCUMENT_MAX_UPLOAD_BYTES`; the backend must reject a missing or invalid limit rather than silently use a default.

The tutor's category is read from server-stored profile data, never trusted from the multipart request. When the profile has an editable `InitialSubmission` or `MaterialUpdate` revision (`Draft` or `CorrectionRequested`), use that revision's proposed category; otherwise use the stored tutor-profile category. At least one document matching the category that will be submitted is required before a profile submission:

| Tutor category | Accepted document types |
|---|---|
| `CurrentUniversityStudent` | `StudentEnrollmentProof` or `AcademicTranscript` |
| `UniversityGraduate` | `DegreeCertificate` or `AcademicTranscript` |
| `QualifiedTeacher` | `TeachingQualificationCertificate` or `DegreeCertificate` |

Only these educational documents are accepted for the initial release. National identity documents are not required or accepted. A3/A4 rejects a type that does not match the tutor's stored category.

### 7.3 API Contract

Create a document with `POST /api/v1/tutors/me/documents` using `multipart/form-data` with exactly these required fields:

- `file`: one PDF, JPEG, or PNG file.
- `documentType`: one of the category-allowed values in Section 7.2.

The tutor must be authenticated and have an existing tutor profile. The server reads category from the current editable profile revision when one exists, otherwise from the stored tutor profile; clients cannot submit or override category. A successful upload returns HTTP 201 with the standard success envelope and `data.document` containing only `id`, `documentType`, verification `status` (`Pending`), detected `contentType`, `sizeBytes`, and `createdAt`. It never includes the original filename, storage key, storage state, bucket, or URL.

Use the standard error envelope with these status/code pairs: 400 `VALIDATION_FAILED` for missing or malformed fields; 400 `DOCUMENT_TYPE_NOT_ALLOWED` for a category mismatch; 401 authentication required; 403 tutor role required; 404 `PROFILE_NOT_FOUND`; 413 `UPLOAD_TOO_LARGE`; 415 `UNSUPPORTED_FILE_TYPE`; 503 `STORAGE_UNAVAILABLE` for provider outages. The existing document list/replacement routes use the same `file` and `documentType` fields for replacement.

File content is streamed through the backend after per-request authorization: `GET /api/v1/tutors/me/documents/:docId/content` for the owner and `GET /api/v1/admin/tutors/:id/documents/:docId/content` for an authorized administrator. The existing `GET /api/v1/tutors/me/documents` and `GET /api/v1/admin/tutors/:id/documents` routes return metadata only.

### 7.4 Upload Failure

The upload flow reserves a `VerificationDocument` metadata record with `storageState: Uploading` and a server-generated object key before sending bytes to Supabase. The verification status remains separate from storage state. The backend changes storage state to `Available` only after the object upload succeeds. Until then, the document is not downloadable or eligible for profile submission.

If upload fails, mark the reservation `CleanupPending`, attempt idempotent object deletion, and retain a durable cleanup job if deletion fails. If the database is unavailable after object upload, the durable `Uploading` reservation is reconciled as stale and its object is deleted; the tutor can retry. A failed cleanup-job write is recoverable from the `CleanupPending` reservation. Failed operations are logged without credentials, file content, or original filenames.

## 8. Secure File Access

### 8.1 Authorization

Document access is controlled by the backend. It verifies owner or administrator authorization and streams the file itself on every request. Knowing a document ID does not grant access.

### 8.2 Private Storage

Verification documents must not be exposed through public object URLs. The backend streams file content after checking tutor ownership or administrator authorization on every request. Do not return storage URLs, storage keys, or provider paths.

### 8.3 Response Restrictions

Ordinary client-facing responses must not expose private storage credentials, internal storage paths, unnecessary object keys, private infrastructure configuration, or provider URLs.

## 9. Document Lifecycle

A3/A4 owns the lifecycle of each uploaded document. B3 controls whether document changes become part of an approved tutor profile revision.

- A pending replacement must not destroy the currently active approved document before the relevant revision is approved.
- A pending removal must not immediately remove a document that remains part of the published approved profile.
- Rejected revision changes do not become published document changes.
- Storage lifecycle is tracked separately from verification status with `Uploading`, `Available`, `CleanupPending`, and `Deleted` states.
- Unused uploaded objects are removed by the durable cleanup process described in Section 11.3.
- Upload alone does not publish a document or set credential verification to `Verified`.
- An unsubmitted upload is deleted 30 days after upload. A reviewed document is deleted 30 days after the decision. A replaced document is deleted 30 days after replacement is decided. Account closure, deactivation, or a tutor deletion request triggers deletion within 30 days, or earlier once any hold ends.
- Deletion is held for affected documents while a level 2 or 3 report remains unresolved (`Open` or `Under Review`), or while a lawful authority request remains open. Record hold placement and release in the audit log without document content.

## 10. Integration with Tutor Profile

### 10.1 Service Boundary

B3 communicates with A3/A4 through agreed application-service operations. Required capabilities are:

1. Retrieve controlled document metadata for a tutor.
2. Validate document IDs, ownership, and eligibility for proposed changes.
3. Apply approved document metadata changes using the MongoDB session supplied by B3.

The required operations, ownership checks, document-ID inputs, metadata outputs, and transaction-session support are defined in the B3/A3/A4 integration contract. Concrete method names are internal to A3/A4 and may follow its existing conventions; no separate naming decision is required.

### 10.2 Approval

B3 owns the approval decision. After approval, B3 coordinates relevant document metadata changes through the A3/A4 service. The same MongoDB transaction session must be used for participating metadata operations.

### 10.3 Rejection

When a revision is rejected, existing approved documents remain unchanged, pending replacements/removals are not applied, and unused uploaded objects are handled according to A3/A4's cleanup policy.

## 11. MongoDB and Object Storage Consistency

### 11.1 Separate Systems

MongoDB transactions cannot automatically roll back Supabase Storage operations. A MongoDB transaction and a Supabase object operation are not one atomic transaction.

### 11.2 Failure Scenarios

| Scenario | Required handling |
|---|---|
| Upload fails before storage completes | Return an appropriate error |
| Upload succeeds, metadata creation fails | Attempt compensating deletion; retain retry work if needed |
| Metadata exists, object is unavailable | Detect and reconcile inconsistency |
| Approved metadata update fails | Abort the MongoDB transaction |
| Old object cleanup fails | Retry cleanup without corrupting published metadata |
| Removal commits in MongoDB but storage deletion fails | Track pending cleanup and retry |

### 11.3 Cleanup and Retry

Use a MongoDB `StorageCleanupJob` outbox with a unique object key, cleanup reason, `Pending`/`Processing`/`Completed`/`NeedsReview` state, attempt count, and next-attempt time. Create the cleanup job in the same MongoDB transaction as the metadata change that makes an object eligible for deletion. For failed uploads, the pre-upload metadata reservation is the durable recovery anchor; a scheduled reconciler converts stale `Uploading` reservations to cleanup work. Deletion is idempotent, including an already-missing object. Retry with exponential backoff capped at 24 hours; after eight failed attempts mark `NeedsReview` and alert an operator. Keep the job until deletion is confirmed.

## 12. Environment Configuration

Illustrative configuration names:

```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=tutorlink-documents-dev
DOCUMENT_MAX_UPLOAD_BYTES=10485760
```

Rules:

- Never commit real credentials.
- Maintain an `.env.example` without secret values.
- Use separate credentials for environments when established.
- Restrict production credentials.
- Ensure secrets are excluded from logs.
- Fail safely when required storage configuration is missing.

## 13. Security Requirements

A3/A4 must verify ownership and authorization, validate file content and metadata, enforce configured file-size restrictions, prevent unauthorized public access, protect storage credentials, keep private storage references out of public DTOs, handle failed uploads and incomplete operations, maintain document lifecycle integrity, avoid premature deletion of active approved documents, and follow agreed retention/deletion rules.

## 14. Testing Requirements

Tests should cover valid uploads, invalid file types, configured size limits, missing size configuration, unauthorized uploads/retrieval, cross-user access, provider failures, metadata persistence failures, compensation, pending replacement/removal, approval/rejection integration, cleanup/retry failures, missing storage configuration, streaming authorization, and MongoDB session propagation.

Use a fake storage adapter for ordinary unit tests. Live Supabase integration tests should use a controlled development project and must not use real personal verification documents.

## 15. Outstanding Decisions

| Decision | Responsible party | Status |
|---|---|---|
| Verify Supabase development project and private bucket are provisioned | Infrastructure owner | Open prerequisite |
| Confirm production storage configuration and suitability | Infrastructure owner | Open |

## 16. Maintenance

This document is the shared reference for infrastructure and file-storage integration. Supabase-specific details remain isolated in the A3/A4 infrastructure adapter. A future provider change should not alter the B3/A3/A4 application-service boundary unless an agreed capability difference requires it.

Changes affecting storage provider, file lifecycle, security, service interfaces, or infrastructure configuration must be reviewed by relevant module owners. Unconfirmed proposals remain marked as proposed or open.
