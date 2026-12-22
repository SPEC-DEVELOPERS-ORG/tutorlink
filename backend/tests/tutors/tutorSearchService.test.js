import assert from 'node:assert/strict';
import test from 'node:test';

import createTutorSearchService, { buildFilter, normalizeRateStage, sortStage } from '../../src/modules/tutors/application/tutorSearchService.js';
import { validateTutorSearchQuery } from '../../src/modules/tutors/presentation/tutorSearchValidation.js';

test('search validation normalizes filters and defaults pagination', () => {
  assert.deepEqual(validateTutorSearchQuery({ subject: ' Mathematics ', minRate: '100', page: '2' }), {
    subject: 'Mathematics', minRate: 100, page: 2, limit: 10,
  });
});

test('search validation rejects unsupported, malformed, and incomplete availability filters', () => {
  assert.throws(() => validateTutorSearchQuery({ unexpected: 'x' }), (error) => error.code === 'VALIDATION_FAILED');
  assert.throws(() => validateTutorSearchQuery({ minRate: '200', maxRate: '100' }), (error) => error.code === 'VALIDATION_FAILED');
  assert.throws(() => validateTutorSearchQuery({ dayOfWeek: 'Monday', startTime: '09:00' }), (error) => error.code === 'VALIDATION_FAILED');
  assert.throws(() => validateTutorSearchQuery({ limit: '51' }), (error) => error.code === 'VALIDATION_FAILED');
});

test('search filters use published fields and require availability windows to cover requested time', () => {
  const filter = buildFilter({
    subject: 'Mathematics', gradeLevel: '10', neighborhood: 'Ginjo', language: 'English', gender: 'Female',
    minRate: 100, maxRate: 300, dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00',
  });
  assert.deepEqual(filter, {
    approvalStatus: 'Approved',
    publishedProfile: { $type: 'object' },
    'publishedProfile.subjects': 'Mathematics',
    'publishedProfile.gradeLevels': '10',
    'publishedProfile.serviceAreas': 'Ginjo',
    'publishedProfile.languages': 'English',
    'publishedProfile.gender': 'Female',
    searchRateAmount: { $gte: 100, $lte: 300 },
    'publishedProfile.availability': {
      $elemMatch: { dayOfWeek: 'Monday', startTime: { $lte: '09:00' }, endTime: { $gte: '10:00' } },
    },
  });
});

test('sort modes are allow-listed and have a stable id tie-breaker', () => {
  assert.deepEqual(sortStage('lowestPrice'), { searchRateAmount: 1, _id: 1 });
  assert.deepEqual(sortStage('highestPrice'), { searchRateAmount: -1, _id: 1 });
  assert.deepEqual(sortStage('experience'), { 'publishedProfile.experienceYears': -1, _id: 1 });
  assert.deepEqual(sortStage('rating'), { 'publishedProfile.ratingAvg': -1, 'publishedProfile.ratingCount': -1, _id: 1 });
  assert.deepEqual(sortStage(undefined), { completedEngagements: -1, hasReviews: -1, 'publishedProfile.ratingAvg': -1, _id: 1 });
});

test('search returns a public allow-listed DTO and effective pagination', async () => {
  let capturedPipeline;
  const service = createTutorSearchService({
    TutorProfile: {
      aggregate(pipeline) {
        capturedPipeline = pipeline;
        return { exec: async () => [{
          metadata: [{ totalItems: 3 }],
          data: [{
            userId: '65b000000000000000000001',
            credentialStatus: 'Verified',
            publishedProfile: {
              fullName: 'Tutor One', subjects: ['Mathematics'], ratingAvg: 4.5, ratingCount: 2,
              rates: { amount: '120', pricingUnit: 'hour', currency: 'ETB', internalNote: 'private' },
              availability: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00', internalNote: 'private' }],
              phoneNumber: '+251900000000', serviceAddress: 'private', adminNotes: 'private',
            },
          }],
        }] };
      },
    },
  });

  const result = await service.search(validateTutorSearchQuery({ page: '2', limit: '1' }));
  assert.deepEqual(result, {
    data: [{
      id: '65b000000000000000000001', credentialStatus: 'Verified',
      fullName: 'Tutor One', subjects: ['Mathematics'], ratingAvg: 4.5, ratingCount: 2,
      rates: { amount: 120, pricingUnit: 'hour', currency: 'ETB' },
      availability: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:00' }],
    }],
    pagination: { page: 2, limit: 1, totalItems: 3, totalPages: 3 },
  });
  assert.equal(capturedPipeline[0].$match.approvalStatus, 'Approved');
  assert.equal(capturedPipeline[1].$lookup.from, 'users');
  assert.equal(capturedPipeline[2].$match['eligibleOwner.0'].$exists, true);
  assert.equal(capturedPipeline[3].$facet.data[0].$lookup.from, 'tutoringRequests');
});

test('budget filters and price sorts normalize legacy string amounts before querying', async () => {
  let capturedPipeline;
  const service = createTutorSearchService({
    TutorProfile: {
      aggregate(pipeline) {
        capturedPipeline = pipeline;
        return { exec: async () => [{ metadata: [], data: [] }] };
      },
    },
  });
  await service.search(validateTutorSearchQuery({ minRate: '100', maxRate: '150', sort: 'lowestPrice' }));
  assert.deepEqual(capturedPipeline[0], normalizeRateStage());
  assert.deepEqual(capturedPipeline[1].$match.searchRateAmount, { $gte: 100, $lte: 150 });
  assert.deepEqual(capturedPipeline[4].$facet.data[0].$sort, { searchRateAmount: 1, _id: 1 });
});
