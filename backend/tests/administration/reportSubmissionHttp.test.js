import assert from 'node:assert/strict';
import express from 'express';
import test from 'node:test';

import { createApp } from '../../src/app.js';
import createAdministrationModule from '../../src/modules/administration/index.js';
import AuthError from '../../src/modules/auth/domain/AuthError.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';
import createRateLimiter from '../../src/modules/auth/presentation/middleware/createRateLimiter.js';
import ReviewError from '../../src/modules/reviews/domain/ReviewError.js';

const parentId = '507f1f77bcf86cd799439011';
const tutorId = '507f1f77bcf86cd799439013';
const userTargetId = '507f1f77bcf86cd799439012';
const reviewId = '507f1f77bcf86cd799439014';

function createTestServer({ limit = 5, reviewTargetError } = {}) {
  const calls = {
    reports: [],
    audits: [],
    holds: [],
    reviewTargets: [],
    accounts: [],
    sessions: [],
    retentionFenceWrites: [],
  };
  const authenticate = () => (request, _response, next) => {
    const userId = request.get('x-test-user');
    const role = request.get('x-test-role');
    if (!userId) {
      return next(new AuthError({ code: 'AUTHENTICATION_REQUIRED', message: 'Authentication is required.' }));
    }
    request.auth = { userId, role };
    return next();
  };
  const withTransaction = async (callback) => {
    const session = { id: `submission-${calls.sessions.length + 1}` };
    calls.sessions.push(session);
    return callback(session);
  };
  const Report = {
    async create([input], { session }) {
      calls.reports.push({ input, session });
      return [{
        ...input,
        _id: `507f1f77bcf86cd7994390${calls.reports.length}`,
        status: 'Open',
        createdAt: new Date('2026-12-20T00:00:00.000Z'),
      }];
    },
    find() { throw new Error('The public submission route must not list reports.'); },
    countDocuments() { throw new Error('The public submission route must not count reports.'); },
  };
  const AuditLog = {
    async create([entry], { session }) { calls.audits.push({ entry, session }); },
  };
  const ServiceAddressRetentionFence = {
    updateOne(filter, update, options) {
      calls.retentionFenceWrites.push({ filter, update, options });
      return { exec: async () => ({ matchedCount: 1, modifiedCount: 1 }) };
    },
  };
  const administration = createAdministrationModule({
    authenticate,
    authorizeRoles,
    accounts: {
      listAccounts: async () => ({}),
      getAccount: async (id) => { calls.accounts.push(id); return { id }; },
      changeStatus: async () => ({}),
    },
    reviewReportTargets: {
      validateReportTarget: async (input) => {
        calls.reviewTargets.push(input);
        if (reviewTargetError) throw reviewTargetError;
        return { reviewId: input.reviewId };
      },
    },
    reviewModeration: async () => ({ id: reviewId, moderationStatus: 'Hidden' }),
    statistics: {
      countUsers: async () => 0,
      countApprovedTutors: async () => 0,
      countRequests: async () => 0,
    },
    documentService: {
      placeReportRetentionHold: async (input) => {
        calls.holds.push(input);
        return { outcome: 'Held', tutorId: userTargetId, fencedDocumentIds: [] };
      },
      recoverReportRetentionHold: async () => ({ outcome: 'NoDocuments', fencedDocumentIds: [], crossedDeletionBoundaryDocuments: [] }),
    },
    reportSubmissionRateLimiter: createRateLimiter({
      windowMs: 60_000,
      limit,
      keyGenerator: (request) => `reporter:${request.auth.userId}`,
    }),
    withTransaction,
    models: {
      Report,
      AuditLog,
      AccountWarning: {},
      ServiceAddressRetentionFence,
    },
  });
  const app = createApp({
    isDatabaseConnected: () => true,
    readinessState: { isShuttingDown: false },
    authModule: { authRoutes: express.Router(), userAccountRoutes: express.Router() },
    parentProfileRoutes: express.Router(),
    tutorProfileRoutes: express.Router(),
    administrationRoutes: administration.routes,
    publicReportRoutes: administration.publicReportRoutes,
    adminDashboardOrigin: 'https://dashboard.example.test',
  });
  const server = app.listen(0);
  return {
    calls,
    async start() {
      await new Promise((resolve, reject) => {
        server.once('listening', resolve);
        server.once('error', reject);
      });
      return `http://127.0.0.1:${server.address().port}/api/v1/reports`;
    },
    close() {
      return new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    },
  };
}

function headers(userId, role) {
  return { 'Content-Type': 'application/json', 'x-test-user': userId, 'x-test-role': role };
}

const userReport = { targetType: 'user', targetId: userTargetId, reasonCategory: 'safety_concern' };

test('POST /api/v1/reports authenticates parent/tutor, derives reporter, holds and returns a safe DTO', async () => {
  const context = createTestServer();
  const url = await context.start();
  try {
    const unauthenticated = await fetch(url, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(userReport),
    });
    const wrongRole = await fetch(url, {
      method: 'POST', headers: headers(parentId, 'administrator'), body: JSON.stringify(userReport),
    });
    const response = await fetch(url, {
      method: 'POST', headers: headers(parentId, 'parent'),
      body: JSON.stringify({ ...userReport, reporterUserId: tutorId }),
    });
    const body = await response.json();

    assert.equal(unauthenticated.status, 401);
    assert.equal(wrongRole.status, 403);
    assert.equal(response.status, 400);
    assert.equal(context.calls.reports.length, 0);

    const validResponse = await fetch(url, {
      method: 'POST', headers: headers(parentId, 'parent'), body: JSON.stringify(userReport),
    });
    const validBody = await validResponse.json();
    assert.equal(validResponse.status, 201);
    assert.equal(validBody.success, true);
    assert.equal(validBody.data.handlingLevel, 2);
    assert.equal(Object.hasOwn(validBody.data, 'documentPreservationStatus'), false);
    assert.equal(Object.hasOwn(validBody.data, 'reporterUserId'), false);
    assert.equal(Object.hasOwn(validBody.data, 'documentPreservationFailure'), false);
    assert.equal(context.calls.reports[0].input.reporterUserId, parentId);
    assert.equal(context.calls.reports[0].session, context.calls.audits[0].session);
    assert.equal(context.calls.reports[0].session, context.calls.holds[0].session);
    assert.equal(context.calls.reports[0].session, context.calls.retentionFenceWrites[0].options.session);
  } finally {
    await context.close();
  }
});

test('POST /api/v1/reports validates targets through their owner modules', async () => {
  const context = createTestServer();
  const url = await context.start();
  try {
    const userResponse = await fetch(url, {
      method: 'POST', headers: headers(parentId, 'parent'), body: JSON.stringify(userReport),
    });
    const reviewResponse = await fetch(url, {
      method: 'POST', headers: headers(tutorId, 'tutor'),
      body: JSON.stringify({ targetType: 'review', targetId: reviewId, reasonCategory: 'other' }),
    });

    assert.equal(userResponse.status, 201);
    assert.equal(reviewResponse.status, 201);
    assert.deepEqual(context.calls.accounts, [userTargetId]);
    assert.equal(context.calls.reviewTargets[0].reviewId, reviewId);
    assert.equal(context.calls.reviewTargets[0].reporterUserId, tutorId);
    assert.ok(context.calls.reviewTargets[0].session);
  } finally {
    await context.close();
  }
});

test('report submission rate limits are applied per authenticated reporter', async () => {
  const context = createTestServer({ limit: 1 });
  const url = await context.start();
  try {
    const submit = (reporterId) => fetch(url, {
      method: 'POST', headers: headers(reporterId, 'parent'), body: JSON.stringify(userReport),
    });
    const first = await submit(parentId);
    const limited = await submit(parentId);
    const separateReporter = await submit(tutorId);
    const error = await limited.json();

    assert.equal(first.status, 201);
    assert.equal(limited.status, 429);
    assert.equal(error.code, 'RATE_LIMIT_EXCEEDED');
    assert.equal(separateReporter.status, 201);
  } finally {
    await context.close();
  }
});

test('Reviews-owned non-reportable target errors map to a safe HTTP 404', async () => {
  const context = createTestServer({
    reviewTargetError: new ReviewError({
      code: 'REPORT_TARGET_NOT_FOUND',
      message: 'The review was not found or is not reportable.',
      statusCode: 404,
    }),
  });
  const url = await context.start();
  try {
    const response = await fetch(url, {
      method: 'POST', headers: headers(parentId, 'parent'),
      body: JSON.stringify({ targetType: 'review', targetId: reviewId, reasonCategory: 'other' }),
    });
    const body = await response.json();
    assert.equal(response.status, 404);
    assert.equal(body.code, 'REPORT_TARGET_NOT_FOUND');
    assert.equal(context.calls.reports.length, 0);
  } finally {
    await context.close();
  }
});
