# TutorLink scheduled jobs

This Cloudflare Worker triggers backend-owned scheduled work every 15 minutes. It does not access MongoDB or Supabase directly.

1. Deploy the Worker with Wrangler from this directory.
2. Set `BACKEND_URL` to the HTTPS origin of the deployed backend.
3. Set the Worker secret with `wrangler secret put SCHEDULER_SECRET`.
4. Set the same random value as `SCHEDULER_SECRET` in the backend environment.

The Worker calls `POST /api/v1/internal/scheduled/document-cleanup`. Keep the endpoint behind HTTPS and do not put the secret in `wrangler.toml`.
