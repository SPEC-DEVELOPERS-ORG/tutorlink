# TutorLink — Module Integration Contract

**Version:** 0.2  
**Status:** Shared baseline aligned to the agreed B3/A3/A4 Profile Revision Integration Contract  
**Scope:** Phase 1 Backend Module Integration  
**Architecture:** Centralized Modular Backend  
**Stack:** Node.js, Express, MongoDB, Mongoose

## 1. Purpose

This document defines how TutorLink backend modules interact within the centralized backend application. It establishes module ownership, cross-module service boundaries, shared authentication-context conventions, and transaction coordination.

The agreed B3/A3/A4 Profile Revision Integration Contract is authoritative for profile revision and document integration behavior.

## 2. Architecture Principles

TutorLink uses a centralized modular backend. All modules operate within one backend application but maintain their own responsibilities and business logic.

1. Each module owns its business domain.
2. Each module controls its own data access.
3. Other modules must not directly access its repositories or Mongoose models.
4. Cross-module operations use agreed application-service interfaces.
5. Shared conventions are followed across modules.
6. Business rules remain within the responsible module.
7. Integration changes are communicated to affected module owners.

## 3. Module Ownership

| Module | Main responsibility | Owned data |
|---|---|---|
| Authentication | Registration, login, sessions and identity | User, authentication sessions |
| Parent | Parent profile management | ParentProfile |
| Tutor Profile (B3) | Tutor profile, revision and approval lifecycle | TutorProfile, ProfileRevision |
| Document Management (A3/A4) | Verification document lifecycle and storage | VerificationDocument |
| Discovery | Tutor search and public discovery | Discovery-related data or read integrations |
| Tutoring Requests | Parent-tutor request lifecycle | TutoringRequest |
| Reviews | Review creation and moderation | Review |
| Notifications | User notifications | Notification |
| Administration | Administrative oversight and reports | Report and administrative records; profile-review audit integration as agreed |

B3 owns profile-review audit records for the profile revision workflow. Additional collection ownership must be explicitly assigned before implementation.

## 4. Authentication Integration

### 4.1 Shared Authentication Context

Authenticated requests use the trusted context:

```js
request.auth = {
  userId: user.id,
  role: user.role,
  sessionId: session.id,
  mustChangePassword: user.mustChangePassword
};
```

### 4.2 Usage Rules

- `request.auth.userId` identifies the authenticated user.
- `request.auth.role` identifies the user's role.
- `request.auth.sessionId` identifies the active session.
- `request.auth.mustChangePassword` indicates whether a password change is required.

The context is created by trusted authentication middleware, not accepted from client-supplied fields. Modules enforce their own resource-level authorization rules.

### 4.3 Authentication Responsibilities

Authentication owns user identity, credential validation, session management, registration, login, refresh, logout, and authentication middleware/context creation.

Other modules consume the authenticated context and enforce their own resource-level authorization rules.

## 5. Cross-Module Communication

### 5.1 General Rule

A module must not directly access another module's internal database models or repositories. The owning module exposes an application-service interface for required operations.

### 5.2 Application-Service Responsibilities

An application service should:

- Expose a clearly defined operation.
- Validate inputs relevant to its domain.
- Enforce its module's business rules.
- Return a predictable result.
- Avoid exposing internal repository implementation.
- Support transaction sessions where an agreed operation requires them.

### 5.3 Service Interface Changes

Before changing a shared service interface:

1. Identify affected modules.
2. Propose the change.
3. Agree on input and output structures.
4. Update integration documentation.
5. Coordinate implementation.

A module must not silently change an interface another module depends on.

## 6. Module Integration Boundaries

### 6.1 Authentication and Profile Modules

Authentication creates and manages the User account. Parent and Tutor Profile modules manage their corresponding profile information.

- Registration creates the User account.
- Profile creation associates a profile with the existing User.
- Profile creation must not create a duplicate User.
- Authentication credentials remain owned by Authentication.
- Profile modules must not independently modify authentication credentials.

For tutor names, `users.fullName` is canonical and `publishedProfile.fullName` is the approved tutor display name. Proposed name changes remain in ProfileRevision until approval.

### 6.2 Tutor Profile and Document Management

B3 owns profile submission, revisions, administrator review, publication decisions, and profile-review audit records.

A3/A4 owns document upload, metadata, secure access, replacement, retention, deletion, and object-storage cleanup.

B3 must use the Document Management application service. It must not directly manipulate `VerificationDocument`, repositories, Supabase, storage object keys, or private storage references.

A3/A4 must not independently approve tutor profiles or mutate B3-owned profile state.

### 6.3 Tutor Profile and Administration

B3 owns profile revision and approval business logic. Administrative review actions invoke the appropriate B3 operations. Other administrative modules must not independently modify TutorProfile or ProfileRevision outside the agreed interface.

B3 owns the profile-review audit record integration described in the authoritative B3/A3/A4 contract.

### 6.4 Discovery and Tutor Profile

Tutor Profile owns published tutor profile information. Discovery may retrieve approved, publicly available tutor information through an agreed read interface.

Only an approved, active tutor's `publishedProfile` is eligible for discovery. Discovery must not expose pending revisions or private verification information.

### 6.5 Tutoring Requests and Other Modules

Tutoring Requests owns request state and request-related business rules. It may consume approved tutor information and authenticated user identity through agreed interfaces. It must not independently modify tutor approval state or user credentials.

### 6.6 Reviews and Tutoring Requests

Reviews owns review creation and moderation. Where review eligibility depends on tutoring-request completion, Reviews obtains relevant information through an agreed Requests interface. Reviews must not independently change request status.

### 6.7 Notifications and Other Modules

Notifications owns notification records and delivery responsibilities. Other modules may request notifications through an agreed notification service. The requesting module decides when a business event should trigger a notification.

## 7. Document Management Service Boundary

The following capabilities are required between B3 and A3/A4:

1. Retrieve controlled document metadata for a tutor.
2. Validate document IDs, ownership, and eligibility for proposed changes.
3. Apply approved document metadata changes using the MongoDB session supplied by B3.

Illustrative operations:

```js
documentService.getTutorDocuments({
  tutorId
});

documentService.validatePendingDocumentChanges({
  tutorId,
  changes
});

documentService.applyApprovedDocumentChanges({
  tutorId,
  changes,
  session
});
```

These names and shapes are illustrative, not a mandated implementation API. Exact method names, inputs, outputs, and error types must be agreed by Bilisomsa and Anwar. The ownership checks and session support are not optional.

A3/A4 must not start an independent transaction that breaks B3's atomic approval operation. It must pass the supplied session to relevant MongoDB operations.

## 8. Transaction and Consistency Coordination

### 8.1 Transaction Ownership

The module responsible for a business operation owns its transaction boundary. For tutor profile approval, B3 owns the approval transaction.

### 8.2 Participating Modules

The B3-coordinated MongoDB transaction covers, as applicable:

- ProfileRevision decision.
- Published TutorProfile update.
- Canonical `users.fullName` update.
- Document metadata changes through A3/A4.
- AuditLog record referencing the revision and event.

### 8.3 Transaction Requirements

Participating MongoDB operations use the same Mongoose session supplied by B3. If a required MongoDB write fails, abort the transaction. The revision remains pending and published profile/name remain unchanged.

Use the existing Mongoose optimistic concurrency/version mechanism to reject stale decisions. The administrator reloads the latest revision before retrying.

### 8.4 External Operations

Supabase Storage operations are outside MongoDB transaction guarantees. A database rollback does not undo an external object upload or deletion.

A3/A4 coordinates storage cleanup after metadata commits through a reliable retry or outbox mechanism. The exact durable mechanism remains an implementation decision, but retry/recovery is required.

## 9. Revision and Audit Integration

- `ProfileRevision.revisionEvents` is the source of revision history.
- `SUBMITTED` and `RESUBMITTED` events preserve complete proposed profile and document-change snapshots.
- Events are append-only.
- `AuditLog` references `revisionId` and `revisionEventId`; it does not duplicate profile snapshots.
- Correction requests return the same revision to an editable state.
- Resubmission keeps the same revision ID and number.
- Approval/rejection makes the revision immutable.

## 10. Error Handling Between Modules

Cross-module services return predictable results and typed application errors. The calling module translates them into API responses.

| Error | Meaning |
|---|---|
| `VALIDATION_ERROR` | Invalid operation input |
| `RESOURCE_NOT_FOUND` | Required resource does not exist or is not visible |
| `FORBIDDEN` | Operation is not authorized |
| `INVALID_STATE_TRANSITION` | Operation is invalid for the current state |
| `CONFLICT` | Resource or revision has changed |
| `INTERNAL_SERVER_ERROR` | Unexpected failure |

Modules must not expose raw database errors, provider messages, storage paths, credentials, or stack traces to clients.

## 11. Security and Ownership Rules

All modules must:

1. Enforce their own business authorization rules.
2. Verify resource ownership where applicable.
3. Avoid trusting user-supplied ownership identifiers without validation.
4. Avoid exposing private data through cross-module responses.
5. Avoid direct access to another module's database internals.
6. Keep credentials and session secrets within Authentication.
7. Keep private document-storage information within A3/A4.
8. Prevent unauthorized modification of published or approved information.
9. Apply agreed transaction and consistency rules.
10. Maintain traceability for important administrative operations.

## 12. Module Integration Responsibilities

| Integration area | Primary owner | Participating module |
|---|---|---|
| User identity and authentication | Authentication | All protected modules |
| Parent profile | Parent | Authentication |
| Tutor profile | Tutor Profile | Authentication |
| Profile approval | Tutor Profile (B3) | Administration |
| Verification documents | Document Management (A3/A4) | Tutor Profile |
| Approved document metadata changes | Tutor Profile (B3) | Document Management |
| Published tutor discovery | Tutor Profile | Discovery |
| Tutoring requests | Requests | Authentication, Discovery |
| Review eligibility | Reviews | Requests |
| Notifications | Notifications | Relevant business modules |
| Profile-review audit | B3 | Administration integration |

## 13. Outstanding Integration Decisions

| Decision | Responsible parties | Status |
|---|---|---|
| Confirm shared `request.auth` structure against implementation | Authentication / backend team | Verify |
| Confirm exact Document Management service signatures and DTOs | Anwar / Bilisomsa | Open |
| Confirm concrete transaction-session propagation in implementation | Anwar / Bilisomsa | Verify |
| Confirm AuditLog service interface outside profile-review flow | Administration / Tutor Profile | Open |
| Confirm discovery read interface | Discovery / Tutor Profile | Open |
| Confirm review eligibility interface | Reviews / Requests | Open |
| Confirm notification service interface | Notifications / backend team | Open |
| Confirm cross-module error mapping | Backend team | Open |

The B3/A3/A4 ownership boundary, revision event/audit relationship, and shared MongoDB session requirement are established by the agreed integration contract and are not reopened here.

## 14. Maintenance

Changes affecting module ownership, service interfaces, transaction responsibilities, or shared authentication behavior must be reviewed by affected module owners. Module-specific implementation details may vary provided they respect agreed boundaries and interfaces. Unconfirmed proposals remain marked as proposed or open.
