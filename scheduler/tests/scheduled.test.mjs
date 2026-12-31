import assert from 'node:assert/strict';
import test from 'node:test';
import worker, { postScheduledJob, schedulerJobs } from '../src/index.js';

const environment = {
  BACKEND_URL: 'https://tutorlink.example',
  SCHEDULER_SECRET: 'maintenance-secret',
  COMPLETION_SCHEDULER_SECRET: 'completion-secret',
};

function successfulResponse(data = {}) {
  return new Response(JSON.stringify({ success: true, data }), { status: 200 });
}

test('scheduled run calls all backend jobs with separate completion authority', async (context) => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    return successfulResponse();
  };
  context.after(() => { globalThis.fetch = originalFetch; });
  let scheduledWork;

  await worker.scheduled({ scheduledTime: '2026-12-26T10:00:00.000Z' }, environment, {
    waitUntil(promise) { scheduledWork = promise; },
  });
  await scheduledWork;

  assert.deepEqual(requests.map((request) => new URL(request.url).pathname).sort(), [
    '/api/v1/internal/scheduled/document-cleanup',
    '/api/v1/internal/scheduled/request-completion',
    '/api/v1/internal/scheduled/service-address-cleanup',
  ]);
  const completionRequest = requests.find((request) => request.url.endsWith('/request-completion'));
  const cleanupRequest = requests.find((request) => request.url.endsWith('/document-cleanup'));
  assert.equal(completionRequest.options.headers.authorization, 'Bearer completion-secret');
  assert.equal(cleanupRequest.options.headers.authorization, 'Bearer maintenance-secret');
  assert.equal(JSON.parse(completionRequest.options.body).scheduledTime, '2026-12-26T10:00:00.000Z');
});

test('a transient server failure is retried and a permanent client failure is not', async () => {
  const job = schedulerJobs(environment, environment.BACKEND_URL, 'schedule-1')[0];
  let attempts = 0;
  await postScheduledJob(job, async () => {
    attempts += 1;
    return attempts < 2 ? new Response('', { status: 503 }) : successfulResponse();
  });
  assert.equal(attempts, 2);

  attempts = 0;
  await assert.rejects(postScheduledJob(job, async () => {
    attempts += 1;
    return new Response('', { status: 401 });
  }), /returned 401/);
  assert.equal(attempts, 1);
});

test('a transient response-body network failure is retried', async () => {
  const job = schedulerJobs(environment, environment.BACKEND_URL, 'schedule-1')[0];
  let attempts = 0;
  await postScheduledJob(job, async () => {
    attempts += 1;
    if (attempts === 1) {
      return { ok: true, status: 200, json: async () => { throw new TypeError('body stream interrupted'); } };
    }
    return successfulResponse();
  });
  assert.equal(attempts, 2);
});

test('document cleanup reports operator-review jobs as a failed scheduled run', async () => {
  const job = schedulerJobs(environment, environment.BACKEND_URL, 'schedule-1')[0];
  await assert.rejects(postScheduledJob(job, async () => successfulResponse({ needsReview: 2 })), /2 document cleanup job/);
});

test('worker rejects missing maintenance configuration and non-HTTPS backend origins', async () => {
  for (const overrides of [
    { SCHEDULER_SECRET: '' },
    { BACKEND_URL: 'http://tutorlink.example' },
  ]) {
    await assert.rejects(worker.scheduled({ scheduledTime: 'schedule-1' }, { ...environment, ...overrides }, {
      waitUntil() { assert.fail('Worker should validate configuration before scheduling work.'); },
    }));
  }
});

test('missing completion secret does not prevent maintenance jobs from running', async (context) => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (url) => {
    requests.push(String(url));
    return successfulResponse();
  };
  context.after(() => { globalThis.fetch = originalFetch; });
  let scheduledWork;

  await worker.scheduled({ scheduledTime: 'schedule-1' }, {
    ...environment,
    COMPLETION_SCHEDULER_SECRET: '',
  }, { waitUntil(promise) { scheduledWork = promise; } });

  await assert.rejects(scheduledWork, /completion scheduler secret is not configured/);
  assert.deepEqual(requests.map((url) => new URL(url).pathname).sort(), [
    '/api/v1/internal/scheduled/document-cleanup',
    '/api/v1/internal/scheduled/service-address-cleanup',
  ]);
});
