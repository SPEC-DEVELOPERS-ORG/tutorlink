import assert from 'node:assert/strict';
import test from 'node:test';

import createTutorProfileService from '../../src/modules/tutors/application/tutorProfileService.js';
import TutorProfileError from '../../src/modules/tutors/domain/TutorProfileError.js';
import TutorProfile from '../../src/modules/tutors/infrastructure/models/TutorProfile.js';

function clone(value) {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

function createMemoryTutorProfileModel() {
  const profilesByUserId = new Map();
  let duplicateOnCreate = false;
  let lastQueryUserId;

  function query(profile) {
    return { lean: () => ({ exec: async () => clone(profile) }) };
  }

  return {
    setDuplicateOnCreate(value) {
      duplicateOnCreate = value;
    },
    getByUserId(userId) {
      return clone(profilesByUserId.get(userId));
    },
    findOne({ userId }) {
      lastQueryUserId = userId;
      return query(profilesByUserId.get(userId) ?? null);
    },
    async exists({ userId }) {
      return profilesByUserId.has(userId) ? { _id: 'existing-id' } : null;
    },
    async create(profile) {
      if (duplicateOnCreate || profilesByUserId.has(profile.userId)) {
        const error = new Error('Duplicate userId');
        error.code = 11000;
        throw error;
      }

      const saved = {
        _id: 'profile-id',
        ...profile,
        credentialStatus: profile.credentialStatus ?? 'None',
        createdAt: new Date().toISOString(),
      };
      profilesByUserId.set(profile.userId, saved);
      return { toObject: () => clone(saved) };
    },
    get lastQueryUserId() {
      return lastQueryUserId;
    },
  };
}

test('existing TutorProfile schema allows an empty profile and applies its status defaults', async () => {
  const profile = new TutorProfile({
    userId: '65b000000000000000000001',
  });

  await profile.validate();

  assert.equal(profile.approvalStatus, 'Draft');
  assert.equal(profile.credentialStatus, 'None');
  assert.equal(profile.picture, undefined);
  assert.equal(profile.userId.toString(), '65b000000000000000000001');
});

test('TutorProfile GET queries by authenticated user and returns an allow-listed DTO', async () => {
  const model = createMemoryTutorProfileModel();
  const service = createTutorProfileService({ TutorProfile: model });
  await model.create({
    userId: 'authenticated-user',
    picture: 'unvalidated-picture-reference',
    category: 'QualifiedTeacher',
    subjects: ['Mathematics'],
    approvalStatus: 'Submitted',
    credentialStatus: 'Pending',
    ratingAvg: 4.5,
    ratingCount: 7,
    publishedProfile: { phoneNumber: 'private' },
    pendingRevision: { internalNote: 'private' },
    rates: { amount: 100, pricingUnit: 'hour', currency: 'ETB', internalNote: 'private' },
    availability: [{
      dayOfWeek: 'Monday',
      startTime: '09:00',
      endTime: '10:00',
      internalReview: 'private',
    }],
  });

  const profile = await service.getOwnProfile('authenticated-user');

  assert.equal(model.lastQueryUserId, 'authenticated-user');
  assert.equal(profile.picture, undefined);
  assert.deepEqual(profile, {
    approvalStatus: 'Submitted',
    credentialStatus: 'Pending',
    category: 'QualifiedTeacher',
    subjects: ['Mathematics'],
    rates: { amount: 100, pricingUnit: 'hour', currency: 'ETB' },
    availability: [{
      dayOfWeek: 'Monday',
      startTime: '09:00',
      endTime: '10:00',
    }],
  });
});

test('TutorProfile GET reports a missing profile', async () => {
  const service = createTutorProfileService({
    TutorProfile: createMemoryTutorProfileModel(),
  });

  await assert.rejects(
    service.getOwnProfile('missing-user'),
    (error) => {
      assert.ok(error instanceof TutorProfileError);
      assert.equal(error.statusCode, 404);
      assert.equal(error.code, 'PROFILE_NOT_FOUND');
      return true;
    },
  );
});

test('TutorProfile creation allows empty data and forces Draft status', async () => {
  const model = createMemoryTutorProfileModel();
  const service = createTutorProfileService({ TutorProfile: model });

  const profile = await service.createOwnProfile('authenticated-user', {});

  assert.deepEqual(profile, {
    approvalStatus: 'Draft',
    credentialStatus: 'None',
  });
  assert.deepEqual(model.getByUserId('authenticated-user'), {
    _id: 'profile-id',
    userId: 'authenticated-user',
    approvalStatus: 'Draft',
    credentialStatus: 'None',
    createdAt: model.getByUserId('authenticated-user').createdAt,
  });
});

test('TutorProfile creation returns conflict for an existing profile and duplicate race', async () => {
  const model = createMemoryTutorProfileModel();
  const service = createTutorProfileService({ TutorProfile: model });

  await service.createOwnProfile('existing-user', {});
  await assert.rejects(
    service.createOwnProfile('existing-user', {}),
    (error) => error.code === 'CONFLICT' && error.statusCode === 409,
  );

  model.setDuplicateOnCreate(true);
  await assert.rejects(
    service.createOwnProfile('racing-user', {}),
    (error) => error.code === 'CONFLICT' && error.statusCode === 409,
  );
});

test('TutorProfile creation maps Mongoose schema validation errors to 400', async () => {
  const service = createTutorProfileService({
    TutorProfile: {
      async exists() {
        return null;
      },
      async create() {
        const error = new Error('Invalid category');
        error.name = 'ValidationError';
        error.errors = {
          category: { message: '`Unknown` is not a valid enum value.' },
        };
        throw error;
      },
    },
  });

  await assert.rejects(
    service.createOwnProfile('authenticated-user', { category: 'Unknown' }),
    (error) => {
      assert.ok(error instanceof TutorProfileError);
      assert.equal(error.statusCode, 400);
      assert.equal(error.code, 'VALIDATION_FAILED');
      assert.deepEqual(error.errors, [
        { field: 'category', message: '`Unknown` is not a valid enum value.' },
      ]);
      return true;
    },
  );
});
