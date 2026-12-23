# TutorLink — Task Management & Implementation Plan

**Project:** TutorLink  
**Project type:** Mobile Application, Web Dashboard, and REST API  
**Version:** 1.0  
**Status:** Planning  
**Target milestone or release:** TutorLink MVP — Jimma City

---

## 1. Purpose

This document is the master implementation checklist for **TutorLink**. It defines the work required to plan, design, build, test, integrate, document, and deliver the TutorLink MVP. It is based on the TutorLink Project Technical Documentation, Version 1.0.

### Project overview

TutorLink is a digital platform that connects parents or guardians in Jimma city with local tutors who provide in-person tutoring at students' homes. Parents and tutors use a React Native mobile application built with Expo. Administrators use a separate React-based web dashboard. Both applications communicate with a shared Node.js and Express.js REST API.

The platform organizes tutor discovery, tutor profile approval and credential-document review, tutoring requests and arrangements, feedback, notifications, and administrative moderation. The MVP is intended to provide a practical and trusted way for families to discover and arrange tutoring services in Jimma city.

### Product scope

**In scope**

- Parent/guardian and tutor registration, login, account management, and role-based access.
- React Native mobile application built with Expo for parents and tutors.
- Separate React web dashboard for administrators.
- Tutor profile creation, editing, supporting-document submission, profile approval, and credential verification.
- Logged-in parent search, filtering, sorting, and comparison of approved tutor profiles.
- Tutoring request submission, tutor responses, arrangement status management, cancellation, and completion confirmation.
- Controlled contact-detail and service-address access based on arrangement status.
- Parent ratings and optional written reviews after completed arrangements.
- In-app notifications for important tutoring-related events.
- User reporting, administrative moderation, account management, and basic platform statistics.
- Private supporting-document storage, audit logging, scheduled processes, testing, and deployment.

**Out of scope**

- Separate platform-specific Android and iOS applications developed outside the React Native/Expo application.
- Real-time in-app chat, SMS, email, and push notifications.
- SMS OTP phone verification and automated SMS/email password recovery.
- Online payment processing, platform commissions, and paid subscriptions.
- Calendar-based booking, automatic time-slot management, online tutoring, and video conferencing.
- Independent student accounts or tutoring at locations other than the student's home.
- Afaan Oromo and Amharic interface localization in the MVP.
- Expansion beyond Jimma city.
- Advanced analytics, business intelligence, recommendation systems, automated external credential checks, criminal background checks, and advanced dispute-resolution/payment-protection features.

### Core project principle

> Build a secure and reliable MVP that completes the essential tutor-discovery and tutoring-arrangement journey for parents and tutors in Jimma city, while keeping administrative control and sensitive information protected.

## 2. Status, Priority, and Ownership

### Task status

- `[ ]` Not started
- `[-]` In progress
- `[x]` Completed
- `[!]` Blocked
- `[?]` Needs a decision

### Priority

- **P0 — Critical:** Required for the agreed first usable release.
- **P1 — High:** Important for a complete and reliable release.
- **P2 — Medium:** Valuable, but can follow core functionality.
- **P3 — Low:** Optional improvement or future work.

### Task ownership

Every task should have one accountable owner. Contributors may assist, and shared tasks should explicitly identify everyone involved.

This document defines project-wide implementation tasks. Individual responsibilities and named task owners are maintained separately in `team_assignments.md`.

## 3. Phase 0 — Project Foundation

- [ ] **P0** Create and configure the Git repository for TutorLink.
- [ ] **P0** Add `README.md`, `task.md`, `team_assignments.md`, and `git-workflow.md`.
- [ ] **P0** Add `.gitignore` files appropriate for the mobile application, admin dashboard, and backend.
- [ ] **P0** Create `.env.example` files documenting required configuration without including real secrets.
- [ ] **P0** Initialize the React Native mobile application using Expo.
- [ ] **P0** Initialize the React-based administrator web dashboard.
- [ ] **P0** Initialize the Node.js and Express.js backend.
- [ ] **P0** Establish the backend Modular Monolith structure and its Clean Architecture layers.
- [ ] **P0** Configure the MongoDB Atlas development database and connect through Mongoose.
- [ ] **P0** Create and configure a private Supabase Storage development bucket for supporting documents; keep the production provider decision open.
- [ ] **P1** Create documentation directories for architecture, API, database, security, testing, and deployment.
- [ ] **P1** Configure consistent JavaScript formatting, linting, and development scripts.
- [ ] **P0** Establish naming conventions, error-handling conventions, API conventions, and shared implementation standards.
- [ ] **P1** Configure separate development, testing, and production environment settings.
- [ ] **P1** Verify that each application can be started locally and that the backend can connect to the development database.

### Suggested repository structure

Adapt this example to the agreed repository arrangement. Keep the mobile application, administrator dashboard, and backend as separate applications.

```text
tutorlink/
├── mobile/                 # React Native + Expo: parents and tutors
├── dashboard/              # React: administrators
├── backend/                # Node.js + Express REST API
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   ├── security/
│   ├── testing/
│   └── deployment/
├── scripts/
├── README.md
├── task.md
├── team_assignments.md
└── git-workflow.md
```

Do not create folders that the project does not need. The mobile application and administrator dashboard must communicate with the backend API; neither frontend should connect directly to MongoDB Atlas or private object storage.

## 4. Phase 1 — Research & Product Definition

### Problem and user research

- [ ] **P0** Document the problem TutorLink addresses: fragmented tutor discovery through word of mouth, personal recommendations, Telegram groups, and other informal channels.
- [ ] **P0** Confirm the primary user groups: parents/guardians, tutors, and administrators.
- [ ] **P0** Confirm that students are beneficiaries but do not have independent accounts in the MVP.
- [ ] **P1** Document the needs of parents, including finding tutors by subject, grade, neighborhood, budget, language, schedule, and tutor-gender preference.
- [ ] **P1** Document the needs of tutors, including presenting qualifications, experience, subjects, grade levels, languages, service areas, self-managed availability information, and rates. Availability is profile information only; live calendar synchronization, real-time slot management, and platform booking are out of scope for the MVP.
- [ ] **P1** Document the administrative needs for profile approval, credential-document review, user management, reporting, and moderation.
- [ ] **P1** Confirm that the initial service area is neighborhoods within Jimma city.
- [ ] **P1** Record the limitations of existing informal tutor-discovery methods and the value TutorLink is expected to provide.

### Requirements

- [ ] **P0** Define functional requirements for registration, authentication, and account management.
- [ ] **P0** Define functional requirements for tutor profiles and supporting-document submission.
- [ ] **P0** Define the separate profile-approval and credential-verification processes.
- [ ] **P0** Define tutor search, filtering, sorting, and relevance-based ranking requirements.
- [ ] **P0** Define tutoring request and arrangement workflows, including every permitted status transition.
- [ ] **P0** Define contact-detail and service-address access rules for each arrangement status.
- [ ] **P0** Define review, notification, reporting, moderation, and administration requirements.
- [ ] **P0** Define the React Native mobile application and separate React administrator dashboard as the two client applications.
- [ ] **P0** Define the Node.js/Express REST API as the shared backend interface.
- [ ] **P0** Define non-functional requirements for security, privacy, usability, reliability, maintainability, scalability, compatibility, and localization readiness.
- [ ] **P0** Define the MVP constraints: Jimma city, English interface, in-person tutoring at the student's home, and no platform-managed payments.
- [ ] **P1** Define measurable MVP success criteria using registration, approved tutor, search, request, accepted arrangement, completed arrangement, and review activity.
- [ ] **P1** Record unresolved questions and decisions before dependent implementation begins.

### Research questions

- [x] Tutor categories, supporting-document types, and category-to-document mapping are defined in the shared storage contract.
- [x] The per-file upload maximum is set to 10 MiB in the shared storage contract.
- [ ] Are the required fields and material-change rules for tutor profiles agreed?
- [ ] Are profile approval and credential verification implemented as separate states and operations?
- [ ] Are all request and arrangement status transitions defined and enforceable?
- [ ] Are the rules for access to phone numbers and the exact service address defined for every status?
- [x] Document retention, deletion, and hold rules are defined in the implementation technical reference and shared storage contract.
- [ ] Are the administrative review and child-safety report escalation processes understood?
- [ ] Are the API contracts agreed before the mobile application and admin dashboard depend on them?
- [ ] Are the limitations of the selected free development and demonstration hosting plans understood?

## 5. Phase 2 — Product Planning & UX

### User journey

The main TutorLink journey is:

```text
Parent registers or logs in
        ↓
Parent searches and filters approved tutors
        ↓
Parent views a tutor profile
        ↓
Parent submits a tutoring request
        ↓
Tutor accepts or declines the request
        ↓
If accepted, parent and tutor coordinate contact details,
the exact service address, schedule, and fees
        ↓
The tutoring arrangement takes place outside the platform
        ↓
One party marks the arrangement as completed
        ↓
The other party confirms or rejects completion
        ↓
If there is no response, the arrangement is automatically completed after seven full days
        ↓
Once the status is Completed, the parent can submit a review
```

The tutor journey includes registration, profile creation, supporting-document submission, profile and credential review, receiving requests, responding to requests, and managing accepted arrangements.

The administrator journey includes secure login to the web dashboard, reviewing tutor profiles and documents, managing users, handling reports and reviews, and viewing platform statistics.

### Product and UX tasks

- [ ] **P0** Define the parent mobile user flows from registration through tutor discovery, request submission, arrangement management, and review.
- [ ] **P0** Define the tutor mobile user flows from registration through profile submission, document submission, request response, and arrangement management.
- [ ] **P0** Define the administrator web-dashboard flows for login, overview, user management, tutor review, document review, reports, moderation, and statistics.
- [ ] **P0** Identify the required mobile screens for parent and tutor roles.
- [ ] **P0** Identify the required web pages and administrative interfaces.
- [ ] **P0** Define navigation and information hierarchy separately for the mobile application and admin dashboard.
- [ ] **P0** Design clear profile-approval and credential-verification indicators.
- [ ] **P0** Design request-status and completion-confirmation interfaces.
- [ ] **P0** Design clear explanations of when contact details and the service address are available.
- [ ] **P1** Create wireframes or prototypes for the main parent, tutor, and administrator flows.
- [ ] **P1** Define loading, empty, validation-error, general-error, and success states.
- [ ] **P1** Design forms with clear validation messages and guidance.
- [ ] **P1** Review mobile layouts for smartphone usability and dashboard layouts for supported browser sizes.
- [ ] **P1** Review the proposed user experience with the team before implementation.

## 6. Phase 3 — Architecture & Technical Design

- [ ] **P0** Adopt the documented architecture: React Native/Expo mobile application, React admin web dashboard, and shared Node.js/Express backend.
- [ ] **P0** Use a Modular Monolith for the backend rather than dividing the MVP into microservices.
- [ ] **P0** Apply Clean Architecture to the backend with Presentation, Application, Domain, and Infrastructure layers.
- [ ] **P0** Use feature-based organization for the mobile application and administrator dashboard.
- [ ] **P0** Define the boundaries and responsibilities of the authentication, parent, tutor, verification, search, request, review, notification, and administration modules.
- [ ] **P0** Define how both frontend applications communicate with the shared REST API over HTTPS in production.
- [ ] **P0** Define how the backend accesses MongoDB Atlas through Mongoose.
- [ ] **P0** Define how the backend accesses Supabase Storage for development through a provider-independent storage abstraction; keep production provider approval open.
- [ ] **P0** Ensure frontend applications never connect directly to MongoDB Atlas or private object storage.
- [ ] **P0** Define authentication and role-based authorization boundaries for Parent/Guardian, Tutor, and Administrator.
- [x] **P0** Define private-file access as backend-authorized streaming; do not expose signed URLs or storage keys.
- [ ] **P0** Define the cross-origin policy so the backend accepts browser requests only from the configured administrator-dashboard origin.
- [ ] **P1** Define scheduled-process architecture for automatic completion, service-address clearing, and document deletion.
- [ ] **P1** Document security and privacy boundaries for phone numbers, service addresses, supporting documents, and audit records.
- [ ] **P1** Record important technical decisions and their reasons.

### Architecture record

```text
Project architecture:
A React Native mobile application built with Expo for parents and tutors,
a separate React web dashboard for administrators, and a shared
Node.js/Express Modular Monolith REST API.

Applications / services:
- Mobile application: React Native + Expo
- Administrator dashboard: React
- Backend: Node.js + Express.js
- Database: MongoDB Atlas, accessed through Mongoose
- Private file storage: Supabase Storage for development; production provider approval remains open
- Scheduled execution: Cloudflare Workers with Cron Triggers

Main components:
- Authentication and User Management
- Parent/Guardian Management
- Tutor Management
- Tutor Profile and Verification
- Tutor Search and Filtering
- Tutoring Requests and Arrangements
- Reviews and Ratings
- Notifications
- Administration and Moderation

Communication:
Both frontend applications call the shared REST API.
The backend accesses MongoDB Atlas and private object storage through its storage abstraction.
Production API communication uses HTTPS.

Data storage:
MongoDB Atlas stores application records and file metadata.
Supabase Storage stores supporting-document files in a private development bucket.
Uploaded files must not be stored on the Render local filesystem.

External integrations:
Supabase Storage for private file storage during development; production provider approval remains open.
Cloudflare Workers/Cron Triggers for scheduled backend operations.

Important constraints:
The MVP is limited to Jimma city. The mobile application serves
parents and tutors; the web dashboard serves administrators.
Frontend applications must not access the database or private storage directly.
```

## 7. Phase 4 — Data Model & Shared Contracts

- [ ] **P0** Identify and document the main data entities: users, parent information, tutor profiles, supporting documents, tutoring requests/arrangements, reviews, notifications, reports, and audit records.
- [ ] **P0** Define entity relationships, ownership, required fields, optional fields, and references.
- [ ] **P0** Define account roles and account-status values.
- [ ] **P0** Define tutor profile approval states: Draft, Submitted, Approved, Rejected, ChangesRequested, and Suspended.
- [ ] **P0** Define credential statuses: None, Pending, Verified, Rejected, and ChangesRequested.
- [ ] **P0** Keep profile approval status separate from credential-verification status.
- [ ] **P0** Define tutoring request/arrangement statuses: Pending, Accepted, Completion Pending, Declined, Withdrawn, Cancelled, and Completed.
- [ ] **P0** Define the fields required to record who cancelled an arrangement and the cancellation reason.
- [ ] **P0** Define `completionPendingAt` and the timestamps required for the seven-day automatic-completion rule. Define tutor availability as profile-entered information (for example, preferred days and general time ranges), not live calendar slots or a booking system.
- [ ] **P0** Define the service-address field and its permitted access and deletion lifecycle.
- [ ] **P0** Define supporting-document metadata in MongoDB, including the storage reference, document type, review status, and retention information required by the design.
- [ ] **P0** Define review ownership and the rule allowing one review per completed request.
- [ ] **P0** Define notification ownership and read status.
- [ ] **P0** Define report target, report reason, explanation, and moderation status.
- [ ] **P0** Define audit-record fields without storing prohibited sensitive values.
- [ ] **P0** Define shared API request and response structures for the mobile application and dashboard.
- [ ] **P1** Define common error response codes, HTTP status codes, pagination, filtering, and sorting conventions.
- [ ] **P1** Define indexes for expected search and lookup operations.
- [ ] **P1** Define seed data for local development and testing where needed.
- [ ] **P1** Document how schema changes are coordinated with deployed application versions.

Example conceptual model:

```text
User
├── id
├── fullName
├── phoneNumber
├── passwordHash
├── role
├── accountStatus
├── createdAt
└── updatedAt

TutorProfile
├── userId
├── profileInformation
├── educationAndQualification
├── subjects
├── gradeLevels
├── languages
├── serviceAreas
├── availability
├── rates
├── approvalStatus
└── credentialStatus

TutoringRequest / Arrangement
├── parentId
├── tutorId
├── learnerGrade
├── subjects
├── academicNeeds
├── neighborhood
├── preferredSchedule
├── serviceAddress
├── status
├── cancelledBy
├── cancellationReason
├── completionPendingAt
└── timestamps

Other records:
SupportingDocument, Review, Notification, Report, and AuditLog
```

This is a conceptual checklist, not a replacement for the complete database design in the project documentation.

## 8. Phase 5 — Core Business Logic

- [ ] **P0** Implement registration rules for Parent/Guardian and Tutor accounts.
- [ ] **P0** Enforce one account role per user account.
- [ ] **P0** Implement secure login, password changes, and account-status restrictions.
- [ ] **P0** Implement administrator-assisted password recovery and reset according to the documented identity-verification process.
- [ ] **P0** Implement tutor profile creation, editing, submission, and review-state rules.
- [ ] **P0** Make minor profile changes visible immediately and require review for material changes.
- [ ] **P0** Reset credential status to Pending when tutor category, qualifications, institution information, or supporting documents materially change.
- [ ] **P0** Implement separate profile approval and credential-verification decisions.
- [ ] **P0** Ensure only Approved tutor profiles appear in logged-in tutor search.
- [ ] **P0** Display credential verification clearly; profile approval must not automatically mean credentials are verified.
- [ ] **P0** Implement tutor search filters for subject, grade level, neighborhood/service area, budget, tutor gender preference, language, and tutor-provided availability information. Do not implement live calendar availability, real-time slot management, or booking.
- [ ] **P0** Implement default relevance ranking prioritizing subject/grade match, neighborhood/service-area match, language and other preferences, then ratings and completed engagements.
- [ ] **P1** Implement optional sorting by highest rating, lowest price, highest price, and most experience.
- [ ] **P0** Implement tutoring request submission with the required learner, subject, academic-need, neighborhood, schedule, and optional preference information.
- [ ] **P0** Implement tutor acceptance and decline of Pending requests.
- [ ] **P0** Implement parent withdrawal of Pending requests.
- [ ] **P0** Implement cancellation of Accepted arrangements by either party and record which party cancelled.
- [ ] **P0** Automatically cancel a Pending request when its tutor is suspended, using the documented system cancellation reason.
- [ ] **P0** Support administrative cancellation review for an Accepted arrangement when the tutor is suspended, according to the documented rules.
- [ ] **P0** Implement the Completion Pending process when one party marks an arrangement completed.
- [ ] **P0** Allow the other party to confirm completion or reject it; rejection returns the arrangement to Accepted.
- [ ] **P0** Automatically complete an arrangement only after seven full days from its current `completionPendingAt` timestamp if the other party has not responded.
- [ ] **P0** Reset `completionPendingAt` whenever an arrangement re-enters Completion Pending.
- [ ] **P0** Implement status-based access to the other party's phone number and the exact service address.
- [ ] **P0** Permit the parent to add the optional exact service address only after acceptance.
- [ ] **P0** Hide the service address and revoke contact-detail access when the arrangement reaches a final status.
- [ ] **P0** Allow one parent review per arrangement once its status is `Completed`, whether completion was confirmed by the other party or applied automatically after the seven-day no-response period. Include a 1–5 star rating and optional written feedback.
- [ ] **P0** Implement in-app notification creation for the documented request, response, parent-withdrawal, cancellation, completion, and review events.
- [ ] **P0** Implement user reports and administrative moderation actions.
- [ ] **P1** Implement audit events for sensitive operations and administrative decisions.
- [ ] **P1** Document business-rule edge cases and ensure operations that may be retried are safe and idempotent.

For each major operation, define:

```text
Operation:
Purpose:
Input:
Validation:
Processing:
Output:
Possible errors:
Acceptance criteria:
```

## 9. Phase 6 — Backend / Core Services

Adapt this phase to the documented Node.js/Express Modular Monolith and Clean Architecture design.

- [ ] **P0** Initialize the Express application and configure the server.
- [ ] **P0** Configure environment variables and keep credentials outside source code.
- [ ] **P0** Configure the MongoDB Atlas connection through Mongoose.
- [ ] **P0** Implement the Presentation Layer: routes, controllers, request-validation middleware, authentication middleware, and authorization middleware.
- [ ] **P0** Implement the Application Layer: use cases, application services, and repository/service interfaces.
- [ ] **P0** Implement the Domain Layer: domain entities, business rules, and domain-level validation.
- [ ] **P0** Implement the Infrastructure Layer: Mongoose repository implementations, the Supabase Storage development adapter, and technical configuration.
- [ ] **P0** Implement manual dependency injection during application initialization.
- [ ] **P0** Implement authentication and user-management endpoints.
- [ ] **P0** Implement parent and tutor account/profile operations.
- [ ] **P0** Implement tutor profile submission and material-change review operations.
- [ ] **P0** Implement supporting-document upload, metadata storage, authorized document access, and deletion operations.
- [ ] **P0** Implement tutor search, filtering, sorting, ranking, and profile-detail endpoints.
- [ ] **P0** Implement tutoring request and arrangement endpoints.
- [ ] **P0** Implement review and rating endpoints.
- [ ] **P0** Implement in-app notification endpoints and notification creation.
- [ ] **P0** Implement report submission and administrative report handling.
- [ ] **P0** Implement administrator endpoints for user management, tutor review, credential verification, document review, review moderation, account status, warnings, password reset, suspension-related request review, and statistics.
- [ ] **P0** Add backend validation for all user input; client-side validation is for usability and is not a security boundary.
- [ ] **P0** Add centralized error-handling middleware and consistent error responses.
- [ ] **P0** Enforce authorization on every protected endpoint, including role, ownership, and resource-status checks.
- [ ] **P1** Add pagination, filtering, sorting, API versioning, and API documentation using OpenAPI/Swagger.
- [ ] **P1** Add rate limiting to sensitive or abuse-prone endpoints.
- [ ] **P1** Add structured diagnostic logging without logging passwords, tokens, phone numbers, service addresses, identity numbers, document content, or private review/report text.
- [ ] **P1** Add a health-check endpoint.
- [ ] **P1** Document backend setup, environment variables, API behavior, and service usage.

### API planning template

The following endpoint groups are required by the project documentation. Final request/response schemas and any route-prefix conventions must follow the agreed API contract.

| Method | Endpoint / resource | Purpose | Status |
|---|---|---|---|
| POST | `/auth/register` | Register a parent or tutor | [ ] |
| POST | `/auth/login` | Authenticate a user | [ ] |
| GET/PATCH | `/users/me` | Retrieve or update the current account | [ ] |
| PATCH | `/users/me/password` | Change the current password | [ ] |
| POST | `/tutors/profile` | Create or submit a tutor profile | [ ] |
| PATCH | `/tutors/profile` | Update tutor profile information | [ ] |
| POST | `/tutors/documents` | Submit a supporting document | [ ] |
| GET | `/tutors` | Search and filter approved tutors | [ ] |
| GET | `/tutors/:id` | Retrieve an approved tutor profile | [ ] |
| POST | `/requests` | Submit a tutoring request | [ ] |
| GET | `/requests` | Retrieve requests available to the caller | [ ] |
| GET/PATCH | `/requests/:id` | Retrieve or update an authorized request | [ ] |
| PATCH | `/requests/:id/accept` | Accept a pending request | [ ] |
| PATCH | `/requests/:id/decline` | Decline a pending request | [ ] |
| PATCH | `/requests/:id/withdraw` | Withdraw a pending request | [ ] |
| PATCH | `/requests/:id/cancel` | Cancel an accepted arrangement | [ ] |
| PATCH | `/requests/:id/complete` | Mark an arrangement as completed | [ ] |
| PATCH | `/requests/:id/complete/confirm` | Confirm completion | [ ] |
| PATCH | `/requests/:id/complete/reject` | Reject completion | [ ] |
| POST | `/reviews` | Submit a review for an eligible completed request | [ ] |
| GET | `/tutors/:id/reviews` | Retrieve visible reviews for a tutor | [ ] |
| POST | `/reports` | Report a user or review | [ ] |
| GET/PATCH | `/notifications` | Retrieve and manage own notifications | [ ] |
| GET | `/admin/users` | List users for administration | [ ] |
| GET | `/admin/tutors/pending` | List tutor profiles awaiting review | [ ] |
| PATCH | `/admin/tutors/:id/approval` | Approve, reject, or request profile corrections | [ ] |
| PATCH | `/admin/tutors/:id/verification` | Update credential-verification status | [ ] |
| PATCH | `/admin/tutors/:id/revision` | Handle material profile revisions | [ ] |
| GET | `/admin/tutors/:id/documents` | Access documents after authorization | [ ] |
| GET/PATCH | `/admin/reports` | Review and handle reports | [ ] |
| PATCH | `/admin/reviews/:id` | Moderate a reported review | [ ] |
| PATCH | `/admin/users/:id/status` | Suspend, deactivate, or update account status | [ ] |
| PATCH | `/admin/requests/:id/suspension-review` | Review an accepted request affected by tutor suspension | [ ] |
| POST | `/admin/users/:id/warnings` | Issue an account warning | [ ] |
| POST | `/admin/users/:id/password-reset` | Perform an administrator-assisted password reset | [ ] |
| GET | `/admin/statistics` | Retrieve aggregate platform statistics | [ ] |

## 10. Phase 7 — Frontend / Client Application

The project has two separate frontend applications. The mobile application serves parents and tutors; the React web dashboard serves administrators.

- [ ] **P0** Initialize the React Native mobile application with Expo.
- [ ] **P0** Initialize the separate React administrator web dashboard.
- [ ] **P0** Configure mobile navigation for parent and tutor experiences.
- [ ] **P0** Configure dashboard routing and administrator navigation.
- [ ] **P0** Establish reusable components and feature-based organization in both applications.
- [ ] **P0** Implement mobile registration, login, and account screens for parents and tutors.
- [ ] **P0** Implement tutor profile creation, editing, submission, and review-status screens.
- [ ] **P0** Implement supporting-document submission and document-status feedback in the mobile application.
- [ ] **P0** Implement parent tutor discovery, search filters, sorting, tutor cards, and tutor profile details.
- [ ] **P0** Implement the parent tutoring-request form and request-status screens.
- [ ] **P0** Implement tutor request inbox, request details, accept/decline actions, and arrangement-status screens.
- [ ] **P0** Implement parent and tutor cancellation and completion-confirmation interfaces.
- [ ] **P0** Implement the permitted contact-detail and service-address interfaces, showing them only when allowed by the backend.
- [ ] **P0** Implement parent rating and review submission after eligible completion.
- [ ] **P0** Implement in-app notification list and read-state interfaces.
- [ ] **P0** Implement mobile reporting interfaces.
- [ ] **P0** Implement administrator login and protected dashboard access.
- [ ] **P0** Implement dashboard overview and basic statistics.
- [ ] **P0** Implement dashboard user-management interfaces.
- [ ] **P0** Implement tutor profile approval, rejection, and correction-request interfaces.
- [ ] **P0** Implement supporting-document review and credential-verification interfaces.
- [ ] **P0** Implement report review and handling interfaces.
- [ ] **P0** Implement reported-review moderation interfaces.
- [ ] **P0** Implement account warning, suspension, deactivation, and related administrative interfaces.
- [ ] **P0** Connect both frontend applications to the shared REST API through API-service modules.
- [ ] **P0** Implement loading, empty, validation-error, general-error, and success states.
- [ ] **P1** Review mobile usability and dashboard responsive behavior.
- [ ] **P1** Ensure the interface clearly distinguishes profile approval from credential verification.
- [ ] **P1** Ensure the interface explains that credential-document review is not a background check or guarantee of safety.
- [ ] **P1** Ensure no frontend exposes private data that the current user is not authorized to access.
- [ ] **P1** Review consistency, accessibility, and user feedback across both applications.

### Screen / interface checklist

**Mobile application — Parent/Guardian**

- [ ] Registration and login.
- [ ] Parent account/profile.
- [ ] Tutor search and filters.
- [ ] Tutor search results and tutor profile details.
- [ ] Tutoring request form.
- [ ] Submitted request list and request details.
- [ ] Accepted arrangement and permitted contact/address details.
- [ ] Cancellation and completion confirmation.
- [ ] Reviews and ratings.
- [ ] In-app notifications.
- [ ] Reporting and help/information content.

**Mobile application — Tutor**

- [ ] Registration and login.
- [ ] Tutor profile creation and editing.
- [ ] Supporting-document submission.
- [ ] Profile approval and credential status.
- [ ] Incoming tutoring requests and request details.
- [ ] Accept and decline actions.
- [ ] Accepted arrangements and permitted contact/address details.
- [ ] Cancellation and completion confirmation.
- [ ] In-app notifications.
- [ ] Reporting and account management.

**Administrator web dashboard**

- [ ] Administrator login.
- [ ] Dashboard overview and statistics.
- [ ] User list and user details.
- [ ] Pending tutor profiles.
- [ ] Profile approval, rejection, and correction requests.
- [ ] Supporting-document review.
- [ ] Credential-verification decisions.
- [ ] Reports list and report handling.
- [ ] Reported-review moderation.
- [ ] User warnings and account-status management.
- [ ] Suspension-related arrangement review.

## 11. Phase 8 — Integrations & Real-Time Features

Use this phase for the external services and scheduled operations included in the MVP. Real-time chat and external message delivery are not part of the MVP.

- [x] **P0** Document Supabase Storage development integration requirements; production provider approval remains open.
- [ ] **P0** Implement a provider-independent backend storage interface.
- [ ] **P0** Configure private Supabase Storage for tutor supporting documents in development.
- [ ] **P0** Store file metadata and storage references in MongoDB.
- [ ] **P0** Ensure uploaded files are not stored on the Render local filesystem.
- [ ] **P0** Authorize every document read through the backend and stream the file without exposing a signed URL or storage key.
- [ ] **P0** Ensure the Supabase Storage development bucket is private and not publicly accessible.
- [ ] **P0** Implement in-app notifications through the backend notification module.
- [ ] **P0** Define notification events for new requests, acceptance/decline, parent withdrawal of pending requests, cancellation, completion confirmation, rejected completion, automatic completion, and review availability.
- [ ] **P1** Configure Cloudflare Workers and Cron Triggers for the scheduled automatic-completion process.
- [ ] **P1** Configure the Worker to call a protected backend endpoint using a replaceable secret credential.
- [ ] **P1** Configure the scheduled process to run initially every 15 minutes, without treating the schedule as a service keep-alive mechanism.
- [ ] **P1** Ensure automatic completion only occurs after seven full days from `completionPendingAt`.
- [ ] **P1** Make the scheduled process idempotent so retries and duplicate invocations cannot complete a request twice or duplicate notifications/audit entries.
- [ ] **P1** Handle backend cold starts, timeouts, retries with backoff, missed runs, and delayed runs.
- [ ] **P1** Implement the scheduled service-address clearing process for requests that have been Completed or Cancelled for 30 days, subject to applicable holds.
- [ ] **P1** Implement scheduled supporting-document deletion according to the documented retention rules and hold conditions.
- [ ] **P1** Test all scheduled processes for repeated invocation, idempotency, missed runs, and late runs.
- [ ] **P1** Document fallback behavior and operational limitations of the selected providers.

For real-time or event-driven systems:

- [ ] Do not add real-time chat, SMS, email, or push notification delivery to the MVP.
- [ ] Keep notification delivery in-app as defined by the project scope.
- [ ] Record future real-time messaging and external notification delivery as future enhancements, not MVP dependencies.

## 12. Phase 9 — Authentication, Security & Privacy

- [ ] **P0** Identify sensitive data and protected operations, including passwords, phone numbers, service addresses, supporting documents, and administrator functions.
- [ ] **P0** Implement phone-number and password registration/login as specified.
- [ ] **P0** Store passwords using a secure password-hashing mechanism; never store plaintext passwords.
- [ ] **P0** Implement authentication and role-based authorization for Parent/Guardian, Tutor, and Administrator.
- [ ] **P0** Protect administrator operations so non-administrator roles are refused.
- [ ] **P0** Enforce resource ownership and arrangement-status checks in addition to role checks.
- [ ] **P0** Implement secure session/token handling, refresh-token revocation where required, and mandatory password change after administrator-assisted reset.
- [ ] **P0** Implement administrator-assisted password recovery with identity verification, a temporary reset credential/process, expiry, and audit logging as defined in the security documentation.
- [ ] **P0** Validate all incoming data on the backend.
- [ ] **P0** Protect secrets and credentials through environment configuration.
- [ ] **P0** Use HTTPS for production communication.
- [ ] **P0** Configure CORS to accept browser requests only from the configured dashboard origin.
- [ ] **P0** Protect supporting documents using private storage and backend authorization.
- [ ] **P0** Enforce the documented contact-detail access matrix for every tutoring-request status.
- [ ] **P0** Allow the exact service address only to the parent and accepted tutor while the arrangement is Accepted or Completion Pending.
- [ ] **P0** Revoke contact-detail access when the arrangement reaches Declined, Withdrawn, Cancelled, or Completed.
- [ ] **P0** Implement document-retention rules, deletion, and holds as specified in the security documentation.
- [ ] **P0** Implement safety-report escalation rules, including priority handling of reports raising concerns about a child.
- [ ] **P0** Ensure the user interface communicates parental responsibilities and that students do not have independent accounts in the MVP.
- [ ] **P0** Clearly communicate that credential verification is document review only, not a background check or guarantee of identity, conduct, or safety.
- [ ] **P1** Implement append-only audit logging for security-sensitive and administrative actions.
- [ ] **P1** Record sensitive-data access without recording the sensitive value itself.
- [ ] **P1** Ensure logs never contain passwords, tokens, password hashes, service addresses, phone numbers, identity numbers, document content/file names, or review/report text.
- [ ] **P1** Ensure audit records are written before sensitive data is returned; refuse the read if the required audit record cannot be written.
- [ ] **P1** Restrict audit-log database permissions so the application can insert/read records but cannot update/delete them; use a separate maintenance role for expiry.
- [ ] **P1** Review common application-security risks, dependency risks, configuration risks, and rate limiting.
- [ ] **P1** Test authorization failures for wrong role, non-owner, and wrong resource status.

## 13. Phase 10 — Testing

### Unit testing

- [ ] Test registration and login validation.
- [ ] Test password hashing and password-change rules.
- [ ] Test role and account-status rules.
- [ ] Test tutor profile validation and material-change behavior.
- [ ] Test profile approval and credential-verification state transitions independently.
- [ ] Test tutor search filters, sorting, and relevance ranking.
- [ ] Test tutoring request and arrangement status transitions.
- [ ] Test cancellation rules and cancellation attribution.
- [ ] Test completion confirmation, rejection, and seven-day automatic completion eligibility.
- [ ] Test contact-detail and service-address access rules.
- [ ] Test review eligibility and the one-review-per-request rule.
- [ ] Test notification creation and ownership.
- [ ] Test report and moderation rules.
- [ ] Test document-retention and deletion rules.
- [ ] Test audit-record creation and prohibited-field exclusion.

### Integration testing

- [ ] Test Express routes, controllers, application services, repositories, and MongoDB operations together.
- [ ] Test Mongoose persistence and data relationships.
- [ ] Test mobile and dashboard API contracts against the backend.
- [ ] Test Supabase Storage development upload, authorized access, and deletion.
- [ ] Test administrator document access and denied access.
- [ ] Test in-app notification creation and retrieval.
- [ ] Test scheduled Worker-to-backend communication.
- [ ] Test automatic completion, service-address clearing, and document deletion.
- [ ] Test that retries and repeated scheduled invocations are idempotent.

### End-to-end testing

- [ ] Test parent registration and login.
- [ ] Test tutor registration, profile submission, and supporting-document submission.
- [ ] Test administrator profile review and approval.
- [ ] Test credential verification separately from profile approval.
- [ ] Test parent search, filtering, sorting, and tutor-profile viewing.
- [ ] Test request submission and tutor acceptance/decline.
- [ ] Test parent withdrawal of a pending request.
- [ ] Test cancellation of an accepted arrangement by either party.
- [ ] Test completion confirmation and completion rejection.
- [ ] Test automatic completion after the full seven-day waiting period.
- [ ] Test contact-detail and service-address access before and after final statuses.
- [ ] Test review submission after eligible completion.
- [ ] Test in-app notifications for the documented events.
- [ ] Test reporting, administrative handling, moderation, and account actions.
- [ ] Test the complete parent/tutor journey using the mobile application and the administrator journey using the web dashboard.

### Failure testing

- [ ] Invalid or missing registration data.
- [ ] Duplicate account registration.
- [ ] Incorrect login credentials.
- [ ] Suspended or deactivated account attempting protected actions.
- [ ] Wrong role attempting an endpoint.
- [ ] User attempting to access another user's resource.
- [ ] Request action attempted in an invalid status.
- [ ] Invalid or unsupported supporting-document upload.
- [ ] Unauthorized or expired document URL.
- [ ] Unauthorized attempt to access a service address.
- [ ] Database connection failure.
- [ ] Supabase Storage or external service failure.
- [ ] Network interruption or API timeout.
- [ ] Scheduled process timeout, retry, duplicate invocation, or missed run.
- [ ] Duplicate completion or notification attempt.
- [ ] Failure to write a required audit record.
- [ ] Malformed or unexpected API response.

## 14. Phase 11 — Integration & Quality Review

- [ ] **P0** Connect the React Native mobile application to the deployed or local backend API.
- [ ] **P0** Connect the React administrator dashboard to the same backend API.
- [ ] **P0** Verify that both frontends use the agreed API contracts.
- [ ] **P0** Verify that neither frontend accesses MongoDB Atlas or private object storage directly.
- [ ] **P0** Replace temporary mocks where real integrations are required.
- [ ] **P0** Verify authentication and role-based access across both frontend applications.
- [ ] **P0** Verify profile approval and credential verification as separate processes.
- [ ] **P0** Verify the complete tutor-discovery and tutoring-arrangement workflow end to end.
- [ ] **P0** Verify status-based access to phone numbers and service addresses.
- [ ] **P0** Verify private document access, retention, deletion, and audit behavior.
- [ ] **P0** Verify notifications, reporting, moderation, and account-management workflows.
- [ ] **P0** Resolve critical integration failures.
- [ ] **P1** Review mobile usability and administrator-dashboard usability.
- [ ] **P1** Review API performance and database query behavior under the expected initial workload.
- [ ] **P1** Review accessibility, consistency, and error recovery.
- [ ] **P1** Review maintainability, architectural boundaries, and technical debt.
- [ ] **P1** Confirm that the implementation and technical documentation remain consistent.

## 15. Phase 12 — Observability & Maintenance

Where applicable, track:

- [ ] Backend application errors and failed requests.
- [ ] API response latency and health-check status.
- [ ] Database connection and query failures.
- [ ] Supabase Storage development upload, access, and deletion failures.
- [ ] Scheduled-job execution, retry, and failure outcomes.
- [ ] Automatic-completion, service-address-clearing, and document-deletion outcomes.
- [ ] Important authentication, authorization, and administrative security events.
- [ ] Failed notification creation or delivery within the application.
- [ ] Production service availability and resource usage.
- [ ] Backup and recovery status according to the production hosting plan.

Avoid collecting or logging unnecessary sensitive user data. Do not log passwords, tokens, phone numbers, exact service addresses, identity numbers, document content or file names, or review/report text.

## 16. Phase 13 — Deployment & Release

- [ ] **P0** Configure the MongoDB Atlas database for the selected development and demonstration environment.
- [ ] **P0** Configure the private Supabase Storage development bucket and backend credentials; keep production provider approval open.
- [ ] **P0** Configure the backend as a Render Web Service.
- [ ] **P0** Configure the React administrator dashboard for Cloudflare Pages.
- [ ] **P0** Configure the React Native mobile application build using Expo.
- [ ] **P0** Configure production environment variables and secrets outside source code.
- [ ] **P0** Configure the backend's allowed dashboard origin for CORS.
- [ ] **P0** Configure secure backend connections to MongoDB Atlas and Supabase Storage for development.
- [ ] **P0** Verify that uploaded files are stored only in private object storage and not on the ephemeral Render filesystem.
- [ ] **P0** Configure the protected scheduled-process endpoint and Cloudflare Worker secrets.
- [ ] **P0** Deploy the backend and verify its health-check endpoint.
- [ ] **P0** Deploy the administrator dashboard and verify API communication over HTTPS.
- [ ] **P0** Build the mobile application using Expo and verify its API communication over HTTPS.
- [ ] **P0** Run smoke tests against the deployed system.
- [ ] **P0** Verify authentication, role permissions, tutor search, requests, document access, notifications, and administration in the deployed environment.
- [ ] **P1** Configure production backup and recovery according to the selected plan; do not rely on the development MongoDB Atlas M0 cluster for backup/recovery.
- [ ] **P1** Document deployment and rollback steps.
- [ ] **P1** Prepare release notes and record known limitations.
- [ ] **P1** Evaluate production infrastructure separately from the free provider plans selected for development, testing, and academic demonstration.

## 17. Phase 14 — CI/CD

Where applicable:

- [ ] Configure and protect `main` as the production-ready branch.
- [ ] Configure `staging` as the shared integration branch; normal feature, bug-fix, and documentation pull requests must target `staging`.
- [ ] Create task branches from the latest `staging` branch using the agreed naming conventions: `feature/*`, `fix/*`, and `docs/*`.
- [ ] Use `hotfix/*` branches for urgent production fixes; create them from `main`, merge approved fixes into `main`, and synchronize the fix back into `staging`.
- [ ] Require pull-request review and all required automated checks to pass before merging into `staging` or `main`.
- [ ] Run integration and acceptance checks on `staging` before preparing a release.
- [ ] Release through a pull request from `staging` to `main`; merge only after release checks and approval pass.
- [ ] Configure automated workflows for the backend.
- [ ] Configure automated workflows for the mobile application.
- [ ] Configure automated workflows for the administrator dashboard.
- [ ] Install dependencies in automated checks.
- [ ] Run formatting and lint checks.
- [ ] Run unit and integration tests.
- [ ] Build the relevant application or service.
- [ ] Block merges into shared branches when required checks fail.
- [ ] Require review of important changes before merging.
- [ ] Configure deployment automation where appropriate.
- [ ] Keep secrets in the deployment provider's secret/environment configuration, not in repository files.

## 18. Phase 15 — Documentation

- [ ] Update the project overview, goals, scope, assumptions, and constraints.
- [ ] Document the React Native/Expo mobile application setup.
- [ ] Document the React administrator dashboard setup.
- [ ] Document the Node.js/Express backend setup.
- [ ] Document environment variables and secret configuration without publishing secret values.
- [ ] Document the system architecture and module boundaries.
- [ ] Document the database entities, relationships, indexes, and data lifecycle.
- [ ] Document API endpoints, request/response structures, validation, errors, and authorization.
- [ ] Document profile approval and credential-verification workflows.
- [ ] Document tutoring request and arrangement status transitions.
- [ ] Document contact-detail and service-address access rules.
- [ ] Document private file storage, authorization, retention, and deletion.
- [ ] Document audit logging and sensitive-data restrictions.
- [ ] Document scheduled processes and their idempotency requirements.
- [ ] Document testing instructions and critical test scenarios.
- [ ] Document deployment, health checks, backup, recovery, and rollback procedures.
- [ ] Document known limitations and features excluded from the MVP.
- [ ] Document the Git workflow and contribution process.
- [ ] Keep the technical documentation consistent with the actual implementation.

## 19. Phase 16 — Release Readiness

- [ ] Parent and tutor registration and authentication work.
- [ ] Role-based access is enforced for parents, tutors, and administrators.
- [ ] Tutors can create profiles and submit supporting documents.
- [ ] Administrators can review profiles and approve or reject them.
- [ ] Credential verification works separately from profile approval.
- [ ] Only approved tutor profiles appear in logged-in tutor search.
- [ ] Parents can search, filter, sort, and view approved tutor profiles.
- [ ] Parents can submit tutoring requests.
- [ ] Tutors can accept or decline requests.
- [ ] Parents can withdraw pending requests.
- [ ] Either party can cancel an accepted arrangement under the defined rules.
- [ ] Both parties can confirm completion, and the seven-day automatic-completion process works.
- [ ] Contact details and service addresses are accessible only under the documented status and ownership rules.
- [ ] Eligible parents can submit ratings and reviews.
- [ ] Users receive the required in-app notifications.
- [ ] Users can submit reports and administrators can handle reports and moderate reviews.
- [ ] Administrators can manage accounts and view basic platform statistics.
- [ ] Private documents are stored in Supabase Storage for development and accessed only after backend authorization.
- [ ] Sensitive-data audit logging and scheduled data-lifecycle processes work.
- [ ] Critical unit, integration, authorization, scheduled-process, and end-to-end tests pass.
- [ ] No known release-blocking security or integration defects remain.
- [ ] Backend, dashboard, and mobile application builds are deployed or prepared for their intended release.
- [ ] Deployment is verified and rollback procedures are documented.
- [ ] Documentation is up to date.
- [ ] The team has reviewed and approved the MVP release scope.

## 20. MVP / First Release Definition

Define the smallest useful version of TutorLink that completes the core tutor-discovery and tutoring-arrangement process in Jimma city.

**First release must include:**

- [ ] Parent/Guardian and Tutor registration and login using phone number and password.
- [ ] Administrator accounts managed separately and protected by administrator authorization.
- [ ] React Native mobile application built with Expo for parents and tutors.
- [ ] Separate React web dashboard for administrators.
- [ ] Shared Node.js/Express REST API.
- [ ] MongoDB Atlas database with Mongoose.
- [ ] Tutor profile creation, editing, and supporting-document submission.
- [ ] Administrative profile approval and separate credential-document verification.
- [ ] Logged-in tutor search, filtering, sorting, and relevance-based ranking.
- [ ] Tutoring request submission and tutor acceptance/decline.
- [ ] Arrangement cancellation, completion confirmation, and seven-day automatic completion.
- [ ] Controlled contact-detail and exact service-address access.
- [ ] Parent ratings and optional reviews after an arrangement reaches `Completed`, including automatic completion after seven full days without a response.
- [ ] In-app notifications for important events.
- [ ] User reporting, review moderation, account management, and basic statistics.
- [ ] Private supporting-document storage in Supabase Storage for development; production provider approval remains open.
- [ ] Audit logging and required scheduled data-lifecycle processes.
- [ ] Minimum security, authorization, unit, integration, and end-to-end testing.
- [ ] Deployment of the backend and administrator dashboard, and an Expo mobile build.

**Not included in the first release:**

- Real-time in-app chat or messaging.
- SMS, email, or push notifications.
- SMS OTP verification or automated SMS/email password recovery.
- Online payments, commissions, and paid subscriptions.
- Calendar-based booking or automatic time-slot management.
- Online tutoring or video conferencing.
- Independent student accounts.
- Tutoring at locations other than the student's home.
- Afaan Oromo or Amharic interface localization.
- Expansion beyond Jimma city.
- Advanced analytics, recommendation systems, or automated credential checks.
- Criminal background checks or police-clearance verification.
- Separate Android and iOS applications developed outside the React Native/Expo application.

Do not expand the first release without reviewing its impact on time, complexity, and quality.

## 21. Definition of Done

A task is complete only when all applicable conditions are met:

1. Implementation, design, research, or documentation is finished.
2. Acceptance criteria pass.
3. Relevant tests or reviews are completed.
4. Dependencies and limitations are documented.
5. Work is committed and pushed.
6. Related documentation is updated.
7. The work is integrated with dependent components.
8. Security, authorization, and privacy rules relevant to the task are verified.
9. Another teammate can understand or use the result.
10. The task tracker reflects the correct status.

## 22. Daily Team Update

Each contributor updates the team using this format:

```text
Person:
Date:

Yesterday:
- What did I complete?

Today:
- What am I working on?

Blockers:
- What is preventing progress?

Dependencies:
- What do I need from another person?

Evidence:
- Related task, commit, PR, test, or design link.
```

## 23. Priority Rule

Use this as the default implementation order, following the seven development phases in the TutorLink technical documentation:

```text
Project foundation and shared development setup
        ↓
Authentication and user management
        ↓
Tutor profiles and verification
        ↓
Tutor search and filtering
        ↓
Tutoring requests and arrangements
        ↓
Reviews, notifications, and administration
        ↓
Testing, stabilization, and deployment
```

Architecture, data contracts, privacy requirements, and endpoint authorization must be agreed before dependent implementation begins. Work that can safely proceed in parallel should use agreed interfaces and documented assumptions.

## 24. Decision Gates

### Gate 1 — Project definition

- [ ] Problem, target users, and Jimma city service area are understood.
- [ ] Functional and non-functional requirements are documented.
- [ ] MVP scope and out-of-scope features are agreed.
- [ ] Profile, request, completion, and safety rules are clarified.

### Gate 2 — Architecture

- [ ] React Native/Expo mobile application, React admin dashboard, and Node.js/Express backend are initialized.
- [ ] Modular Monolith and backend Clean Architecture boundaries are agreed.
- [ ] MongoDB Atlas, Mongoose, and Supabase Storage development responsibilities are defined; production provider approval remains open.
- [ ] Data model and API contracts are agreed.
- [ ] Authentication, authorization, privacy, and file-access boundaries are clear.

### Gate 3 — Core implementation

- [ ] Authentication and user management work.
- [ ] Tutor profile submission, approval, and credential verification work.
- [ ] Tutor search and filtering work.
- [ ] Request and arrangement operations work.
- [ ] Core mobile and administrator interfaces are connected to the backend.
- [ ] Basic unit and integration tests pass.

### Gate 4 — Integrated product

- [ ] Mobile application and admin dashboard communicate with the shared backend correctly.
- [ ] Private document storage and authorized access work.
- [ ] Contact-detail and service-address restrictions work.
- [ ] Reviews, notifications, reporting, and administration work.
- [ ] Scheduled processes work and are idempotent.
- [ ] Main parent, tutor, and administrator journeys work end to end.
- [ ] Critical authorization and failure tests pass.

### Gate 5 — Release ready

- [ ] Required MVP functionality is implemented.
- [ ] Critical tests pass and release-blocking defects are resolved.
- [ ] Security, privacy, and access rules are reviewed.
- [ ] Backend and dashboard deployment are verified.
- [ ] Expo mobile build is prepared and tested.
- [ ] Documentation, deployment, and rollback instructions are complete.
- [ ] Team sign-off is recorded.

## 25. Final Project Principle

> **Build the smallest reliable TutorLink product that helps parents discover and arrange tutoring with local tutors, while protecting users, maintaining clear administrative control, and keeping the mobile app, admin dashboard, and backend integrated as one coherent system.**
