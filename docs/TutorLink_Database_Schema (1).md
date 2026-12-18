# TutorLink — Database Schema

**Source:** TutorLink Technical Documentation v2.1 (Part VI, plus Parts I, V, VIII, IX) · **Stack:** MongoDB Atlas + Mongoose

Everything below comes from the document. Field names the document does not spell out literally follow its camelCase convention (Section 6.7). Anything the document leaves undefined is listed in the last section, not invented.

## Conventions (6.1, 6.6, 6.7)

- `_id` is an ObjectId. References use descriptive ObjectId fields (`userId`, `tutorId`, `parentId`, `requestId`).
- Collections are camelCase plural, models are PascalCase singular, fields are camelCase.
- `createdAt` and `updatedAt` on applicable collections.
- Booleans use `is/has/can`; workflow states are enums, not boolean flags.
- MongoDB has no foreign keys, so repositories validate references, type, state and ownership.
- Each module owns its collections; only the backend connects to the database.

## ERD (6.4, 6.5)

```mermaid
erDiagram
    users ||--o| parentProfiles : "userId"
    users ||--o| tutorProfiles : "userId"
    tutorProfiles ||--o{ verificationDocuments : "tutorId"
    users ||--o{ tutoringRequests : "parentId / tutorId"
    tutoringRequests ||--o| reviews : "requestId"
    users ||--o{ notifications : "userId"
    users ||--o{ reports : "reporter"
    users ||--o{ auditLogs : "actorUserId"
```

## Enums

```json
{
  "role": ["parent", "tutor", "administrator"],
  "accountStatus": ["active", "suspended", "deactivated"],
  "approvalStatus": ["Draft", "Submitted", "Approved", "Rejected", "ChangesRequested", "Suspended"],
  "credentialStatus": ["None", "Pending", "Verified", "Rejected", "ChangesRequested"],
  "requestStatus": ["Pending", "Accepted", "Completion Pending", "Declined", "Withdrawn", "Cancelled", "Completed"],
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
  "role": "String, enum role, exactly one per account",
  "status": "String, enum accountStatus",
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
  "category": "String",
  "education": "String",
  "institution": "String (institution or qualification)",
  "experienceYears": "Number",
  "gender": "String, optional",
  "description": "String",
  "subjects": ["String"],
  "gradeLevels": ["String"],
  "languages": ["String"],
  "serviceAreas": ["String (Jimma neighborhoods)"],
  "availability": "embedded, bounded",
  "rates": "amount (positive number) + pricing unit",
  "approvalStatus": "String, enum approvalStatus",
  "credentialStatus": "String, enum credentialStatus (one overall value)",
  "ratingAvg": "Number",
  "ratingCount": "Number",
  "publishedProfile": "Object (snapshot used by search, includes the rating summary)",
  "pendingRevision": "Object, optional (material changes awaiting admin review)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ userId }` unique · `{ approvalStatus }` · `{ subjects }` · `{ gradeLevels }` · `{ serviceAreas }` · `{ credentialStatus }`
Array fields are indexed separately, never together in one compound index.

**Rules**
- Approval and credential verification are separate. Submitting a document never makes a tutor Verified.
- Minor fields (description, availability, rates, subjects, grade levels, languages, service areas) publish immediately.
- Material fields (category, qualifications, institution, documents, full name, picture) create a `pendingRevision`; the approved profile stays visible until the admin decides.
- Changing category, qualifications, institution or documents resets `credentialStatus` to `Pending` (name or picture alone does not).
- `credentialStatus`: `Verified` when every required document is Verified; `Rejected` if any required document is Rejected; otherwise `Pending`.
- Search shows only `Approved`, active tutors, read from `publishedProfile`.
- The profile must pass required-field validation, and have at least one supporting document, before submission.

## 4. verificationDocuments (5.5, 6.5, 8.17)

File bytes stay in private object storage; only metadata is stored here.

```json
{
  "_id": "ObjectId",
  "tutorId": "ObjectId -> tutor",
  "documentType": "String",
  "storageKey": "String (private; never exposed; cleared after file deletion)",
  "status": "String (each document has its own review status)",
  "reviewedBy": "ObjectId -> administrator (kept after file deletion)",
  "decidedAt": "Date (kept after file deletion)",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ tutorId, status }`
Allowed file types: PDF, JPEG, PNG. Only the owner and administrators may access documents; every administrator read is audited.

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
  "status": "String, enum requestStatus",
  "serviceAddress": "String, optional (never in the initial request)",
  "cancelledBy": "parent | tutor | SYSTEM | ADMIN",
  "cancelledAt": "Date",
  "cancellationReason": "String (e.g. TUTOR_SUSPENDED)",
  "completionPendingAt": "Date (reset every time the status enters Completion Pending)",
  "statusHistory": "bounded array of status changes",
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
  "isRead": "Boolean",
  "createdAt": "Date"
}
```

**Indexes:** `{ userId, isRead, createdAt }`
In-app only (no push, SMS or email in the MVP). Events are listed in 5.9. Never put phone numbers, addresses or document details in notifications.

## 8. reports (5.10, 6.5, 8.16)

```json
{
  "_id": "ObjectId",
  "targetType": "String (reported user or review)",
  "targetId": "ObjectId",
  "reasonCategory": "String, required",
  "handlingLevel": "Number, 1 | 2 | 3",
  "explanation": "String, optional",
  "status": "String",
  "resolvedBy": "ObjectId -> administrator",
  "resolutionNote": "String",
  "createdAt": "Date",
  "updatedAt": "Date"
}
```

**Indexes:** `{ status, handlingLevel, createdAt }`
Level 2 reports are reviewed before level 1. The reported user never sees who reported.

## 9. auditLogs (6.5, 6.13, 8.20)

```json
{
  "_id": "ObjectId",
  "actorUserId": "ObjectId -> users",
  "action": "String",
  "targetType": "String",
  "targetId": "ObjectId",
  "outcome": "String",
  "correlationId": "String",
  "createdAt": "Date"
}
```

**Indexes:** `{ targetType, targetId, createdAt }` · `{ actorUserId, createdAt }`
Append-only: the API database role may insert and read, never update or delete. Warnings and correction requests are typed moderation actions. Never store addresses or document content.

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
| Document files | Deleted 30 days after the decision; unsubmitted uploads after 30 days; account closure within 30 days |
| Open level 2/3 report or lawful request | Deletion suspended until the matter is closed |
| Deletion job | Delete the storage object first, then mark metadata deleted and clear the storage reference |
| Accounts | Use `status` (`active`, `suspended`, `deactivated`); no hard deletes through normal operations |
| TTL indexes | Not used on audit logs, requests or verification metadata until retention is approved |

## Security (6.16, 8.4)

- Never return password hashes, token material, storage keys or private document references.
- Restrict service addresses, phone numbers, document metadata and moderation data by role, ownership and workflow state.
- Least-privilege DB credentials, TLS, Atlas encryption at rest; separate databases and credentials per environment.
- Migrations are ordered, version-controlled scripts; seed data (sample accounts, Jimma lists of neighborhoods, subjects and grade levels) is for development and test only.

## Not Defined in the Document (decide with the team before implementing)

- Refresh-token storage: Section 5.2 says the User module owns "authentication sessions or refresh-token records" and 8.5 says tokens are stored hashed, but it is not in the collection table.
- Seeded reference lists (neighborhoods, subjects, grade levels): the document says they are seeded but does not name where they are stored.
- Exact values for the document `status`, report `status`, report `reasonCategory`, and accepted document types per tutor category.
- Notification content fields (event type, message text).
- How a review's moderation outcome is stored (Section 7 only shows `PATCH /admin/reviews/:id`).
- Which party marked completion, and the hold flag for level 2/3 matters, are implied by the rules but no field is named.
- Currency/representation of rates and the structure of `availability`.
- Temporary-password storage fields (hashed, one-time, 24-hour expiry).
