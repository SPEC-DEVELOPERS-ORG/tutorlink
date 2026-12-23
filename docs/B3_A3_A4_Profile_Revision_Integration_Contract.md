# B3 and A3/A4 Profile Revision Integration Contract

**Status:** Shared implementation contract  
**Owners:** Bilisomsa (B3), Anwar (A3/A4)

## 1. Ownership

B3 owns profile creation and submission, profile revisions, administrator profile review, publication decisions, and profile-review audit records.

A3/A4 owns document upload, metadata, secure access, replacement, retention, deletion, and object-storage cleanup.

B3 calls document functionality through an application-service interface. It does not access the storage provider directly or read/write the document collection directly. Supabase-specific operations remain inside the A3/A4 infrastructure adapter.

## 2. Tutor Name

- `users.fullName` is the canonical name.
- `publishedProfile.fullName` is the name shown on an approved tutor profile.
- A proposed name change is stored in a `ProfileRevision`; it does not immediately update the user or published profile.
- Approval updates `users.fullName` and `publishedProfile.fullName` in one MongoDB transaction.
- Rejection leaves both unchanged.
- Name changes do not reset `credentialStatus`.
- `TutorProfile` does not have a separate top-level `fullName`.

## 3. ProfileRevision

Use a separate `ProfileRevision` collection. Each revision stores:

- Tutor profile ID.
- Per-tutor revision number.
- Revision type: `InitialSubmission` or `MaterialUpdate`.
- Current proposed profile snapshot and document changes.
- Status, submission and review timestamps, reviewer, and decision details.
- Append-only `revisionEvents`.

`TutorProfile.currentRevisionId` references the active `Draft`, `Submitted`, or `CorrectionRequested` revision. `publishedProfile` remains the approved profile snapshot. While the pointer targets a `CorrectionRequested` revision, the tutor edits and resubmits that same revision; a new revision must not be created until the current revision reaches a terminal status (`Approved` or `Rejected`).

Revision statuses are:

- `Draft`
- `Submitted`
- `CorrectionRequested`
- `Approved`
- `Rejected`

A correction request returns the same revision to an editable state. Resubmission keeps that revision’s ID and number and appends a new submission event. Approval or rejection makes the revision immutable. A later revision receives a new revision ID and number.

## 4. Revision Events and AuditLog

`ProfileRevision.revisionEvents` is the source of revision history. Each event has its own ID, event type, actor, timestamp, optional reason, and snapshot where applicable.

`SUBMITTED` and `RESUBMITTED` events preserve the complete proposed profile and document changes as submitted. Events are append-only.

`AuditLog` records the administrative action and references `revisionId` and `revisionEventId`. It does not duplicate profile snapshots. Audit records are append-only.

## 5. Document Changes

Document changes reference `VerificationDocument._id`. B3 stores document IDs and requested add, replace, or remove operations in the revision. B3 does not store storage keys or other private storage references in client-facing data.

- Add: `{ operation: "add", documentId }` for an uploaded document to add.
- Remove: `{ operation: "remove", documentId }` for the currently approved document to remove after approval.
- Replace: `{ operation: "replace", documentId, replacementDocumentId }` for the approved document and its uploaded replacement.

A document upload creates metadata but does not publish or verify the document. A replacement or removal does not affect the currently approved document until the associated profile revision is approved.

The document module exposes application-service operations equivalent to:

- `getTutorDocuments(tutorId, { session })` — retrieve controlled metadata for submission validation.
- `validatePendingDocumentChanges(tutorId, changes, { session })` — validate IDs, ownership, and eligibility.
- `applyApprovedDocumentChanges(tutorId, changes, { session })` — apply metadata changes in the approval transaction.

Method names may follow the existing A3/A4 conventions; the ownership checks, inputs, outputs, and session support must remain equivalent.

A submitted credential-related revision requiring re-verification sets `credentialStatus` to `Pending` as part of the profile review workflow. Upload alone does not set credentials to Verified. Profile approval and credential verification remain separate decisions.

Object-storage operations are outside MongoDB transactions. The document module performs storage cleanup after metadata commits, using its reliable retry or outbox mechanism. Supabase-specific behavior is owned by the A3/A4 infrastructure adapter and must not leak into B3.

## 6. Approval Transactions and Concurrency

For a decision involving those records, B3 coordinates one MongoDB transaction covering the revision decision, published profile update, canonical user-name update, document metadata changes, and audit record.

If a required MongoDB write fails, the transaction aborts. The revision remains pending and the published profile and canonical name remain unchanged.

Use the existing Mongoose optimistic concurrency/version mechanism to reject decisions made against stale profile or document state. The administrator reloads the latest revision before retrying.

## 7. Review Queue and Profile States

The admin pending queue includes:

1. Initial submissions awaiting review.
2. Approved profiles with a material revision in `Submitted`.

Draft and `CorrectionRequested` revisions are not awaiting an admin decision and do not appear in the pending queue.

Revision status is separate from `TutorProfile.approvalStatus` and `credentialStatus`. Initial approval, rejection, and correction requests update the profile approval state according to the existing B3 state machine. A material revision decision does not replace the current published profile unless approved.

## 8. API and Authorization

B3 owns profile review routes. Tutor operations require an authenticated tutor and apply to their own profile. Administrative review routes require the administrator role.

The API uses `/api/v1`. Profile review and credential verification are separate workflows. Only an approved, active tutor’s `publishedProfile` is eligible for discovery.
