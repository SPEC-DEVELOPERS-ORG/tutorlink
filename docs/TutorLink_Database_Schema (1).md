# TutorLink — Database Schema

**Source:** TutorLink Technical Documentation v2.1 (Part VI, plus Parts I, V, VIII, IX) · **Stack:** MongoDB Atlas + Mongoose

This schema records the documented baseline and the implementation defaults selected for B1. Field names follow the documented camelCase convention (Section 6.7). Remaining unresolved items are listed at the end.

## Conventions (6.1, 6.6, 6.7)

- `_id` is an ObjectId. References use descriptive ObjectId fields (`userId`, `tutorId`, `parentId`, `requestId`).
- Collections use existing module conventions (mostly camelCase plurals; `auth_sessions` is an existing exception); models are PascalCase singular and fields are camelCase.
- `createdAt` and `updatedAt` on applicable collections.
- Booleans use `is/has/can`; workflow states are enums, not boolean flags.
- Mongoose JSON output uses a string `id` derived from `_id`, and omits `_id` and `__v`.
- JSON serializers omit `passwordHash`, `phoneNumber`, `storageKey`, `serviceAddress`, `reporterUserId`, and notification deduplication keys. Authorized responses use explicit DTOs for restricted data.
- MongoDB has no foreign keys, so repositories validate references, type, state and ownership.
- Each module owns its collections; only the backend connects to the database.

## ERD (6.4, 6.5)

```mermaid
erDiagram
    users ||--o| parentProfiles : "userId"
    users ||--o| tutorProfiles : "userId"
    users ||--o{ auth_sessions : "userId"
    tutorProfiles ||--o{ profileRevisions : "tutorId"
    tutorProfiles ||--o{ verificationDocuments : "tutorId"
    tutorProfiles ||--o{ documentRetentionHolds : "tutorId"
    users ||--o{ tutoringRequests : "parentId / tutorId"
    tutoringRequests ||--o| reviews : "requestId"
    users ||--o{ notifications : "userId"
    users ||--o{ reports : "reporter"
    users ||--o{ accountWarnings : "actorUserId / targetUserId"
    users ||--o{ auditLogs : "actorUserId (User actors only)"
```

## Enums

```json
{
  "role": ["parent", "tutor", "administrator"],
  "accountStatus": ["active", "suspended", "deactivated"],
  "approvalStatus": ["Draft", "Submitted", "Approved", "Rejected", "ChangesRequested", "Suspended"],
  "credentialStatus": ["None", "Pending", "Verified", "Rejected", "ChangesRequested"],
  "requestStatus": ["Pending", "Accepted", "Completion Pending", "Declined", "Withdrawn", "Cancelled", "Completed"],
  "documentStatus": ["Pending", "Verified", "Rejected", "ChangesRequested"],
  "reportStatus": ["Open", "Under Review", "Resolved", "Dismissed"],
  "reviewModerationStatus": ["Visible", "Hidden"],
  "storageState": ["Uploading", "Available", "CleanupPending", "Deleted"],
  "storageCleanupStatus": ["Pending", "Processing", "Completed", "NeedsReview"],
  "reportHandlingLevel": { "1": "Standard", "2": "Safety concern", "3": "Urgent or serious" }
}
```

---

## 1. users (5.2, 6.5, 6.12)

```json
{
  "_id": "ObjectId",
  "fullName": "String, required",
  "phoneNumber": "String, required, UNIQUE (canonical +2517XXXXXXXX or +2519XXXXXXXX format)",
  "passwordHash": "String, required (bcrypt or Argon2; never plaintext, never returned)",
  "credentialVersion": "Number, required (default 0; invalidates sessions after credential changes)",
  "role": "String, enum role, exactly one per account",
  "status": "String, enum accountStatus (default active)",
  "suspensionReason": "String",
  "suspendedUntil": "Date, optional (no date = suspended until an administrator changes it)",
  "termsVersion": "String (accepted terms version)",
  "termsAcceptedAt": "Date (accepted terms time)",
  "mustChangePassword": "Boolean",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ phoneNumber }` unique · `{ role, status }`
Administrators are provisioned through a restricted process, never public registration. Public registration allows only `parent` and `tutor`.

### Authentication sessions (`auth_sessions`)

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId -> users",
  "refreshTokenHash": "String, required, unique, private",
  "credentialVersion": "Number, required (default 0)",
  "clientType": "String, enum mobile | dashboard",
  "expiresAt": "Date, required",
  "revokedAt": "Date, optional",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ refreshTokenHash }` unique · `{ userId, revokedAt, expiresAt }`
Refresh-token hashes and credential versions are not serialized to API responses.

## 2. parentProfiles (6.5)

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId -> users, UNIQUE",
  "learnerGrade": "String",
  "subjects": ["String"],
  "neighborhood": "String"
}
```

**Indexes:** `{ userId }` unique
Names and phone numbers stay in `users`. Never store a learner's full name or exact home address here.

## 3. tutorProfiles (FR-07, 5.5, 6.5)

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId -> users, UNIQUE",
  "picture": "String (file reference)",
  "category": "CurrentUniversityStudent | UniversityGraduate | QualifiedTeacher",
  "education": "String",
  "institution": "String (institution or qualification)",
  "experienceYears": "Number",
  "gender": "String, optional",
  "description": "String",
  "subjects": ["String"],
  "gradeLevels": ["String"],
  "languages": ["String"],
  "serviceAreas": ["String (Jimma neighborhoods)"],
  "availability": "array of weekly local-time windows (dayOfWeek Monday-Sunday, startTime/endTime HH:mm), max 28 total and 4 per day, non-overlapping",
  "rates": { "amount": "positive Number", "pricingUnit": "String", "currency": "ETB" },
  "approvalStatus": "String, enum approvalStatus (default Draft)",
  "credentialStatus": "String, enum credentialStatus (one overall value; default None)",
  "ratingAvg": "Number",
  "ratingCount": "Number",
  "publishedProfile": "Object (snapshot used by search, includes the rating summary)",
  "currentRevisionId": "ObjectId -> profileRevisions, optional (active non-final revision)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ userId }` unique · `{ approvalStatus }` · `{ subjects }` · `{ gradeLevels }` · `{ serviceAreas }` · `{ credentialStatus }`
Array fields are indexed separately, never together in one compound index.

**Rules**
- Approval and credential verification are separate. Submitting a document never makes a tutor Verified.
- Minor fields (description, availability, rates, subjects, grade levels, languages, service areas) publish immediately.
- Material fields (category, qualifications, institution, documents, full name, picture) create a `ProfileRevision`; the approved profile stays visible until the admin decides.
- The canonical full name is stored in `users.fullName`. `publishedProfile.fullName` holds the name displayed on the approved tutor profile. A proposed name change is stored in `ProfileRevision.proposedProfile.fullName`; approval updates `users.fullName` and the published snapshot together, while rejection leaves both unchanged. A name change does not reset `credentialStatus`.
- A tutor may have multiple immutable historical revisions. `TutorProfile.currentRevisionId` identifies the active revision. Corrections reuse the same revision and append submission snapshots to `revisionEvents`; final Approved and Rejected revisions remain historical.
- Changing category, qualifications, institution or documents resets `credentialStatus` to `Pending` (name or picture alone does not).
- `credentialStatus`: `Verified` when every required document is Verified; `Rejected` if any required document is Rejected; otherwise `Pending`.
- Search shows only `Approved`, active tutors, read from `publishedProfile`.
- The profile must pass required-field validation, and have at least one supporting document, before submission.

## 4. profileRevisions (B3/A3/A4 integration contract)

```json
{
  "_id": "ObjectId",
  "tutorId": "ObjectId -> tutorProfiles",
  "revisionNumber": "Integer, unique per tutor",
  "revisionType": "InitialSubmission | MaterialUpdate",
  "baseProfile": "Object snapshot before the proposed revision",
  "proposedProfile": "Complete proposed profile snapshot",
  "documentChanges": "Document IDs and add/replace/remove operations; no storage keys",
  "status": "Draft | Submitted | CorrectionRequested | Approved | Rejected",
  "submittedAt": "Date, optional",
  "reviewedAt": "Date, optional",
  "reviewerUserId": "ObjectId -> users, optional",
  "decisionReason": "String, optional",
  "revisionEvents": "Append-only events; SUBMITTED and RESUBMITTED include full proposed profile and document-change snapshots",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ tutorId, revisionNumber }` unique · `{ status, revisionType }`

Correction requests return the same revision to an editable state. Resubmission keeps its ID and revision number and appends a new snapshot event. Approval and rejection make a revision immutable. Audit records reference the revision and event IDs without duplicating snapshots.

## 5. verificationDocuments (5.5, 6.5, 8.17)

File bytes stay in private object storage; only metadata is stored here.

```json
{
  "_id": "ObjectId",
  "tutorId": "ObjectId -> tutor",
  "documentType": "String, enum for the tutor category",
  "storageKey": "String (private; never exposed; cleared after file deletion)",
  "contentType": "String, required (detected MIME type)",
  "sizeBytes": "Number, required, minimum 1",
  "storageState": "String, enum Uploading | Available | CleanupPending | Deleted (default Uploading)",
  "uploadedAt": "Date, optional",
  "retentionSubmittedAt": "Date, optional",
  "retentionDueAt": "Date, optional",
  "retentionDeletionStartedAt": "Date, private",
  "retentionHoldRevision": "Number, private (default 0)",
  "deletedAt": "Date, optional",
  "status": "String, enum documentStatus (default Pending; each document has its own review status)",
  "reviewedBy": "ObjectId -> administrator (kept after file deletion)",
  "decidedAt": "Date (kept after file deletion)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ tutorId, storageState, createdAt }` · `{ tutorId, status }`
Allowed file types: PDF, JPEG, PNG. Only the owner and administrators may access documents; every administrator read is audited.

Category-specific document types are implemented as follows:

| Tutor category | Accepted document types |
|---|---|
| `CurrentUniversityStudent` | `StudentEnrollmentProof`, `AcademicTranscript` |
| `UniversityGraduate` | `DegreeCertificate`, `AcademicTranscript` |
| `QualifiedTeacher` | `TeachingQualificationCertificate`, `DegreeCertificate` |

National identity documents are not accepted for the initial release. `storageKey`, `retentionDeletionStartedAt`, and `retentionHoldRevision` are private implementation fields.

### Storage cleanup jobs (`storageCleanupJobs`)

```json
{
  "_id": "ObjectId",
  "objectKey": "String, required, private",
  "reason": "String, enum UploadFailure | Retention | Replacement | Removal",
  "status": "String, enum Pending | Processing | Completed | NeedsReview (default Pending)",
  "attemptCount": "Number, required (default 0)",
  "nextAttemptAt": "Date, required",
  "lastAttemptAt": "Date, optional",
  "claimToken": "String, private, optional",
  "claimExpiresAt": "Date, private, optional",
  "lastErrorCode": "String, optional",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ objectKey }` unique · `{ status, nextAttemptAt }`
Jobs are the durable outbox for idempotent storage cleanup and are retained until deletion is confirmed.

## 5. tutoringRequests (5.7, 6.5)

One document holds the request and its whole arrangement.

```json
{
  "_id": "ObjectId",
  "parentId": "ObjectId -> users",
  "tutorId": "ObjectId -> users",
  "learnerGradeLevel": "String",
  "subjects": ["String"],
  "academicNeeds": "String (needs and objectives)",
  "neighborhood": "String",
  "preferredSchedule": "String",
  "languagePreference": "String, optional",
  "tutorGenderPreference": "String, optional",
  "additionalRequirements": "String",
  "status": "String, enum requestStatus (default Pending)",
  "serviceAddress": "String, optional (never in the initial request)",
  "cancelledBy": "parent | tutor | SYSTEM | ADMIN",
  "cancelledAt": "Date",
  "cancellationReason": "String (e.g. TUTOR_SUSPENDED)",
  "completionPendingAt": "Date (reset every time the status enters Completion Pending)",
  "completionPendingBy": "ObjectId -> users, optional (party who initiated the current completion confirmation)",
  "statusHistory": "bounded array (maximum 50) of {fromStatus, toStatus, actorType, actorUserId, changedAt}; actorType is parent | tutor | SYSTEM | ADMIN",
  "notificationEvents": "bounded array (maximum 50) of {eventType, recipientUserId, deduplicationKey, createdAt, deliveredAt}",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes**
- `{ parentId, createdAt }`
- `{ tutorId, status, createdAt }`
- `{ status, completionPendingAt }`
- `{ parentId, tutorId }` unique, partial where `status = "Pending"` (one Pending request per parent/tutor pair)

**Status flow (5.7)**

```json
{
  "Pending": ["Accepted", "Declined", "Withdrawn", "Cancelled (system, tutor suspended)"],
  "Accepted": ["Completion Pending", "Cancelled"],
  "Completion Pending": ["Completed", "Accepted (completion rejected)", "Cancelled"],
  "Declined": [],
  "Withdrawn": [],
  "Cancelled": [],
  "Completed": []
}
```

**Rules**
- Accept only through a conditional update where `status` is still `Pending`. Every transition is conditional on expected status and ownership; invalid transitions return 409.
- `Completion Pending` becomes `Completed` automatically after 7 days from `completionPendingAt` (scheduled, idempotent job).
- Pending requests do not expire; the parent may withdraw them.
- Suspended or deactivated tutors cannot accept requests; their Pending requests are cancelled with `cancelledBy = SYSTEM`, reason `TUTOR_SUSPENDED`.
- `serviceAddress` is returned only by the request-detail endpoint, only to the parent and tutor on the request, only while `Accepted` or `Completion Pending`, and every read is audited.
- Phone numbers are read from `users` at request time, not copied here.

## 6. reviews (5.8, 6.5, 6.9)

```json
{
  "_id": "ObjectId",
  "requestId": "ObjectId -> tutoringRequests, UNIQUE",
  "tutorId": "ObjectId -> tutor",
  "rating": "Integer 1 to 5",
  "comment": "String, optional (written feedback)",
  "moderationStatus": "String, enum reviewModerationStatus (default Visible)",
  "moderatedBy": "ObjectId -> administrator",
  "moderatedAt": "Date",
  "moderationReason": "String",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ requestId }` unique · `{ tutorId, createdAt }`
Only the parent on a `Completed` request may create its single review. The Review module reports rating changes to the Tutor module, which updates `ratingAvg` and `ratingCount`.

## 7. notifications (5.9, 6.5)

```json
{
  "_id": "ObjectId",
  "userId": "ObjectId -> users (one recipient)",
  "eventType": "String, enum (NewTutoringRequest, RequestAccepted, RequestDeclined, RequestWithdrawn, ArrangementCancelled, PendingRequestCancelledForTutorSuspension, SuspensionReviewOutcome, CompletionConfirmationRequested, CompletionRejected, CompletionConfirmedAutomatically, ReviewAvailable, TutorProfileApproved, TutorProfileRejected, TutorProfileChangesRequested, CredentialVerificationResult, WarningIssued, AccountSuspended)",
  "message": "String (maximum 500 characters; no sensitive details)",
  "relatedResourceType": "tutoringRequest | tutorProfile | verificationDocument | review | user, optional",
  "relatedResourceId": "ObjectId, optional",
  "deduplicationKey": "String, required, UNIQUE (idempotent notification creation)",
  "isRead": "Boolean (default false)",
  "createdAt": "Date"
}
```

**Indexes:** `{ userId, isRead, createdAt }` · `{ deduplicationKey }` unique, sparse
In-app only (no push, SMS or email in the MVP). Event types follow Section 5.9. Never put phone numbers, addresses or document details in notifications.

## 8. reports (5.10, 6.5, 8.16)

```json
{
  "_id": "ObjectId",
  "reporterUserId": "ObjectId -> users (private; excluded from JSON output)",
  "targetType": "String (reported user or review)",
  "targetId": "ObjectId",
  "reasonCategory": "String, enum (misleading_profile | inappropriate_review | spam | harassment | safety_concern | suspected_abuse | other)",
  "handlingLevel": "Number, required, 1 | 2 | 3",
  "explanation": "String, optional",
  "status": "String, enum reportStatus (default Open)",
  "resolvedBy": "ObjectId -> administrator",
  "resolutionNote": "String",
  "isRetentionHoldActive": "Boolean (default false)",
  "retentionHoldReleasedAt": "Date",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ status, handlingLevel, createdAt }`
Report statuses are `Open`, `Under Review`, `Resolved`, and `Dismissed`. Reason categories are `misleading_profile`, `inappropriate_review`, `spam`, `harassment`, `safety_concern`, `suspected_abuse`, and `other`. Level 2 and 3 reports in `Open` or `Under Review` activate the retention hold; resolving or dismissing a report releases that hold. Level 2 reports are reviewed before level 1. The reporter reference is private and omitted from JSON; the reported user never sees who reported.

## 9. auditLogs (6.5, 6.13, 8.20)

```json
{
  "_id": "ObjectId",
  "actorType": "String, enum User | System (default User)",
  "actorUserId": "ObjectId -> users, required for User actors and optional for System actors",
  "tutorId": "ObjectId -> tutorProfiles, optional",
  "action": "String",
  "reason": "String, optional, maximum 1000 characters",
  "targetType": "String",
  "targetId": "ObjectId",
  "revisionId": "ObjectId -> profileRevisions, optional",
  "revisionEventId": "ObjectId, optional",
  "outcome": "String",
  "correlationId": "String",
  "createdAt": "Date"
}
```

**Indexes:** `{ targetType, targetId, createdAt }` · `{ actorUserId, createdAt }` · `{ revisionId, createdAt }`
Append-only: the API database role may insert and read, never update or delete. Warnings and correction requests are typed moderation actions. Never store addresses or document content.

The current AuditLog model does not persist `actorRole`, `reasonCode`, or `clientIp`, which are required by Technical Reference Section 8.20. Treat these as implementation gaps; this schema description does not waive those requirements.

## Other implemented collections

### `accountWarnings`

Stores append-only administrative warnings.

```json
{
  "_id": "ObjectId",
  "actorUserId": "ObjectId -> users",
  "targetUserId": "ObjectId -> users",
  "reason": "String, required, maximum 1000 characters",
  "correlationId": "String, required",
  "createdAt": "Date"
}
```

**Indexes:** `{ targetUserId, createdAt }` · `{ actorUserId, createdAt }`

### `documentRetentionHolds`

Stores lawful-authority holds on a tutor's documents.

```json
{
  "_id": "ObjectId",
  "tutorId": "ObjectId -> tutorProfiles",
  "kind": "String, enum LawfulAuthority",
  "authorityReference": "String, required, private",
  "reason": "String, required, private",
  "placedBy": "ObjectId -> users",
  "releasedBy": "ObjectId -> users, optional",
  "releasedAt": "Date, optional",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ tutorId, releasedAt }`
Authority references and hold reasons are not serialized to ordinary API responses.

---

## Integrity Rules (6.9)

- Phone numbers are normalized to `+2517XXXXXXXX` or `+2519XXXXXXXX` before storage and are unique.
- Ratings are integers 1 to 5; rates are positive.
- Request, approval and credential states use finite enums with only valid transitions.
- Use Mongoose validation, application rules and indexes together; none replaces server-side authorization.
- Use optimistic concurrency or version fields for concurrently edited documents; return a conflict if the stored state changed.
- Use transactions only when one operation must update several documents atomically (for example a request change plus its audit record); confirm Atlas supports them.

## Lifecycle & Retention (6.12, 8.17)

| Data | Rule |
|---|---|
| `serviceAddress` | Cleared 30 days after `Completed` or `Cancelled` by a scheduled job, unless a hold applies |
| Document files | Reviewed files are deleted 30 days after the decision; unsubmitted uploads after 30 days; replaced/removed files 30 days after the approval decision; account closure, deactivation, or deletion request within 30 days; applicable holds postpone deletion |
| Unresolved (Open or Under Review) level 2/3 report or lawful request | Deletion suspended until the matter is closed |
| Deletion job | Delete the storage object first, then mark metadata deleted and clear the storage reference |
| Accounts | Use `status` (`active`, `suspended`, `deactivated`); no hard deletes through normal operations |
| TTL indexes | Not used on audit logs, requests or verification metadata until retention is approved |

## Security (6.16, 8.4)

- Never return password hashes, token material, storage keys or private document references.
- Restrict service addresses, phone numbers, document metadata and moderation data by role, ownership and workflow state.
- Least-privilege DB credentials, TLS, Atlas encryption at rest; separate databases and credentials per environment.
- Migrations are ordered, version-controlled scripts; seed data (sample accounts, Jimma lists of neighborhoods, subjects and grade levels) is for development and test only.

## Remaining Decisions

- Seeded reference lists (neighborhoods, subjects, grade levels): the document says they are seeded but does not name where they are stored.
- Authentication-session expiry cleanup and retention policy.
- Temporary-password storage fields (hashed, one-time, 24-hour expiry).
