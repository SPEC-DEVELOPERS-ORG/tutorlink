# TutorLink — Shared Backend Contracts

A collection of shared technical contracts defining the API, data models, module boundaries, infrastructure, and business workflows of the TutorLink backend.

These documents provide a common reference for backend module developers and frontend integration.

## Documents

| # | Document | Purpose |
|---|---|---|
| 01 | [API Contract](./01-API-Contract.md) | API conventions, authentication expectations, endpoint responsibilities, request/response standards, and error handling |
| 02 | [Data Model and State Lifecycle](./02-Data-Model-and-State-Lifecycle.md) | Data ownership, entity responsibilities, profile revisions, revision history, and state transitions |
| 03 | [Module Integration Contract](./03-Module-Integration-Contract.md) | Module boundaries, ownership, cross-module communication, and shared service responsibilities |
| 04 | [Infrastructure and File Storage Contract](./04-Infrastructure-and-File-Storage-Contract.md) | Supabase Storage selected for initial development; production approval remains open; file handling, security, and storage consistency |
| 05 | [Profile Approval and Document Lifecycle](./05-Profile-Approval-and-Document-Lifecycle.md) | Tutor profile submission, administrative review, approval, rejection, corrections, and document-change workflows |
| — | [B3/A3/A4 Profile Revision Integration Contract](./B3_A3_A4_Profile_Revision_Integration_Contract.md) | Agreed owner-level contract for profile revision and document integration |

## Authority and Precedence

The B3/A3/A4 Profile Revision Integration Contract is the agreed owner-level source for profile revision, approval, document-change, audit, and transaction decisions.

The companion documents must follow it:

1. `01` defines shared API conventions.
2. `02` defines the data-model and lifecycle interpretation.
3. `03` defines module ownership and service integration.
4. `04` defines infrastructure and provider-specific storage behavior.
5. `05` describes the profile approval and document lifecycle workflow.

If a conflict is found, do not silently select one interpretation. The affected owners must resolve it and update all impacted documents.

## Architecture Context

TutorLink uses a centralized modular backend built with:

- **Runtime:** Node.js
- **Framework:** Express
- **Database:** MongoDB
- **ODM:** Mongoose
- **Object Storage:** Supabase Storage (selected for initial development; production approval remains open)

The backend is organized into modules with clearly defined ownership and responsibilities. Modules communicate through agreed application-service interfaces rather than directly accessing another module's internal repositories or database models.

Supabase-specific implementation details belong in the A3/A4 infrastructure adapter. B3 must not access Supabase directly. MongoDB transactions do not include Supabase object operations.

## Module Ownership Overview

| Module | Main responsibility |
|---|---|
| Authentication | User identity, credentials, and sessions |
| Parent | Parent profile management |
| Tutor Profile (B3) | Tutor profiles, revisions, approval, publication, and profile-review audit |
| Document Management (A3/A4) | Verification documents, metadata, secure access, storage, and cleanup |
| Discovery | Tutor search and public discovery |
| Tutoring Requests | Parent-tutor request lifecycle |
| Reviews | Review creation and moderation |
| Notifications | User notifications |
| Administration | Administrative operations and reports |

## Decision Status Convention

| Status | Meaning |
|---|---|
| Implemented | Already identified in the current implementation |
| Agreed | Accepted by the responsible parties |
| Proposed | Suggested approach awaiting confirmation |
| Open | Requires further discussion or a decision |

A proposal must not be treated as an agreed implementation requirement until the relevant owners confirm it.

## Important Shared Integration Principles

1. Each module owns its business logic and data.
2. Shared authentication context is used consistently.
3. Cross-module operations follow agreed service interfaces.
4. Pending tutor profile changes must not overwrite published information.
5. Document changes follow the profile approval workflow where approval is required.
6. `ProfileRevision.revisionEvents` is the source of revision history.
7. AuditLog references `revisionId` and `revisionEventId` rather than duplicating profile snapshots.
8. Related MongoDB changes use the agreed transaction session where required.
9. External storage operations require separate failure recovery and cleanup.
10. API and integration changes are communicated to affected module owners.

## Current Collaboration and Open Decisions

A3/A4 implementation decisions are recorded in `04-Infrastructure-and-File-Storage-Contract.md` and `05-Profile-Approval-and-Document-Lifecycle.md`: 10 MiB per file, accepted types by tutor category, upload and streaming routes, separate storage lifecycle, durable cleanup outbox, and retention rules.

Remaining coordination items include:

- Provisioning the private Supabase development project and bucket.
- Production approval, account limits, inactivity behavior, and operational suitability.
- Other module-specific service interfaces listed in each contract.

Do not treat these operational prerequisites or cross-module interfaces as upload-rule uncertainty.

## Maintenance and Change Management

When a shared technical decision changes:

1. Identify the document responsible for that subject.
2. Discuss the change with affected module owners.
3. Confirm the decision before treating it as agreed.
4. Update the relevant document and any dependent contracts.
5. Coordinate implementation with dependent modules.

Avoid duplicating detailed specifications across multiple documents. Each subject should have one primary reference. Update the README when documents are added, removed, or renamed.
