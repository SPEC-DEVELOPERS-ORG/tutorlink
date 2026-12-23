import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assignReportHandlingLevel,
  reportReasonCategories,
} from '../../src/modules/administration/domain/reportPolicy.js';

const categoryLevels = {
  misleading_profile: 1,
  inappropriate_review: 1,
  spam: 1,
  harassment: 2,
  safety_concern: 2,
  suspected_abuse: 3,
  other: 1,
};

test('report policy assigns every agreed category level', () => {
  assert.deepEqual(Object.fromEntries(reportReasonCategories.map((category) => [
    category,
    assignReportHandlingLevel({ reasonCategory: category }),
  ])), categoryLevels);
});

test('immediate child safety risk assigns level 3 for every category', () => {
  for (const reasonCategory of reportReasonCategories) {
    assert.equal(
      assignReportHandlingLevel({ reasonCategory, immediateChildSafetyRisk: true }),
      3,
      reasonCategory,
    );
  }
});

test('report policy rejects invalid categories and non-boolean safety flags', () => {
  assert.throws(
    () => assignReportHandlingLevel({ reasonCategory: 'unknown' }),
    TypeError,
  );
  assert.throws(
    () => assignReportHandlingLevel({ reasonCategory: 'other', immediateChildSafetyRisk: 'true' }),
    TypeError,
  );
});
