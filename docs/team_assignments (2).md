# TutorLink — Team Assignments & Delivery Plan

**Project:** TutorLink  
**Version:** 1.0  
**Team size:** 5  
**Project timeline:** To be determined  
**Delivery milestones:** Project foundation, core implementation, integration and testing, TutorLink MVP — Jimma City

---

## 1. Purpose

This document distributes the work defined in `task.md` across the TutorLink project team. It identifies task owners, contributors, dependencies, expected outcomes, and verification criteria.

The team consists of five members: Bilisomsa, Anwar, Hawetu, Robe, and Ayana. Each member has one primary responsibility and one secondary responsibility.

Companion documents:

- `task.md` — master task list and project implementation plan.
- `git-workflow.md` — branching, commits, pull requests, reviews, and collaboration standards.

## 2. Team Members & Responsibilities

| Member | Primary responsibility | Secondary responsibility | Availability |
|---|---|---|---|
| Bilisomsa | Backend development — database, authentication, tutor discovery, and tutoring-arrangement logic | Backend architecture, business-rule analysis, integration, and technical review | To be determined |
| Anwar | Backend development — server infrastructure, user services, document storage, administration, and notifications | Backend architecture, business-rule analysis, integration, deployment, and technical review | To be determined |
| Hawetu | Mobile frontend development — application foundation, authentication, navigation, and tutor-facing interfaces | Administrator dashboard development with Robe | To be determined |
| Robe | Mobile frontend development — parent-facing interfaces and tutoring-request workflows | Administrator dashboard development with Hawetu | To be determined |
| Ayana | Supporting frontend development — reusable components and selected parent-facing interfaces | Frontend testing, usability improvements, and bug fixing | To be determined |

### Responsibility guidelines

- Assign one accountable owner to each task.
- A task owner is responsible for progress and coordination, not isolated from team support.
- Identify shared tasks explicitly.
- Bilisomsa and Anwar share backend architecture, business-rule analysis, database and API contract decisions, and backend integration.
- Hawetu and Robe collaborate on the administrator dashboard, with their individual implementation responsibilities clearly divided.
- Ayana works on defined frontend tasks and supports frontend testing.
- Do not assign the same implementation task to multiple people without defining how they will collaborate.
- Revisit assignments when scope or availability changes.

## 3. Planning & Timeline

| Phase | Suggested focus | Planned dates | Exit condition |
|---|---|---|---|
| Phase 1 | Requirements, research, and project foundation | To be determined | Scope and project setup approved |
| Phase 2 | Architecture, database, UX, and core application foundation | To be determined | Shared contracts and core components established |
| Phase 3 | Authentication, tutor profiles, tutor discovery, and administrative profile management | To be determined | Main user and tutor-profile workflows work |
| Phase 4 | Tutoring requests, arrangements, document management, reviews, notifications, and administration | To be determined | Main TutorLink workflows are implemented |
| Phase 5 | Integration, security, and testing | To be determined | Main workflows work end to end |
| Phase 6 | Deployment, documentation, and release | To be determined | MVP delivery criteria satisfied |

## 4. Bilisomsa — Backend Development

**Primary responsibility:** Backend development, particularly database design, authentication and authorization, tutor discovery, and core tutoring-arrangement logic.  
**Secondary responsibility:** Backend architecture, business-rule analysis, API and database contract decisions, integration, code review, and technical coordination with Anwar.

### Task 1 — Database Design and Mongoose Models

**Priority:** P0  
**Phase / milestone:** Phase 2 — Data Model and Shared Contracts  
**Depends on:** Requirements and architecture agreement  
**Collaborates with:** Anwar

**Objective**

Implement the agreed MongoDB data model using Mongoose.

**Scope**

- Implement the required Mongoose models and schemas.
- Define relationships between users, tutor profiles, supporting documents, tutoring requests, reviews, notifications, and reports.
- Configure required validation rules and indexes.
- Coordinate database structures and conventions with Anwar.

**Acceptance / verification criteria**

- Required models and relationships match the agreed data model.
- Validation and indexes are implemented.
- Database operations work correctly.
- Models are reviewed and agreed upon by both backend developers.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 2 — Authentication and Authorization

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Database models and agreed authentication requirements  
**Collaborates with:** Anwar

**Objective**

Implement secure authentication and role-based authorization for parents, tutors, and administrators.

**Scope**

- Implement registration and login operations.
- Implement password hashing and password verification.
- Implement authentication middleware.
- Implement role-based access control.
- Enforce account-status restrictions.
- Implement protected account operations and relevant authorization checks.

**Acceptance / verification criteria**

- Parents and tutors can register and log in.
- Protected endpoints require valid authentication.
- Role restrictions are enforced.
- Users cannot access another user's protected resources without authorization.
- Suspended or deactivated accounts cannot perform prohibited actions.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 3 — Tutor Profile Management and Approval Logic

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Database models and authentication  
**Collaborates with:** Anwar

**Objective**

Implement tutor profile operations and the business rules governing profile approval.

**Scope**

- Implement tutor profile creation and editing.
- Implement profile validation.
- Implement profile submission for administrative review.
- Implement approval, rejection, and correction-request state transitions.
- Keep profile approval separate from credential verification.
- Enforce the agreed rules for material profile changes and re-review.

**Acceptance / verification criteria**

- Tutors can create and update their profiles.
- Submitted profiles follow the correct review process.
- Administrative approval and rejection operations work.
- Profile approval and credential verification remain separate processes.
- Only approved profiles are eligible for tutor discovery.

**Status:** Completed (B3 implementation)  
**Evidence:** Tutor profile creation, revision review, document-service integration, and backend tests (224 passing) on `feature/b3-be-tutor-profile-management`. B4 discovery must filter on `approvalStatus: Approved` and use `publishedProfile`.

### Task 4 — Tutor Search, Filtering, Sorting, and Ranking

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Database models, authentication, and tutor profile implementation  
**Collaborates with:** Anwar, Hawetu, and Robe

**Objective**

Implement the backend operations that allow logged-in parents to discover suitable tutors.

**Scope**

- Implement tutor search.
- Implement filtering by subject, grade, location, budget, language, availability, and tutor-gender preference where supported by the agreed data model.
- Implement sorting options.
- Implement relevance-based ranking.
- Exclude profiles that are not eligible for discovery.

**Acceptance / verification criteria**

- Search returns only eligible tutor profiles.
- Filters return the expected results.
- Sorting works correctly.
- Ranking follows agreed criteria.
- Search responses follow the API contract used by the mobile application.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 5 — Tutoring Request and Arrangement Lifecycle

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Database models, authentication, and agreed request rules  
**Collaborates with:** Anwar

**Objective**

Implement the core business logic for tutoring requests and arrangements.

**Scope**

- Implement request submission.
- Implement tutor acceptance and decline operations.
- Implement parent withdrawal of pending requests.
- Implement cancellation of accepted arrangements.
- Enforce permitted status transitions.
- Record relevant cancellation information according to the agreed rules.

**Acceptance / verification criteria**

- Requests follow the agreed lifecycle.
- Invalid status transitions are rejected.
- Only authorized parties can perform permitted actions.
- Request and arrangement status is persisted correctly.
- Relevant request lifecycle events, including parent withdrawal of a Pending request, can trigger notifications.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 6 — Completion and Contact-Access Rules

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Tutoring request lifecycle and agreed privacy requirements  
**Collaborates with:** Anwar

**Objective**

Implement completion confirmation and the business rules controlling access to contact details and service addresses.

**Scope**

- Implement parent and tutor completion confirmation.
- Implement completion rejection where applicable.
- Implement eligibility for the seven-day automatic-completion process.
- Enforce contact-detail access according to arrangement status.
- Enforce exact service-address access according to ownership and arrangement status.
- Coordinate scheduled completion and address-clearing behavior with Anwar.

**Acceptance / verification criteria**

- Completion operations follow the agreed rules.
- Automatic-completion eligibility is calculated correctly.
- Unauthorized users cannot access restricted contact details or service addresses.
- Contact and address access changes correctly when arrangement status changes.
- Relevant business-rule and authorization tests pass.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 7 — Reviews and Ratings

**Priority:** P1  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Tutoring request and completion logic  
**Collaborates with:** Anwar, Hawetu, and Robe

**Objective**

Implement the backend review and rating functionality.

**Scope**

- Implement rating submission.
- Implement optional written reviews.
- Enforce review eligibility whenever an arrangement reaches `Completed`, whether completion was confirmed by the other party or applied automatically after seven full days without a response.
- Enforce the one-review-per-request rule.
- Implement review retrieval and relevant moderation support.

**Acceptance / verification criteria**

- The parent can submit one review when the arrangement status is `Completed`, including after mutual confirmation or seven-day automatic completion.
- Reviews are not available while an arrangement is Pending, Accepted, Completion Pending, or Cancelled.
- Duplicate reviews for the same request are prevented.
- Ratings and reviews are stored and retrieved correctly.
- Moderation actions are respected.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 8 — Backend Validation, Error Handling, and Technical Review

**Priority:** P1  
**Phase / milestone:** Phases 6 and 11 — Backend Services and Integration Review  
**Depends on:** Backend modules and agreed backend conventions  
**Collaborates with:** Anwar

**Objective**

Improve the consistency and reliability of the backend and review the overall backend implementation.

**Scope**

- Implement or refine validation for owned backend operations.
- Ensure consistent error responses.
- Review business-rule and authorization edge cases.
- Review Anwar's backend implementation.
- Identify integration defects and coordinate their resolution.
- Contribute to backend unit and integration testing.

**Acceptance / verification criteria**

- Owned endpoints follow consistent validation and error conventions.
- Critical business-rule cases are tested.
- Backend code review findings are addressed.
- Relevant backend tests pass.
- Shared API contracts remain consistent.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

---

## 5. Anwar — Backend Development

**Primary responsibility:** Backend development, particularly server infrastructure, parent and tutor profile services, private document storage, administrative services, and notifications.  
**Secondary responsibility:** Backend architecture, business-rule analysis, API and database contract decisions, integration, deployment, code review, and technical coordination with Bilisomsa.

### Task 1 — Backend Server and Infrastructure Foundation

**Priority:** P0  
**Phase / milestone:** Phase 0 — Project Foundation  
**Depends on:** Project repository and architecture agreement  
**Collaborates with:** Bilisomsa

**Objective**

Establish the backend server and its technical foundation.

**Scope**

- Initialize Node.js and Express.js.
- Establish the Modular Monolith structure and Clean Architecture layers.
- Configure environment variables and development settings.
- Establish middleware, routing, and centralized error handling.
- Establish backend development conventions.
- Configure the MongoDB connection with Mongoose in coordination with Bilisomsa.

**Acceptance / verification criteria**

- Backend starts successfully.
- Agreed architecture and module boundaries are established.
- Database connection works.
- Environment configuration does not expose secrets.
- Server follows agreed coding and error-handling conventions.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 2 — Parent and Tutor Profile API Operations

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Backend foundation, database models, and authentication  
**Collaborates with:** Bilisomsa, Hawetu, and Robe

**Objective**

Implement API operations for parent and tutor account information and profile management.

**Scope**

- Implement parent profile retrieval and updates.
- Implement tutor account and profile information operations assigned to this service.
- Enforce ownership and role restrictions.
- Validate profile data.
- Follow the agreed API contracts.

**Acceptance / verification criteria**

- Authorized users can retrieve and update their permitted profile information.
- Unauthorized profile access is rejected.
- Validation errors are handled consistently.
- Mobile application requests and responses follow the documented API contract.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 3 — Private Document Upload Integration

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Backend foundation and the A3/A4 decisions in `docs/shared-backend-contracts/04-Infrastructure-and-File-Storage-Contract.md`

**Collaborates with:** Bilisomsa

**Objective**

Implement private supporting-document upload integration using Supabase Storage for development. Keep provider-specific behavior behind a storage abstraction; production provider approval remains open.

**Scope**

- Configure backend access to a private Supabase Storage development bucket.
- Implement authorized document-upload operations.
- Validate supported file types and the agreed per-file size limit.
- Store document metadata and references in the database.
- Ensure uploaded files are stored in private object storage rather than the backend's ephemeral filesystem.

**Acceptance / verification criteria**

- Authorized tutors can submit supported documents.
- Invalid file types and files exceeding the agreed size limit are rejected.
- Files are stored privately in Supabase Storage for development.
- Document metadata is stored correctly.
- Supabase service-role credentials are not exposed to either frontend.
- Upload validation enforces the 10 MiB per-file limit and the agreed category-to-document-type mapping in the shared storage contract.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 4 — Secure Document Access, Retention, and Deletion

**Priority:** P0  
**Phase / milestone:** Phases 6, 8, and 9 — Backend, Integrations, and Security  
**Depends on:** Supabase Storage development upload integration and agreed document lifecycle rules

**Collaborates with:** Bilisomsa

**Objective**

Implement controlled access and lifecycle management for supporting documents.

**Scope**

- Implement backend authorization before document access.
- Stream authorized document content through the backend; never expose signed URLs or storage keys.
- Implement document deletion according to retention rules.
- Enforce administrative document-review permissions.
- Coordinate audit requirements for sensitive document access.

**Acceptance / verification criteria**

- Only authorized users can access documents.
- Unauthorized or deleted-document content access is rejected.
- Document deletion follows the agreed retention rules.
- The frontend cannot access the Supabase Storage bucket directly.
- Sensitive document access follows audit requirements.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 5 — Administrative User and Account-Management Services

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Backend foundation, profile operations, and authentication  
**Collaborates with:** Bilisomsa, Hawetu, and Robe

**Objective**

Implement backend services supporting administrative user and account management.

**Scope**

- Implement administrative user listing and retrieval.
- Implement permitted account-status operations.
- Implement account warnings and suspension-related operations according to the agreed rules.
- Enforce administrator authorization.
- Record required administrative actions.

**Acceptance / verification criteria**

- Authorized administrators can perform permitted account-management operations.
- Non-administrators cannot access administrative endpoints.
- Account-status changes follow the agreed rules.
- Security-sensitive actions are recorded as required.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 6 — Administrative Reports, Moderation, and Statistics

**Priority:** P0  
**Phase / milestone:** Phase 6 — Backend / Core Services  
**Depends on:** Administrative user and account-management services  
**Collaborates with:** Bilisomsa, Hawetu, and Robe

**Objective**

Implement backend services for administrative reporting, moderation, and basic platform statistics.

**Scope**

- Implement user-report retrieval and administrative handling operations.
- Implement review moderation operations.
- Implement basic platform statistics.
- Enforce administrative access restrictions.
- Ensure report and moderation actions follow the agreed rules.

**Acceptance / verification criteria**

- Administrators can retrieve and manage reports.
- Review moderation operations work correctly.
- Basic statistics return accurate information.
- Unauthorized users cannot access administrative data.
- Required administrative actions are recorded.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 7 — In-App Notification Services

**Priority:** P1  
**Phase / milestone:** Phase 8 — Integrations and Real-Time Features  
**Depends on:** Backend foundation and agreed notification events  
**Collaborates with:** Bilisomsa, Hawetu, and Robe

**Objective**

Implement backend notification creation and retrieval for important TutorLink events.

**Scope**

- Implement notification creation.
- Implement notification retrieval for the owning user.
- Implement read/unread state management.
- Connect notification creation to relevant request, arrangement, review, and administrative events.
- Enforce notification ownership.

**Acceptance / verification criteria**

- Required events create the correct in-app notifications.
- Users can retrieve only their own notifications.
- Read/unread operations work correctly.
- Duplicate notification creation is handled according to the agreed rules.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

### Task 8 — Scheduled Processes and Backend Deployment

**Priority:** P1  
**Phase / milestone:** Phases 8 and 13 — Integrations and Deployment  
**Depends on:** Backend services, completion rules, and deployment configuration  
**Collaborates with:** Bilisomsa

**Objective**

Configure required scheduled backend operations and prepare the backend for deployment.

**Scope**

- Implement or configure the protected scheduled-process endpoint.
- Coordinate Cloudflare Worker integration for scheduled operations.
- Support seven-day automatic completion.
- Coordinate service-address clearing and document-deletion processes.
- Configure backend deployment as a Render Web Service.
- Verify production environment variables and service health.

**Acceptance / verification criteria**

- Scheduled processes execute according to agreed rules.
- Repeated invocations and retries are handled safely.
- Automatic completion and data-lifecycle operations are tested.
- Backend deployment is accessible and its health-check endpoint works.
- Secrets are configured outside source code.
- Deployment and rollback instructions are documented.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or documentation.

---

## 6. Hawetu — Mobile Frontend Development

**Primary responsibility:** Mobile frontend development, particularly the application foundation, navigation, authentication interfaces, and tutor-facing interfaces.  
**Secondary responsibility:** Administrator dashboard development with Robe.

### Task 1 — Mobile Application Foundation and Navigation

**Priority:** P0  
**Phase / milestone:** Phase 0 — Project Foundation  
**Depends on:** Project repository and agreed UI/UX structure  
**Collaborates with:** Robe and Ayana

**Objective**

Establish the React Native and Expo mobile application foundation.

**Scope**

- Initialize the mobile application using Expo.
- Configure the mobile application structure.
- Implement navigation.
- Establish reusable layout and styling conventions.
- Prepare the application for parent and tutor workflows.

**Acceptance / verification criteria**

- The Expo application starts successfully.
- Navigation works.
- Shared UI conventions are established.
- Parent and tutor screens can be developed within the agreed structure.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or design.

### Task 2 — Mobile Authentication Interfaces

**Priority:** P0  
**Phase / milestone:** Phase 7 — Frontend / Client Application  
**Depends on:** Mobile application foundation and backend authentication API  
**Collaborates with:** Bilisomsa, Anwar, and Robe

**Objective**

Implement mobile registration and login interfaces for parents and tutors.

**Scope**

- Implement registration screens.
- Implement login screens.
- Implement form validation and error display.
- Connect authentication interfaces to the backend.
- Handle authenticated and unauthenticated navigation states.

**Acceptance / verification criteria**

- Parents and tutors can use the registration and login interfaces.
- Form validation works.
- API errors are displayed appropriately.
- Authentication state controls protected navigation.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or design.

### Task 3 — Tutor Profile and Document Submission Interfaces

**Priority:** P0  
**Phase / milestone:** Phase 7 — Frontend / Client Application  
**Depends on:** Mobile application foundation, authentication, and agreed tutor profile APIs  
**Collaborates with:** Bilisomsa and Anwar

**Objective**

Implement the mobile interfaces tutors use to create profiles and submit supporting documents.

**Scope**

- Implement tutor profile creation and editing screens.
- Implement qualification, experience, subject, grade, language, location, availability, and rate inputs.
- Implement supporting-document selection and submission interfaces.
- Display profile-review and credential-verification status.

**Acceptance / verification criteria**

- Tutors can complete and update their profiles.
- Required fields are validated.
- Supporting documents can be submitted through the backend.
- Profile approval and credential-verification statuses are displayed separately.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or design.

### Task 4 — Tutor Discovery and Profile Viewing Interfaces

**Priority:** P0  
**Phase / milestone:** Phase 7 — Frontend / Client Application  
**Depends on:** Authentication, tutor profile implementation, and agreed search API  
**Collaborates with:** Bilisomsa, Anwar, and Robe

**Objective**

Implement the parent-facing tutor discovery and profile-viewing interfaces.

**Scope**

- Implement tutor listing screens.
- Implement search and filtering interfaces.
- Implement sorting controls.
- Implement tutor profile details.
- Display relevant tutor information returned by the backend.

**Acceptance / verification criteria**

- Parents can browse approved tutors.
- Search and filters communicate with the backend correctly.
- Tutor details are displayed accurately.
- Loading, empty, and error states are handled.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or design.

### Task 5 — Administrator Dashboard Development with Robe

**Priority:** P0  
**Phase / milestone:** Phases 2 and 7 — Product Planning and Frontend  
**Depends on:** Dashboard design, project foundation, and agreed administrator API contracts  
**Collaborates with:** Robe, Anwar, and Bilisomsa

**Objective**

Collaboratively develop the separate React administrator dashboard with Robe.

**Scope**

- Work with Robe on the dashboard foundation and shared layout.
- Implement assigned dashboard screens and components.
- Contribute to dashboard authentication and navigation.
- Coordinate dashboard API integration.
- Review and improve dashboard usability.

**Acceptance / verification criteria**

- Dashboard foundation and navigation work.
- Assigned screens use the agreed design.
- Dashboard communicates with the backend API.
- Administrative access restrictions are respected.
- Dashboard components are integrated with Robe's work.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or design.

### Task 6 — Mobile Integration, Testing, and Build Preparation

**Priority:** P1  
**Phase / milestone:** Phases 10, 11, and 13 — Testing, Integration, and Deployment  
**Depends on:** Mobile interfaces and stable backend API contracts  
**Collaborates with:** Robe, Ayana, Bilisomsa, and Anwar

**Objective**

Verify the mobile application and prepare its Expo build.

**Scope**

- Integrate mobile screens with backend endpoints.
- Test parent and tutor workflows.
- Resolve frontend integration defects.
- Review navigation, form behavior, and error handling.
- Prepare and verify the Expo mobile build.

**Acceptance / verification criteria**

- Main parent and tutor workflows work with the backend.
- Critical mobile UI defects are resolved.
- Required API integrations work.
- The Expo build can be prepared and tested.
- Relevant documentation is updated.

**Status:** Not started  
**Evidence:** Task link, PR, commit, tests, or build.

---

## 7. Additional Team Members

Duplicate this section for Person 4, Person 5, and any additional contributors.

### Robe — Mobile Frontend Development

**Primary responsibility:** Mobile frontend development, particularly parent-facing workflows, tutoring requests, and arrangement management.  
**Secondary responsibility:** Administrator dashboard development with Hawetu.

| Task ID | Task | Priority | Phase / due date | Dependencies | Status |
|---|---|---|---|---|---|
| R1 | Parent profile and account interfaces | P0 | Phase 7 | Mobile foundation, authentication, parent profile API | Not started |
| R2 | Tutoring request submission interfaces | P0 | Phase 7 | Tutor discovery and request API | Not started |
| R3 | Request and arrangement management interfaces | P0 | Phase 7 | R2 and request lifecycle API | Not started |
| R4 | Reviews, ratings, and notification interfaces | P1 | Phase 7 | Request completion, review, and notification APIs | Not started |
| R5 | Administrator dashboard foundation, shared layout, authentication, and navigation with Hawetu | P0 | Phases 2 and 7 | Dashboard design and administrator API | Not started |
| R6 | Administrator user/tutor management, profile review, reports, moderation, and overview screens with Hawetu | P0 | Phase 7 | R5 and administrative APIs | Not started |
| R7 | Dashboard API integration, testing, and deployment support | P1 | Phases 10, 11, and 13 | R5, R6, and stable backend APIs | Not started |
| R8 | Mobile frontend integration, testing, and bug fixing | P1 | Phases 10 and 11 | R1–R4 and backend APIs | Not started |

### Ayana — Supporting Frontend Development

**Primary responsibility:** Supporting mobile frontend development through reusable components and selected parent-facing interfaces.  
**Secondary responsibility:** Frontend testing, usability improvements, and bug fixing.

| Task ID | Task | Priority | Phase / due date | Dependencies | Status |
|---|---|---|---|---|---|
| AY1 | Develop reusable mobile UI components and shared form elements | P1 | Phase 7 | Mobile foundation and agreed UI conventions | Not started |
| AY2 | Implement the parent tutoring request form interface | P1 | Phase 7 | Mobile foundation and agreed request form/API contract | Not started |
| AY3 | Implement help and information screens | P2 | Phase 7 | Agreed product information and navigation | Not started |
| AY4 | Perform mobile form and UI testing, report defects, and implement assigned fixes | P1 | Phases 10 and 11 | AY1–AY3 and integrated mobile application | Not started |

For detailed assignments, use the task format in the Person 1 section.

---

## 8. Shared Team Tasks

These tasks require coordination across the team. Identify a coordinator, but keep shared contributors visible.

### Shared Task 1 — Requirements and Scope Agreement

**Participants:** Bilisomsa, Anwar, Hawetu, Robe, and Ayana  
**Coordinator:** All team members for their respective areas  
**Phase:** Phase 1

**Objective**

Agree on the problem, target users, requirements, constraints, and first-release scope.

**Verification**

- Requirements are documented.
- Unresolved questions are recorded.
- The team agrees on what is and is not included.
- The Jimma City MVP scope is understood by all members.

### Shared Task 2 — Backend Architecture and Interface Agreement

**Participants:** Bilisomsa and Anwar  
**Coordinator:** Bilisomsa and Anwar jointly

**Objective**

Agree on backend architecture, component boundaries, data structures, API contracts, business rules, and integration responsibilities.

**Verification**

- Backend architecture and module boundaries are documented.
- Database models and relationships are agreed.
- API contracts are documented.
- Business rules and important state transitions are agreed.
- Dependent contributors agree before parallel implementation begins.

### Shared Task 3 — Backend Integration

**Participants:** Bilisomsa and Anwar  
**Coordinator:** Bilisomsa and Anwar jointly

**Objective**

Connect backend modules and verify that they work together as one backend application.

**Verification**

- Backend modules use the agreed contracts.
- Temporary mocks are replaced where real integrations are required.
- Authentication, profiles, requests, documents, notifications, and administration work together.
- Backend integration defects are resolved.

### Shared Task 4 — Mobile and Administrator Dashboard Integration

**Participants:** Bilisomsa, Anwar, Hawetu, Robe, and Ayana  
**Coordinator:** Hawetu and Robe for frontend integration; Bilisomsa and Anwar for backend integration

**Objective**

Connect the mobile application and administrator dashboard to the shared backend API.

**Verification**

- Mobile application communicates with the backend.
- Administrator dashboard communicates with the backend.
- Both frontends use the agreed API contracts.
- Neither frontend connects directly to MongoDB Atlas or private object storage.
- Main workflows work across the integrated system.

### Shared Task 5 — Quality and Release Review

**Participants:** All team members  
**Coordinator:** All members for their respective components

**Objective**

Review functionality, usability, reliability, security, and release readiness.

**Verification**

- Critical defects are resolved or explicitly accepted.
- Required tests pass.
- Authentication, authorization, and privacy rules are verified.
- Release checklist is complete.

### Shared Task 6 — Documentation and Deployment Review

**Participants:** All team members  
**Coordinator:** Anwar for backend deployment; Hawetu and Robe for frontend deployment; Bilisomsa and Anwar for technical documentation

**Objective**

Prepare the project documentation and verify deployment and release requirements.

**Verification**

- Backend, mobile, and dashboard setup instructions are documented.
- Architecture, database, and API documentation are updated.
- Deployment and rollback instructions are documented.
- Known limitations are recorded.
- The team reviews and approves the MVP release scope.

---

## 9. Ownership Summary

| Area / component | Accountable owner | Contributors / backup | Related task IDs |
|---|---|---|---|
| Requirements and research | All members | All members | Shared Task 1 |
| Architecture | Bilisomsa and Anwar jointly | All members for component interfaces | Shared Task 2 |
| UI / UX design | Hawetu and Robe | Ayana | H1, R1–R6 |
| Mobile frontend — tutor workflows | Hawetu | Robe | H1–H4 |
| Mobile frontend — parent workflows | Robe | Hawetu and Ayana | R1–R4, AY2 |
| Administrator dashboard | Hawetu and Robe jointly | Bilisomsa and Anwar for API integration | H5, R5–R7 |
| Backend / services | Bilisomsa and Anwar | Each other | B1–B8, A1–A8 |
| Database / storage | Bilisomsa for database; Anwar for Supabase Storage development integration | Each other | B1, A3, A4 |
| Integrations | Bilisomsa and Anwar for backend; Hawetu and Robe for frontend | All members | Shared Tasks 3 and 4 |
| Testing / QA | All members | Component owners | H6, R7, R8, AY4, Shared Task 5 |
| Deployment / release | Anwar for backend; Hawetu and Robe for frontend | Bilisomsa and Ayana | A8, H6, R7 |
| Documentation | All members for their components | All members | Shared Task 6 |

---

## 10. Dependency Order

List the actual dependencies between tasks.

```text
Requirements and scope
        ↓
Architecture and shared contracts
        ↓
Database and technical foundation
        ↓
Authentication and user management
        ↓
Tutor profiles and administrative approval
        ↓
Tutor search and filtering
        ↓
Tutoring requests and arrangements
        ↓
Completion, contact access, and reviews
        ↓
Notifications, reports, moderation, and administration
        ↓
Mobile and administrator dashboard integration
        ↓
End-to-end testing and security review
        ↓
Deployment and release
```

Bilisomsa and Anwar can implement their individually assigned backend features in parallel after agreeing on architecture, database structures, API contracts, and business rules.

Hawetu and Robe can develop their assigned mobile interfaces in parallel after agreeing on navigation, shared components, and API contracts. They will collaborate on the administrator dashboard.

Ayana can develop reusable components and assigned interfaces after the mobile application foundation and design conventions are established.

A task should not begin if a required decision, interface, or dependency is still unresolved. If work can proceed safely in parallel, state the assumptions and integration contract.

## 11. Working Rules

1. **Ownership means accountability, not isolation.** Team members can support one another.
2. **Agree on shared contracts before dependent implementation begins.**
3. **Do not silently change shared APIs, schemas, or interfaces.**
4. **Review important changes before merging.**
5. **Integrate continuously.** Do not postpone all integration until the end.
6. **Prioritize a complete working flow over many disconnected features.**
7. **Communicate blockers as soon as they appear.**
8. **Record evidence for completed work:** commits, PRs, tests, designs, or documents.
9. **Keep task status accurate.** Do not mark incomplete work as complete.
10. **Update assignments when scope, dependencies, or availability changes.**

### Git and Collaboration Workflow

1. `main` is the protected, production-ready branch.
2. `staging` is the shared integration branch.
3. Create task branches from the latest `staging` branch. Use `feature/*` for new functionality, `fix/*` for bug fixes, and `docs/*` for documentation changes.
4. Submit pull requests targeting `staging`. Do not push task work directly to protected branches.
5. Have the appropriate teammate review each pull request, and ensure the required checks pass before merging.
6. Integrate continuously and test combined changes on `staging` before releasing them to `main`.
7. For urgent production fixes, create a `hotfix/*` branch from `main`; merge the reviewed fix into `main` and synchronize it back into `staging`.
8. Keep task status and completion evidence current, including the relevant branch, pull request, tests, and implementation progress.

The detailed commands, naming conventions, review procedure, and conflict-resolution steps are defined in `git-workflow.md`.

## 12. Definition of Done

A task is complete only when:

- Implementation, design, research, or documentation is actually finished.
- Acceptance and verification criteria pass.
- Relevant tests or reviews are completed. For code changes, the pull request is reviewed and approved, and required checks pass.
- Dependencies and limitations are documented.
- Work is committed and pushed to its task branch where applicable.
- Code changes are merged into `staging` through an approved pull request; non-code tasks follow their applicable review and integration process.
- Related documentation is updated.
- The work is integrated with dependent components.
- Security, authorization, and privacy rules relevant to the task are verified.
- Another teammate can understand or use the result.
- The task tracker reflects the correct status.

## 13. Team Progress Update

Each person should provide a short update at the agreed frequency.

```text
Person:
Date:

Completed:
- [Work completed]

Next:
- [Next planned work]

Blockers:
- [Current blocker, or None]

Need from:
- [Person / team / decision]

Evidence:
- [Task, commit, PR, test, design, or document link]
```

## 14. Final Team Principle

> **The team should build one coherent product, with clear ownership, shared standards, and continuous collaboration.**

The final project should make it clear:

- What each person is responsible for.
- How individual tasks depend on one another.
- How the components fit together.
- How the team verifies that the product works.
- What has actually been completed.
