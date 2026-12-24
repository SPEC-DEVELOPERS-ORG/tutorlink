import assert from 'node:assert/strict';
import test from 'node:test';

import { reportSubmissionBody } from '../../src/modules/administration/presentation/reportValidation.js';

test('report submission validation defaults the safety flag and assigns the level', () => {
  const body = reportSubmissionBody({
    targetType: 'review',
    targetId: '507f1f77bcf86cd799439011',
    reasonCategory: 'harassment',
  });

  assert.equal(body.immediateChildSafetyRisk, false);
  assert.equal(body.handlingLevel, 2);
  assert.equal(body.targetType, 'review');
});

test('report submission validation applies the immediate-risk override', () => {
  const body = reportSubmissionBody({
    targetType: 'user',
    targetId: '507f1f77bcf86cd799439011',
    reasonCategory: 'spam',
    immediateChildSafetyRisk: true,
  });

  assert.equal(body.immediateChildSafetyRisk, true);
  assert.equal(body.handlingLevel, 3);
});

test('report submission validation rejects client-supplied handlingLevel', () => {
  assert.throws(() => reportSubmissionBody({
    targetType: 'user',
    targetId: '507f1f77bcf86cd799439011',
    reasonCategory: 'other',
    handlingLevel: 3,
  }), { code: 'VALIDATION_FAILED', statusCode: 400 });
});

test('report submission validation rejects malformed and unsupported input', () => {
  const valid = {
    targetType: 'user',
    targetId: '507f1f77bcf86cd799439011',
    reasonCategory: 'other',
  };

  for (const body of [null, [], 'invalid']) {
    assert.throws(() => reportSubmissionBody(body), { code: 'VALIDATION_FAILED' });
  }
  for (const overrides of [
    { targetType: 'tutor' },
    { targetId: 'not-an-object-id' },
    { reasonCategory: 'unknown' },
    { explanation: 42 },
    { immediateChildSafetyRisk: 'true' },
    { immediateChildSafetyRisk: null },
    { reporterUserId: '507f1f77bcf86cd799439012' },
  ]) {
    assert.throws(
      () => reportSubmissionBody({ ...valid, ...overrides }),
      { code: 'VALIDATION_FAILED', statusCode: 400 },
      JSON.stringify(overrides),
    );
  }
});
