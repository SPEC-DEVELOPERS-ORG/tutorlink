# TutorLink — Profile Approval and Document Lifecycle

**Version:** 0.2  
**Status:** Shared workflow baseline; aligned to the B3/A3/A4 integration contract  
**Owners:** Bilisomsa (B3), Anwar (A3/A4)

## 1. Purpose and ownership

This document describes how tutor profile revisions and supporting documents interact.

**B3 owns:** profile creation/submission, revisions, administrator profile review, publication decisions, and profile-review audit records.

**A3/A4 owns:** document upload, validation, metadata, secure access, replacement, retention, deletion, and object-storage cleanup.

B3 uses the A3/A4 application-service interface. It does not access Supabase or A3/A4 collections directly. A3/A4 does not approve or reject tutor profiles.

## 2. Profile snapshots

`users.fullName` is canonical. `TutorProfile.publishedProfile.fullName` is displayed on the approved tutor profile. There is no separate top-level `TutorProfile.fullName`.

A proposed name change is stored in a revision. It is not immediately applied to the user or published profile. Approval updates both name values in one MongoDB transaction. Rejection leaves them unchanged. A name-only change does not reset credential status.

`publishedProfile` remains the approved snapshot while a material revision is pending.

## 3. Revision model

Use a separate `ProfileRevision` collection with:

- Tutor profile reference.
- Per-tutor revision number.
- `revisionType`: `InitialSubmission` or `MaterialUpdate`.
- Current proposed profile snapshot.
- Document changes referencing `VerificationDocument._id`.
- Status and submission/review metadata.
- Append-only `revisionEvents`.

Statuses:

- `Draft`
- `Submitted`
- `CorrectionRequested`
- `Approved`
- `Rejected`

`TutorProfile.currentRevisionId` references the active draft, submitted, or correction-requested revision as established in the shared integration contract. It remains set until that revision becomes terminal.

## 4. Lifecycle

```text
Draft
  |
  | submit
  v
Submitted ---- approve ----> Approved (terminal)
  |
  +---------- reject -------> Rejected (terminal)
  |
  +-- correction requested -> CorrectionRequested
                                  |
                                  | tutor edits and resubmits
                                  v
                               Submitted
```

A correction request returns the same revision to an editable state. Resubmission keeps the same revision ID and number and appends a new submission event. Approval/rejection makes that revision immutable. A later material update creates a new revision ID and number.

## 5. Initial submission and material update

### Initial submission

1. Tutor creates/updates a draft profile.
2. Required supporting documents are uploaded through A3/A4.
3. B3 validates the profile and references document IDs in the revision.
4. B3 submits the revision.
5. A `SUBMITTED` event preserves the complete proposed profile and document changes.
6. The revision appears in the administrator pending queue.

### Material update

1. The approved `publishedProfile` remains visible.
2. Tutor prepares a new material revision.
3. New document uploads create document metadata but do not replace approved documents.
4. The revision records requested add/replace/remove operations by document ID.
5. B3 submits the revision and appends a complete `SUBMITTED` or `RESUBMITTED` snapshot event.
6. The revision appears in the admin queue.
7. The existing published profile and approved documents remain in place until approval.

## 6. Review queue

The administrator pending queue includes:

- Initial submissions awaiting review.
- Approved profiles with a material revision in `Submitted`.

`Draft` and `CorrectionRequested` revisions are not awaiting an admin decision and are excluded from the pending queue.

Revision status is separate from `TutorProfile.approvalStatus` and `credentialStatus`. Initial profile decisions update the profile approval state according to B3's existing state machine. A material revision decision does not replace the published profile unless approved.

## 7. Review decisions

### Approve

B3 coordinates one MongoDB transaction covering the revision decision, published profile update, canonical user-name update, applicable document metadata changes through A3/A4, and AuditLog record.

The revision becomes immutable. The new approved profile snapshot becomes published. Approved document changes are applied to metadata using the supplied MongoDB session.

### Reject

The revision becomes immutable. The published profile and canonical user name remain unchanged. A proposed document replacement/removal does not remove the currently approved document.

### Request correction

The same revision returns to an editable state. The tutor may correct it and resubmit. The revision ID and number remain the same. A new `RESUBMITTED` event preserves the complete resubmitted snapshot.

## 8. Revision events and audit

`ProfileRevision.revisionEvents` is the source of revision history. Events are append-only and have their own IDs, actor, timestamp, optional reason, and snapshot where applicable.

`SUBMITTED` and `RESUBMITTED` events preserve the complete proposed profile and document changes as submitted.

`AuditLog` records the administrative action and references `revisionId` and `revisionEventId`. It does not duplicate profile snapshots. Audit records are append-only.

## 9. Document lifecycle rules

- Upload creates metadata; it does not publish or verify the document.
- Upload alone does not set credentials to `Verified`.
- Document changes in revisions reference document IDs, not storage keys.
- A pending replacement does not affect the currently approved document.
- A pending removal does not remove the currently approved document.
- Rejection preserves the currently approved document.
- Storage deletion must follow the approved metadata state and retention policy.
- Failed deletion remains retryable; it must not be silently reported as complete.

A3/A4 validates document ownership and eligibility and applies approved metadata changes through its service interface. B3 coordinates the profile decision.

## 10. Credential verification

Profile approval and credential verification are separate decisions.

A submitted credential-related revision requiring re-verification sets `credentialStatus` to `Pending` as part of B3's review workflow. Upload alone never sets `Verified`. A name-only change does not reset credential status.

For this release, `CurrentUniversityStudent` submits `StudentEnrollmentProof` or `AcademicTranscript`; `UniversityGraduate` submits `DegreeCertificate` or `AcademicTranscript`; and `QualifiedTeacher` submits `TeachingQualificationCertificate` or `DegreeCertificate`. At least one matching educational document is required for profile submission. National identity documents are not required or accepted in the initial release. Administrators decide whether a submitted document supports the tutor's claim; upload and file type alone never establish verification.

## 11. Transaction and external storage boundary

MongoDB metadata operations may participate in B3's transaction through the supplied session. Supabase object operations cannot participate in that transaction.

If a required MongoDB write fails, abort the transaction; the revision remains pending and published profile/name remain unchanged.

Object cleanup occurs outside MongoDB transactions after metadata commits, using the MongoDB `StorageCleanupJob` outbox defined in the infrastructure contract. A MongoDB rollback must never be represented as rolling back an external Supabase operation.

## 12. Resolved A3/A4 implementation decisions

- Maximum upload size: 10 MiB (10,485,760 bytes) per file, configured by `DOCUMENT_MAX_UPLOAD_BYTES`.
- Accepted formats: PDF, JPEG, and PNG, validated by signature, detected MIME type, extension consistency, and non-empty content.
- Category mapping: `CurrentUniversityStudent` → `StudentEnrollmentProof` or `AcademicTranscript`; `UniversityGraduate` → `DegreeCertificate` or `AcademicTranscript`; `QualifiedTeacher` → `TeachingQualificationCertificate` or `DegreeCertificate`.
- National identity documents are not required or accepted for the initial release.
- Upload: `POST /api/v1/tutors/me/documents`, multipart fields `file` and `documentType`. Category comes from the stored tutor profile.
- Retrieval: backend streaming after per-request owner or administrator authorization; no signed URLs are returned to clients.
- Storage recovery: pre-upload metadata reservation plus MongoDB `StorageCleanupJob` outbox, idempotent deletion, exponential backoff capped at 24 hours, and operator review after eight failed attempts.
- Retention: the 30-day and hold rules in the implementation technical reference Section 8.17 apply.

B3 integration uses the capabilities and session rules in the shared integration contract; A3/A4 method names remain internal implementation details. The private Supabase development project and bucket must be provisioned before live integration. Production approval and suitability of Supabase remain open.
