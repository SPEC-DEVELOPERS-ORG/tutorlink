export default {
  async scheduled(controller, env, context) {
    const backendUrl = env.BACKEND_URL?.replace(/\/$/, "");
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
    }));
  },
};
