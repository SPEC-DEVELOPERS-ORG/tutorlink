# TutorLink — Implementation Technical Reference

> **Source:** TutorLink Project Technical Documentation v2.1 (4 December 2026).
> **Purpose:** A developer-oriented extraction of the technical decisions, requirements, architecture, module behavior, data design, API contracts, security rules, deployment guidance, and implementation roadmap needed to build the TutorLink MVP.
> **Authority:** This file is derived from the source technical documentation. It does not approve unresolved production decisions or replace the original document. Where the source marks an item TBD, pending, proposed, or requiring approval, that status is preserved.

## How to use this file

- Treat the source technical documentation and this extracted reference as the project's technical baseline; check the original document when a detail or diagram is missing.
- Implement only approved MVP requirements. Do not silently add out-of-scope features or turn TBD items into decisions.
- Backend authorization and business rules are authoritative. Client-side checks are for usability only.
- Keep module ownership, API contracts, data ownership, and security boundaries intact.
- Confirm unresolved production decisions with the team before production deployment.

## Contents

- [Implementation requirements and quality targets](#implementation-requirements-and-quality-targets)
- [Architecture and technology](#architecture-and-technology)
- [Clean Architecture implementation rules](#clean-architecture-implementation-rules)
- [Backend modules and business rules](#backend-modules-and-business-rules)
- [Database architecture](#database-architecture)
- [REST API architecture](#rest-api-architecture)
- [Security and privacy requirements](#security-and-privacy-requirements)
- [Infrastructure and deployment](#infrastructure-and-deployment)
- [Development and Git workflow](#development-and-git-workflow)
- [MVP implementation roadmap](#mvp-implementation-roadmap)
- [Technical tables from the source document](#technical-tables-from-the-source-document)

## Implementation requirements and quality targets

The requirements below define how the MVP quality attributes will be verified. Values marked “Proposed target — team approval required” are working baselines for JDEVELOPER review; they are not approved service-level commitments. The team must confirm the deployment environment, expected load, and operational capacity before treating them as release gates.

#### 1. Performance

- Proposed target — team approval required: under the agreed test environment and a representative dataset, 95% of successful API read requests should complete within 2.5 seconds, excluding file downloads and third-party service delays.

- Proposed target — team approval required: 95% of successful API create or update requests should complete within 3.5 seconds, excluding document uploads.

- Tutor search should return the first result page within 3 seconds at the agreed MVP test load. The test must record dataset size, concurrent users, network conditions, and response-time percentiles.

- Before release, the team should define a representative load-test profile. Proposed starting profile: 25 concurrent active users; approve or replace this value based on the expected pilot.

- The mobile app and dashboard should request only the data needed for the current screen and use pagination for result sets that can grow.

#### 2. Security

- Passwords must be hashed using a maintained password-hashing algorithm and an appropriate work factor; plaintext passwords must never be stored or logged.

- Every protected API operation must enforce authentication and server-side role/ownership authorization. Hiding a control in the client is not sufficient authorization.

- Automated tests must verify that parents, tutors, and administrators cannot read or modify records outside their permitted roles and ownership boundaries.

- Tutor supporting documents and students’ exact home addresses must not be exposed through public profile responses, search results, logs, or unauthorized API responses.

- All incoming data must be validated on the server. Database queries must use safe parameterized/structured operations, and errors returned to clients must not disclose secrets, stack traces, or internal implementation details.

- Mobile authentication tokens must be stored using platform-secure storage. Tokens and passwords must not be written to plain local storage, analytics, or application logs.

- Secrets and environment-specific credentials must be supplied through protected deployment configuration and must not be committed to source control.

#### 3. Privacy

- Public tutor profiles and search results may show only general service areas; they must not expose a student’s home address or private contact details.

- The exact service address may be returned only to the relevant parent/guardian and the accepted tutor while the arrangement status is Accepted or Completion Pending, consistent with the access rules elsewhere in this document.

- Supporting documents must be accessible only to authorized administrators and the relevant tutor where appropriate. Access must be checked by the backend on every request.

- Collect only information required for the stated platform functions. Do not include sensitive personal information in routine logs, error messages, or public API responses.

- Tests must cover the permitted and denied access cases for addresses, contact details, and supporting documents, including after an arrangement changes status.

#### 4. Usability and Accessibility

- Forms must identify missing or invalid fields with clear, actionable messages and preserve valid user-entered data when a correctable validation error occurs.

- Core parent and tutor workflows—registration/login, tutor search, request submission, and request response—must be completed successfully by representative test users without developer assistance during acceptance testing. Record task success and observed blockers.

- The Android application must remain usable on the supported phone screen sizes defined in the release plan; the administrator dashboard must remain usable at the minimum desktop viewport defined by the team.

- Interactive controls must have understandable labels, visible focus/selection states where applicable, and touch targets suitable for mobile use.

#### 5. Reliability, Availability, Backup and Recovery

- Request and arrangement status changes must be performed through validated server-side transitions. Repeated submissions must not create duplicate requests or duplicate completion/review records where the workflow requires uniqueness.

- Database updates that must succeed or fail together must use appropriate atomic operations or transactions so that partial updates do not leave inconsistent records.

- The application must handle expected network, validation, and server errors with a user-understandable message and without exposing sensitive technical details.

- The MVP requires an internet connection; offline operation is not supported.

- Proposed operational baseline — team approval required: perform at least one automated database backup every 24 hours and retain backups according to a retention period approved by the project owner.

- Proposed recovery baseline — team approval required: target a recovery point objective (RPO) of 24 hours and a recovery time objective (RTO) of 8 hours. Conduct and record a restore test before production release and at an agreed recurring interval.

- Availability percentage is not yet committed. Before production release, the owner must decide whether to set a monthly availability target based on the selected hosting plan, maintenance windows, and support capacity.

#### 6. Maintainability and Testability

- Backend functionality must remain organized into the documented modules and layers. Business rules must not be implemented only in controllers or client-side code.

- Presentation, application/business logic, and data-access responsibilities must remain separated sufficiently to test core workflows without relying on the user interface.

- Each major module and externally used API endpoint must have concise documentation describing its responsibility, inputs, outputs, authorization, and important failure cases.

- Automated tests must cover authentication/authorization, tutor approval, search visibility, request/arrangement transitions, address privacy, and review eligibility.

- Code changes must not knowingly break existing functional requirements or acceptance criteria; relevant automated tests must pass before merge or release.

#### 7. Scalability

- The initial implementation must support the agreed pilot load without violating the approved performance targets. The team must document the tested user count and dataset size.

- Search and list endpoints must use pagination and appropriate database indexes for the query patterns documented in the database design.

- The modular-monolith design must allow future expansion to additional locations and features without requiring the MVP to be deployed as microservices.

#### 8. Compatibility

- The release plan must state the minimum supported Android version and the Android devices/emulators used for acceptance testing before the mobile release is approved.

- The administrator dashboard must be tested on the current and immediately preceding major versions of the desktop browsers selected by the team (proposed baseline: Chrome and Edge).

- The mobile application and dashboard must be checked at the supported viewport sizes to confirm that primary workflows do not require unintended horizontal scrolling or inaccessible controls.

#### 9. Localization Readiness

- The MVP user interface will be delivered in English. User-visible strings must be managed through the selected internationalization mechanism rather than scattered as hard-coded text.

- API responses must provide stable machine-readable error codes separately from human-readable messages so that messages can be localized later.

- The architecture should allow future Afaan Oromo and Amharic translations; translated interfaces are not an MVP acceptance requirement.

Approval items before release: (1) confirm the response-time thresholds and pilot load; (2) confirm Android minimum version and browser support; (3) approve backup retention, RPO and RTO; and (4) decide whether to publish an availability target. Until approved, proposed values are review baselines, not binding commitments.

### 1.12 Functional Requirements

This section restates the MVP scope in Section 1.6 as numbered requirements, so that design, tasks and tests can refer to them. Priority follows the team assignment plan: High for P0 work and Medium for P1 work. If this table and Section 1.6 ever differ, update both.

Non-functional targets are in Section 1.11. Acceptance criteria for each requirement are in Section 1.13.

### 1.13 Acceptance Criteria

This section gives acceptance criteria for each requirement in Section 1.12. They are a proposal drawn from the rules in Sections 5 to 9 and have not yet been agreed by the team. Each criterion has an identifier of the form AC-nn.k, where nn is the requirement number, so that tests and tasks can cite it. The last column names how the criterion is checked: an API test, a test in the mobile application or the dashboard, a test of the scheduled job, or a manual check. Where a criterion relies on a rule in another section, that section is the authority. Numeric performance and availability targets are in Section 1.11 and are not repeated here.

Each requirement is accepted when all of its criteria pass. The criteria are reviewed by Bilisomsa and approved by Obsa.

## Architecture and technology

### 2.1 Introduction to Architectural Principles

Architectural principles define the guidelines that influence how TutorLink is structured, developed, and maintained. They provide a consistent foundation for making technical decisions throughout the development process.

TutorLink will adopt a pragmatic architectural approach that prioritizes simplicity, maintainability, modularity, security, and scalability while avoiding unnecessary complexity during MVP development.

The following principles will guide the system's architecture:

- Simplicity: Prefer straightforward solutions over unnecessary architectural complexity.

- Maintainability: Organize the codebase so that modifications and bug fixes can be made without significantly affecting unrelated components.

- Modularity: Divide the system into well-defined modules with clearly assigned responsibilities.

- Separation of Concerns: Keep different responsibilities independent to reduce coupling.

- Security: Protect user accounts, personal information, supporting documents, and private tutoring arrangements.

- Scalability: Establish an architecture that can accommodate future growth without requiring a complete redesign.

- Testability: Structure components so that their behavior can be tested independently.

### 2.2 Clean Architecture

TutorLink will adopt Clean Architecture principles primarily in its backend application.

Clean Architecture separates core application logic from external technical concerns, such as database operations, HTTP frameworks, and third-party services.

The backend will follow four logical layers:

1. Presentation Layer: Responsible for handling HTTP requests, validating request structures, and returning appropriate HTTP responses. In the Express.js application, this layer includes routes, controllers, and request middleware.

1. Application Layer: Responsible for coordinating application operations and executing use cases. It contains application services that implement workflows such as tutor profile approval and tutoring request acceptance.

1. Domain Layer: Contains the core business rules, domain entities, and important application concepts. It should remain independent of external frameworks and database implementations.

1. Infrastructure Layer: Responsible for technical implementations such as MongoDB data access, file storage, and external service integrations.

Dependencies must point inward: the Domain Layer must not depend on the Application, Presentation, or Infrastructure Layers. The Application Layer may depend on the Domain Layer; the Presentation Layer invokes application use cases; and the Infrastructure Layer provides implementations for interfaces required by inner layers. Inner layers must not import Express.js, Mongoose, storage-provider SDKs, or other outer-layer implementation details.

For example, tutor-profile approval should be implemented as an application use case that applies domain rules and uses defined interfaces for persistence or file access. An Express controller may invoke that use case, while MongoDB and file-storage details remain in infrastructure implementations.

The frontend will not implement the full Clean Architecture layering. Instead, it will use a feature-based structure with clear separation between UI components, API communication, application state, and reusable functionality.

This approach avoids imposing backend-oriented architectural complexity on the React application while maintaining a clear separation of responsibilities.

### 2.3 Modular Monolith Architecture

TutorLink will follow a Modular Monolith architectural style for its initial implementation.

A modular monolith is one backend application and deployment unit whose code is divided into modules with explicit responsibilities and interfaces. Modules are not independently deployed services, and module boundaries must be enforced in the codebase rather than treated as separate infrastructure.

The TutorLink backend will initially be organized into modules such as:

- Authentication and User Management

- Parent/Guardian Management

- Tutor Management

- Tutor Profile and Verification

- Tutor Search and Filtering

- Tutoring Requests and Arrangements

- Reviews and Ratings

- Notifications

- Administration and Moderation

Each module must expose only the operations needed by other modules through an intentional public interface. Other modules must not import its private controllers, repositories, models, or internal implementation details.

Modules will run within the same backend application and use the same MongoDB deployment. Shared database infrastructure does not permit unrestricted cross-module data access: a module should access its own data through its own repositories, while another module requests needed behavior through the owning module interface or an explicitly defined application-level contract.

This architecture is appropriate for the MVP because it:

- Reduces deployment and infrastructure complexity.

- Makes development and testing manageable.

- Supports clear separation of responsibilities.

- Avoids the operational overhead of microservices.

- Allows the system to evolve as requirements grow.

The MVP will not introduce independently deployed microservices, message brokers, or distributed-service infrastructure unless an approved future requirement demonstrates a need for them.

### 2.4 SOLID Principles

SOLID is a collection of five object-oriented design principles that help developers create maintainable, extensible, and loosely coupled software.

Apply SOLID principles where they improve module boundaries, testability, and change isolation; do not introduce abstractions solely to satisfy a principle.

### 2.5 Clean Code Principles

Keep code readable and consistent. Use descriptive names, focused functions, minimal duplication, and comments for non-obvious decisions; detailed coding standards are in Part X.

Apply these practices consistently:

- Use descriptive names and consistent formatting.

- Keep functions focused and avoid unnecessary complexity or premature abstraction.

- Reuse logic where it reduces genuine duplication; remove unused code and dependencies.

- Comment non-obvious decisions, not self-explanatory code.

### 2.6 Separation of Concerns

Keep interface, HTTP handling, application workflows, domain rules, and persistence responsibilities separate; the detailed backend layering is defined in Part IV.

On the clients, keep screens, reusable UI, feature state, and API communication separate. Backend authorization and business rules remain authoritative.

For example, the mobile client owns search presentation and query state; the backend owns search rules, data retrieval, and decisions about which tutor information may be returned.

### 2.7 Dependency Injection

Use lightweight dependency injection where it improves testability and change isolation. Manual constructor or factory injection is sufficient for the MVP; implementation details are in Part IV.

A dedicated dependency-injection framework is not required.

### 2.8 Repository Pattern

Keep MongoDB/Mongoose persistence inside the owning module's infrastructure. Use repository interfaces where they protect application logic or improve testing; avoid creating an abstraction for every trivial database operation. See Part IV.

Controllers and domain rules must not issue database queries directly.

### 2.9 API-First Design

The versioned REST API (`/api/v1`) is the integration boundary for the mobile application and administrator dashboard. Its detailed endpoint and contract rules are in Part VII.

Clients must not connect directly to MongoDB or bypass backend authorization and business rules.

### 2.10 Security by Design

Apply security throughout implementation. Authentication, authorization, privacy, safeguarding, document protection, and incident handling are specified in Part VIII.

- The backend must enforce the project’s restricted-data rules on every response path; the UI is not an authorization boundary.

### 2.11 Scalability and Maintainability Principles

Keep the MVP modular and maintainable without building for hypothetical scale.

Keep feature ownership and module boundaries explicit (Part V).

Database design and indexes are specified in Part VI.

Do not keep essential user or business state only in process memory; deployment and scaling requirements are specified in Part IX.

Use provider interfaces where they isolate replaceable infrastructure. MVP notifications remain in-app only.

The backend remains a modular monolith; hosting and deployment choices are defined in Part IX.

Avoid premature optimization and introduce additional infrastructure only when measured needs justify it.

## Architecture and technology

### 3.1 System Overview

TutorLink is an Android-first mobile application, supported by a separate web-based administrator dashboard, designed to connect parents or guardians with tutors who provide in-person tutoring services at students' homes within Jimma city.

The MVP supports registration, tutor profiles and review, tutor search, tutoring requests and arrangements, reviews, in-app notifications, and administration.

The system has four main components:

1. Mobile Application: An Android-first React Native application built with Expo that provides the user interface for parents and tutors.

1. Administrator Dashboard: A separate React web application that provides the user interface for administrators and uses the same backend API.

1. Backend Application: A Node.js and Express.js application that handles API requests, authentication, authorization, application logic, and communication with external services and the database.

1. Database: A MongoDB database hosted on MongoDB Atlas, responsible for storing application data, including user accounts, tutor profiles, tutoring requests, reviews, and notifications.

Tutor documents are stored in private cloud object storage; MongoDB stores their metadata and opaque storage references.

The backend is a modular monolith organized using Clean Architecture.

The clients, backend, database, and object storage are separate deployable components; backend modules are not separate services.

### 3.2 System Context Diagram

Figure 1 shows TutorLink's external actors and their interactions with the platform.

The primary actors are:

- Parent/Guardian: Registers an account, searches for tutors, submits tutoring requests, manages arrangements, and provides reviews after completed arrangements.

- Tutor: Registers an account, creates a tutor profile, submits supporting documents, manages tutoring requests, and maintains profile information.

- Administrator: Manages platform users, reviews tutor profiles and supporting documents, manages credential verification, moderates reported content, and monitors platform activity.

Students are not independent system users. Parents or guardians manage tutoring activities on their behalf.

*Figure 1 – System context diagram*

The diagram represents the main interactions between the actors and TutorLink. It does not represent the internal technical implementation.

### 3.3 External Actors and Systems

#### 3.3.1 External Actors

TutorLink has three primary user roles.

*Table – External actors and their responsibilities*

Students have no independent accounts; parents or guardians manage tutoring on their behalf.

#### 3.3.2 External Systems

External infrastructure comprises:

- MongoDB Atlas: Cloud database hosting and management.

- Cloud Object Storage: Storage for tutor supporting documents and other uploaded files.

- Administrator Dashboard Hosting Service: Hosting and delivery of the React administrator dashboard build.

- Mobile Distribution Services: Build of the mobile application (Expo) and its distribution to testers through a Google Play testing track.

- Backend Hosting Service: Execution and hosting of the Node.js and Express.js application.

Development providers are Cloudflare Pages, Render, MongoDB Atlas, and Supabase Storage (Section 9.14); production providers remain to be selected.

Payments are arranged directly between parents and tutors; no payment gateway is used in the MVP.

SMS and email delivery are out of scope; notifications are in-app only.

### 3.4 High-Level Architecture

The mobile app and administrator dashboard use the same Express.js REST API; the backend accesses MongoDB Atlas and private object storage.

Both clients communicate with the backend through the versioned REST API. The backend enforces application rules and accesses the database through its data-access layer.

The backend mediates all supporting-document uploads and retrievals.

*Figure 2 – High-level architecture*

Component responsibilities:

Clients (mobile app and administrator dashboard): provide role-specific interfaces and submit user actions through the API.

Express.js backend: authenticates and authorizes requests, executes use cases, enforces business rules, and coordinates database and file operations.

MongoDB Atlas: stores application records, including accounts, profiles, requests, reviews, notifications, and document metadata.

Cloud object storage: stores private tutor supporting documents; access is mediated by the backend.

### 3.5 Logical Architecture

The logical architecture separates client feature organization from backend business modules and layers.

The clients use feature-based organization; the backend uses business modules with Clean Architecture layers.

#### 3.5.1 Client Logical Architecture

Each client groups screens, state, reusable components, and API calls by feature

The mobile app serves parents and tutors; the separate dashboard serves administrators. Client-side role-based navigation is for usability only—backend authorization remains authoritative.

#### 3.5.2 Backend Logical Architecture

The backend uses four layers; their implementation responsibilities and dependency rules are specified in Part IV.

Dependencies point inward: domain and application rules do not depend on Express, Mongoose, or storage-provider implementations.

### 3.6 Physical Architecture

The runtime consists of the Android mobile app, browser-based administrator dashboard, one backend deployment, MongoDB Atlas, and private object storage. Deployment relationships are shown in Section 3.7.

### 3.7 Deployment Architecture

The mobile app, dashboard, backend, database, and object storage are deployed separately; the backend is one modular-monolith deployment for the MVP.

The proposed deployment structure is:

*Figure 3 – Deployment structure*

Client Deployment

The administrator dashboard will be built into static production assets and deployed to a frontend hosting service. The mobile application will be built with Expo EAS and distributed through an Android testing track (Section 9.15).

Backend Deployment

The Node.js and Express.js application will be deployed as a separate backend application that exposes the REST API.

Database Deployment

MongoDB will be hosted using MongoDB Atlas. The backend will establish a secure database connection using a connection string stored in environment variables.

Document Storage Deployment

Tutor supporting documents will be stored in cloud object storage. The backend will authorize each upload and retrieval, validate file type and size, and issue short-lived access mechanisms where supported. The database will store document metadata and opaque storage keys, not public file URLs. Buckets and objects must not be publicly readable.

The providers selected for the development environment are recorded in Section 9.14. The providers for production deployment will be evaluated separately.

Backend modules share one deployment and release lifecycle; independent module services are not required.

### 3.8 Network Architecture

Clients communicate with the API over HTTPS in production.

Only the backend connects to MongoDB Atlas and object storage. Clients must never receive database credentials, storage keys, or unrestricted storage URLs.

Keep secrets in deployment secret storage, never in source control or client bundles; rotate exposed credentials. Client configuration may contain only public values such as the API base URL.

Use HTTPS in production, restrict database network access to the backend where supported, and separate development from production credentials and data.

Configure CORS for approved dashboard origins. CORS does not replace authentication or server-side authorization; native mobile requests are not governed by browser CORS.

The backend enforces role, ownership, and workflow-state permissions and returns only authorized fields. Sensitive actions are audited under Part VIII.

### 3.9 Component Architecture

The backend modules and their responsibilities are summarized in Table 4; detailed ownership and contracts are defined in Part V.

The backend will contain the following major modules:

*Table – Backend components and responsibilities*

Detailed module ownership, authoritative records, and workflow transitions are defined in Part V.

Modules interact through their defined application interfaces, not through direct access to another module's internals (Part V).

### 3.10 Package Architecture

The client and backend project structure follows the feature and module boundaries in Parts IV and V.

Keep mobile, administrator dashboard, and backend code in separate project directories with independent build processes.

The exact directory contents may evolve during implementation; Part V provides the authoritative backend module structure.

Create directories as needed. Each backend module owns its layers; repository interfaces belong in application and implementations in infrastructure. Cross-module access follows Part V contracts.

### 3.11 Request and Response Flow

A request is processed through the client, API, authorization middleware, application use case, and owning module's persistence layer.

For a tutoring request, the backend verifies the parent identity and role, validates the input and tutor eligibility, applies request rules, persists the request, and initiates an in-app notification. Ownership and workflow status are server-controlled.

### 3.12 Data Flow Architecture

Key data flows are summarized below; detailed business rules and state transitions are in Part V.

#### User Registration and Authentication

Account data is submitted by a client and validated and stored by the backend; credential handling is specified in Part VIII.

#### Tutor Profile and Verification

Tutor profile data and document metadata are stored in MongoDB; document files remain in private object storage and are accessed only through backend authorization.

Profile approval and credential review are separate administrator decisions (Part V).

#### Tutor Search

The backend validates search criteria, retrieves eligible tutor profiles, applies filtering and ranking, and returns only public search fields.

#### Tutoring Requests

The backend validates and stores request and learner details. The exact service address is restricted and disclosed only under the status-based rules in Part VIII.

#### Reviews and Ratings

A parent may review an arrangement only when its status is Completed. This includes arrangements completed through mutual confirmation and arrangements automatically completed after seven full days without a response; the backend checks eligibility before saving the review.

#### Notifications

The backend stores recipient-scoped in-app notifications for relevant workflow events. SMS, email, and push delivery are out of scope.

### 3.13 Component Interaction

Cross-module workflow interactions follow the application contracts in Part V.

Retryable operations must prevent duplicate records and transitions. Validate the current state before each transition and define transaction or retry handling for related writes (Part V).

Modules communicate in-process through defined application interfaces, not separate network services. Cross-module writes follow data ownership and consistency rules in Part V and Part VI.

### 3.14 Technology Architecture

The selected core stack is MongoDB, Express.js, React (React Native with Expo for mobile), and Node.js (MERN-based).

*Table – Technology stack*

Use separate database credentials and databases for each environment. Supply the connection string through deployment secrets; never commit it, expose it to clients, or log it.

Supporting libraries and provider-specific features must be recorded in the relevant sections and verified against the selected plans and actual project dependencies.

### 3.15 Client Applications Architecture

The mobile app and administrator dashboard share `/api/v1`. Neither connects directly to MongoDB or object storage; the backend mediates all protected data and file access.

Mobile: Android-first React Native/Expo app for parents and tutors, initially distributed through an Android testing track. Internet access is required; offline mode and push notifications are out of scope. iOS and production publication are later phases.

Dashboard: Separate React web application for administrators. There is no public product website in the MVP; administrators use the dashboard, not the mobile app.

Token storage differs by client: mobile uses Expo SecureStore; the dashboard uses the httpOnly-cookie approach in Part VIII.

Both clients follow the same API contract. Client validation supports usability; backend validation and authorization remain authoritative.

In this document, “clients” means both applications unless stated otherwise.

### 3.16 Architecture Alternatives Considered

Architecture: modular monolith with Clean Architecture; microservices are deferred because they add unnecessary MVP operational complexity.

Mobile: React Native with Expo supports the Android-first MVP, JavaScript reuse, and a possible later iOS release.

Administration: a separate React dashboard better supports document review and account management on desktop.

Token storage: mobile secure storage and dashboard httpOnly cookies reflect the different security models of native apps and browsers (Part VIII).

Updates: use store/testing-track releases; Expo over-the-air updates are excluded from the MVP.

### 3.17 Sequence Diagrams

The following sequence diagrams illustrate key workflows. The backend remains authoritative for business rules, validation, authorization, and state changes; paths omit the `/api/v1` prefix (Part VII).

Registration/login: the backend validates credentials, stores only a password hash, checks account status, and issues tokens. Mobile stores the refresh token in SecureStore; the dashboard receives it in an httpOnly cookie (Part VIII).

*Figure 4 – Registration and login (mobile application)*

Profile review: administrators decide profile approval and credential review separately; only approved profiles appear in search.

*Figure 5 – Tutor profile approval and verification*

Request: the backend stores a Pending request and notifies the tutor in-app. Acceptance changes the arrangement state; contact-detail access follows the rules in Part VIII.

*Figure 6 – Tutoring request and acceptance*

Completion: one party moves the arrangement to Completion Pending; the other confirms or rejects. After seven days without a response, the scheduled job completes it. Cancellation takes precedence; completed arrangements become review-eligible and contact access ends.

*Figure 7 – Completion of an arrangement*

## Clean Architecture implementation rules

### 4.1 Implementation Approach

The backend is a Node.js/Express modular monolith using MongoDB Atlas through Mongoose. It follows the four-layer Clean Architecture model below, organized by business feature. Part V defines module ownership and the authoritative module structure; this Part defines implementation boundaries.

### 4.2 Layer Responsibilities

Presentation: Express routes, middleware, request validation, controllers and response mapping. It handles HTTP concerns only; controllers must not contain business rules or access Mongoose models directly.

Application: use cases for operations such as registration, tutor approval, tutor search, request acceptance, completion confirmation and review submission. Use cases coordinate domain rules and repository or provider contracts; they do not depend on Express, Mongoose or provider SDKs.

Domain: business entities, policies, state transitions and domain-specific types. It enforces rules such as approved-tutor visibility, request/arrangement lifecycle, completion confirmation and review eligibility for all arrangements in the Completed state, whether completed mutually or automatically. It has no framework, database or external-service dependencies.

Infrastructure: Mongoose schemas/models, repository implementations, database connectivity, private file-storage adapters, provider adapters, technical configuration and logging.

A feature should use only the layers it needs. Do not create empty folders, classes or interfaces solely to reproduce a diagram.

### 4.3 Dependency and Data-Access Rules

Dependencies point inward: Presentation calls Application; Application may depend on Domain and defines the contracts it needs; Infrastructure implements those contracts. The Domain layer remains independent. For example, a use case calls a repository contract and the Mongoose implementation performs persistence.

Use repository interfaces where they isolate application logic or materially improve testing. Do not create an abstraction for every trivial query. Keep each collection’s read/write ownership within its module as defined in Part V; cross-module operations use the owning module’s application interface, not direct model access.

### 4.4 Use-Case and Request Flow

For protected API operations, the standard flow is route → authentication → authorization → request validation → controller → use case → repository/provider contract → response mapper. Public routes are exceptions only when explicitly identified in Part VII. Controllers translate HTTP input and output; they must not return raw Mongoose documents or expose stack traces.

Use cases receive trusted caller identity from the authenticated principal, validate business conditions, coordinate domain behavior and persistence, and return application results. Never trust client-supplied user IDs, roles, approval states, ownership values or workflow statuses. Detailed endpoint contracts and error mapping are in Part VII.

### 4.5 Persistence and External Services

MongoDB Atlas and Mongoose are accessed only through Infrastructure. Store supporting documents in private object storage, not MongoDB; persist only required metadata and opaque storage references. The application uses a storage contract, while the infrastructure adapter implements the selected provider. Development uses private Supabase Storage; the production provider remains a deployment decision (Part IX).

MVP notifications are in-app only. Implement notification persistence through the owning module; do not introduce SMS, email or push-provider integrations into the MVP. Other external integrations should receive an abstraction only when an approved requirement needs them.

### 4.6 Dependency Wiring and Configuration

Use manual dependency injection through a composition root during application startup. Construct infrastructure adapters, pass them to use cases, pass use cases to controllers, and register routes. Constructor or factory injection is sufficient; a dedicated dependency-injection framework is not required for the MVP.

Load and validate environment-specific configuration at startup. Keep database credentials, token secrets and provider credentials outside source control; use separate development, test and production settings. Security controls and secret handling are specified in Part VIII.

### 4.7 Business Rules, Scheduling and Concurrency

Enforce business rules on the backend for tutor visibility, request eligibility, arrangement transitions, completion confirmation, review eligibility and restricted address access. Client-side checks improve usability but are never authoritative.

For the seven-day completion rule, persist the relevant confirmation timestamp and deadline. A scheduled worker identifies due arrangements and invokes the same application use case used by normal completion processing. The domain rule evaluates the deadline using a trusted current time; it must not depend on a timer or scheduler. The job must be safe to retry.

Protect repeated or concurrent state-changing operations with appropriate unique constraints, conditional updates, transactions where supported and justified, or idempotency controls. Prevent duplicate requests/reviews and conflicting transitions; stale clients must not overwrite newer state. The selected implementation approach must be documented and tested.

### 4.8 Authorization and Sensitive Data

Authentication identifies the caller; authorization checks the caller’s role, ownership and permission for the specific resource and current workflow state. Apply checks on every relevant backend operation. Return exact home addresses, contact details or supporting documents only when the access rules in Part VIII permit it. Exclude restricted data from search results, general DTOs, logs and analytics.

### 4.9 Architecture Testing

Unit-test use cases and domain rules without requiring Express, MongoDB or live providers. Integration-test repository adapters against an isolated test database. API tests must cover authentication, role and resource authorization, validation, response mapping and error handling. Include regression tests for private arrangement access, tutor approval visibility, address disclosure, completion deadlines and review eligibility. Test storage through private test objects or adapters; never use production credentials or user data.

### 4.10 Decisions to Confirm Before Production

Record the production object-storage provider, scheduled-job execution method, deployment configuration, backup/recovery settings and chosen concurrency/idempotency controls before release. These are deployment or implementation decisions, not assumed approvals. See Parts VI, VIII and IX for related database, security and operational requirements.

## Backend modules and business rules

### 5.1 Module Architecture Overview

TutorLink will use a feature-based Modular Monolith architecture. The backend will be divided into modules according to the platform's main business capabilities.

The main backend modules will be:

1. User and Authentication Module

1. Parent/Guardian Module

1. Tutor Module

1. Tutor Profile and Verification Module

1. Tutor Search and Filtering Module

1. Tutoring Request and Arrangement Module

1. Review and Rating Module

1. Notification Module

1. Administration and Moderation Module

### 5.2 User and Authentication Module

The User and Authentication Module will manage user accounts, authentication, and shared account-related functionality.

It will provide the common account functionality required by both Parent/Guardian and Tutor users.

#### Account Roles

The module will support the following account roles:

- Parent/Guardian

- Tutor

Administrator accounts will be managed separately from public registration. Administrators use the separate administrator dashboard and do not use the mobile application (Section 3.15).

Each user account will have one assigned role. Users who need both Parent/Guardian and Tutor functionality must maintain separate accounts. Because phone numbers are unique, the second account must use a different phone number.

### 5.3 Parent/Guardian Module

The Parent/Guardian Module will handle functionality specific to parents or guardians using TutorLink to find tutors and manage tutoring activities on behalf of their children.

Students will not have independent accounts in the MVP.

### 5.4 Tutor Module

The Tutor Module will handle functionality specific to tutors who offer in-person tutoring services through TutorLink.

It will allow tutors to manage their professional information, availability, service areas, and tutoring activities.

#### Profile Update Rules

Minor profile changes, such as descriptions, availability, and rates, will become visible immediately.

Material changes, such as educational qualifications, institution information, and supporting documents, will require administrator review before publication.

The existing approved profile remains visible as the published version while a pending revision is reviewed. If the revision is rejected, it is discarded.

Field classification: tutor category, educational qualifications, institution information, and supporting documents are material changes. They require administrator review and reset the credential status to Pending, so the Verified badge never covers unreviewed claims. Full name and profile picture are material changes that require review but do not reset the credential status. All other fields (description, availability, rates, subjects, grade levels, languages, and service areas) are minor changes and become visible immediately.

The canonical full name is stored in `users.fullName`. `publishedProfile.fullName` holds the name displayed on the approved tutor profile. A proposed name change is stored in `ProfileRevision.proposedProfile.fullName`; approval updates `users.fullName` and the published snapshot together, while rejection leaves both unchanged. A name change does not reset `credentialStatus`.

### 5.5 Tutor Profile and Verification Module

The Tutor Profile and Verification Module will manage the review and approval of tutor profiles and supporting educational or identity documents.

It will ensure that tutor profiles undergo administrative review before becoming publicly visible.

Profile approval and credential verification will be treated as separate processes.

#### Tutor Eligibility Categories

The module will support the following tutor categories:

- Current university students.

- University graduates.

- Qualified teachers.

Tutors must submit at least one supporting educational or identity document appropriate to their category.

For the initial release, CurrentUniversityStudent accepts StudentEnrollmentProof or AcademicTranscript; UniversityGraduate accepts DegreeCertificate or AcademicTranscript; QualifiedTeacher accepts TeachingQualificationCertificate or DegreeCertificate. At least one matching educational document is required. National identity documents are not required or accepted; collect only the educational evidence needed for the claimed category.

#### Verification Status

The credentialStatus of a tutor profile takes exactly one of the following five values. This list is the authoritative definition; other sections refer to it:

- None: No supporting document has been submitted.

- Pending: Documents have been submitted and review is not complete (not every required document is Verified, and none is Rejected). A material profile change also resets the status to Pending.

- Verified: Every required document is Verified.

- Rejected: Any required document is Rejected.

- ChangesRequested: Set by an administrator to ask the tutor to correct a document.

Submitting a document alone will not automatically make a tutor verified. An administrator must review the supporting evidence and update the verification status.

Profile approval is tracked separately by approvalStatus: Draft, Submitted, Approved, Rejected, ChangesRequested or Suspended. Only Approved profiles appear in tutor search.

Approval criteria: an administrator approves a profile when its required fields are complete, its content is appropriate, and it contains no contact details or misleading claims. Approval does not confirm credentials. Approved profiles show a clear label, Verified or Not yet verified, so parents do not mistake approval for verification.

An approved tutor profile may be publicly visible even when its credentials have not yet been verified. The verification status must therefore be displayed clearly to users.

### 5.6 Tutor Search and Filtering Module

The Tutor Search and Filtering Module will allow parents and guardians to discover suitable tutors based on their educational needs and preferences.

It will retrieve eligible approved tutor profiles and organize the results according to search criteria. Tutor search and tutor profile details require a logged-in account in the MVP.

#### Search Result Information

Tutor search results will display:

- Profile picture.

- Full name.

- Education level or tutor category.

- Institution or qualification.

- Subjects offered.

- Grade levels supported.

- Languages.

- Tutoring rate and pricing unit.

- Jimma neighborhoods served.

- Average rating.

- Number of reviews.

- Credential verification indicator.

#### Default Ranking Strategy

Search results will use relevance-based ranking, considering:

1. Subject and grade-level match.

1. Neighborhood and service-area match.

1. Language and other preferences.

1. Ratings and completed tutoring engagements.

1. Tutors with no reviews are shown as new and ranked on the other factors; they are not treated as having a low rating.

Price will be available as an optional sorting criterion rather than the primary default ranking factor.

Neighborhoods, subjects, and grade levels are chosen from a controlled reference list seeded for Jimma, not typed freely, so that search filters match exactly. In the MVP, search applies the filters and then orders results by the selected sort option, using rating and completed engagements as the default relevance order. Search reads each tutor's published profile snapshot, which includes the rating summary, so a query does not need to read from several modules.

Supported sorting options will include:

- Highest rated.

- Lowest price.

- Highest price.

- Most experienced.

### 5.7 Tutoring Request and Arrangement Module

The Tutoring Request and Arrangement Module will manage the process through which parents and tutors establish tutoring arrangements.

It will coordinate requests, responses, cancellations, and completion confirmations.

TutorLink will provide a platform-mediated request workflow rather than real-time messaging or automated calendar booking.

#### Request and Arrangement Statuses

The module will support the following statuses:

*Table – Request and arrangement statuses*

#### Request Processing

The general request workflow will be:

1. A parent submits a tutoring request.

1. The request is stored with Pending status.

1. The selected tutor receives a notification.

1. The tutor accepts or declines the request.

1. If accepted, the system grants the parent and the tutor access to the relevant contact information needed to coordinate the arrangement.

1. Both parties agree on the final schedule and fees directly. The parent may enter the exact service address on the request record.

1. Either party may cancel the accepted arrangement if necessary.

1. After the tutoring engagement has ended, one party marks the arrangement as completed. The arrangement moves to Completion Pending.

1. The other party confirms or rejects completion. If the other party does not respond within 7 days, completion is confirmed automatically.

1. The arrangement becomes Completed when the other party confirms or the 7-day period expires. A rejection returns the arrangement to Accepted.

A scheduled background process completes requests that have remained in Completion Pending for at least 7 days, calculated from completionPendingAt, which is updated every time the request enters Completion Pending. If a request leaves that status (for example, when completion is rejected) and later re-enters it, completionPendingAt is set to the new transition timestamp and the 7-day period restarts, as described in Section 9.9. Either party may cancel while completion is pending; the cancellation takes precedence and the record stores cancelledBy.

Private contact information is not exposed through tutor search results or the unaccepted request interface. After acceptance, it is available only to the authenticated parent and tutor on that request, through protected endpoints, and never to unrelated users. Cancellation revokes the access granted through that request. Access also ends when the request is Completed. Section 8.19 defines access to contact details and the service address in every status.

#### Tutoring Location and Payments

The student's home will be the only supported tutoring location in the MVP.

Tutors will travel to the student's home. The exact service address will only be shared after the tutor accepts the request and will be accessible only to the relevant parent and tutor. The address is stored as an optional serviceAddress field on the request record. It is returned only by the request-detail endpoint, only to the parent or tutor on that request, and only while the status is Accepted or Completion Pending. Every read of the address is written to the audit log.

Payments will take place directly between parents and tutors, outside the platform.

TutorLink will not process, hold, or manage payments in the MVP.

### 5.8 Review and Rating Module

The Review and Rating Module will manage feedback provided by parents after completed tutoring arrangements.

It will help parents evaluate tutors based on previous tutoring experiences.

#### Review Rules

- Ratings will use a scale of 1 to 5 stars.

- Written feedback will be optional.

- Parents may submit reviews for arrangements in the Completed state, including arrangements completed through mutual confirmation or automatic completion after seven full days without a response.

- Reviews must be associated with eligible tutoring arrangements.

- Individual review records are owned by the Review and Rating Module and remain the authoritative source for review information. The aggregated rating summary (ratingAvg and ratingCount) is owned and maintained by the Tutor Module on the tutor profile. When a review is submitted or modified, the Review and Rating Module communicates the rating change to the Tutor Module through a reliable integration mechanism, and the Tutor Module updates its rating summary.

- Administrators can flag suspicious review patterns, such as repeated reviews between related accounts, for moderation.

- Administrators can moderate reported or inappropriate reviews.

### 5.9 Notification Module

The Notification Module will manage in-app notifications that inform users about important platform activities.

It will provide a centralized mechanism for generating and retrieving notifications.

#### Notification Events

The MVP will support notifications for:

- New tutoring requests.

- Request acceptance.

- Request declined.

- Pending request withdrawn by the parent (`RequestWithdrawn`).

- Arrangement cancellation.

- Pending request cancelled automatically because the tutor was suspended.

- Outcome of the administrative review of an Accepted request affected by a tutor suspension.

- Completion confirmation requests.

- Completion rejected by the other party.

- Completion confirmed automatically after 7 days (sent to both the parent and the tutor).

- Review availability after mutual completion.

- Profile approved, rejected, or corrections requested.

- Credential verification result.

- Warning or suspension.

The mobile application retrieves the unread count and new notifications when it is opened or brought to the foreground, by polling at a regular interval while it is in use, and on manual refresh, because real-time updates are outside the MVP. Old notifications are removed after a retention period set by the team.

#### Notification Delivery

The MVP will support in-app notifications only.

Push notifications are not part of the MVP, so users see notifications only while using the app. SMS, email, and push notifications will be considered future enhancements.

### 5.10 Administration and Moderation Module

The Administration and Moderation Module will provide administrative functionality for managing users, reviewing tutor profiles, handling reports, and monitoring platform activities.

It will be accessible only to authorized administrator accounts. It is delivered through the separate administrator dashboard.

#### Reporting and Moderation

Users will be able to submit reports with a reason and optional explanation.

Administrators will investigate submitted reports and may take actions such as:

- Dismiss the report.

- Issue a warning.

- Request corrections.

- Temporarily suspend an account.

- Permanently suspend an account.

Permanent suspension will be reserved for serious or repeated violations.

#### Platform Statistics

The administration dashboard will provide basic statistics, including:

- Total registered users.

- Number of approved tutors.

- Number of tutoring requests.

### 5.11 Module Dependencies and Interactions

#### 5.11.1 Module Interaction Overview

The major module interactions include:

*Table – Module interactions*

Module interactions follow Table 7 and the ownership and application contracts in Section 5.12.

#### 5.11.2 Module Architecture Organization

The backend will use a feature-based folder structure in which each business module contains its own architectural components.

A simplified example is:

backend/

├── src/

│ ├── modules/

│ │ ├── auth/

│ │ │ ├── presentation/

│ │ │ ├── application/

│ │ │ ├── domain/

│ │ │ └── infrastructure/

│ │ │

│ │ ├── parents/

│ │ │ ├── presentation/

│ │ │ ├── application/

│ │ │ ├── domain/

│ │ │ └── infrastructure/

│ │ │

│ │ ├── tutors/

│ │ ├── tutor-verification/

│ │ ├── tutor-search/

│ │ ├── tutoring-requests/

│ │ ├── reviews/

│ │ ├── notifications/

│ │ └── administration/

│ │

│ ├── shared/

│ │ ├── errors/

│ │ ├── middleware/

│ │ ├── utilities/

│ │ └── constants/

│ │

│ ├── config/

│ └── app.js

│

└── server.js

This structure illustrates the intended organization. The exact folder contents and naming conventions will be established during implementation. Full layering and DTOs are applied to the core workflow modules (tutoring requests, tutors and verification, reviews, and administration). Simple modules such as notifications may use a lighter structure while keeping the same dependency direction.

The shared directory will contain genuinely reusable technical components. It must not become a place for unrelated business logic or a way to bypass module boundaries.

### 5.12 Module Ownership and Implementation Contracts

This section makes the module boundaries in Part V actionable for implementation. The ownership rules below identify the authoritative module for each business record and prevent multiple modules from independently changing the same data. They supplement the interaction table in Section 5.11; they do not introduce new MVP features.

#### 5.12.1 Authoritative Data Ownership

User and Authentication: owns account identity, login credentials, authentication sessions or refresh-token records, role assignment, and account status. Other modules request account status or identity checks through its application interface; they do not update user records directly.

Parent/Guardian: owns parent-specific profile information and the parent’s student/learning information used in tutoring requests. It does not own request or arrangement status.

Tutor: owns tutor-provided profile content, published minor profile fields, pending profile revisions, tutor subjects, grade levels, languages, service areas, availability, rates, and the tutor profile’s aggregated rating summary. It does not own credential review decisions or supporting-document files.

Tutor Profile and Verification: owns profile publication/approval status, credential status, supporting-document metadata and access decisions, and profile/credential review history. It coordinates publication or rejection of material tutor-profile revisions with the Tutor Module through an explicit application contract.

Tutor Search and Filtering: owns search behavior and query composition, not copies of authoritative tutor data. Search indexes or cached projections, if introduced, are derived data and must be refreshable from the Tutor and Tutor Profile and Verification modules.

Tutoring Request and Arrangement: owns tutoring request records, arrangement state, lifecycle transitions, cancellation/withdrawal outcomes, completion confirmations, and the timestamps used by the seven-day completion rule.

Review and Rating: owns individual review records, eligibility decisions, reports concerning reviews, and review moderation state. The Tutor Module owns only the derived aggregate rating summary.

Notification: owns notification records, read state, and retention/deletion of notifications. It does not own the business event that caused a notification.

Administration and Moderation: owns user reports, moderation cases, administrative decisions, and moderation audit records. It invokes the owning module’s interface to apply account, profile, request, or review actions; it must not bypass those modules by writing their collections.

#### 5.12.2 Required Application Contracts

Each module must expose narrowly scoped application operations for the interactions listed in Table 7. Contracts must define the input, output, authorization requirement, expected business errors, and whether the operation is synchronous or event-driven. Internal Mongoose models, repositories, and infrastructure classes must not be imported by other modules.

For cross-module reads, return purpose-limited data transfer objects containing only the fields needed by the caller. In particular, tutor search results must not contain exact home addresses or supporting-document URLs. Exact service addresses may be returned only by an authorized operation after the arrangement has reached the state and access conditions defined in the privacy requirements.

For cross-module writes, the owning module validates and performs the state change. The caller receives a success result or a defined business error; it must not assume that a requested change succeeded merely because it invoked another module.

#### 5.12.3 Event and Failure Handling

Use direct application-service calls for operations that require an immediate decision or result, such as checking tutor eligibility before accepting a request. Use persisted domain/application events for side effects that can be completed after the primary transaction, such as creating notifications or updating a tutor rating aggregate.

When an event must not be lost, persist the event or an outbox record in the same database transaction as the business change, then process it with retry and duplicate-handling logic. Event handlers must be idempotent. If the team chooses a simpler MVP implementation without an outbox, document the accepted failure mode and provide a reconciliation or retry mechanism; do not silently treat best-effort delivery as guaranteed delivery.

A failure to create a notification must not roll back an otherwise valid tutoring-request or arrangement transition unless a specific business rule explicitly makes notification creation mandatory. The source business record remains authoritative and the notification can be retried.

#### 5.12.4 Cross-Module Authorization and Audit

Authentication establishes the caller identity; the module that owns the requested resource performs authorization for that resource and action. A caller-provided user ID, role, or resource ID is not proof of permission. Administrative operations must verify an authorized administrator account and record the actor, action, target, timestamp, and outcome in the appropriate audit record.

Sensitive document access and exact-address access must be mediated by the owning module and backend authorization logic. Do not expose permanent public file URLs, storage credentials, or sensitive fields through generic profile/search DTOs or administrative list endpoints.

#### 5.12.5 Module Boundary Tests

Before release, add automated tests that verify: (1) modules cannot access another module’s repositories or Mongoose models directly; (2) unauthorized callers cannot invoke cross-module operations; (3) search and list responses exclude exact addresses and private document references; (4) request and arrangement transitions are performed only by the Tutoring Request and Arrangement Module; (5) review eligibility is checked against authoritative arrangement state; (6) notification retries do not create duplicate notifications; and (7) administrative actions are recorded and applied through the owning module.

The module contracts, event delivery mechanism, and audit-record schema must be documented in the implementation repository. Any exception to these ownership rules requires an explicit architecture decision recorded by JDEVELOPER before implementation.

## Backend modules and business rules

### 6.1 Database Architecture Overview

TutorLink uses MongoDB Atlas with Mongoose. The backend is the only application component that connects to the database. MongoDB stores account, profile, request, review, notification, report, verification metadata, and audit records; uploaded files remain in private object storage.

Apply these database rules:

- Each business module owns the repository operations for its collections, as defined in Part V. A module must not read or write another module's collections directly.

- Use references for independently managed records and embedded subdocuments for small, bounded data that is normally read and updated with its parent. Avoid unbounded arrays and uncontrolled duplication.

- Validate input and business rules in the application. Use Mongoose schema validation and MongoDB indexes as additional integrity controls; neither replaces server-side authorization or workflow checks.

- Create indexes for documented query patterns and uniqueness rules. Confirm index usefulness with representative data and explain plans.

- Apply least-privilege database credentials, TLS connections, restricted projections, and resource-level authorization. Never return password hashes, token material, storage keys, or private document references to clients.

- All database operations must pass through repository implementations in the Infrastructure Layer. Controllers and frontend clients must not access Mongoose models directly.

### 6.2 Database Technology Selection

Selected stack: MongoDB Atlas and Mongoose.

MongoDB supports the MVP’s independently managed profiles, requests, and moderation records; explicit relationships, constraints, lifecycle rules, and transaction boundaries are still required.

Mongoose supplies schemas, validation, model operations, middleware, population, and index definitions.

The backend connects to MongoDB Atlas using a secret connection string supplied through the deployment environment or secret manager. The string must not be committed to source control, included in client applications, or written to logs. Production and non-production environments must use separate credentials and databases.

MongoDB does not enforce foreign keys. Repositories must validate referenced records, ownership, expected type and state, and define behavior for deactivation, deletion, and retention. An ObjectId match alone never grants access.

### 6.3 Database Design Principles

Reference independently managed records; embed only small, bounded data whose lifecycle belongs to its parent. Avoid unbounded arrays and duplicated authoritative data.

### 6.4 Entity Relationship Diagram (ERD)

The ERD is a logical relationship view; it does not imply relational-table implementation.

The diagram summarizes the principal entities and references.

*Figure 8 – Entity relationship diagram of the logical data model*

The collection table and constraints in this section are authoritative where the diagram omits details.

### 6.5 Database Entities and Relationships

The MVP uses the collections below; ownership follows Part V.

*Table – Database collections*

#### Main Relationships

- A completed tutoring request may have one review, subject to the eligibility rules in Section 6.8 and Part VII. A unique index on reviews.requestId prevents duplicate reviews.

- A review references the request it relates to (requestId) and the tutor being reviewed (tutorId).

Administrators are provisioned through a restricted process, never public registration. They may share the users collection but only authorized provisioning can create or modify administrator accounts.

Tutor publication: tutorProfiles stores approvalStatus, one overall credentialStatus, a publishedProfile snapshot, and an optional currentRevisionId. ProfileRevision stores proposed changes and append-only submission snapshots. Discovery returns only approved, active published snapshots. Each verificationDocuments record has its own review status; rejected revisions are not published.

Parent profiles contain only MVP request context (for example, learner grade, subjects, and neighborhood). Names and phone numbers remain in users; never put a learner’s full name or exact home address in a searchable profile.

### 6.6 Primary and Foreign Key Design

Use MongoDB ObjectId for each document’s _id and for cross-collection references.

Profile userId references users._id and has a unique index. Other references use descriptive fields such as parentId, tutorId, requestId, and userId.

Validate every reference, expected type/state, and ownership in the repository/application flow; client-supplied IDs do not prove ownership.

The API tutor :id is the tutor’s userId. Reviews store requestId and tutorId so tutor ownership is explicit.

### 6.7 Naming Conventions

Use these naming conventions:

- Collection names: lowercase plural nouns (users, tutorProfiles, tutoringRequests). Preserve the exact camelCase collection names shown in the collection table.

- Mongoose model names: singular PascalCase (User, TutorProfile, TutoringRequest).

- Schema fields: camelCase (firstName, tutorId, createdAt).

- Identifiers: _id for a document's primary identifier; descriptive ObjectId fields for references (userId, requestId, tutorId).

- Boolean fields: use clear prefixes such as is, has, or can. Use enumerated strings for workflow states rather than loosely related Boolean flags.

Keep naming consistent across schemas, indexes, DTOs, and API contracts.

### 6.8 Indexing Strategy

Create indexes only for documented filters, sorts, uniqueness rules, and scheduled jobs. The initial set is in Table 9 and must be verified against actual query patterns.

Initial index set:

*Table – Proposed indexes*

Match compound-index field order to the API filter and sort pattern. Do not combine multiple array fields in one compound multikey index.

Version-control index definitions with schema changes. Review explain("executionStats") using representative data; remove unused or ineffective indexes.

### 6.9 Data Integrity and Constraints

Use Mongoose validation, application rules, and MongoDB indexes together. Validate and normalize data before persistence; database constraints provide a second line of defense.

Enforce at least the following:

- Normalize Ethiopian mobile numbers to +2517XXXXXXXX (Safaricom) or +2519XXXXXXXX (Ethio Telecom) and enforce uniqueness.

- Require all account and profile fields needed for the relevant workflow.

- Ratings are integers from 1 to 5. For the Jimma MVP, tutor rates are positive numeric ETB amounts paired with a pricing unit; payments remain outside the platform.

- Use finite, documented enum values for request, arrangement, profile-approval, and credential-verification states; enforce only valid transitions.

- Profile approval and credential-verification statuses must use their separately defined finite value sets; do not conflate profile approval with document verification.

- A tutor profile must pass required-field validation before submission; discovery exposes only an approved publishedProfile.

- Only the parent on a Completed request may create its single review; enforce eligibility and uniqueness server-side.

- Accept a request only through a conditional update where status is still Pending.

- Suspended/deactivated tutors cannot appear in discovery or accept new requests.

- Allow at most one Pending request per parent/tutor pair using a unique partial index. Pending requests do not expire in the MVP; parents may withdraw them.

Enforce business rules, ownership, and authorization on the server; schema validation and indexes do not replace them.

### 6.10 Transaction Management

Use MongoDB transactions only when one business operation must atomically update multiple documents, such as changing a request and writing its required audit record. Confirm the Atlas deployment supports transactions.

Prefer atomic single-document updates. Use conditional status/ownership predicates and update operators; add transactions only when cross-document consistency requires them.

### 6.11 Concurrency Considerations

Protect request transitions against concurrent accept, withdraw, cancel, and completion operations.

Each transition must be a conditional update against the expected current status, actor ownership, and eligibility; only one competing operation may succeed.

Use optimistic concurrency or explicit version fields for concurrently edited documents. Return a conflict when the stored state has changed.

### 6.12 Soft Deletes and Data Lifecycle

Do not hard-delete business records through ordinary user operations. Represent account suspension and deactivation through explicit status fields (active, suspended, deactivated).

Use isDeleted/deletedAt only for a defined soft-delete lifecycle, with documented access, retention, and cleanup behavior.

Store a suspension reason and optional suspendedUntil; no end date means suspension remains until an administrator changes it.

For the initial implementation, supporting-document files are deleted 30 days after the applicable lifecycle event in Section 8.17; active report or lawful-authority holds postpone deletion as defined there. Review the policy before production.

Clear serviceAddress 30 days after a request becomes Completed or Cancelled, unless an approved retention/incident hold requires otherwise. Enforce this through a scheduled cleanup job and test it.

Enable createdAt and updatedAt timestamps on applicable collections. Add createdBy/updatedBy only where operationally necessary; use deletedAt only for defined soft deletes.

### 6.13 Audit Records

Write append-only audit records for administrative decisions, profile/credential reviews, warnings, suspensions, sensitive-document reads, and other security-relevant actions. Include actor, action, target, timestamp, outcome, and correlation ID. Ordinary application operations must not update or delete audit records. Request statusHistory is bounded workflow history, not an audit-log substitute; access and retention follow Part VIII.

### 6.14 Database Migration and Seed Data

Version-control ordered migration scripts for schema and index changes. Migrations must be repeatable or safely resumable, tested, and documented with rollback/recovery steps.

Keep deterministic seed data in development/test only. Never include production administrator credentials or real personal data; provision the first production administrator through a controlled process.

Development/test seeds may include sample accounts, profiles, requests, reviews, and Jimma reference lists (neighborhoods, subjects, grade levels).

### 6.15 Database Performance Considerations

For performance:

Test tutor discovery, request lists, and admin queues with representative data; monitor slow queries and resource use without logging private values.

### 6.16 Database Security and Sensitive Fields

Restrict database access to the backend service and explicitly authorized maintainers; use least-privilege credentials, TLS, and Atlas encryption at rest.

Limit access to service addresses, phone numbers, document metadata, and moderation data by role, ownership, and workflow state. Never expose password hashes, token material, or storage keys in API responses or logs.

Keep object storage private and independently access-controlled. Do not use TTL indexes for audit logs, requests, or verification metadata until retention and legal/incident-hold requirements are approved.

### 6.17 Database Implementation Checklist

Release checks: schemas/enums match API contracts; unique and query indexes are tested; concurrent state changes are safe; migrations and cleanup jobs are tested; private fields are protected; backups and restore are verified; audit and retention policies are approved.

## Backend modules and business rules

### 7.1 API Architecture Overview

TutorLink exposes a REST API through the Node.js/Express backend for the React Native app and React administrator dashboard. JSON is used for request and response bodies; uploads use multipart/form-data. The API enforces authentication, authorization, backend validation, and consistent errors.

### 7.2 RESTful API Design Principles

Use resource-oriented, stateless endpoints, appropriate HTTP methods and status codes, JSON representations, backend validation, and consistent response structures.

### 7.3 API Resource and URI Design

All endpoints use the versioned base path:

/api/v1

Versioning and compatibility rules are defined in Sections 7.9 and 7.15.

#### Proposed API Endpoints

*Table – API endpoints*

These are proposed API contracts. Exact endpoint names and additional operations may be refined during implementation. In all endpoints, :id for a tutor is the tutor's userId and :id for a request is the request's _id. Tutor search and tutor details require an authenticated account.

Suspension review: PATCH /api/v1/admin/requests/:id/suspension-review lets an authorized administrator decide the outcome of an Accepted request whose tutor has been suspended. The endpoint is restricted to the administrator role. Two decisions are supported: continue (the request remains Accepted) and cancel (the request becomes Cancelled with cancelledBy = ADMIN and cancellationReason = TUTOR_SUSPENDED). Both decisions are audit-logged and notified to the affected parent. A decision to continue does not lift the tutor's suspension or authorize any activity that the suspension prohibits.

Example request:

{

"decision": "cancel",

"note": "Optional explanation recorded in the audit log"

}

Example response:

{

"success": true,

"message": "Suspension review recorded",

"data": {

"id": "request_id",

"status": "Cancelled",

"decision": "cancel"

}

}

The decision field accepts continue or cancel. The request returns 403 if the caller is not an administrator, 404 if the request does not exist, and 409 if the request is not Accepted or its tutor is not suspended. Validation errors follow the format in Section 7.10.

Password reset: POST /api/v1/admin/users/:id/password-reset lets an administrator issue a temporary password after the identity checks in Section 8.3. The endpoint is restricted to the administrator role. The response returns the temporary password once, with its expiry time and the header Cache-Control: no-store; the password is not stored in readable form and is not written to any log. The request returns 403 if the caller is not an administrator or if the target is an administrator account, 404 if the user does not exist, 409 if the account is suspended or deactivated, and 429 if the rate limit is exceeded. Every reset is audit-logged (Section 8.20).

### 7.4 HTTP Methods and Status Codes

Use HTTP methods according to the resource operation; the method summary is in Table 11. Status-code meanings are in Table 12, with endpoint-specific semantics in Section 7.16.

*Table – HTTP methods*

Common HTTP status codes include:

*Table – HTTP status codes*

### 7.5 Request and Response Structure

Requests and successful responses use JSON except for multipart uploads and explicitly documented 204 responses.

Example registration request:

{

"fullName": "Example User",

"phoneNumber": "0912345678",

"password": "example-password",

"role": "parent"

}

Example successful response:

{

"success": true,

"message": "Account created successfully",

"data": {

"id": "user_id",

"fullName": "Example User",

"role": "parent"

}

}

Responses will avoid exposing password hashes, private documents, authentication secrets, or other sensitive internal data.

### 7.6 Data Transfer Objects (DTOs)

DTOs will define the data accepted and returned by application operations.

They will separate external API data structures from internal domain objects and database documents.

Examples include:

- RegisterUserDTO

- LoginDTO

- UpdateTutorProfileDTO

- SubmitTutoringRequestDTO

- SubmitReviewDTO

- TutorResponseDTO

DTOs will contain only the information necessary for their intended operations.

Database documents will not be returned directly to API consumers. Response DTOs must use explicit allow-lists so newly added database fields are not exposed automatically.

### 7.7 Input Validation

Validate all client-supplied data on the backend before invoking application operations. Client-side validation is only a usability aid.

Validation covers required fields, types and lengths, normalized phone numbers, rating and rate ranges, documented roles and statuses, ObjectId parameters, and upload restrictions. Public registration permits only parent and tutor roles; administrator accounts are provisioned separately.

### 7.8 Pagination, Filtering, and Sorting

Collection endpoints must define pagination and allow-listed filters and sorts. The server enforces a configured maximum page size (initial recommendation: 50), applies a stable tie-breaker (normally `_id`), and reports the effective page and limit. Confirm the maximum before release.

A recommended pagination format is:

GET /api/v1/tutors?page=1&limit=10

Tutor search may support parameters such as:

GET /api/v1/tutors?subject=Mathematics&gradeLevel=10&neighborhood=Ginjo&minRate=100&maxRate=300&sort=rating

Example paginated response:

{

"success": true,

"data": [],

"pagination": {

"page": 1,

"limit": 10,

"totalItems": 45,

"totalPages": 5

}

}

### 7.9 API Versioning Strategy

Use URI-based versioning. The initial version is `/api/v1`; introduce `/api/v2` for breaking changes. Compatible additions may remain in v1.

Released mobile clients may remain in use; apply the compatibility policy in Section 7.15.

### 7.10 Error Handling and Response Format

The backend will use centralized error-handling middleware. Each request also receives a correlation ID, returned in a response header and included in server logs; clients may provide a valid request ID only if the server validates and safely handles it.

Errors will follow a consistent structure.

Each error includes a machine-readable code (for example VALIDATION_FAILED) in addition to the human-readable message, so the frontend can translate messages.

Example:

{

"success": false,

"code": "VALIDATION_FAILED",

"message": "Validation failed",

"errors": [

{

"field": "phoneNumber",

"message": "A valid phone number is required"

}

]

}

Internal stack traces, database details, and secrets must not be returned to clients in production.

The application layer will communicate application-level errors, while the Presentation Layer will translate them into appropriate HTTP responses.

### 7.11 API Documentation with OpenAPI/Swagger

Maintain an OpenAPI specification and Swagger UI for every implemented endpoint. Document methods, parameters, request and response schemas, authentication, status codes, and error codes; update the specification with each API change.

### 7.12 API Security

Authentication, role and ownership authorization, validation, secure document handling, HTTPS, and restricted administration apply to the API. Implementation requirements are specified in Part VIII.

### 7.13 Rate Limiting

Apply configurable rate limits to login, registration, password operations, tutor search, and report submission. Return 429 when a limit is exceeded. Because carrier networks may share public IP addresses, monitor false positives during the MVP pilot and adjust limits if legitimate users are blocked.

### 7.14 Idempotency

State-changing operations must be safe against retries and duplicate side effects. Use conditional state transitions and database constraints where appropriate; introduce idempotency keys for operations where a retry could create duplicate resources. Do not assume POST requests are inherently idempotent.

### 7.15 Client Compatibility Policy

The mobile app and administrator dashboard share the API. Since installed mobile versions may continue to be used, changes within `/api/v1` must remain backward compatible.

New optional fields and endpoints are compatible additions. Removing or renaming a field, changing its meaning, or otherwise breaking an existing contract requires a new API version (Section 7.9).

Clients identify their type in a request header; mobile requests also identify the app version. The server uses this information for client-specific authentication and version monitoring (Section 8.21).

Minimum-version enforcement is deferred beyond the MVP.

MVP updates use store releases; Expo over-the-air updates are not used (Section 9.15).

### 7.16 API Contract Rules

The following contract rules apply to every endpoint unless an explicit exception is documented.

#### Naming and representation

Use lower camelCase JSON properties and expose resource identifiers as `id`, never MongoDB `_id` or internal field names. Timestamps use ISO 8601 UTC. Enumerated values and casing must match the documented contract.

Use the success envelope in Section 7.5. Collections return `data` as an array and include pagination metadata when applicable. HTTP 204 responses have no body.

#### Authentication and session responses

Derive caller identity and role only from verified credentials, never request-supplied `userId` or `role`. Handle refresh credentials as specified in Part VIII. Refresh/logout must use the documented cookie attributes; credential and temporary-password responses include `Cache-Control: no-store`.

Never place tokens, temporary passwords, or other secrets in query strings. Return 401 for failed authentication and 403 for insufficient permission; use 404 for ownership failures when disclosure of resource existence would expose private information.

#### Pagination and query parameters

Document supported filters, sort fields, default order, and maximum page size. Enforce the maximum, reject malformed or unsupported values, use a stable secondary sort key (normally `_id`), and return the effective page and limit.

Allow-list filter and sort fields per endpoint. Never accept client-supplied MongoDB operators, field paths, or raw query fragments; ignore empty filters only where documented.

#### File uploads and downloads

Uploads use `multipart/form-data` and enforce the type, size, ownership, and content controls in Part VIII. Return only document metadata and processing status—not storage keys, paths, bucket names, or permanent public URLs. Mediate access through short-lived, authorized backend access; use the common error envelope for failures.

#### Error semantics

Use 400 for malformed requests or parameters, 422 for semantically invalid data, 401 for missing or invalid authentication, 403 for insufficient permission, 404 for missing or concealed resources, 409 for state conflicts, 413 for oversized uploads, 415 for unsupported media, 429 for rate limits, and 5xx for unexpected failures. Endpoint contracts may be more specific but must not conflict.

Validation errors identify fields by API property name. Never reveal whether a password or token was correct, or expose stack traces, database errors, internal exception names, or infrastructure details.

### 7.17 API Contract and Integration Testing

Before an endpoint is considered complete, its OpenAPI definition, implementation, and automated tests must agree. Tests must cover at least: the documented success response; missing and malformed fields; unauthenticated access; wrong-role access; resource ownership; invalid resource state transitions; not-found behavior; rate limiting where configured; and protection of sensitive fields.

Contract tests must verify response property names, data types, status codes, and error codes against the OpenAPI specification. Integration tests must use the same authorization and validation middleware as production routes. Tests for request and tutor endpoints must verify that list responses never expose phone numbers or service addresses, and that detailed access follows the request status and participant rules in Part VIII.

Every endpoint added or changed must update the OpenAPI specification and the relevant API tests in the same change. A change that removes, renames, or changes the meaning of a field must follow the versioning policy in Section 7.9 and the compatibility policy in Section 7.15.

## Backend modules and business rules

### 8.1 Security Architecture Overview

TutorLink applies security controls across the API, clients, database, and infrastructure to protect accounts, personal information, documents, and tutoring arrangements.

### 8.2 Authentication and Authorization

Parents/guardians and tutors register with a name, phone number, and password, then sign in with phone number and password. Phone numbers are not verified in the MVP and are not proof of identity.

The mobile app and administrator dashboard use the same API and credentials; their refresh-token transport differs as specified in Sections 8.5 and 8.21.

Every protected endpoint requires valid authentication.

### 8.3 Password Hashing and Management

Store passwords only as Argon2id hashes, with production parameters benchmarked before release. bcrypt is acceptable only if explicitly approved and configured with an appropriate work factor. Fast general-purpose hashes such as SHA-256 are prohibited for password storage.

Authenticated users can change their passwords.

Because phone numbers are unverified, administrator-assisted reset is a high-risk MVP process and follows the controls below.

- Only an administrator may reset an active Parent/Guardian or Tutor account through the audited endpoint in Section 7.3. Administrators cannot reset their own or another administrator’s password; maintainers reissue administrator credentials (Section 6.14).

- Identity must be checked in person using a team-approved procedure. A callback or knowledge of profile details is not sufficient; the registered number must not be changed on a phone request. Record the check securely. Otherwise, the user must register a new account with a new number.

- Do not reset suspended or deactivated accounts. A reset for an account involved in an open level 2 or 3 report requires safeguarding-contact approval.

- Generate a one-use temporary password with a cryptographically secure generator; it must contain at least 12 characters and expire within 24 hours. Return it once to the administrator for in-person handover. Never store or log it in readable form. The administrator’s temporary knowledge of it is a documented, time-limited MVP risk.

- Set mustChangePassword. Until the user changes it through PATCH /users/me/password, allow only logout and that password-change operation; other protected requests return 403 PASSWORD_CHANGE_REQUIRED. Enforce the normal password policy and reject reuse of the temporary password.

- Revoke all refresh tokens at reset. At the next login, show the user the reset date so an unexpected reset can be detected.

- Apply normal login rate limits (Section 7.13); flag a third reset for the same account within seven days for review (Section 8.20).

- Audit the administrator, account, verification method, and expiry time; never record the password or identity-check answers.

### 8.4 Role-Based Access Control (RBAC)

The three account roles are Parent/Guardian, Tutor, and Administrator.

Apply role checks and resource ownership checks; authentication alone never grants access to another user’s data.

Parents access only their profiles and requests; tutors access only their profiles, documents, and addressed requests. Only request parties may read a request; its service address is available only in Accepted or Completion Pending. Document owners and administrators may access supporting documents, with every administrator read audited. Only the parent of a Completed request may submit its single review. Administrator endpoints require the Administrator role. The endpoint matrix in Section 8.18 is authoritative.

### 8.5 Session and Token Management

Use short-lived JWT access tokens. Store refresh tokens as hashes server-side and revoke them on logout, password change, administrator-assisted reset, and suspension.

For the dashboard, issue refresh tokens only in an HttpOnly, Secure cookie with an explicitly selected SameSite policy. For mobile, return the refresh token in the response body and store it in device secure storage (Section 8.21). Set finite access-token, refresh-session, and dashboard-idle expiries before production.

Allow credentialed CORS only from the exact trusted dashboard origin; configure cookies for the deployed origin arrangement.

Check account status on every protected request so suspension or deactivation takes effect immediately.

### 8.6 Data Protection and Encryption

Use HTTPS for all production traffic.

Use MongoDB Atlas encryption for stored database data. Keep supporting documents in a private Supabase Storage bucket and stream them through the backend after owner or administrator authorization; never return storage URLs or keys. Allow PDF, JPEG, and PNG only. Enforce a 10 MiB (10,485,760-byte) per-file maximum from `DOCUMENT_MAX_UPLOAD_BYTES`. Validate extension, detected MIME type, file signature, and non-empty content. Generate storage keys server-side and do not retain original filenames. Enforce the category-to-document-type mapping in the shared storage contract.

### 8.7 Sensitive Information Handling

Protect learner addresses, credentials, supporting documents, and private contact details as sensitive data.

Share the exact service address only with the parent and tutor on an Accepted or Completion Pending request. Store it on the request, return it only in those statuses, and audit every read. Apply the contact-detail rules in Sections 5.7 and 8.19.

Show approved tutors’ general service neighborhoods, never their private residential addresses.

Free-text profiles, requests, and reviews may expose contact details prematurely. Treat this as an accepted MVP risk, addressed through reporting and moderation.

### 8.8 Secure API Communication

Use HTTPS for all production API communication.

Credentialed CORS is restricted to the trusted administrator dashboard origin. Mobile requests use access tokens and do not rely on browser cookies.

Keep secrets and database credentials in deployment secret management or protected environment configuration. Never commit them, embed them in client bundles, or log them. Separate production secrets from development/test secrets and document rotation.

### 8.9 Input Validation and Common Web Vulnerabilities

The backend must defend against:

- NoSQL injection through structured, allowlisted database operations; never evaluate client-supplied query objects.

- Cross-Site Scripting (XSS), using validation and context-appropriate output encoding.

- Cross-Site Request Forgery (CSRF): dashboard cookie-authenticated state changes require CSRF tokens and strict Origin checks, with appropriate SameSite settings. Mobile uses authorization headers. CORS is not an authorization control.

- Broken access control, through server-side role, ownership, and status checks.

- Malicious file uploads, through server-side content, type, and size validation.

- Brute-force login attempts, through rate limiting and monitoring.

Use secure response headers and generic production errors. Never expose stack traces, database details, secrets, or private record values.

### 8.10 Account Suspension and Access Control

Suspended and deactivated accounts cannot use restricted functionality.

### 8.11 Audit Logging

Record security-sensitive and administrative actions, including:

- Tutor profile approval and credential-verification decisions;

- Account suspension or deactivation and administrative account operations;

- Report and review moderation;

- Supporting-document views and downloads and administrator-assisted password resets;

- Automatic request completion or cancellation caused by tutor suspension;

- Administrative decisions and resulting status changes for Accepted requests affected by tutor suspension; and

Reads of exact service addresses. Each audit event identifies the actor, action, resource, and timestamp; Sections 8.11 and 8.20 define the full event and protection rules.

### 8.12 Security Monitoring and Incident Handling

Log application errors and suspicious activity.

Use the reporting and escalation procedure in Section 8.16 for abuse and safety concerns.

Handle incidents through investigation, containment, correction, and recovery.

### 8.13 Child Safeguarding Requirements

Because TutorLink connects adults for tutoring in a learner’s home but does not supervise sessions, safeguarding depends on data minimization, clear adult responsibilities, controlled disclosure, user guidance, and prompt escalation.

- Learners have no accounts and are never contacted by the platform. All platform communications go to the parent or guardian.

- Collect only matching information such as grade, subjects, and general neighborhood. Do not collect children’s photographs, school names, or daily routines.

- Tutors must be at least 18 and declare this at registration. Where submitted documents show age, administrators may check them; the platform does not otherwise verify age.

- Share exact addresses and private contact details only with the parent and accepted tutor (Sections 5.7 and 8.19).

- Before a first session, show parents guidance to be present or nearby, verify that the arriving person matches the tutor profile, use a shared area of the home, and report concerns promptly.

- Tutors accept a code of conduct: no direct contact with learners outside parent-arranged sessions, no recording or photography without parental consent, no disclosure of learner/household information, and no attendance under the influence of alcohol or other substances. Breaches may result in warnings or suspension under Section 8.16.

- Terms and help content must state that TutorLink is a connection platform, not a childcare service, and does not guarantee session safety or user conduct.

### 8.14 Parental Consent and Responsibilities

Parents and guardians act on behalf of learners and must be adults with parental or legal-guardian responsibility for each learner in a request.

- At registration, parents accept the Terms of Use and privacy notice and consent to processing the limited learner data needed for matching and to sharing that data and the service address with a tutor after acceptance. Tutors accept the Terms, privacy notice, and code of conduct. Store the accepted document version and timestamp; material document changes require renewed acceptance.

- Consent may be withdrawn by cancelling an arrangement or deactivating the account. Handle retained records under Sections 6.12 and 8.17, subject to applicable Ethiopian data-protection requirements.

Parents remain responsible for:

- Deciding whether to engage a tutor and considering the profile and limits of credential review (Section 8.15);

- Being present or reachable during sessions and confirming the tutor’s identity at the first session;

- Sharing only information about the learner and household needed for the arrangement; and

- Reporting concerns promptly and contacting police or emergency services directly where a child may be in danger (Section 8.16).

### 8.15 Tutor Verification Limitations

Credential verification is a manual administrator review of submitted documents (Section 5.5), not a background check.

“Credentials reviewed” means the documents appeared consistent with the tutor’s claimed category and qualifications. It does not establish that:

- the tutor passed a criminal background check or obtained police clearance;

- the tutor’s identity is guaranteed (phone numbers are unverified and an identity document is not always required);

- the tutor’s character, conduct, or suitability to work with children was assessed; or

- TutorLink endorses the tutor or guarantees session safety.

Administrators do not contact issuing institutions in the MVP; forged or altered documents may go undetected.

Label the status “Credentials reviewed” with: “Documents were reviewed by TutorLink administrators. This is not a background check.” Otherwise show “Not yet verified”. Do not describe tutors or verification as “safe”, “trusted”, “vetted”, or “certified”.

Criminal background and police-clearance checks are outside the MVP. Show these limitations alongside the parent safety guidance (Section 8.13).

### 8.16 Safety Reporting and Escalation

Parents and tutors can report a user or review from relevant profile, request, or help screens. A report contains a reason category and optional explanation; apply the three handling levels in Table 13.

*Table – Report levels and required handling*

- Designate a named safeguarding contact and deputy to handle level 2 and 3 reports.

- Initial targets: level 3 as soon as an administrator becomes aware, level 2 within one business day, and level 1 within five business days. Confirm targets before launch. State clearly that TutorLink is not an emergency service and administrators are not available around the clock.

- Keep reports confidential: administrators can see them, the reported user is not told the reporter’s identity, and good-faith reporting is not penalized.

- For level 2 or 3 matters and lawful authority requests, preserve related reports, audit entries, request records, and supporting documents; suspend applicable deletion until the matter is closed.

- Audit each decision, its reason, and the responsible administrator; notify affected parties through the platform.

### 8.17 Sensitive Document Retention

Collect supporting documents only to review a tutor’s claimed category and retain them only as long as necessary. Table 14 sets the initial retention policy, subject to review before launch against applicable Ethiopian data-protection requirements.

*Table – Sensitive document retention rules*

- A scheduled, idempotent job deletes the storage object first, then marks metadata deleted and clears the storage reference. Retry failures and audit each deletion without document content.

- Only administrators conducting verification may access documents, through short-lived access; audit every read. Administrators must not copy or forward documents outside TutorLink.

- Never place document content, identity numbers, or revealing filenames in logs or notifications.

- Apply the same retention limits to backups; the production backup plan (Section 9.11) must prevent deleted documents from persisting beyond the agreed period.

### 8.18 Endpoint Authorization Matrix

For every protected endpoint, apply checks in this order before reading or changing data: authentication, account status, mandatory-password-change restriction, role, resource ownership, and required resource status.

- Default deny: endpoints absent from Table 15 are not exposed. Add each new endpoint to the matrix before release.

- Derive userId and role from the verified token, never from client-supplied body or query values; reject or ignore such values.

- Return 401 for unauthenticated requests, 403 for wrong role or suspended/deactivated accounts, 404 for resources the caller does not own or cannot access, and 409 for invalid resource status (Section 7.4).

- Return only caller-authorized fields. Never expose password hashes, refresh tokens, or document storage references. Contact details follow Section 8.19.

- The unauthenticated health check (Section 9.10) returns availability only. The scheduler endpoint (Section 9.14) accepts its secret credential only, never user/admin tokens; neither exposes personal data.

*Table – Endpoint authorization matrix*

Automated tests must cover each matrix rule: allowed access succeeds; wrong role, ownership, or resource status is rejected (Section 10.7).

### 8.19 Contact-Detail Access After Completion

Share the other party’s phone number and exact service address only to coordinate an accepted arrangement. Access is determined from the current request status on every read, as shown in Table 16.

*Table – Contact-detail access by request status*

- Return these details only in GET /requests/:id to the request parties, with Cache-Control: no-store. Never include them in search results, lists, notifications, reviews, reports, errors, or logs.

- Read phone numbers from the other party’s account at request time; do not copy them into request, review, report, or notification records. Store the address only in the request’s serviceAddress field.

- After completion or cancellation, both parties retain the request, status history, and other party’s name. The parent may review a Completed request, and either party may report the other without contact details.

- Administrators never receive the other party’s phone number or service address through request endpoints. User management may show a registered number only when needed for account administration; it is not proof of identity. Disclose information to authorities only through the lawful-request process (Section 8.16).

- Do not return details belonging to deactivated accounts. A suspended tutor cannot sign in. During suspension review, the parent’s access to an Accepted request continues until the administrator decides; cancellation ends access (Section 6.12).

- Delete serviceAddress 30 days after completion or cancellation using an idempotent scheduled job; audit the deletion without recording the address. Suspend deletion while a Section 8.16 hold applies. The 30-day period is an initial policy subject to pre-launch review.

- TutorLink cannot prevent users from saving details already disclosed. The code of conduct prohibits contact with learners outside the parent-arranged engagement; misuse is reportable. Help content must explain this limitation.

### 8.20 Sensitive-Data Audit Logging

The audit log must support investigations without becoming a repository of sensitive data.

*Table – Audit events for sensitive data*

- Each event records an id, UTC timestamp, actor id or SYSTEM, actor role, fixed action, resource type/id, outcome, reason code, correlation id, and client IP address.

- Never log passwords, temporary passwords, tokens, hashes, addresses, phone numbers, identity numbers, document content or filenames, or review/report text. Use resource ids. Limit administrator notes and warn against entering personal details.

- Write the audit event before returning an address, contact detail, or document. If the write fails, deny the read. Record other events in the same operation where practical and raise an error on failure.

- Audit records are append-only. The API database role may insert/read but not update/delete them; a separate maintenance role handles expiry.

- The MVP has no audit-log API. Named maintainers review records through restricted database access, excluding administrators reviewing their own actions.

- Flag for review: three or more resets for one account in seven days, repeated denied reads of addresses/documents by one account, or unusually high administrator document/account access. For the first three months, a maintainer reviews reset and denied-access events weekly.

- The initial retention period is 12 months. Retain records linked to open level 2/3 reports or lawful requests until closure. Review this policy and backup handling before launch against applicable Ethiopian data-protection requirements.

### 8.21 Mobile Authentication and Secure Token Storage

- Mobile authentication uses the shared login API; the administrator dashboard retains the cookie-based approach in Section 8.5.

- Mobile users sign in with phone number and password; numbers are unverified in the MVP.

- A documented, server-validated client indicator selects token transport only (dashboard cookie or mobile response body). It never changes authorization; userId and role come from the verified token.

- Keep access tokens in memory and refresh tokens in Expo SecureStore (Android Keystore). Never store tokens in plain local storage, logs, or URLs.

- Refresh-token rotation is not included in the MVP. This deliberate trade-off requires hashed server-side storage, finite expiry, per-session binding, and revocation under Section 8.5. Record the selected expiry and review rotation for a later release. If introduced, invalidate the prior token atomically and revoke the session family on reuse.

- Revoke refresh tokens on logout, password change, administrator-assisted reset, and suspension. On refresh failure, clear local tokens and return the user to login.

- Use HTTPS for mobile traffic and apply the same login rate limits as other clients (Section 7.13).

### 8.22 Administrator Account Protection

Provision individual administrator accounts only; shared accounts and public administrator registration are prohibited. Limit access to named team members with a current need and revoke it promptly when that need ends.

MFA is strongly recommended as a production release requirement. Decide and document the method before launch. Deferring MFA requires explicit risk acceptance; passwords and audit review are not equivalent protection.

Only the controlled maintainer process may assign administrator roles. Administrators cannot change their own role, status, or password through account-management operations.

### 8.23 Dashboard Cookie and Cross-Site Request Forgery Controls

Set the dashboard refresh cookie as HttpOnly and Secure, with a narrow Path and an explicit SameSite value confirmed for production domains. If SameSite=None is required, Secure and a separate CSRF token are mandatory.

For every cookie-authenticated state change, validate a CSRF token and the request Origin. GET, HEAD, and OPTIONS must not mutate state. Never expose the refresh token to JavaScript, local storage, URLs, or logs. Credentialed CORS must allow only the exact dashboard origin; wildcard origins are prohibited.

### 8.24 File Upload and Document Access Controls

Route tutor uploads through backend authorization and validation. Confirm ownership, permitted document category, size, and file content before writing to private storage; generate storage keys server-side.

Authorize every download at the time of access and stream the file through the backend. Do not issue signed URLs or expose storage keys. Deleted or held files must not remain accessible through existing download routes.

### 8.25 Security Verification and Release Gate

Before release, automate tests for unauthenticated and wrong-role access; cross-account/request ownership; contact visibility across every request status; suspended/deactivated accounts; reset restrictions and mandatory password change; refresh revocation; dashboard CSRF/Origin rejection; upload type/signature/size rejection; private document access; and audit-write failure before sensitive data is returned. Denied responses must not reveal whether another user’s record exists.

The release review must verify HTTPS, separated production secrets, least-privilege database credentials, private object storage, CORS allow-list, cookie settings, rate limits, security headers, backup access controls, and clean logs. Any unresolved issue that could expose a child’s information, identity document, phone number, or service address blocks release unless owners explicitly document risk acceptance.

### 8.26 Security Decisions to Confirm Before Production

Record before production: access- and refresh-token expiry/session lifetime; dashboard idle timeout; password policy; Argon2id parameters or approved bcrypt work factor; upload size and accepted signatures; dashboard/API origins; SameSite and CSRF mechanisms; administrator MFA decision; and the in-person identity-check procedure for resets.

These are configuration decisions, not permission to weaken access rules. Review document and audit retention, incident contacts, and applicable Ethiopian data-protection requirements before launch (Sections 8.12, 8.16, 8.17, and 8.20).

## Infrastructure and deployment

### 9.1 Infrastructure Architecture Overview

TutorLink uses separately hosted mobile and administrator clients, an Express API, MongoDB Atlas, and private object storage. Clients access application data only through the versioned HTTPS API; the backend is the authority for business rules and access control.

### 9.2 Development, Testing, and Production Environments

Maintain isolated Development, Testing, and Production environments with separate databases, storage buckets, credentials, API origins, and configuration. Development and Testing use the providers in Section 9.14 for implementation and academic demonstration; production providers and capacity require a separate approval.

The first mobile release milestone is Android distribution through a Google Play testing track. Google Play production publication and iOS release are later phases (Section 9.15).

### 9.3 Dashboard and Backend Hosting Architecture

Build the React administrator dashboard as static assets and host it separately from the Node.js/Express backend. The dashboard and mobile app call the backend through their environment-specific API URL. Configure browser CORS to allow only the approved dashboard origin; CORS is not an authorization control.

The production host must support the required private-file access pattern, reliable scheduled execution (directly or through an external scheduler), suitable regional hosting, operational monitoring, and recovery capabilities. The scheduler arrangement is specified in Sections 9.9 and 9.14.

### 9.4 Database Hosting and Connectivity

MongoDB Atlas hosts the database. The backend connects using a secret connection string over TLS; mobile and dashboard clients must never connect directly to MongoDB. The development environment uses Atlas M0; select a production tier based on capacity, backup, availability, and security requirements.

### 9.5 Environment Variables and Configuration Management

Keep environment-specific settings and secrets in the hosting providers’ secret/configuration stores: database URI, authentication and scheduler secrets, object-storage credentials, API settings, and allowed dashboard origin. Do not commit secrets to Git or expose them in logs. Mobile-bundled API URLs and other client configuration are public values and must contain no credentials.

### 9.6 File and Document Storage

Store uploaded tutor documents and supported files in private cloud object storage; MongoDB stores metadata and object references only. Development uses private Supabase Storage. Production storage remains unapproved; any selected provider must support private buckets and backend-authorized streaming. Never store uploads on the Render filesystem, which is ephemeral.

### 9.7 Logging and Monitoring

Centralize backend application logs and monitor availability, error rates, resource use, database/storage failures, and scheduled-job outcomes. Logs must exclude passwords, tokens, document contents, exact service addresses, and unnecessary personal data. Alerting thresholds, log retention, and the monitoring provider remain TBD before production.

### 9.8 Caching Strategy

Do not add a cache to the MVP without measured evidence of a performance bottleneck. If needed, cache only suitable non-sensitive data with explicit expiry and invalidation rules; never use caching to bypass authorization or expose private profile, request, contact, or document data.

### 9.9 Background Jobs and Scheduled Tasks

The backend must expose protected, non-public scheduled operations for three idempotent, bounded maintenance tasks:

Automatic completion: find requests still in Completion Pending whose completionPendingAt is at least seven full days old. Use the backend UTC clock and an atomic conditional status update. Only the invocation that changes the status may create the audit entry and notify both parties. A rejection followed by a new completion request resets the seven-day period because completionPendingAt is updated. Late or missed runs postpone completion; they must never complete a request early.

Address cleanup: clear serviceAddress from requests in Completed or Cancelled for 30 days, subject to any approved hold, and record the deletion without recording the address (Section 8.19).

Document retention: delete supporting documents according to the approved retention rules in Section 8.17. Audit-record expiry is a separate restricted maintenance operation under Section 8.20. Each task must be independently idempotent and bounded so one task failure does not prevent the others from running.

### 9.10 Health Checks

Expose a health endpoint that distinguishes basic process liveness from readiness of critical dependencies. Do not expose secrets, internal configuration, or sensitive diagnostic details in public responses.

### 9.11 Backup and Recovery

Configure production database backups and recovery objectives before launch. Document who can restore, the restore procedure, and the required validation steps; test restoration before production and periodically thereafter. The development Atlas M0 cluster is not relied upon for backup or recovery, and its data is re-creatable.

### 9.12 Deployment Strategy

Deploy the backend, administrator dashboard, and mobile application independently. Before each deployment, verify the target environment, API URL, database, storage bucket, secrets, CORS origin, and health checks. Never point a test build at production data by default.

### 9.13 Release and Rollback Strategy

Test changes before release and retain the last known-good backend and dashboard versions. Roll back a faulty server-side deployment where possible. Database migrations must use a backward-compatible sequence so the previous backend and supported released mobile clients continue to work. Mobile apps already installed cannot be rolled back; correct a faulty release by publishing a new version.

### 9.14 Infrastructure and Deployment Decisions

The following providers are selected for Development, Testing, and academic demonstration only. Their free plans are not a production availability or capacity commitment.

*Table – Infrastructure providers and services*

Use HTTPS for all client-to-API traffic. Configure the backend CORS allowlist for the deployed dashboard origin; mobile requests are not governed by browser CORS.

MongoDB Atlas stores application records. Supabase Storage stores uploaded files in the private `tutorlink-documents-dev` development bucket; the Render filesystem is ephemeral and must not be used for uploads. Stream files through the backend after authorization; do not expose signed URLs or storage keys. The production provider remains open.

Cloudflare Cron Triggers invoke a Cloudflare Worker, which calls a protected backend maintenance endpoint every 15 minutes. The Worker contains no business logic. Protect the endpoint with a replaceable secret stored in Cloudflare and Render; reject user/admin tokens and log rejected calls. Give requests enough time for a Render cold start, retry failures with backoff, and process bounded batches. Missed runs defer work; atomic backend conditions prevent early transitions and duplicate notifications/audit entries. The same trigger may invoke all three independently idempotent maintenance tasks.

Use the backend UTC clock for eligibility. Record each invocation outcome and surface repeated failures through monitoring. A restricted audit-maintenance database role is mandatory in production; where the development M0 tier cannot support it, enforce append-only audit behavior at application level and document the limitation.

Before production, separately approve provider region/data residency, service tier and capacity, private-storage access, backup/recovery, monitoring, scheduler reliability, security controls, retention, regulatory obligations, and operating cost. Provider integrations remain behind application interfaces to support migration.

### 9.15 Mobile Build, Signing and Distribution

Build the mobile app with Expo EAS Build and distribute signed Android App Bundles. Keep signing credentials out of Git and restrict access to named maintainers. The first milestone is a Google Play testing track; production Android and iOS releases are later phases. Configure each build with its environment API URL; bundled configuration is public. MVP updates use store releases only; Expo over-the-air updates are not used.

### 9.16 CI/CD and Release Process

CI/CD provider and deployment automation remain TBD. Until selected, follow this controlled release sequence:

1. Open a pull request to the integration branch (Section 10.10).

2. Run automated checks and tests; obtain the required review and approval before merging.

3. Deploy the backend and dashboard to the intended environment and verify health checks and smoke tests.

4. Build the mobile app with EAS Build and submit it to the Android testing track when a mobile release is required.

5. Record the release version, environment, migration status, test result, and rollback decision. Apply Section 9.13 if a server-side release fails.

### 9.17 Failure Scenarios

Database unavailable: return a generic retryable API error without exposing infrastructure details; recover using Section 9.11.

Object storage unavailable: fail upload/view operations safely while keeping unrelated platform functions available; do not fall back to public or local storage.

Backend cold start: clients show a loading state, use an appropriate timeout, and allow retry. The free Render service may take about one minute to wake.

Scheduler failure or delay: postpone eligible maintenance until the next successful run; never bypass eligibility checks or duplicate side effects.

Invalid client request: return the documented machine-readable API error. Rejected refresh token: clear local tokens and require login (Sections 7.10 and 8.21).

### 9.18 Observability and Operations

For the MVP, maintain operational visibility through structured application logs, health checks, and a recorded release/deployment log. Record scheduler start/end, task counts, failures, retries, and duration without personal data. Define an owner and escalation path for production incidents, plus alert thresholds, log retention, uptime objectives, and incident communications before production; these operational choices remain TBD.

Logs and audit records must not contain passwords, access/refresh tokens, or unnecessary personal data (Section 8.20). Application logs support diagnosis; audit records provide the protected business/security history and must not be treated as interchangeable.

## Development and Git workflow

### 10.1 Project Folder Structure

Organize the Expo mobile app and React administrator dashboard by feature; follow the backend structure defined in Parts IV and V.

### 10.2 Coding Standards

Use consistent formatting, readable code, and clear separation of responsibilities. Keep business logic out of UI components and HTTP controllers.

Enforce the project formatter and linter in pull requests and CI.

### 10.3 Naming Conventions

- Variables, functions, and object fields: camelCase.

- Classes, types, and React components: PascalCase.

- Constants: UPPER_SNAKE_CASE for fixed shared values.

- Database fields: camelCase.

- API resource paths: plural nouns, following Part VII.

### 10.4 Error and Exception Handling

Use the centralized backend error middleware and API error contract in Part VII. Controllers translate application outcomes into HTTP responses; domain and application layers remain HTTP-independent.

### 10.5 Input Validation Guidelines

Validate and normalize all untrusted input on the backend, including query parameters, identifiers, and uploaded files. Apply authorization and business rules separately.

Client-side validation improves usability; it is never a security boundary.

### 10.6 Logging Guidelines

Use structured diagnostic logs with severity and a correlation ID. Never log passwords, tokens, phone numbers, service addresses, private document content, or fields prohibited by Section 8.20.

### 10.7 Testing Requirements

The test suite must cover:

- Unit tests for domain rules and use cases.

- Integration tests for repositories, database constraints, and module boundaries.

- API contract tests, including validation and error responses.

- Authentication and authorization, including role, ownership, and status rules.

- Mobile and administrator-dashboard component tests.

- Manual tests on real Android devices, including sign-in and secure token storage (Section 8.21).

- Compatibility tests for supported released app versions (Section 7.15).

- End-to-end tests for registration, tutor approval, discovery, request acceptance, and completion/review.

- For every endpoint in Section 8.18, test permitted access, wrong role, non-owner, and invalid status.

- Test scheduled completion, address clearing, and document-retention jobs for idempotency, repeated execution, and delayed or missed runs.

### 10.8 Code Review Guidelines

Review every pull request for:

- Correctness and scope.

- Readability and maintainability.

- Security, privacy, and authorization.

- Architectural and module boundaries.

- Relevant tests and documentation updates.

### 10.9 Git Workflow and Branching Strategy

TutorLink uses a Git-based workflow with main as the production-ready branch and staging as the shared integration branch. All shared changes must enter protected branches through reviewed pull requests.

Branch responsibilities:

- main: protected branch containing stable, release-ready code.

- staging: shared integration branch where approved task changes are combined and tested.

- feature/*: branches for implementing new features; create them from the latest staging.

- fix/*: branches for correcting bugs; create them from the latest staging.

- docs/*: branches for documentation changes; create them from the latest staging.

- hotfix/*: urgent production fixes created from main when required.

Development workflow:

1. Create a task branch from the latest staging.

1. Implement the assigned change and run the relevant tests on the task branch.

1. Submit a pull request from the task branch targeting staging.

1. Review the pull request and require relevant checks to pass before merging.

1. Test the integrated changes on staging.

1. Merge approved release changes from staging into main through a reviewed pull request.

Do not commit directly to protected branches. For a production hotfix, create the hotfix branch from main, review and merge it into main, then synchronize the fix back into staging so the branches remain consistent.

### 10.10 Technical Documentation

Keep concise, current documentation for:

- local setup and environment configuration,

- API contracts and database design,

- architecture decisions and constraints,

- test execution,

- deployment, release, and rollback.

## Development and Git workflow

### 11.1 Delivery Approach

Deliver the MVP in seven dependency-ordered phases. Each phase includes its backend work and the mobile or administrator interface needed to exercise it. Complete and test a phase before building dependent workflows; record deviations and unresolved decisions rather than silently changing scope.

### 11.2 Phase 1 — Foundation

- Set up the Expo/React Native mobile app, React administrator dashboard, Node.js/Express API, MongoDB Atlas connection, repository, environment configuration, and agreed Clean Architecture/module boundaries. Establish automated build, lint, and test commands.

Exit gate: all three applications run in the development environment; the API connects to the database; a documented health check and initial CI checks pass.

### 11.3 Phase 2 — Authentication and Accounts

- Implement registration, login, password hashing, token/session handling for mobile and dashboard, account management, and server-enforced role/permission checks. Derive user identity and role from validated credentials, never from client-supplied fields. Apply the authorization matrix in Section 8.18.

Exit gate: role-specific access and denial cases pass automated tests; credentials and sessions are not exposed in logs or client storage.

### 11.4 Phase 3 — Tutor Profiles and Review

- Implement tutor profile creation/editing, private supporting-document upload, administrator profile review, credential verification as a separate decision, and public-profile visibility rules. Enforce document access and retention/deletion rules in Section 8.17.

Exit gate: only approved profiles appear in discovery; verification status is distinct from profile approval; private documents cannot be accessed by unauthorized users.

### 11.5 Phase 4 — Tutor Discovery

- Implement tutor search, allowlisted filters and sorting, relevance ranking, profile details, and accurate approval/verification indicators.

Exit gate: search returns only eligible public profiles, applies supported filters consistently, and does not disclose private contact details or documents.

### 11.6 Phase 5 — Requests and Arrangements

- Implement request submission, tutor acceptance/decline, cancellation, parent/tutor completion confirmation, and the scheduled seven-day automatic-completion process. Apply status-based contact and service-address access, including scheduled address clearing, as defined in Section 8.19.

Exit gate: valid and invalid state transitions, concurrent updates, duplicate job execution, contact-access revocation, and address cleanup are tested.

### 11.7 Phase 6 — Reviews, Notifications, and Administration

- Implement eligible reviews/ratings, in-app notifications, report submission and moderation, administrator account/report controls, dashboard statistics, and protected audit logging. Keep notification delivery within the MVP scope; push, SMS, and email delivery are excluded.

Exit gate: review eligibility and moderation rules are enforced; administrative actions are authorized and auditable; notification failures do not undo the underlying business operation.

### 11.8 Phase 7 — Verification and MVP Release

- Run unit, integration, API-contract, authorization, privacy, and end-to-end workflow tests. Resolve release-blocking defects; configure production secrets, backups, monitoring, and recovery procedures; deploy the backend and administrator dashboard; distribute the Android build through a Google Play testing track (Section 9.15). Perform a backup-restore check before accepting production data.

Exit gate: all MVP completion criteria below pass, critical security/privacy tests pass, operational checks are documented, and the team approves the release.

### 11.9 MVP Completion Criteria

The MVP is complete when all of the following are demonstrated in the deployed MVP environment:

- Parents and tutors can register, authenticate, and manage their accounts.

- Tutors can submit profiles and private supporting documents; administrators can approve profiles and separately verify credentials.

- Parents can discover eligible tutors and submit requests; tutors can accept or decline; both parties can confirm completion.

- Contact details are shared only with eligible arrangement participants after acceptance and are revoked on cancellation or completion; service addresses are available only in the permitted arrangement states.

- Eligible parents can submit reviews; users receive in-app notifications; administrators can manage accounts and reports through the dashboard.

- The Android app is available to testers through a Google Play testing track, and the backend and administrator dashboard are deployed.

- Core workflows, authorization, privacy, scheduled jobs, backup/restore, and security checks pass their release tests.

### 11.10 Release Boundaries

Milestone 1 is the MVP testing release: Android testing-track distribution plus the deployed backend and administrator dashboard. Google Play production publication and an iOS production release are later milestones with dates to be determined. A public product website, offline mode, push notifications, SMS/email delivery, online tutoring, and payment processing remain outside the MVP.

### 11.11 Risks and Decisions

- Free-tier provider limits (high likelihood, medium impact): cold starts and limited backup capability are acceptable for development/demonstration only; select production providers before production launch (Section 9.14).

- Android testing-track delay (medium/medium): verify current Google Play testing requirements early. Owner: Ayana.

- Unverified phone numbers (high/medium): an account is not proof of identity; apply administrator review and safeguarding controls (Sections 8.2 and 8.13–8.16). Owner: Anwar.

- Administrator availability (medium/medium): review and verification queues depend on administrator capacity; confirm coverage before pilot launch. Owner: to be assigned.

- Missed in-app notifications (medium/low): users may not see updates while away from the app; document this MVP limitation and reassess push delivery later.

- Shared mobile IP addresses (medium/low): IP-based rate limits may affect testers behind shared networks; monitor false positives and tune limits without weakening abuse protection (Section 7.13). Owner: Anwar.

- Open decisions before production: approve measurable performance/availability targets (Section 1.11), select production hosting/providers (Section 9.14), confirm operational and administrator coverage, and obtain document review/approval sign-off. Bilisomsa is the document reviewer; Obsa is the approver; sign-off is pending.

### 11.12 Implementation Ownership

Named implementation owners are listed in the table. Proposed reviewers must be confirmed by the team; a reviewer does not replace the responsible implementer. Observability ownership remains TBD. Ayana currently owns the Google Play testing track, subject to team confirmation. Risk owners are stated above where assigned.

## Technical tables from the source document

> The following tables are transcribed from the source DOCX. Some tables contain repeated cells because the original document uses merged cells; repeated labels are retained where necessary to preserve row meaning.

### Source table 1

| Field | Value |
| --- | --- |
| Document title | TutorLink Project Technical Documentation |
| Project | TutorLink — Home-Based Tutoring Connection Platform |
| Version | 4.3 |
| Document owner | JDEVELOPER Team |
| Prepared by | JDEVELOPER Team |
| Advisor / Mentor | Obsa (title to be confirmed) |
| Status | Pending team review and formal approval |
| Last updated | 4 December 2026 |
| Project location | Jimma, Ethiopia |

### Source table 2

| Version | Date | Author | Summary |
| --- | --- | --- | --- |
| 1.0 | 28 November 2026 | JDEVELOPER Team | Initial project technical document |
| 2.0 | 4 December 2026 | JDEVELOPER Team | Revised project direction: Android-first mobile application and separate administrator dashboard |
| 2.1 | 4 December 2026 | JDEVELOPER Team | Consolidated implementation-ready blueprint covering requirements, architecture, modules, database, API, security, deployment, development, MVP delivery, and future evolution; front matter and document consistency updated. |

### Source table 3

| Role | Name | Signature | Date |
| --- | --- | --- | --- |
| Prepared by | JDEVELOPER Team | ________________________ | ________________ |
| Reviewer (proposed; confirm role) | Bilisomsa | ________________________ | ________________ |
| Approver (proposed; confirm role) | Obsa | ________________________ | ________________ |

### Source table 4

| Project | TutorLink, a home-based tutoring connection platform for Jimma city, Ethiopia. |
| --- | --- |
| Problem | Finding private tutors depends on informal channels such as word of mouth and social media groups. This leads to fragmented information, limited trust signals, inefficient communication, and limited visibility for tutors (Section 1.2). |
| Solution | An Android-first mobile application, supported by a separate web-based administrator dashboard, that connects parents or guardians with approved local tutors for in-person tutoring at the student's home (Section 1.3). |
| Users | Parents or guardians, tutors, and administrators. Students are not independent users (Sections 3.2 and 3.3.1). |
| Business model | Free for parents and tutors in the MVP. No commissions, premium features, or payments are implemented, and TutorLink acts only as an intermediary (Section 1.3). |
| Core MVP workflow | Tutor submits a profile and documents; an administrator approves the profile; a parent searches, filters, and sends a request; the tutor accepts or declines; contact details are shared only while the arrangement is active; completion is confirmed by both parties (or automatically after 7 days); the parent may then rate and review the tutor. |
| Architecture | A modular monolith following Clean Architecture, with a React Native (Expo) mobile app, a separate React administrator dashboard, and a REST API (/api/v1) (Parts II to IV). |
| Technology | MERN stack: MongoDB Atlas with Mongoose, Express, React, and Node.js. Development providers: Cloudflare Pages, Render, MongoDB Atlas, Supabase Storage, and Cloudflare Cron Triggers (Sections 3.14 and 9.14). |
| Key safeguards | Administrator approval before a profile is public; per-endpoint role-based authorization (Section 8.18); contact and address access tied to request status (Section 8.19); document retention rules (Section 8.17); sensitive-data audit logging (Section 8.20). |
| MVP success criteria | Defined in Section 1.10. |

### Source table 5

| ID | Requirement | Priority | Related feature |
| --- | --- | --- | --- |
| FR-01 | The system shall let parents/guardians and tutors register with a full name, phone number and password, and shall give each account exactly one role. | High | A. Registration and authentication |
| FR-02 | The system shall let users log in with their phone number and password. | High | A. Registration and authentication |
| FR-03 | The system shall store passwords only as secure hashes and shall use short-lived access tokens, with the refresh token kept in secure device storage on mobile and in an httpOnly cookie on the dashboard. | High | A. Registration and authentication |
| FR-04 | The system shall let authenticated users change their passwords. | High | A. Registration and authentication |
| FR-05 | The system shall handle forgotten passwords through administrator-assisted identity verification and password reset. | High | A. Registration and authentication |
| FR-06 | The system shall create and manage administrator accounts separately, and administrators shall sign in only to the administrator dashboard. | High | A. Registration and authentication |
| FR-07 | The system shall let tutors create and edit a profile with their name, picture, category, education, institution or qualification, experience in years, optional gender, subjects, grade levels, languages, neighborhoods, availability, and rates with pricing units. | High | B. Tutor profile management |
| FR-08 | The system shall require at least one supporting educational or identity document, appropriate to the tutor category, with a profile. | High | B. Tutor profile management |
| FR-09 | The system shall publish minor profile changes immediately, hold material changes for administrative review, keep the approved profile visible while changes are pending (unless the change affects the validity of the approval), and reset the credential status to Pending when the category, qualifications, institution or documents change. | High | B. Tutor profile management |
| FR-10 | The system shall let administrators review tutor profiles before they are visible and request corrections when information is incomplete or inaccurate. | High | C. Profile approval and credential verification |
| FR-11 | The system shall let administrators review supporting documents and manage credential verification statuses separately from profile approval. | High | C. Profile approval and credential verification |
| FR-12 | The system shall display a credential verification indicator and shall not grant verified status on document submission alone. | High | C. Profile approval and credential verification |
| FR-13 | The system shall let logged-in parents search and filter tutors by subject, grade level, neighborhood, budget, tutor gender preference, language and preferred schedule. | High | D. Tutor discovery and search |
| FR-14 | The system shall rank search results by relevance, prioritizing subject and grade match, then neighborhood match, then language and other preferences, then ratings and completed engagements. | High | D. Tutor discovery and search |
| FR-15 | The system shall let parents sort results by highest rated, lowest price, highest price and most experienced. | High | D. Tutor discovery and search |
| FR-16 | The system shall include only approved profiles in search results, and tutor search and profile details shall require a logged-in account. | High | D. Tutor discovery and search |
| FR-17 | The system shall show on each tutor card the picture, name, education level or category, institution or qualification, subjects, grade levels, languages, rates, neighborhoods, average rating, number of reviews and credential verification indicator. | High | D. Tutor discovery and search |
| FR-18 | The system shall let parents submit a tutoring request to a selected tutor with the learner’s grade level, subjects, academic needs and objectives, neighborhood, preferred schedule, optional language and tutor gender preferences, and additional requirements. | High | E. Tutoring requests |
| FR-19 | The system shall leave the exact home address out of the initial request, let the parent add an optional service address after the tutor accepts, show it only to that parent and tutor while the arrangement is Accepted or Completion Pending, and write every read of it to the audit log. | High | E. Tutoring requests |
| FR-20 | The system shall keep a request and its resulting arrangement as one record with the statuses Pending, Accepted, Completion Pending, Declined, Withdrawn, Cancelled and Completed, and shall reject invalid status transitions. | High | F. Arrangement status management |
| FR-21 | The system shall let tutors accept or decline pending requests and let parents withdraw pending requests. | High | F. Arrangement status management |
| FR-22 | The system shall let either party cancel an accepted arrangement and record which party cancelled, and shall cancel pending requests automatically when the tutor is suspended. | High | F. Arrangement status management |
| FR-23 | The system shall let one party mark an arrangement as completed and let the other party confirm completion or reject it, which returns the arrangement to Accepted. | High | F. Arrangement status management |
| FR-24 | The system shall confirm completion automatically when the other party has not responded within 7 days. | High | F. Arrangement status management |
| FR-25 | The system shall let parents with an arrangement in the Completed state give a 1–5 star rating and optional written feedback, whether the arrangement was completed through mutual confirmation or automatic completion after seven full days without a response. | Medium | G. Ratings and reviews |
| FR-26 | The system shall let administrators review and moderate reported or inappropriate reviews. | Medium | G. Ratings and reviews |
| FR-27 | The system shall create in-app notifications for new requests, request acceptance or decline, parent withdrawal of a pending request, arrangement cancellations, completion confirmation requests, completion rejection, automatic completion after 7 days, and availability of the review option; the app retrieves them from the API, with no push notifications in the MVP. | Medium | H. Notifications |
| FR-28 | The system shall let administrators view registered users and tutor profiles and view basic statistics: registered users, approved tutors and tutoring requests. | High | I. Administrative management |
| FR-29 | The system shall let administrators suspend or deactivate user accounts. | High | I. Administrative management |
| FR-30 | The system shall provide all administrator functions defined in FR-10 to FR-12, FR-26, FR-28 to FR-29, and FR-32 to FR-33 through a separate web dashboard that uses the same backend API; administrators shall not directly edit tutor-provided profile information. | High | I. Administrative management |
| FR-31 | The system shall let users report inappropriate behavior or content with a reason and an optional explanation. | High | J. Reporting and moderation |
| FR-32 | The system shall let administrators review reports and dismiss them, issue warnings, request corrections, or suspend accounts temporarily or permanently. | High | J. Reporting and moderation |
| FR-33 | The system shall review reports that raise a child-safety concern first and allow immediate suspension while the review continues. | High | J. Reporting and moderation |

### Source table 6

| ID | Acceptance criteria | Verified by |
| --- | --- | --- |
| FR-01 | AC-01.1 A parent/guardian or a tutor can register with a full name, phone number and password, and the new account has exactly one role. AC-01.2 Registration with a missing full name, phone number or password is rejected with a validation error in the format of Section 7.10, and no account is created. AC-01.3 Registration with a phone number that already has an account is rejected and creates no second account. | API; Mobile UI |
| FR-02 | AC-02.1 Login with a correct phone number and password succeeds and returns an access token and a refresh token. AC-02.2 Login with a wrong password or an unknown phone number is rejected with the same response for both cases. AC-02.3 Login attempts above the configured rate limit are refused with 429 (Section 7.13), including from the mobile application. | API; Mobile UI |
| FR-03 | AC-03.1 No stored password is readable: the database holds only a bcrypt or Argon2 hash (Section 8.3). AC-03.2 Access tokens are short-lived and are kept in memory on mobile. The mobile refresh token is kept in Expo SecureStore and the dashboard refresh token is an httpOnly, Secure cookie (Sections 8.5 and 8.21). Refresh tokens are stored hashed on the server. AC-03.3 After logout, a password change, an administrator-assisted reset or a suspension, the old refresh token can no longer obtain an access token. | API; Mobile UI; Dashboard UI |
| FR-04 | AC-04.1 An authenticated user can change their password. Afterwards the old password no longer logs in and the new one does. AC-04.2 PATCH /users/me/password without valid authentication returns 401. AC-04.3 A user who signs in with an administrator-issued temporary password is required to change it. | API; Mobile UI |
| FR-05 | AC-05.1 Only an administrator can issue a temporary password (POST /admin/users/:id/password-reset). Other callers receive 403. AC-05.2 The temporary password has at least 12 characters, works once, expires after 24 hours, is returned once with Cache-Control: no-store, and is not written to any log. AC-05.3 The request returns 403 when the target is an administrator account and 409 when the account is suspended or deactivated. AC-05.4 Every reset is written to the audit log, and a third reset of the same account within seven days is flagged for review (Section 8.20). AC-05.5 Manual check: the administrator procedure in Section 8.3 (callback to the registered number and two account details) is followed and recorded. | API; Manual |
| FR-06 | AC-06.1 Public registration cannot create an administrator account. POST /auth/register accepts only the parent and tutor roles. AC-06.2 An administrator can sign in to the dashboard and uses the same /api/v1 endpoints as the mobile application. AC-06.3 An administrator who signs in to the mobile application sees a message that directs them to the dashboard. | API; Dashboard UI; Mobile UI |
| FR-07 | AC-07.1 A tutor can create a profile containing every field in FR-07, including rates with a pricing unit, and read it back with GET /tutors/me. AC-07.2 A tutor can edit their own profile. A tutor cannot read or change another tutor's profile through the /tutors/me endpoints. AC-07.3 A profile picture is accepted only if its file type and size are within the allowed list (Section 8.6). | API; Mobile UI |
| FR-08 | AC-08.1 A profile with no supporting document cannot be submitted for review (POST /tutors/me/submit returns a validation error). AC-08.2 A document is accepted only if its file type and size are within the allowed list, and it is stored in the private bucket with no public URL (Section 8.6). AC-08.3 A document type that is not on the accepted list for the tutor's category is rejected. The lists are still to be defined before launch (Section 5.5). | API; Mobile UI |
| FR-09 | AC-09.1 Editing a minor field (description, availability, rates, subjects, grade levels, languages, service areas) shows the new value in search and on the profile immediately. AC-09.2 Editing a material field (category, qualifications, institution, supporting documents, full name, profile picture) creates a pending revision. The approved profile stays visible with its old values until an administrator decides. AC-09.3 Changing the category, qualifications, institution or documents resets credentialStatus to Pending. Changing only the full name or picture does not. AC-09.4 A rejected revision leaves the approved profile unchanged. | API; Mobile UI; Dashboard UI |
| FR-10 | AC-10.1 Profiles with approvalStatus Submitted appear in GET /admin/tutors/pending. An administrator can approve, reject or request changes. AC-10.2 A profile is not visible to parents until its approvalStatus is Approved. AC-10.3 After a request for changes, the tutor sees approvalStatus ChangesRequested through GET /tutors/me/review-status. | API; Dashboard UI |
| FR-11 | AC-11.1 An administrator can open or download a tutor's submitted documents (GET /admin/tutors/:id/documents). Other roles cannot. AC-11.2 An administrator can set credentialStatus (PATCH /admin/tutors/:id/verification) without changing approvalStatus, and can change approvalStatus without changing credentialStatus. AC-11.3 credentialStatus accepts only None, Pending, Verified, Rejected and ChangesRequested. | API; Dashboard UI |
| FR-12 | AC-12.1 A profile whose credentialStatus is Verified shows the label “Credentials reviewed” with the note in Section 8.15. Any other approved profile shows “Not yet verified”. AC-12.2 Submitting a document alone leaves credentialStatus at Pending. AC-12.3 The interface text contains none of the words “safe”, “trusted”, “vetted” or “certified” in connection with a tutor or with verification. | API; Mobile UI |
| FR-13 | AC-13.1 A logged-in parent can filter by subject, grade level, neighborhood, budget, tutor gender preference, language and preferred schedule, and every result matches all the filters supplied. AC-13.2 A search with no filters returns Approved profiles, paginated as in Section 7.8. | API; Mobile UI |
| FR-14 | AC-14.1 Using prepared test profiles, results are ordered by subject and grade match first, then neighborhood match, then language and other preferences, then ratings and completed engagements. AC-14.2 With the same filters, the same data gives the same order on every call. | API |
| FR-15 | AC-15.1 Each sort option (highest rated, lowest price, highest price, most experienced) returns results in that order. AC-15.2 Changing the sort option changes only the order, not which tutors are returned. | API; Mobile UI |
| FR-16 | AC-16.1 A tutor whose approvalStatus is Draft, Submitted, Rejected, ChangesRequested or Suspended does not appear in search results and is not returned by GET /tutors/:id. AC-16.2 Search and tutor-detail requests without a valid login return 401. | API |
| FR-17 | AC-17.1 Each result card shows the picture, name, education level or category, institution or qualification, subjects, grade levels, languages, rates, neighborhoods, average rating, number of reviews and credential indicator. AC-17.2 No card, and no search response, contains a phone number or address (Section 8.19). | Mobile UI |
| FR-18 | AC-18.1 A parent can submit a request to an Approved tutor with the details listed in FR-18. The request is stored as Pending and the tutor receives an in-app notification. AC-18.2 A request that lacks a required field is rejected with a validation error and nothing is stored. AC-18.3 A second Pending request from the same parent to the same tutor is rejected (Section 6.9). AC-18.4 A tutor account cannot submit a request, and a request to a suspended tutor is rejected. | API; Mobile UI |
| FR-19 | AC-19.1 The request-creation form and endpoint have no field for the exact home address. AC-19.2 After acceptance the parent can set serviceAddress with PATCH /requests/:id/address. AC-19.3 serviceAddress is returned only by GET /requests/:id, only to the parent and the tutor on that request, and only while the status is Accepted or Completion Pending. Any other user receives 404. AC-19.4 Every read of serviceAddress is written to the audit log. AC-19.5 The address is deleted 30 days after the request becomes Completed or Cancelled (Section 8.19). | API; Mobile UI |
| FR-20 | AC-20.1 A request and its arrangement are one record that takes only the seven statuses in FR-20. AC-20.2 Every transition not allowed in Section 5.7 (for example Declined to Accepted, Completed to Cancelled, or Pending to Completion Pending) is rejected with 409 and leaves the status unchanged. | API |
| FR-21 | AC-21.1 The tutor on a Pending request can accept it (status Accepted) or decline it (status Declined), and the parent is notified. AC-21.2 A suspended tutor cannot accept a request. AC-21.3 A parent can withdraw their own Pending request (status Withdrawn). Withdrawing an Accepted request returns 409. AC-21.4 A user who is not a party to the request receives 404 for each of these actions. | API; Mobile UI |
| FR-22 | AC-22.1 Either party can cancel an Accepted arrangement. The status becomes Cancelled and the record stores which party cancelled and when, and the other party is notified. AC-22.2 Cancelling removes both parties' access to the phone number and the service address immediately. AC-22.3 When a tutor is suspended, that tutor's Pending requests become Cancelled with cancelledBy SYSTEM and reason TUTOR_SUSPENDED. | API; Mobile UI |
| FR-23 | AC-23.1 Either party can mark an Accepted arrangement as completed. The status becomes Completion Pending, completionPendingAt is set and the other party is notified. AC-23.2 The other party can confirm (status Completed) or reject (status returns to Accepted, and the first party is notified). The party who marked it cannot confirm it. AC-23.3 Either party can cancel while the status is Completion Pending, and the cancellation takes precedence. | API; Mobile UI |
| FR-24 | AC-24.1 A request that has been Completion Pending for at least seven full days since completionPendingAt becomes Completed on the next scheduled run, and both parties are notified. AC-24.2 If completion was rejected and requested again, the seven days count from the new completionPendingAt. AC-24.3 Running the process twice produces no second completion or notification, and each automatic completion is written to the audit log (Section 9.9). | API; Scheduled-job test |
| FR-25 | AC-25.1 The parent on a Completed request can submit a 1 to 5 star rating with optional written feedback. AC-25.2 A review is rejected for a request that is not Completed, for a rating outside 1 to 5, for a second review of the same request, and for any user who is not the parent on the request. AC-25.3 The tutor's average rating and number of reviews include the new review. | API; Mobile UI |
| FR-26 | AC-26.1 An administrator can view reported reviews and moderate a review (PATCH /admin/reviews/:id). Other roles receive 403. AC-26.2 The outcome of a moderation decision is reflected in GET /tutors/:id/reviews. | API; Dashboard UI |
| FR-27 | AC-27.1 Each event in FR-27 creates one in-app notification for the right recipient, with no duplicates. AC-27.2 GET /notifications returns only the caller's notifications. A notification can be marked read singly or all at once. AC-27.3 No push notification is sent in the MVP. | API; Mobile UI |
| FR-28 | AC-28.1 An administrator can list registered users (GET /admin/users) and view tutor profiles. Other roles receive 403. AC-28.2 The dashboard shows the numbers of registered users, approved tutors and tutoring requests, and they match the database counts. | API; Dashboard UI |
| FR-29 | AC-29.1 An administrator can suspend, reactivate or deactivate an account (PATCH /admin/users/:id/status). AC-29.2 A suspended or deactivated user is refused on the next protected request even if the access token has not expired, and their refresh tokens are revoked. AC-29.3 A suspended tutor's profile no longer appears in search. | API; Dashboard UI |
| FR-30 | AC-30.1 Every administrator function in FR-10 to FR-12, FR-26, FR-28 to FR-29, and FR-32 to FR-33 is available in the dashboard through the same /api/v1 backend as the mobile application. AC-30.2 No endpoint lets an administrator change a tutor's profile fields. Administrators can only approve, reject or request changes. AC-30.3 The backend accepts credentialed cross-origin requests from the dashboard origin only (Section 8.5). | API; Dashboard UI |
| FR-31 | AC-31.1 A signed-in parent or tutor can report a user or a review from the tutor profile and from the request details, choosing a reason category and adding an optional explanation. AC-31.2 A report without a reason category is rejected. AC-31.3 The report form and help content state that TutorLink is not an emergency service (Section 8.16). AC-31.4 The reported user cannot see who made the report. | API; Mobile UI |
| FR-32 | AC-32.1 An administrator can list reports (GET /admin/reports) and dismiss, warn, request corrections or suspend the account temporarily or permanently. Other roles receive 403. AC-32.2 Each decision, its reason and the administrator who made it are written to the audit log. | API; Dashboard UI |
| FR-33 | AC-33.1 Reports with a safety concern (level 2) are listed ahead of standard (level 1) reports in the administrator queue. AC-33.2 An administrator can suspend the tutor immediately while a safety report stays open for review. AC-33.3 A level 3 report shows the reporter a message to contact the police or emergency services directly. AC-33.4 While a level 2 or level 3 report is open, the related reports, audit entries, request records and documents are excluded from automatic deletion (Section 8.17). | API; Dashboard UI; Manual |

### Source table 7

| Actor | Main responsibilities |
| --- | --- |
| Parent/Guardian | Search for tutors, submit requests, manage arrangements, and provide reviews |
| Tutor | Manage tutor profile, submit supporting documents, respond to requests, and maintain availability |
| Administrator | Review profiles and documents, manage accounts, moderate reports, and monitor the platform |

### Source table 8

| Component | Responsibility | Responsibility |
| --- | --- | --- |
| Mobile App Build and Distribution | Expo; Google Play | Expo EAS Build; Google Play Console testing track |
| Authentication and User Management | Registration, login, account management, and access control | Registration, login, account management, and access control |
| Parent/Guardian Management | Parent-related account information and operations | Parent-related account information and operations |
| Tutor Management | Tutor account and profile operations | Tutor account and profile operations |
| Tutor Profile and Verification | Profile management, document submission, and administrative review | Profile management, document submission, revision history, and administrative review |
| Tutor Search and Filtering | Searching, filtering, sorting, and retrieving tutor profiles | Searching, filtering, sorting, and retrieving tutor profiles |
| Tutoring Requests and Arrangements | Request submission, acceptance, decline, cancellation, and completion confirmation | Request submission, acceptance, decline, cancellation, and completion confirmation |
| Reviews and Ratings | Review submission, retrieval, and moderation support | Review submission, retrieval, and moderation support |
| Notifications | Creating and retrieving in-app notifications | Creating and retrieving in-app notifications |
| Administration and Moderation | Administrative operations, user management, and content moderation | Administrative operations, user management, and content moderation |

### Source table 9

| Architectural Component | Technology | Purpose |
| --- | --- | --- |
| Clients | React Native (Expo) mobile app; React administrator dashboard | User interface and client-side applications |
| Backend Runtime | Node.js | Executes backend application code |
| Backend Framework | Express.js | Handles HTTP requests and API routing |
| Database | MongoDB | Document-oriented database technology |
| Database Hosting | MongoDB Atlas | Cloud database hosting and management |
| API Communication | REST over HTTPS | Communication between client applications and backend |
| Data Exchange | JSON | Request and response data format |
| Document Storage | Cloud Object Storage | Stores uploaded tutor supporting documents |

### Source table 10

| Status | Description |
| --- | --- |
| Pending | The request is awaiting the tutor's response. |
| Accepted | The tutor has accepted the request. |
| Completion Pending | One party has marked the arrangement as completed and is waiting for the other party to respond. |
| Declined | The tutor has declined the request. |
| Withdrawn | The parent withdrew the request while it was Pending. |
| Cancelled | The request or arrangement has been cancelled. When a party cancels an accepted arrangement, the record stores who cancelled it (cancelledBy) and when. A Pending request cancelled automatically because the tutor was suspended stores cancelledBy = SYSTEM and the cancellation reason TUTOR_SUSPENDED. An Accepted arrangement cancelled by an administrator after a suspension review stores cancelledBy = ADMIN and the same reason. |
| Completed | The other party confirmed completion, or the 7-day confirmation period expired. |

### Source table 11

| Source Module | Target Module | Purpose |
| --- | --- | --- |
| Parent/Guardian | Tutor Search and Filtering | Search and retrieve tutors. |
| Parent/Guardian | Tutoring Request and Arrangement | Submit and manage tutoring requests. |
| Tutor | Tutor Profile and Verification | Submit profile information and supporting documents. |
| Tutor | Tutoring Request and Arrangement | Respond to tutoring requests and manage arrangements. |
| Tutoring Request and Arrangement | Notification | Generate request and arrangement notifications. |
| Tutoring Request and Arrangement | Tutor Profile and Verification | Check that the tutor’s profile is approved. |
| Tutoring Request and Arrangement | User and Authentication | Check that the accounts are active. |
| Review and Rating | Tutoring Request and Arrangement | Verify arrangement completion and review eligibility. |
| Review and Rating | Tutor | Communicate rating changes so the Tutor Module can update its rating summary. |
| Tutor Search and Filtering | Tutor Profile and Verification | Retrieve approved profiles and verification information. |
| Tutor Search and Filtering | Tutor | Retrieve subjects, rates, service areas, availability, and the aggregated rating summary. |
| Tutor Profile and Verification | Notification | Notify tutors of approval, rejection, correction requests, and credential results. |
| Administration and Moderation | User and Authentication | Manage account status and administrative account operations. |
| Administration and Moderation | Tutor Profile and Verification | Review profiles and credentials. |
| Administration and Moderation | Tutoring Request and Arrangement | Retrieve request statistics, apply suspension effects, and record administrative decisions on Accepted requests. |
| Administration and Moderation | Notification | Notify users of warnings and suspensions. |
| Administration and Moderation | Review and Rating | Moderate reported reviews. |

### Source table 12

| Collection | Purpose |
| --- | --- |
| users | Shared account and authentication data, canonical unique phone number, role and account status, accepted terms version/time, and mustChangePassword. Never store plaintext passwords or reusable tokens. |
| parentProfiles | Parent-specific information needed for tutoring requests; keyed by unique userId. |
| tutorProfiles | Tutor profile data, subjects, grade levels, bounded weekly availability windows, positive ETB rates and pricing unit, service areas, approvalStatus, credentialStatus, publishedProfile snapshot, and optional currentRevisionId; keyed by unique userId. |
| profileRevisions | Versioned initial submissions and material profile updates, their review lifecycle, document-change references, and append-only submitted snapshots. |
| verificationDocuments | Private supporting-document metadata, owning tutorId, storage object key, document type, per-document status (Pending, Verified, Rejected, or ChangesRequested), and lifecycle timestamps. File bytes remain in private object storage. Accepted types are StudentEnrollmentProof or AcademicTranscript for CurrentUniversityStudent; DegreeCertificate or AcademicTranscript for UniversityGraduate; and TeachingQualificationCertificate or DegreeCertificate for QualifiedTeacher. National identity documents are not accepted for the initial release. |
| tutoringRequests | One document per request and its subsequent arrangement lifecycle. Stores parentId, tutorId, status, cancellation details, completionPendingAt and completionPendingBy, optional serviceAddress, and up to 50 actor-aware statusHistory entries. |
| reviews | Rating and written feedback, with requestId and tutorId; one review per request. Moderation uses Visible/Hidden status and decision metadata. |
| notifications | In-app notifications addressed to one user, with eventType, message, optional related resource, read state, creation time, and a unique deduplication key for retry safety. |
| reports | User-submitted reports with a private reporterUserId, targetType/targetId, reason category, handling level, optional explanation, status, resolver, resolution note, and retention-hold state. |
| auditLogs | Append-only records of administrative and security actions, including actor, action, target, timestamp, outcome, and correlation id. Warnings and correction requests are typed moderation actions. |

### Source table 13

| Collection | Indexed Fields | Purpose |
| --- | --- | --- |
| users | phoneNumber (unique) | Canonical phone number; account lookup and duplicate prevention. |
| users | role, status | Role-based administration and account filtering; validate selectivity against real queries. |
| parentProfiles | userId (unique) | Enforce at most one parent profile per user. |
| tutorProfiles | userId (unique) | Enforce at most one tutor profile per user. |
| tutorProfiles | approvalStatus, account status (query through users) | Support approved/active tutor discovery; evaluate whether a denormalized active flag is justified before adding it. |
| tutorProfiles | subjects; gradeLevels; serviceAreas (separate indexes as justified) | Support tutor search filters. These are array fields; do not combine multiple array fields in one compound multikey index. |
| tutorProfiles | credentialStatus | Support verification-state filtering where used by administration. |
| profileRevisions | tutorId, revisionNumber (unique) | Enforce ordered per-tutor revision history without duplicate revision numbers. |
| profileRevisions | status, revisionType | Support the administrator review queue. |
| verificationDocuments | tutorId, status | Load a tutor’s documents and verification queue efficiently. |
| tutoringRequests | parentId, createdAt | Parent request history, sorted newest first. |
| tutoringRequests | tutorId, status, createdAt | Tutor request queues by status and recency. |
| tutoringRequests | status, completionPendingAt | Find arrangements due for automatic completion; use a stable due-time query. |
| tutoringRequests | parentId, tutorId (unique partial index where status = Pending) | Prevent more than one Pending request for the same parent/tutor pair. |
| reviews | tutorId, createdAt | Retrieve a tutor’s reviews in chronological order. |
| reviews | requestId (unique) | Enforce at most one review per tutoring request. |
| notifications | userId, isRead, createdAt | Retrieve a user’s unread and recent notifications. |
| reports | status, handlingLevel, createdAt | Prioritize open reports and safety-related moderation queues. |
| auditLogs | targetType, targetId, createdAt; actorUserId, createdAt | Support restricted audit investigation by target or actor. Confirm retention and access patterns before adding further indexes. |

### Source table 14

| Resource | Method | Endpoint | Purpose |
| --- | --- | --- | --- |
| Authentication | POST | /api/v1/auth/register | Register a parent or tutor. |
| Authentication | POST | /api/v1/auth/login | Authenticate a user. Mobile clients receive the refresh token in the response body (Section 8.21). |
| Authentication | POST | /api/v1/auth/refresh | Issue a new access token using the refresh token: the cookie for the administrator dashboard, or the request body for the mobile application (Section 8.21). |
| Authentication | POST | /api/v1/auth/logout | Log out a user. |
| Authentication | GET | /api/v1/auth/me | Retrieve current user. |
| Users | PATCH | /api/v1/users/me | Update account information. |
| Users | PATCH | /api/v1/users/me/password | Change password. |
| Parents | GET | /api/v1/parents/me | Retrieve parent profile. |
| Parents | PATCH | /api/v1/parents/me | Update parent profile. |
| Parents | POST | /api/v1/parents/me | Create parent profile. |
| Tutors | GET | /api/v1/tutors/me | Retrieve own tutor profile. |
| Tutors | PATCH | /api/v1/tutors/me | Update tutor information. |
| Tutors | POST | /api/v1/tutors/me | Create tutor profile (draft). |
| Tutors | POST | /api/v1/tutors/me/submit | Submit profile or pending revision for review. |
| Tutors | GET | /api/v1/tutors/me/review-status | View profile approval and credential status. |
| Tutors | POST | /api/v1/tutors/me/picture | Upload profile picture. |
| Tutors | GET | /api/v1/tutors/:id | Retrieve approved tutor details. |
| Tutor Search | GET | /api/v1/tutors | Search and filter tutors. |
| Verification | POST | /api/v1/tutors/me/documents | Submit one file and a category-allowed documentType as multipart fields `file` and `documentType`. |
| Verification | GET | /api/v1/tutors/me/documents | List own document metadata and statuses. |
| Verification | GET | /api/v1/tutors/me/documents/:docId/content | Stream an owned document after authorization. |
| Verification | PUT | /api/v1/tutors/me/documents/:docId | Replace a document using multipart fields `file` and `documentType`. |
| Verification | DELETE | /api/v1/tutors/me/documents/:docId | Remove a document. |
| Requests | POST | /api/v1/requests | Submit tutoring request. |
| Requests | GET | /api/v1/requests | Retrieve relevant requests. |
| Requests | GET | /api/v1/requests/:id | Retrieve request details. |
| Requests | PATCH | /api/v1/requests/:id/accept | Accept a request. |
| Requests | PATCH | /api/v1/requests/:id/decline | Decline a request. |
| Requests | PATCH | /api/v1/requests/:id/cancel | Cancel a request or arrangement. |
| Requests | PATCH | /api/v1/requests/:id/withdraw | Withdraw a Pending request (parent). |
| Requests | PATCH | /api/v1/requests/:id/address | Set or update the optional service address (parent). |
| Requests | PATCH | /api/v1/requests/:id/complete | Mark an accepted arrangement as completed (moves it to Completion Pending). |
| Requests | PATCH | /api/v1/requests/:id/complete/confirm | Confirm completion (other party). |
| Requests | PATCH | /api/v1/requests/:id/complete/reject | Reject completion; returns the arrangement to Accepted. |
| Reviews | POST | /api/v1/reviews | Submit a review. |
| Reviews | GET | /api/v1/tutors/:id/reviews | Retrieve tutor reviews. |
| Reports | POST | /api/v1/reports | Report a user or a review. |
| Reference data | GET | /api/v1/reference | Retrieve neighborhoods, subjects, and grade levels. |
| Notifications | GET | /api/v1/notifications | Retrieve notifications. |
| Notifications | PATCH | /api/v1/notifications/:id/read | Mark notification as read. |
| Notifications | PATCH | /api/v1/notifications/read-all | Mark all notifications as read. |
| Administration | GET | /api/v1/admin/users | View users. |
| Administration | GET | /api/v1/admin/tutors/pending | View profiles awaiting review. |
| Administration | PATCH | /api/v1/admin/tutors/:id/approval | Approve or reject a profile. |
| Administration | GET | /api/v1/admin/tutors/:id/documents | List submitted document metadata. |
| Administration | GET | /api/v1/admin/tutors/:id/documents/:docId/content | Stream a submitted document after authorization. |
| Administration | PATCH | /api/v1/admin/tutors/:id/verification | Set credential verification status. |
| Administration | PATCH | /api/v1/admin/tutors/:id/revision | Approve or reject a pending revision, or request corrections. |
| Administration | GET | /api/v1/admin/reports | View submitted reports. |
| Administration | PATCH | /api/v1/admin/reports/:id | Resolve or dismiss a report. |
| Administration | PATCH | /api/v1/admin/reviews/:id | Moderate a review. |
| Administration | PATCH | /api/v1/admin/users/:id/status | Suspend, reactivate, or deactivate an account. |
| Administration | PATCH | /api/v1/admin/requests/:id/suspension-review | Record the administrative decision (continue or cancel) on an Accepted request affected by a tutor suspension. |
| Administration | POST | /api/v1/admin/users/:id/warnings | Issue a warning to a user. |
| Administration | POST | /api/v1/admin/users/:id/password-reset | Administrator-assisted password reset (audited). |
| Administration | GET | /api/v1/admin/statistics | Retrieve basic statistics. |

### Source table 15

| Method | Purpose |
| --- | --- |
| GET | Retrieve resources. |
| POST | Create resources or initiate operations. |
| PUT | Replace a resource. |
| PATCH | Partially update a resource or perform a state transition. |
| DELETE | Delete a resource when deletion is permitted. |

### Source table 16

| Status | Meaning |
| --- | --- |
| 200 | Request successful. |
| 201 | Resource successfully created. |
| 204 | Request successful with no response body. |
| 400 | Invalid request. |
| 401 | Authentication required or invalid. |
| 403 | Insufficient permissions. |
| 404 | Resource not found. |
| 409 | Conflict with the current resource state. |
| 422 | Request data is semantically invalid. |
| 429 | Too many requests. |
| 500 | Internal server error. |
| 413 | Upload exceeds the configured size limit. |
| 415 | Unsupported media type. |

### Source table 17

| Level | Examples | Required handling |
| --- | --- | --- |
| 1. Standard | A misleading profile, an inappropriate review, or spam. | Handled in the normal report queue. The administrator can dismiss the report, issue a warning, request corrections, or suspend the account (Section 8.16). |
| 2. Safety concern | Inappropriate or unsafe behavior toward a learner or parent, harassment, or a credible concern about a child’s welfare. | Reviewed before level 1 reports. The administrator may suspend the tutor immediately while the review continues, with the effects described in Section 6.12. The parent is notified of the outcome. |
| 3. Urgent or serious | Suspected abuse, or a child in immediate danger. | The reporter is told to contact the police or emergency services directly. The administrator suspends the tutor immediately, preserves the evidence, and escalates to the designated safeguarding contact. The platform cooperates with lawful requests from the authorities. |

### Source table 18

| Situation | Retention rule |
| --- | --- |
| Document uploaded but not submitted for review | The file is deleted 30 days after the upload. |
| Document reviewed (verified or rejected) | The file is deleted from storage 30 days after the decision. Only the document type, the outcome, the decision time, and the reviewing administrator are kept in the metadata and the audit log. |
| Document replaced by the tutor | The replaced file is deleted 30 days after the replacement is decided. |
| Account closed or deactivated, or deletion requested by the tutor | The files are deleted within 30 days, or earlier on request once any hold has ended. |
| Unresolved (Open or Under Review) level 2 or level 3 report, or a lawful request from the authorities | Deletion is suspended for the files of the affected tutor until the matter is closed. The hold and its release are recorded in the audit log. |

### Source table 19

| Endpoint | Role | Ownership and status conditions |
| --- | --- | --- |
| Authentication and account | Authentication and account | Authentication and account |
| POST /auth/register | None | Creates a Parent/Guardian or Tutor account only; an administrator account cannot be created here. Rate-limited. |
| POST /auth/login | None | Rejects suspended and deactivated accounts. Rate-limited (Section 7.13). |
| POST /auth/refresh | None (refresh cookie) | The refresh token must be valid and not revoked, and the account must be active. |
| POST /auth/logout | Any user | Revokes the caller’s own refresh token. Allowed while a password change is required. |
| GET /auth/me | Any user | Returns the caller’s own account only. |
| PATCH /users/me | Any user | Own account only. Role, status, and mustChangePassword cannot be changed here. |
| PATCH /users/me/password | Any user | Requires the current or temporary password. Revokes the caller’s other refresh tokens. Allowed while a password change is required. |
| Profiles and documents | Profiles and documents | Profiles and documents |
| GET, POST, PATCH /parents/me | Parent | Own parent profile only. POST only if no profile exists. |
| GET, POST, PATCH /tutors/me | Tutor | Own tutor profile only. Changes follow the profile update rules in Section 5.4. |
| POST /tutors/me/submit | Tutor | Own profile, and only from a status that allows submission (Section 5.5). |
| GET /tutors/me/review-status | Tutor | Own profile only. |
| POST /tutors/me/picture | Tutor | Own profile. File type and size limits apply (Section 8.6). |
| POST, GET /tutors/me/documents; PUT, DELETE /tutors/me/documents/:docId | Tutor | Own documents only; a document that belongs to another tutor returns 404. File type and size limits apply (Section 8.6). Responses carry metadata and status, never a storage reference. |
| GET /tutors/me/documents/:docId/content | Tutor | Ownership required; only documents in an eligible storage state may be streamed. |
| Tutor discovery and reference data | Tutor discovery and reference data | Tutor discovery and reference data |
| GET /tutors | Any user | Login required. Returns only approved profiles of tutors whose accounts are active. |
| GET /tutors/:id | Any user | Login required. Approved tutors with active accounts only. Shows service neighborhoods, never addresses or contact details. |
| GET /reference | Any user | Read-only reference data. |
| Requests and arrangements | Requests and arrangements | Requests and arrangements |
| POST /requests | Parent | The parent creates requests for their own account only. The tutor must be approved and active. |
| GET /requests | Parent, Tutor | A parent sees only their own requests. A tutor sees only requests addressed to them. Lists never contain contact details or the service address. |
| GET /requests/:id | Parent, Tutor, Administrator | The parent or tutor on the request, or an administrator; anyone else gets 404. Contact details and the service address follow Section 8.19, and administrators never receive them. |
| PATCH /requests/:id/accept; PATCH /requests/:id/decline | Tutor | The tutor on the request, with an active account. Status must be Pending. |
| PATCH /requests/:id/withdraw | Parent | The parent on the request. Status must be Pending. |
| PATCH /requests/:id/cancel | Parent, Tutor | A party to the request. Status must be Accepted or Completion Pending. The record stores cancelledBy. |
| PATCH /requests/:id/address | Parent | The parent on the request. Status must be Accepted or Completion Pending (Section 8.19). Every change is audit-logged. |
| PATCH /requests/:id/complete | Parent, Tutor | A party to the request. Status must be Accepted. |
| PATCH /requests/:id/complete/confirm; PATCH /requests/:id/complete/reject | Parent, Tutor | The party who did not start the completion. Status must be Completion Pending. |
| Reviews, reports, and notifications | Reviews, reports, and notifications | Reviews, reports, and notifications |
| POST /reviews | Parent | The parent of the request. Status must be Completed. One review per request. |
| GET /tutors/:id/reviews | Any user | Login required. Reviews of approved tutors with active accounts. Reviews removed by moderation are not returned. |
| POST /reports | Parent, Tutor | Reports a user or a review the caller can see, never the caller’s own account. Rate-limited. |
| GET /notifications; PATCH /notifications/:id/read; PATCH /notifications/read-all | Any user | Own notifications only; another user’s notification returns 404. |
| Administration (every endpoint below requires the administrator role; any other role gets 403) | Administration (every endpoint below requires the administrator role; any other role gets 403) | Administration (every endpoint below requires the administrator role; any other role gets 403) |
| GET /admin/users | Administrator | Account details needed for administration. Never password hashes or tokens. |
| GET /admin/tutors/pending; PATCH /admin/tutors/:id/approval; PATCH /admin/tutors/:id/verification; PATCH /admin/tutors/:id/revision | Administrator | The profile must be awaiting the decision requested. Every decision is audit-logged. |
| GET /admin/tutors/:id/documents | Administrator | Lists metadata for a tutor whose documents are under review or still within the retention period (Section 8.17). |
| GET /admin/tutors/:id/documents/:docId/content | Administrator | Requires review permission and retention eligibility; backend streams the file and audit-logs every read (Section 8.20). |
| GET /admin/reports; PATCH /admin/reports/:id | Administrator | Level 2 and level 3 reports are handled as set out in Section 8.16. |
| PATCH /admin/reviews/:id | Administrator | Moderates a reported review. |
| PATCH /admin/users/:id/status | Administrator | A reason is required. The target cannot be the caller’s own account or another administrator account. |
| PATCH /admin/requests/:id/suspension-review | Administrator | Accepted request whose tutor is suspended; otherwise 409 (Section 7.3). |
| POST /admin/users/:id/warnings | Administrator | The target is a Parent/Guardian or Tutor account. |
| POST /admin/users/:id/password-reset | Administrator | The target is an active Parent/Guardian or Tutor account, and the conditions in Section 8.3 are met. |
| GET /admin/statistics | Administrator | Aggregate counts only. |

### Source table 20

| Request status | Other party’s phone number | Service address |
| --- | --- | --- |
| Pending | Not available | Not available |
| Declined or Withdrawn | Not available | Not available |
| Accepted | Available to the parent and the tutor on the request | Available to them if the parent entered it |
| Completion Pending | Available to the parent and the tutor on the request | Available to them if the parent entered it |
| Completed | Not available. Access ends when the request becomes Completed. | Not available. Access ends when the request becomes Completed. |
| Cancelled | Not available. Access ends immediately. | Not available. Access ends immediately. |

### Source table 21

| Event | Recorded when | Detail recorded |
| --- | --- | --- |
| Contact details or service address returned | Each response to GET /requests/:id that contains either one. | The request, the role of the reader, and which of the two were returned. |
| Service address set, changed, or cleared | Each change and each scheduled deletion. | The request. The address value is not recorded. |
| Supporting document opened or downloaded | Each read by an administrator. | The tutor, the document id, and the document type. No file name. |
| Document deleted, hold placed or released | Each event (Section 8.17). | The tutor, the document id, and the reason for the hold. |
| Administrator-assisted password reset | Each reset (Section 8.3). | The administrator, the account, the verification method, and the expiry time. No password. |
| Password changed after a reset; sessions revoked | When the mandatory change is completed, and when refresh tokens are revoked. | The account and the number of sessions ended. |
| Administrator views of users | Each user list or user detail request, as one event. | The filters used. The rows returned are not recorded. |
| Access denied to sensitive data | Each refused attempt to read a service address, a document, or an administrator endpoint, or to open a request the caller is not a party to. | The caller, the resource, and the reason: role, ownership, or status. |

### Source table 22

| Component | Provider | Service |
| --- | --- | --- |
| Administrator Dashboard Hosting | Cloudflare | Cloudflare Pages |
| Backend Hosting | Render | Render Web Service |
| Database | MongoDB | MongoDB Atlas Free Cluster (M0) |
| File Storage | Supabase | Supabase Storage (private development bucket; production provider open) |
| Scheduled Execution | Cloudflare | Cron Triggers (Cloudflare Workers) |

### Source table 23

| Area | Design |
| --- | --- |
| Application logs | The backend keeps application logs for errors and important events (Sections 9.7 and 10.6). Each log entry carries a correlation id that links it to the matching audit record (Section 8.20). Logs never contain passwords, tokens, password hashes, service addresses, phone numbers, identity numbers, document content or file names, or the text of reviews and reports. Where logs are stored and how long they are kept: TBD. |
| Metrics | Production monitoring tracks availability, errors and resource usage (Section 9.7). The specific metrics and their thresholds: TBD, together with the numerical targets in Section 1.11. |
| Tracing | No tracing tool is selected: TBD. The correlation id in the application log and the audit record is the link between them. |
| Health checks | The backend exposes a health-check endpoint that shows whether the application is running and whether its critical dependencies are available (Section 9.10). |
| Scheduled processes | Automatic completion, service-address clearing and document deletion run from a scheduled process (Section 9.14). A missed or late run only postpones the work, and the next successful run handles everything that is due (Section 9.17). How a missed or failed run is detected and who is told: TBD. |
| Alerts | Three kinds of event are flagged for review under Section 8.12: three or more password resets for one account within seven days, repeated refused reads of addresses or documents by one account, and an administrator opening an unusually large number of documents or accounts in a short time. For the first three months after launch a maintainer reviews password-reset and refused-access events at least weekly (Section 8.20). Alerts for outages and error spikes, and who receives them: TBD. |
| Audit trail | Administrative and security-related actions are recorded as listed in Sections 8.11 and 8.20. Records are append-only, are written before sensitive data is returned, are kept for 12 months, and are reviewed by named maintainers through restricted database access, because the MVP API has no endpoint for reading them. |
| Ownership | Anwar and Bilisomsa (Section 11.12). |

### Source table 24

| Design area | Responsible | Reviewer (proposed) | Status |
| --- | --- | --- | --- |
| Architecture overview | Bilisomsa and Anwar (jointly) | Hawetu | Not started |
| Data model | Bilisomsa | Anwar | Not started |
| API contracts | Bilisomsa and Anwar (jointly) | Hawetu and Robe | Not started |
| Security design | Anwar | Robe | Not started |
| Observability | TBD | TBD | Not started |
| Deployment design: backend | Anwar | Bilisomsa | Not started |
| Deployment design: dashboard and mobile build | Hawetu and Robe | Anwar | Not started |
| Google Play testing track | Ayana (for now) | Hawetu | Not started |
| Tutor-side request screens (mobile) | Ayana | Bilisomsa | Not started |
| Mobile and dashboard design | Hawetu and Robe | Ayana | Not started |

## Implementation cautions

- The document's status is **pending team review and formal approval**. Do not treat proposed or pending items as final approvals.
- Production hosting, provider capacity, region/data residency, backup and recovery, monitoring, alerting, retention, and operational ownership require confirmation.
- The source includes diagrams and figures that may not be fully represented by extracted paragraph text. Consult the original DOCX for visual architecture, ERD, sequence, and deployment diagrams.
- The source's detailed API endpoint and authorization tables are included above in the technical tables appendix; preserve their role, ownership, and workflow-state conditions when implementing endpoints.

---

*End of implementation technical reference.*
