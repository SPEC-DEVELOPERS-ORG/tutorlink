# TutorLink scheduled jobs

This Cloudflare Worker triggers backend-owned scheduled work every 15 minutes. It does not access MongoDB or Supabase directly.

1. Deploy the backend and verify `GET /ready` succeeds.
2. Deploy the backend version that provides all scheduled endpoints before deploying this Worker. Automatic completion is supplied by A7; do not enable the Worker until that backend version is live on every instance.
3. Deploy the Worker with Wrangler from this directory and set `BACKEND_URL` to the HTTPS origin of the deployed backend.
4. Set `SCHEDULER_SECRET` as a Worker secret and the same random value in the backend environment for maintenance endpoints.
5. Set `COMPLETION_SCHEDULER_SECRET` as a separate Worker secret and the same independent random value in the backend environment for automatic completion.

The Worker calls these backend endpoints every 15 minutes:

- `POST /api/v1/internal/scheduled/document-cleanup`
- `POST /api/v1/internal/scheduled/service-address-cleanup`
- `POST /api/v1/internal/scheduled/request-completion`

Keep the endpoints behind HTTPS. Do not put either secret in `wrangler.toml` or source control. The completion endpoint has separately revocable authority from document and address maintenance.

Deploy this Worker only after the backend version with conditional upload completion and cleanup claim recovery is live on every backend instance. Do not overlap old upload handlers with scheduled cleanup; an old handler can still acknowledge an upload after a cleanup job has claimed its object.

The Worker retries transient network, response-body, rate-limit, and server errors up to three times. Maintenance jobs run even if `COMPLETION_SCHEDULER_SECRET` is missing; the scheduled invocation then fails after maintenance finishes so the configuration issue is still visible. It also fails when an endpoint remains unavailable or document cleanup reports any `NeedsReview` jobs. Configure a Cloudflare alert for failed Worker invocations so exhausted cleanup jobs reach an operator; the application itself does not send email or page operators.

Service addresses are cleared 30 days after completion or cancellation. An active level 2 or 3 report against either participant, or against a review attached to the request, suspends clearing until the report is resolved or dismissed. The report system does not identify a single request for user-target reports, so a participant hold applies to their arrangements until the report closes.

## Backend deployment

The repository root `render.yaml` defines the Node web service using `backend/` as its root, `npm ci` for builds, `npm start` to run the API, and `/ready` as the health check. Supply every `sync: false` environment value in Render. Set `TRUST_PROXY_HOPS` to the actual number of trusted reverse-proxy hops for the deployed chain. Keep production database, authentication, storage, dashboard-origin, and scheduler credentials in Render's environment settings.

Deploy and confirm readiness before enabling scheduled work. For rollback, disable or roll back the Worker first, then deploy a backend that supports every state and notification type already written by the newer version. Do not roll back to an older backend while completion-pending records or undelivered newer notification events remain.
