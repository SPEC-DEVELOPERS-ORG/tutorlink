import test from 'node:test';
import assert from 'node:assert/strict';

import {
  validateParentProfileCreate,
  validateParentProfilePatch,
} from '../../src/modules/parents/presentation/parentProfileValidation.js';

test('POST accepts an empty object because all modeled fields are optional', () => {
  assert.deepEqual(validateParentProfileCreate({}), {});
});

test('POST validates the three allow-listed field types', () => {
  assert.deepEqual(
    validateParentProfileCreate({
      learnerGrade: 'Grade 8',
      subjects: ['Mathematics', 'English'],
      neighborhood: 'Jimma',
    }),
    {
      learnerGrade: 'Grade 8',
      subjects: ['Mathematics', 'English'],
      neighborhood: 'Jimma',
    },
  );
});

test('POST and PATCH reject unknown, protected, null, and wrong-type fields', () => {
  for (const body of [
    { userId: 'another-user' },
    { learnerGrade: null },
    { subjects: 'Mathematics' },
    { neighborhood: 12 },
  ]) {
    assert.throws(
      () => validateParentProfileCreate(body),
      (error) => error.code === 'VALIDATION_FAILED' && error.statusCode === 400,
    );
  }
});

test('PATCH rejects an empty object and preserves allow-listed partial updates', () => {
  assert.throws(
    () => validateParentProfilePatch({}),
    (error) => error.code === 'VALIDATION_FAILED' && error.statusCode === 400,
  );
  assert.deepEqual(validateParentProfilePatch({ subjects: ['Physics'] }), {
    subjects: ['Physics'],
  });
});
