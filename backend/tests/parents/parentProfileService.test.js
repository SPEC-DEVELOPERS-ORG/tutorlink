import test from 'node:test';
import assert from 'node:assert/strict';

import createParentProfileService, {
  toParentProfileDto,
} from '../../src/modules/parents/application/parentProfileService.js';

function leanResult(value) {
  return { lean: () => ({ exec: async () => value }) };
}

test('ParentProfile DTO allow-lists public profile fields', () => {
  assert.deepEqual(
    toParentProfileDto({
      _id: 'internal-id',
      userId: 'owner-id',
      learnerGrade: 'Grade 8',
      subjects: ['Mathematics'],
      neighborhood: 'Jimma',
      unexpected: 'hidden',
    }),
    {
      learnerGrade: 'Grade 8',
      subjects: ['Mathematics'],
      neighborhood: 'Jimma',
    },
  );
});

test('getOwnProfile derives and queries only the supplied owner id', async () => {
  let query;
  const ParentProfile = {
    findOne(filter) {
      query = filter;
      return leanResult({
        userId: 'parent-1',
        learnerGrade: 'Grade 8',
      });
    },
  };
  const service = createParentProfileService({ ParentProfile });

  const profile = await service.getOwnProfile('parent-1');

  assert.deepEqual(query, { userId: 'parent-1' });
  assert.deepEqual(profile, { learnerGrade: 'Grade 8' });
});

test('getOwnProfile returns PROFILE_NOT_FOUND for a missing profile', async () => {
  const service = createParentProfileService({
    ParentProfile: { findOne: () => leanResult(null) },
  });

  await assert.rejects(
    service.getOwnProfile('parent-1'),
    (error) => error.code === 'PROFILE_NOT_FOUND' && error.statusCode === 404,
  );
});

test('createOwnProfile rejects a duplicate and never overwrites', async () => {
  const service = createParentProfileService({
    ParentProfile: {
      exists: async () => ({ _id: 'existing-profile' }),
      create: async () => {
        throw new Error('create should not be called');
      },
    },
  });

  await assert.rejects(
    service.createOwnProfile('parent-1', { learnerGrade: 'Grade 8' }),
    (error) => error.code === 'CONFLICT' && error.statusCode === 409,
  );
});

test('createOwnProfile sets ownership from the trusted user id', async () => {
  let created;
  const service = createParentProfileService({
    ParentProfile: {
      exists: async () => null,
      async create(data) {
        created = data;
        return {
          toObject: () => data,
        };
      },
    },
  });

  const profile = await service.createOwnProfile('parent-1', {
    neighborhood: 'Jimma',
  });

  assert.deepEqual(created, { userId: 'parent-1', neighborhood: 'Jimma' });
  assert.deepEqual(profile, { neighborhood: 'Jimma' });
});

test('updateOwnProfile returns 404 for missing and preserves owner scope', async () => {
  let filter;
  let update;
  const service = createParentProfileService({
    ParentProfile: {
      findOneAndUpdate(receivedFilter, receivedUpdate) {
        filter = receivedFilter;
        update = receivedUpdate;
        return leanResult(null);
      },
    },
  });

  await assert.rejects(
    service.updateOwnProfile('parent-1', { neighborhood: 'Jimma' }),
    (error) => error.code === 'PROFILE_NOT_FOUND' && error.statusCode === 404,
  );
  assert.deepEqual(filter, { userId: 'parent-1' });
  assert.deepEqual(update, { $set: { neighborhood: 'Jimma' } });
});
