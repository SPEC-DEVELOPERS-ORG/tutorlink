# TutorLink scheduled jobs

This Cloudflare Worker triggers backend-owned scheduled work every 15 minutes. It does not access MongoDB or Supabase directly.

1. Deploy the Worker with Wrangler from this directory.
2. Set `BACKEND_URL` to the HTTPS origin of the deployed backend.
3. Set the Worker secret with `wrangler secret put SCHEDULER_SECRET`.
4. Set the same random value as `SCHEDULER_SECRET` in the backend environment.

The Worker calls `POST /api/v1/internal/scheduled/document-cleanup`. Keep the endpoint behind HTTPS and do not put the secret in `wrangler.toml`.

Deploy this Worker only after the backend version with conditional upload completion and cleanup claim recovery is live on every backend instance. Do not overlap old upload handlers with scheduled cleanup; an old handler can still acknowledge an upload after a cleanup job has claimed its object.

The Worker fails the scheduled invocation when the endpoint reports any `NeedsReview` jobs. Configure a Cloudflare alert for failed Worker invocations so exhausted cleanup jobs reach an operator; the application itself does not send email or page operators.
