const maxAttempts = 3;
const retryDelayMs = [250, 1_000];

function schedulerJobs(env, backendUrl, scheduledTime) {
  return [
    {
      name: 'document cleanup',
      path: '/api/v1/internal/scheduled/document-cleanup',
      secret: env.SCHEDULER_SECRET,
      validate(result) {
        if (result.data?.needsReview > 0) {
          throw new Error(`${result.data.needsReview} document cleanup job(s) require operator review.`);
        }
      },
    },
    {
      name: 'service-address cleanup',
      path: '/api/v1/internal/scheduled/service-address-cleanup',
      secret: env.SCHEDULER_SECRET,
    },
    {
      name: 'automatic completion',
      path: '/api/v1/internal/scheduled/request-completion',
      secret: env.COMPLETION_SCHEDULER_SECRET,
    },
  ].map((job) => ({ ...job, url: `${backendUrl}${job.path}`, scheduledTime }));
}

async function postScheduledJob(job, fetchImpl = fetch) {
  let lastError;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let response;
    try {
      response = await fetchImpl(job.url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${job.secret}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify({ scheduledTime: job.scheduledTime }),
      });
    } catch (error) {
      lastError = error;
    }
    if (response?.ok) {
      let result;
      try {
        result = await response.json();
      } catch (error) {
        if (!(error instanceof TypeError)) throw error;
        lastError = error;
        response = undefined;
      }
      if (response) {
        job.validate?.(result);
        return result;
      }
    }
    if (response) {
      const error = new Error(`${job.name} endpoint returned ${response.status}.`);
      if (![408, 425, 429].includes(response.status) && response.status < 500) throw error;
      lastError = error;
    }
    if (attempt < maxAttempts - 1) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs[attempt]));
    }
  }
  throw lastError ?? new Error(`${job.name} endpoint failed.`);
}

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
    if (!env.SCHEDULER_SECRET) {
      throw new Error('The maintenance scheduler secret must be configured.');
    }

    const allJobs = schedulerJobs(env, backendUrl, controller.scheduledTime);
    const completionSecretMissing = !env.COMPLETION_SCHEDULER_SECRET;
    const jobs = completionSecretMissing
      ? allJobs.filter((job) => job.name !== 'automatic completion')
      : allJobs;
    context.waitUntil((async () => {
      const results = await Promise.allSettled(jobs.map((job) => postScheduledJob(job)));
      const failures = results
        .map((result, index) => result.status === 'rejected' ? `${jobs[index].name}: ${result.reason.message}` : null)
        .filter(Boolean);
      if (completionSecretMissing) failures.push('automatic completion: completion scheduler secret is not configured.');
      if (failures.length) throw new Error(`Scheduled backend work failed: ${failures.join('; ')}`);
    })());
  },
};

export { postScheduledJob, schedulerJobs };
