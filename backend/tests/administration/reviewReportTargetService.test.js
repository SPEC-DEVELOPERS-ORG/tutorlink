import assert from 'node:assert/strict';
import test from 'node:test';

import createReviewReportTargetService from '../../src/modules/reviews/application/reportTargetService.js';

const reviewId = '507f1f77bcf86cd799439012';
const reporterUserId = '507f1f77bcf86cd799439011';

function setup({ result = { _id: reviewId } } = {}) {
  const calls = {};
  const session = { id: 'transaction-session' };
  const Review = {
    findOne(filter) {
      calls.filter = filter;
      return {
        select(fields) { calls.fields = fields; return this; },
        session(value) { calls.session = value; return this; },
        lean() { return this; },
        async exec() { return result; },
      };
    },
  };
  const service = createReviewReportTargetService({ Review });
  return { calls, service, session };
}

test('validates Visible reviews using the caller transaction session', async () => {
  const { calls, service, session } = setup();
  const target = await service.validateReportTarget({ reviewId, reporterUserId, session });

  assert.deepEqual(calls.filter, { _id: reviewId, moderationStatus: 'Visible' });
  assert.equal(calls.fields, '_id');
  assert.equal(calls.session, session);
  assert.deepEqual(target, { reviewId });
});

test('does not expose whether a hidden or missing review exists', async () => {
  const { service, session } = setup({ result: null });

  await assert.rejects(
    service.validateReportTarget({ reviewId, reporterUserId, session }),
    { code: 'REPORT_TARGET_NOT_FOUND', statusCode: 404 },
  );
});

test('rejects invalid IDs and missing transaction sessions', async () => {
  const { service, session } = setup();

  await assert.rejects(
    service.validateReportTarget({ reviewId: 'bad', reporterUserId, session }),
    { code: 'VALIDATION_FAILED', statusCode: 400 },
  );
  await assert.rejects(
    service.validateReportTarget({ reviewId, reporterUserId }),
    TypeError,
  );
});
