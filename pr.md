# PR: Tutor Profile Management and Approval Logic (B3)

**Suggested title:** `feat(tutors): implement tutor profile approval workflow`

## Summary

- Implement tutor profile creation, editing, submission, review status, and administrative review operations.
- Keep `ProfileRevision` history separate from the approved `publishedProfile`; minor edits publish immediately and material edits await review.
- Keep profile approval and credential verification as separate status workflows.
- Require at least one supporting document after pending removals/replacements at submission and again at approval.
- Preserve the distinction between omitted and explicitly empty document-change lists, and bind admin decisions to the exact submitted event.
- Preserve minor edits made while a material profile revision is awaiting review; expose revision status and correction reasons to the tutor.
- Integrate B3 with A3's document-review service for document ownership checks, revision validation, approval-time changes, and delayed cleanup.
- Recheck active level 2/3 report retention holds immediately before deleting a queued document; defer held cleanup jobs until a later recheck.
- Add startup index creation for tutor document and cleanup-job collections.

## API

- `GET /api/v1/tutors/me`
- `POST /api/v1/tutors/me`
- `PATCH /api/v1/tutors/me`
- `POST /api/v1/tutors/me/submit`
- `GET /api/v1/tutors/me/review-status`
- `GET /api/v1/admin/tutors/pending`
- `PATCH /api/v1/admin/tutors/:id/approval`
- `PATCH /api/v1/admin/tutors/:id/revision`
- Administrator decision requests include the `submissionEventId` returned with each pending item.
- A3 document upload/list routes under `/api/v1/tutors/me/documents`

## Verification

- `npm test` — 239 passed, 0 failed.
- `node --check` passed for the server, tutor verification service, and B3 profile service.

## Integration notes

- This branch includes Anwar's A3 document module and the B3-facing service integration.
- Document metadata changes use the MongoDB transaction session. Replaced or removed objects are queued for cleanup after the documented retention period.
- No secrets were added.
