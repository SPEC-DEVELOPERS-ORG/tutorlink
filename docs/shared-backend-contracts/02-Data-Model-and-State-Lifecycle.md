# TutorLink — Data Model and State Lifecycle

**Version:** 0.2  
**Status:** Shared baseline aligned to the agreed B3/A3/A4 Profile Revision Integration Contract  
**Scope:** Phase 1 Backend Data Model  
**Database:** MongoDB  
**ODM:** Mongoose

## 1. Purpose

This document establishes shared data-model conventions, entity ownership, tutor profile revision history, profile and revision states, document-change lifecycle, and data consistency requirements.

It does not define HTTP endpoints or detailed internal module communication. Those are covered by the API and Module Integration contracts.

The agreed **B3/A3/A4 Profile Revision Integration Contract** is authoritative for the shared profile-revision and document-integration decisions. This document follows it.

## 2. Data Ownership

| Entity / Collection | Responsible module |
|---|---|
| User | Authentication |
| ParentProfile | Parent |
| TutorProfile | Tutor Profile / B3 |
| ProfileRevision | Tutor Profile / B3 |
| VerificationDocument | Document Management / A3-A4 |
| TutoringRequest | Tutoring Requests |
| Review | Reviews |
| Notification | Notifications |
| Report | Administration |
| AuditLog | Administration / B3 integration |

Each module owns its corresponding data model and is responsible for maintaining its integrity. A module must not directly modify another module's collection without the agreed application-service interface.

## 3. Shared Data Conventions

### 3.1 Identifiers

- MongoDB ObjectId is the standard identifier for persisted entities.
- Relationships between collections use corresponding ObjectId references.
- API responses expose identifiers consistently.
- Internal identifiers are not authorization credentials.

### 3.2 Timestamps

Collections should use timestamps where appropriate, including `createdAt` and `updatedAt`. Dates returned through the API use ISO-8601 UTC format.

### 3.3 Naming

- Database fields use camelCase.
- Collection and model names follow existing project conventions.
- Status values use explicitly defined enums.
- Fields with different meanings must not be reused as substitutes for one another.

### 3.4 Ownership

Every entity has a clear owning module. Other modules access information through an agreed service interface rather than independently querying or modifying the owning module's database models.

## 4. Core Entity Responsibilities

### 4.1 User

The User entity represents account identity. Authentication owns account identity, credentials, roles, sessions, and account authentication state.

`users.fullName` is the canonical account name. Tutor profile approval must not allow unapproved proposed profile information to overwrite it.

### 4.2 ParentProfile

Represents parent-specific information associated with an existing User account.

- A ParentProfile belongs to one User.
- Creating a ParentProfile must not create another User.
- A parent may access and update only their own profile, subject to permitted fields.

### 4.3 TutorProfile

Represents tutor profile data and published information. B3 owns tutor profile data, published profile information, profile approval state, and the current revision reference.

- `TutorProfile.currentRevisionId` references the active draft, submitted, or correction-requested revision, as defined by the agreed integration contract. It remains set until that revision becomes terminal.
- `TutorProfile.publishedProfile` remains the approved snapshot.
- `publishedProfile.fullName` is the name displayed on an approved tutor profile.
- `TutorProfile` does not have a separate top-level `fullName`.
- Unapproved proposed information must not overwrite published information.

### 4.4 VerificationDocument

Represents a verification document associated with a tutor. A3/A4 owns document metadata, file ownership, upload lifecycle, storage references, document verification metadata, replacement, and removal.

The stable document identifier is the document's MongoDB `_id`. MongoDB stores metadata and an opaque storage reference; the file contents are stored in the private Supabase development bucket. B3 must not expose storage keys, private storage references, or storage URLs in client-facing data.

`VerificationDocument.status` tracks review outcome (`Pending`, `Verified`, `Rejected`, or `ChangesRequested`). A separate `storageState` tracks `Uploading`, `Available`, `CleanupPending`, or `Deleted`; only `Available` documents may be downloaded or attached to a profile submission. Upload reservations are created before the external object operation with a server-generated storage key.

`StorageCleanupJob` is the durable deletion outbox. It stores a unique object key, reason, state (`Pending`, `Processing`, `Completed`, or `NeedsReview`), attempt count, and next-attempt time. The job is created in the same MongoDB transaction as metadata changes that make an object eligible for deletion. Stale `Uploading` and `CleanupPending` document records are reconciled into jobs idempotently.

### 4.5 TutoringRequest

Represents a tutoring arrangement request between a parent and a tutor. The Requests module owns the request lifecycle, including creation, acceptance, rejection, cancellation, and completion-related states. Its exact state machine remains subject to the Requests module's contract.

### 4.6 AuditLog

Records important administrative actions. For profile revision decisions, AuditLog references `revisionId` and `revisionEventId`. It does not duplicate complete profile snapshots already maintained by ProfileRevision. Audit records are append-only.

## 5. Tutor Profile Revision Model

### 5.1 Purpose

Tutor profile changes requiring approval are represented as revisions rather than directly overwriting published information.

A separate `ProfileRevision` collection maintains revision history independently of the currently published TutorProfile.

### 5.2 ProfileRevision Structure

Each revision stores:

- Tutor profile ID/reference.
- Per-tutor revision number.
- Revision type: `InitialSubmission` or `MaterialUpdate`.
- Current proposed profile snapshot and document changes.
- Status.
- Submission and review timestamps.
- Reviewer and decision details.
- Append-only `revisionEvents`.

The exact Mongoose field names and validation rules must follow the agreed integration contract and implementation schema. Do not infer a field name from this conceptual list where the implementation has not agreed one.

### 5.3 Revision Types

| Type | Meaning |
|---|---|
| `InitialSubmission` | First tutor profile submission for approval |
| `MaterialUpdate` | A change to an existing published tutor profile that requires approval |

### 5.4 Revision States

| State | Meaning |
|---|---|
| `Draft` | Revision is being prepared and has not been submitted |
| `Submitted` | Revision has been submitted for administrative review |
| `CorrectionRequested` | Administrator has requested changes; the same revision returns to an editable state |
| `Approved` | Revision has been approved and is immutable |
| `Rejected` | Revision has been rejected and is immutable |

### 5.5 Revision State Transitions

```text
Draft
  |
  | submit
  v
Submitted
  |             |             |
  | approve     | reject      | request correction
  v             v             v
Approved      Rejected   CorrectionRequested
                              |
                              | tutor edits and resubmits
                              v
                           Submitted
```

Rules:

1. A Draft can be submitted.
2. A Submitted revision can be approved, rejected, or returned for correction.
3. A CorrectionRequested revision can be edited and resubmitted.
4. Approval and rejection are terminal states for that revision.
5. Corrections to the same revision do not create a new revision number.
6. Resubmission keeps the same revision ID and number and appends a new submission event.
7. A later revision receives a new ID and revision number.

### 5.6 Revision History and Events

`ProfileRevision.revisionEvents` is the source of revision history. Events are append-only and each has its own ID, event type, actor, timestamp, optional reason, and snapshot where applicable.

Relevant event types include:

- `SUBMITTED`
- `CORRECTION_REQUESTED`
- `RESUBMITTED`
- `APPROVED`
- `REJECTED`

`SUBMITTED` and `RESUBMITTED` events preserve the complete proposed profile and document changes as submitted. Historical snapshots must remain immutable.

`AuditLog` references the relevant `revisionId` and `revisionEventId`; it does not duplicate the complete snapshot.

### 5.7 Current Revision Reference

`TutorProfile.currentRevisionId` references the active draft, submitted, or correction-requested revision, as stated in the agreed integration contract. It remains set until that revision becomes terminal. The published profile remains the approved snapshot.

During `CorrectionRequested`, the pointer continues to reference the revision being corrected and is cleared only when that revision becomes terminal.

### 5.8 Revision Numbering

Each tutor has an independent revision sequence. Revision-number allocation must be concurrency-safe to prevent duplicate revision numbers. The exact allocation strategy must be confirmed against the implemented schema and concurrency mechanism.

## 6. Profile Publication and Approval

### 6.1 Initial Submission

1. A tutor profile is created.
2. A revision is prepared.
3. Proposed information is stored in ProfileRevision.
4. The revision is submitted for review.
5. A `SUBMITTED` event preserves the complete submitted snapshot.
6. An administrative decision is recorded.
7. If approved, the approved information becomes the published profile.

### 6.2 Material Profile Update

1. The existing published profile remains available.
2. A new revision is prepared.
3. Proposed changes are stored separately.
4. The revision is submitted for review.
5. The published profile remains unchanged while review is pending.
6. If approved, the new information replaces the relevant published information.
7. If rejected, the existing published information remains unchanged.

### 6.3 Name Consistency

- `users.fullName` is the canonical account name.
- `publishedProfile.fullName` is the approved tutor display name.
- A proposed name change is stored in ProfileRevision and does not immediately update either value.
- Approval updates both values in one MongoDB transaction.
- Rejection leaves both values unchanged.
- A name-only change does not reset `credentialStatus`.

### 6.4 Profile and Revision Status Separation

Revision status, `TutorProfile.approvalStatus`, and `credentialStatus` are separate concepts. A material revision does not replace the published profile unless approved.

The admin pending queue includes initial submissions awaiting review and approved profiles with a material revision in `Submitted`. `Draft` and `CorrectionRequested` revisions are not in the pending queue.

Initial approval, rejection, and correction update profile approval state according to B3's existing state machine. Do not invent an additional profile status enum here.

## 7. Document Change Lifecycle

### 7.1 Pending Document Changes

Document additions, replacements, and removals associated with a profile revision remain pending until the corresponding revision is approved.

Document changes reference `VerificationDocument._id`. B3 stores document IDs and requested operations; it does not store storage keys or private storage references in client-facing data.

### 7.2 Document Rules

1. Every referenced document must exist.
2. The document must belong to the relevant tutor.
3. The document must be eligible for the requested operation.
4. Contradictory operations must be rejected.
5. Replacing or removing an approved document must not destroy the currently active document before approval.
6. Uploading a document alone does not publish or approve it.
7. Document verification status and profile revision status remain separate concepts.

A3/A4 provides application-service operations to retrieve controlled metadata, validate document ownership and eligibility, and apply approved metadata changes using the MongoDB session supplied by B3.

### 7.3 Credential Status

A document upload does not automatically mean the tutor's credentials have been verified.

A submitted credential-related revision requiring re-verification sets `credentialStatus` to `Pending` as part of B3's profile-review workflow. Upload alone does not set credentials to `Verified`. Profile approval and credential verification remain separate decisions.

## 8. Approval and Data Consistency

### 8.1 Approval Operation

B3 coordinates a MongoDB transaction covering, as applicable:

1. ProfileRevision decision.
2. TutorProfile published profile update.
3. `users.fullName` update where applicable.
4. VerificationDocument metadata changes through the A3/A4 application service using the supplied session.
5. AuditLog record referencing the revision and event.

### 8.2 Transaction Requirement

If a required MongoDB write fails, the transaction aborts. The revision remains pending and the published profile and canonical name remain unchanged.

Supabase object-storage operations are outside MongoDB transactions. A MongoDB rollback does not reverse an external storage operation. Storage cleanup occurs after metadata commits using a reliable retry or outbox mechanism.

### 8.3 Stale Revision Protection

Use the existing Mongoose optimistic concurrency/version mechanism to reject decisions made against stale profile or revision state. The administrator reloads the latest revision before retrying.

The operation must also validate that referenced document changes remain eligible.

## 9. Data Integrity Requirements

- Each entity has a clearly defined owner.
- References point to valid resources.
- User-owned resources are checked against the authenticated user.
- Revision history preserves historical snapshots.
- Published profile information is not modified by pending revisions.
- Revision-number allocation prevents duplicates.
- Only valid state transitions are applied.
- Document ownership is validated before changes.
- Administrative decisions are traceable through revision events and AuditLog references.
- Related MongoDB changes preserve transactional consistency where required.
- Sensitive storage information is not exposed in ordinary API DTOs.
- External storage cleanup is recoverable and retryable.

## 10. Outstanding Decisions

| Decision | Responsible party | Status |
|---|---|---|
| Confirm final User schema and role enum | Authentication owner | Open |
| Confirm ParentProfile fields | Parent owner | Open |
| Confirm TutorProfile fields | Tutor Profile owner | Open |
| Confirm exact ProfileRevision Mongoose field names | Bilisomsa / Tutor Profile owner | Implementation alignment |
| Confirm profile status enum and initial rejection behavior | Tutor Profile owner | Open |
| Confirm revision-number allocation | Tutor Profile owner | Open |
| Confirm exact credential verification rules beyond agreed `Pending` behavior | Document and Tutor Profile owners | Open |
| Confirm document lifecycle statuses | Document Management owner | Open |
| Confirm remaining entity schemas | Respective module owners | Open |

The revision-event storage model, revision status values, snapshot behavior, AuditLog references, and transaction boundary are established by the agreed B3/A3/A4 integration contract and are not reopened by this list.

## 11. Maintenance

Changes to entity ownership, shared fields, state definitions, revision history, or data-integrity rules must be reviewed by affected module owners before implementation.

Module-specific schemas may extend this document but must not contradict the shared conventions and lifecycle rules defined here.
