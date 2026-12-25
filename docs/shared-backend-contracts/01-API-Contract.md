# TutorLink — Shared Backend API Contract

**Version:** 0.1  
**Status:** Working Draft — Pending Team Review  
**Scope:** Phase 1 Backend API  
**Base Path:** `/api/v1`  
**Backend Stack:** Node.js, Express, MongoDB, Mongoose

---

## 1. Purpose

This document defines the shared API conventions and endpoint responsibilities for the TutorLink backend.

It is intended to help backend module developers and frontend developers integrate against a consistent API without making assumptions about the internal implementation of other modules.

It covers:

- API structure and conventions.
- Authentication and authorization expectations.
- Shared request and response formats.
- Identified authentication, user and profile endpoints.
- API responsibilities and remaining integration decisions.

Detailed database schemas, internal module communication, file-storage implementation and business workflow specifications are maintained separately.

## 2. API Architecture

TutorLink uses one centralized backend API.

All frontend applications communicate with the same backend through the `/api/v1` base path.

Each backend module is responsible for its own endpoints and business logic. Modules should not expose separate public APIs for internal communication unless explicitly agreed.

The API layer is responsible for:

1. Receiving and validating HTTP requests.
2. Applying authentication and authorization.
3. Passing requests to the appropriate module.
4. Returning consistent responses.
5. Handling errors consistently.

## 3. General API Conventions

### 3.1 Base URL

All version-one API endpoints use:

`/api/v1`

Example:

`GET /api/v1/auth/me`

### 3.2 HTTP Methods

| Method | Purpose                                     |
| ------ | ------------------------------------------- |
| GET    | Retrieve resources                          |
| POST   | Create resources or perform defined actions |
| PATCH  | Partially update resources                  |
| PUT    | Replace a resource when required            |
| DELETE | Delete or remove a resource where permitted |

Modules should use HTTP methods consistently and avoid using GET for operations that modify data.

### 3.3 Content Types

- Standard API requests and responses use JSON.
- File-upload endpoints may use `multipart/form-data`.
- The exact upload endpoint contract is defined by the responsible document module.

### 3.4 Success Response

The shared success-response structure is:

```json
{
  "success": true,
  "data": {}
}
```

The `data` object contains the resource or result returned by the endpoint.

### 3.5 Error Response

The shared error-response structure is:

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "The submitted data is invalid."
}
```

The following error codes are proposed for consistent use:

| Code                       | Meaning                                                 |
| -------------------------- | ------------------------------------------------------- |
| `VALIDATION_ERROR`         | Request data failed validation                          |
| `AUTHENTICATION_REQUIRED`  | Authentication is required                              |
| `FORBIDDEN`                | User does not have permission                           |
| `RESOURCE_NOT_FOUND`       | Requested resource does not exist                       |
| `DUPLICATE_RESOURCE`       | Resource conflicts with an existing resource            |
| `INVALID_STATE_TRANSITION` | Requested operation is not allowed in the current state |
| `CONFLICT`                 | Resource has changed or a concurrency conflict occurred |
| `INTERNAL_SERVER_ERROR`    | Unexpected server error                                 |

The exact HTTP status-code mapping should be consistent across modules.

### 3.6 Date and Time

Dates and timestamps returned through the API should use ISO-8601 format in UTC.

Example:

`2026-12-21T10:30:00.000Z`

### 3.7 Pagination

List endpoints should use a consistent pagination convention.

Proposed query parameters:

| Parameter | Default | Maximum |
| --------- | ------: | ------: |
| `page`    |       1 |       — |
| `limit`   |      20 |     100 |

Example:

`GET /api/v1/example?page=1&limit=20`

The exact pagination response metadata remains to be confirmed.

### 3.8 Request Identification

A request correlation identifier is proposed through:

`X-Request-ID`

This can help trace requests across logs and troubleshoot integration failures.

Compatibility with the existing backend middleware needs confirmation.

---

## 4. Authentication and Authorization

### 4.1 Authentication Context

Authenticated requests currently use the following request context:

```js
request.auth = {
  userId: user.id,
  role: user.role,
  sessionId: session.id,
  mustChangePassword: user.mustChangePassword,
};
```

Modules should use this shared context when accessing authenticated-user information.

Expected properties:

| Property             | Purpose                                         |
| -------------------- | ----------------------------------------------- |
| `userId`             | Identifies the authenticated user               |
| `role`               | Identifies the user's role                      |
| `sessionId`          | Identifies the active session                   |
| `mustChangePassword` | Indicates whether a password change is required |

Modules should not independently introduce alternative authentication properties such as `req.user.id` without an agreed integration change.

### 4.2 Roles

The current application roles are:

- `parent`
- `tutor`
- `administrator`

Public registration is intended for parent and tutor accounts. Administrator accounts must be managed through an authorized administrative process.

The final role enum and administrator-account creation process require confirmation.

### 4.3 Authorization Rules

- Authentication is required for protected endpoints.
- Users may access and modify only resources they are authorized to manage.
- Role-specific operations must enforce role permissions on the backend.
- Administrative endpoints must require appropriate administrator authorization.
- Ownership checks must not depend solely on frontend restrictions.

---

## 5. Identified API Endpoints

This section records routes already identified in the current backend implementation.

It does not imply that every endpoint's request and response DTO has been finalized.

### 5.1 Authentication Module

| Method | Endpoint         | Responsibility                                        |
| ------ | ---------------- | ----------------------------------------------------- |
| POST   | `/auth/register` | Register a new account                                |
| POST   | `/auth/login`    | Authenticate a user                                   |
| POST   | `/auth/refresh`  | Refresh authentication credentials                    |
| POST   | `/auth/logout`   | End the current authenticated session                 |
| GET    | `/auth/me`       | Retrieve the authenticated user's account information |

**Ownership:** Authentication module.

The authentication module owns user identity, credentials, authentication sessions and authentication-related operations.

### 5.2 User Module

| Method | Endpoint             | Responsibility                           |
| ------ | -------------------- | ---------------------------------------- |
| PATCH  | `/users/me/password` | Change the authenticated user's password |

**Ownership:** User/account functionality, coordinated with authentication.

The password endpoint must enforce the relevant authentication and password-change rules.

### 5.3 Parent Profile Module

| Method | Endpoint      | Responsibility                              |
| ------ | ------------- | ------------------------------------------- |
| GET    | `/parents/me` | Retrieve the authenticated parent's profile |
| POST   | `/parents/me` | Create the authenticated parent's profile   |
| PATCH  | `/parents/me` | Update the authenticated parent's profile   |

**Ownership:** Parent module.

The parent profile is associated with the existing authenticated User account. Creating a parent profile must not create a second User account.

### 5.4 Tutor Profile Module

| Method | Endpoint     | Responsibility                             |
| ------ | ------------ | ------------------------------------------ |
| GET    | `/tutors/me` | Retrieve the authenticated tutor's profile |
| POST   | `/tutors/me` | Create the authenticated tutor's profile   |
| PATCH  | `/tutors/me` | Update the authenticated tutor's profile   |
| POST   | `/tutors/me/submit` | Submit an editable profile revision for review |
| GET    | `/tutors/me/review-status` | Retrieve profile, credential, and active revision review statuses |
| GET    | `/admin/tutors/pending` | Retrieve initial submissions and submitted material revisions |
| PATCH  | `/admin/tutors/:id/approval` | Approve, reject, or request corrections for a submission |
| PATCH  | `/admin/tutors/:id/revision` | Decide a submitted material revision |

**Ownership:** Tutor profile module.

Tutor profile creation and ordinary profile editing must respect the profile approval workflow.

The profile workflow and its material-change rules are defined in `B3_A3_A4_Profile_Revision_Integration_Contract.md`.

Both administrator decision endpoints require `decision` and `submissionEventId` in the JSON body. The event ID identifies the exact `SUBMITTED` or `RESUBMITTED` event shown with the pending item; a revision ID alone does not protect against a tutor resubmitting the same revision while an administrator has an older copy open. A stale event ID is rejected with HTTP 409 and the administrator must reload the pending item.

`GET /admin/tutors/pending` includes `submissionEventId` for each pending item. `GET /tutors/me/review-status` keeps `approvalStatus` and `credentialStatus` separate and may include the current revision's `id`, `revisionNumber`, `status`, `submittedAt`, `reviewedAt`, and `decisionReason`.

For `PATCH /tutors/me`, omitting `documentChanges` preserves any queued document changes on an editable revision. Sending `"documentChanges": []` explicitly clears them.

---

## 6. Additional API Responsibilities

The following API areas are part of the planned Phase 1 backend scope. Their exact routes and DTOs must be finalized by the responsible module owners.

### 6.1 Tutor Discovery

Responsible for:

- Searching and browsing tutors.
- Applying supported filters.
- Retrieving public tutor profiles.
- Returning approved and publicly available profile information.

### 6.2 Tutor Profile Approval

Responsible for administrative operations involving:

- Retrieving tutor submissions awaiting review.
- Reviewing submitted profile information.
- Approving submissions.
- Rejecting submissions.
- Requesting corrections.
- Processing resubmissions.

The final route names, request DTOs and response DTOs must be agreed with the profile module owner.

### 6.3 Verification Documents

Responsible for:

- Uploading verification documents.
- Retrieving authorized document information.
- Managing document replacement and removal requests.
- Supporting document verification workflows.

Tutor upload uses `POST /api/v1/tutors/me/documents` with multipart fields `file` and `documentType`. The stored tutor profile determines the category. Success returns HTTP 201 and document metadata only; file bytes are retrieved through owner/admin-authorized backend streaming routes. The full upload, error, and response contract is defined in `04-Infrastructure-and-File-Storage-Contract.md`, Section 7.3.

Private storage identifiers, paths, and URLs must not be exposed through ordinary client-facing responses.

### 6.4 Tutoring Requests

Responsible for:

- Creating tutoring requests.
- Retrieving requests.
- Accepting or declining requests.
- Parent withdrawal.
- Cancellation and completion-related actions.

Exact state transitions and endpoint paths belong to the tutoring-request module contract.

The request lifecycle endpoints are:

| Method | Endpoint | Responsibility |
| --- | --- | --- |
| GET | `/requests/:id` | Retrieve an owned request and any contact details currently permitted by its status. |
| PATCH | `/requests/:id/complete` | Move an Accepted arrangement to Completion Pending. Either request party may start it. |
| PATCH | `/requests/:id/complete/confirm` | Confirm a pending completion as the party who did not start it. |
| PATCH | `/requests/:id/complete/reject` | Reject a pending completion and return the arrangement to Accepted. |

For `GET /requests/:id`, the response may include `otherParty: { fullName, phoneNumber? }` and, when set, a top-level `serviceAddress`. The other party's name remains available to request parties after the arrangement ends. The phone number and service address are returned only while the request status is `Accepted` or `Completion Pending`; the phone number is omitted for a deactivated account. Request lists never include phone numbers or service addresses. The detail response uses `Cache-Control: no-store`. Every service-address read is audited before the response is returned; if the audit write fails, the read is denied.

Only the other party may confirm or reject a completion request. Rejection returns the arrangement to `Accepted` and clears the current completion timestamp and initiator, so a later completion request starts a new seven-day period. Either party may cancel while the status is `Accepted` or `Completion Pending`; cancellation ends contact access. Automatic-completion eligibility begins after seven full days from the current `completionPendingAt` timestamp. Anwar's A8 scheduled-process task owns invoking automatic completion and clearing service addresses after the retention period; B6 owns the completion eligibility and contact-access rules.

### 6.5 Reviews

Responsible for:

- Creating reviews where permitted.
- Retrieving public reviews.
- Applying review eligibility and moderation rules.

### 6.6 Notifications

Responsible for retrieving and managing user notifications according to the notification module's rules.

### 6.7 Administration

Responsible for the authorized administrative API operations, including account management, reports and administrative oversight.

---

## 7. API Security Requirements

All modules must follow these shared requirements:

1. Never expose password hashes, refresh-token secrets or other authentication secrets.
2. Validate and sanitize incoming request data.
3. Enforce authentication and authorization on the backend.
4. Verify resource ownership before allowing access or modification.
5. Use allow-listed response DTOs rather than exposing database documents directly.
6. Prevent users from modifying protected fields such as roles or administrative approval states through ordinary profile endpoints.
7. Enforce valid business-state transitions.
8. Avoid exposing private document-storage information.
9. Return appropriate error responses without leaking internal implementation details.
10. Apply consistent validation and error handling across modules.

---

## 8. API Integration Rules

To avoid inconsistent behavior between modules:

- Modules must follow the shared response and error conventions.
- Modules must use the shared authentication context.
- Modules must respect the ownership of resources.
- Cross-module operations must follow agreed integration interfaces.
- Frontend developers should integrate with documented endpoint DTOs rather than assume database schema fields.
- Breaking API changes must be communicated and agreed before integration.
- New endpoints should be added to this contract when their shared interface is finalized.

---

## 9. Outstanding API Decisions

The following items still require team confirmation.

| Item                                               | Responsible party             | Status   |
| -------------------------------------------------- | ----------------------------- | -------- |
| Confirm shared success/error response conventions  | Backend team                  | Proposed |
| Confirm HTTP status-code mapping                   | Backend team                  | Open     |
| Confirm `X-Request-ID` compatibility               | Backend team                  | Open     |
| Confirm pagination response metadata               | Backend team                  | Open     |
| Finalize registration request and response DTOs    | Auth owner                    | Open     |
| Finalize login and refresh response DTOs           | Auth owner                    | Open     |
| Confirm refresh-token rotation and logout behavior | Auth owner                    | Open     |
| Confirm `/auth/me` response DTO                    | Auth owner                    | Open     |
| Finalize parent profile DTOs                       | Parent module owner           | Open     |
| Finalize tutor profile DTOs                        | Tutor module owner            | Open     |
| Confirm administrator route prefix and DTOs        | Administration/profile owners | Open     |
| Define document upload and retrieval API           | Document module owner         | Decided; see storage contract Section 7.3 |
| Define tutoring-request endpoints                  | Requests module owner         | Open     |
| Define discovery and filtering endpoints           | Discovery module owner        | Open     |
| Define review endpoints                            | Reviews module owner          | Open     |
| Define notification endpoints                      | Notifications module owner    | Open     |

---

## 10. Maintenance and Change Control

This contract is a shared integration reference.

Each module owner is responsible for confirming the API behavior of their module.

When a shared endpoint, request DTO, response DTO, authentication requirement or API convention changes:

1. The responsible owner proposes the change.
2. Affected module owners review its integration impact.
3. The team agrees on the change.
4. The contract is updated.
5. Implementation and frontend integration follow the updated contract.

Unconfirmed proposals must remain clearly marked as proposed or open.

---

**End of API Contract — Version 0.1**
