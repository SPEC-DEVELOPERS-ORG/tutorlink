import assert from 'node:assert/strict';
import express from 'express';
import test from 'node:test';

import createAdminReviewModerationService from '../../src/modules/administration/application/adminReviewModerationService.js';
import createAdminReviewController from '../../src/modules/administration/presentation/adminReviewController.js';
import createAdminReviewRoutes from '../../src/modules/administration/presentation/adminReviewRoutes.js';
import { reviewModerationBody } from '../../src/modules/administration/presentation/adminReviewValidation.js';
import ReviewError from '../../src/modules/reviews/domain/ReviewError.js';
import AdministrationError from '../../src/modules/administration/domain/AdministrationError.js';
import authorizeRoles from '../../src/modules/auth/presentation/middleware/authorizeRoles.js';
import { handleAppError } from '../../src/app.js';

const reviewId = '507f1f77bcf86cd799439014';
const actorUserId = '507f1f77bcf86cd799439011';

test('review moderation validates only status and reason', () => {
  assert.deepEqual(reviewModerationBody({ status: 'Hidden', reason: 'Contains private information.' }), {
    status: 'Hidden',
    reason: 'Contains private information.',
  });
  for (const body of [
    undefined,
    { status: 'Deleted', reason: 'Reason.' },
    { status: 'Visible', reason: ' ' },
    { status: 'Hidden', reason: 'Reason.', moderatedBy: actorUserId },
  ]) {
    assert.throws(() => reviewModerationBody(body), AdministrationError);
  }
});

test('review moderation delegates in the transaction and audits the decision', async () => {
  const session = { id: 'review-moderation-session' };
  const calls = { review: undefined, audit: undefined };
  const service = createAdminReviewModerationService({
    moderateReview: async (input) => {
      calls.review = input;
      return { id: reviewId, moderationStatus: input.status };
    },
    AuditLog: {
      async create([entry], options) { calls.audit = { entry, session: options.session }; },
    },
    withTransaction: async (callback) => callback(session),
  });

  const result = await service.moderate({
    actorUserId,
    reviewId,
    status: 'Hidden',
    reason: 'Contains private information.',
  });

  assert.deepEqual(calls.review, {
    reviewId,
    actorUserId,
    status: 'Hidden',
    reason: 'Contains private information.',
    session,
  });
  assert.equal(calls.audit.session, session);
  assert.equal(calls.audit.entry.actorUserId, actorUserId);
  assert.equal(calls.audit.entry.targetType, 'Review');
  assert.equal(calls.audit.entry.targetId, reviewId);
  assert.equal(calls.audit.entry.reason, 'Contains private information.');
  assert.equal(result.moderationStatus, 'Hidden');
});

test('only administrators can moderate a review over HTTP', async (context) => {
  const createAudit = context.mock.fn(async () => {});
  const service = createAdminReviewModerationService({
    async moderateReview(input) {
      if (input.reviewId !== reviewId) {
        throw new ReviewError({
          code: 'RESOURCE_NOT_FOUND',
          message: 'The requested resource was not found.',
          statusCode: 404,
        });
      }
      return { id: input.reviewId, moderationStatus: input.status };
    },
    AuditLog: { create: createAudit },
    withTransaction: async (work) => work({ id: 'moderation-session' }),
  });
  const controller = createAdminReviewController({ service });
  const app = express();
  app.use(express.json());
  app.use('/api/v1/admin', createAdminReviewRoutes({
    controller,
    authenticate: () => (request, _response, next) => {
      const role = request.get('x-test-role');
      if (role) request.auth = { userId: actorUserId, role };
      return next();
    },
    authorizeRoles,
  }));
  app.use(handleAppError);
  const server = app.listen(0);
  context.after(() => new Promise((resolve) => server.close(resolve)));
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/admin/reviews/${reviewId}`;

  const denied = await fetch(url, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-test-role': 'parent' },
    body: JSON.stringify({ status: 'Hidden', reason: 'Reason.' }),
  });
  const allowed = await fetch(url, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-test-role': 'administrator' },
    body: JSON.stringify({ status: 'Hidden', reason: 'Reason.' }),
  });

  assert.equal(denied.status, 403);
  assert.equal(allowed.status, 200);
  assert.deepEqual(await allowed.json(), {
    success: true,
    data: { id: reviewId, moderationStatus: 'Hidden' },
  });

  const missing = await fetch(url.replace(reviewId, '507f1f77bcf86cd799439015'), {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-test-role': 'administrator' },
    body: JSON.stringify({ status: 'Hidden', reason: 'Reason.' }),
  });
  assert.equal(missing.status, 404);
  assert.deepEqual(await missing.json(), {
    success: false,
    code: 'RESOURCE_NOT_FOUND',
    message: 'The requested resource was not found.',
  });
  assert.equal(createAudit.mock.callCount(), 1);
});
