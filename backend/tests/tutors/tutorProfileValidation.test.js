import assert from 'node:assert/strict';
import test from 'node:test';

import TutorProfileError from '../../src/modules/tutors/domain/TutorProfileError.js';
import { validateTutorProfileCreate } from '../../src/modules/tutors/presentation/tutorProfileValidation.js';

test('TutorProfile creation accepts an empty object and schema-backed editable fields', () => {
  const empty = {};
  const profile = {
    category: 'QualifiedTeacher',
    education: 'BEd',
    institution: 'Jimma University',
    experienceYears: 4,
    gender: 'Female',
    description: 'Mathematics tutor',
    subjects: ['Mathematics'],
    gradeLevels: ['Grade 8'],
    languages: ['Oromo'],
    serviceAreas: ['Ginjo'],
    availability: [
      { dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00' },
    ],
    rates: { amount: 150, pricingUnit: 'hour', currency: 'ETB' },
  };

  assert.equal(validateTutorProfileCreate(empty), empty);
  assert.equal(validateTutorProfileCreate(profile), profile);
});

for (const field of [
  'picture',
  'userId',
  'approvalStatus',
  'credentialStatus',
  'ratingAvg',
  'ratingCount',
  'publishedProfile',
  'pendingRevision',
  '_id',
  'createdAt',
  'reviewNotes',
]) {
  test(`TutorProfile creation rejects protected or unsupported field ${field}`, () => {
    assert.throws(
      () => validateTutorProfileCreate({ [field]: 'client-value' }),
      (error) => {
        assert.ok(error instanceof TutorProfileError);
        assert.equal(error.statusCode, 400);
        assert.deepEqual(error.errors, [
          { field, message: 'This field is not accepted.' },
        ]);
        return true;
      },
    );
  });
}

test('TutorProfile creation rejects explicit nulls at root and nested schema paths', () => {
  for (const body of [
    { category: null },
    { rates: null },
    { rates: { amount: null } },
    { availability: [{ startTime: null }] },
  ]) {
    assert.throws(
      () => validateTutorProfileCreate(body),
      (error) => {
        assert.ok(error instanceof TutorProfileError);
        assert.equal(error.statusCode, 400);
        assert.ok(error.errors.some((entry) => entry.message === 'Null values are not accepted.'));
        return true;
      },
    );
  }
});

test('TutorProfile creation rejects unknown nested rate and availability fields', () => {
  assert.throws(
    () => validateTutorProfileCreate({ rates: { amount: 100, adminNote: 'private' } }),
    (error) => {
      assert.deepEqual(error.errors, [
        { field: 'rates.adminNote', message: 'This field is not accepted.' },
      ]);
      return true;
    },
  );
  assert.throws(
    () => validateTutorProfileCreate({
      availability: [{ dayOfWeek: 'Monday', approvalStatus: 'Approved' }],
    }),
    (error) => {
      assert.deepEqual(error.errors, [
        { field: 'availability[0].approvalStatus', message: 'This field is not accepted.' },
      ]);
      return true;
    },
  );
  assert.throws(
    () => validateTutorProfileCreate({
      availability: { approvalStatus: 'Approved' },
    }),
    (error) => {
      assert.ok(
        error.errors.some((entry) => entry.field === 'availability.approvalStatus'),
      );
      assert.ok(error.errors.some((entry) => entry.field === 'availability'));
      return true;
    },
  );
});

test(
  'TutorProfile creation rejects wrong types instead of relying on Mongoose casting',
  () => {
  for (const body of [
    { rates: 'free' },
    { rates: { amount: '150' } },
    { availability: { dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00' } },
    { availability: ['monday'] },
    { subjects: 'Mathematics' },
    { gradeLevels: [8] },
    { experienceYears: '5' },
    { description: 12 },
  ]) {
    assert.throws(
      () => validateTutorProfileCreate(body),
      (error) => error.code === 'VALIDATION_FAILED' && error.statusCode === 400,
    );
  }
});
test('TutorProfile creation requires a JSON object but allows an empty object', () => {
  for (const body of [undefined, null, [], 'profile']) {
    assert.throws(
      () => validateTutorProfileCreate(body),
      (error) => {
        assert.ok(error instanceof TutorProfileError);
        assert.deepEqual(error.errors, [
          { field: 'body', message: 'A JSON object is required.' },
        ]);
        return true;
      },
    );
  }
  assert.deepEqual(validateTutorProfileCreate({}), {});
});
