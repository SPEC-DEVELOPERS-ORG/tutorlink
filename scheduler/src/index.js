export default {
  async scheduled(controller, env, context) {
    let backendUrl;
    try {
      const parsed = new URL(env.BACKEND_URL);
      if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
        throw new Error('BACKEND_URL must use HTTPS and contain no credentials.');
      }
      backendUrl = parsed.origin;
    } catch {
      throw new Error('A valid HTTPS BACKEND_URL must be configured.');
    }
    if (!backendUrl || !env.SCHEDULER_SECRET) {
      throw new Error("Scheduler backend URL and secret must be configured.");
    }

    context.waitUntil(fetch(`${backendUrl}/api/v1/internal/scheduled/document-cleanup`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.SCHEDULER_SECRET}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ scheduledTime: controller.scheduledTime }),
    }).then(async (response) => {
      if (!response.ok) throw new Error(`Document cleanup endpoint returned ${response.status}.`);
      const result = await response.json();
      if (result.data?.needsReview > 0) {
        throw new Error(`${result.data.needsReview} document cleanup job(s) require operator review.`);
      }
    }));
  },
};
