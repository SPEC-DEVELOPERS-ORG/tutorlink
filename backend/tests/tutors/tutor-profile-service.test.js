import test from 'node:test';
import assert from 'node:assert/strict';
import createTutorProfileService from '../../src/modules/tutors/application/createTutorProfileService.js';

const valid = {
  category: 'CurrentUniversityStudent', education: 'BSc', institution: 'Jimma University',
  experienceYears: 2, subjects: ['Math'], gradeLevels: ['Grade 8'], languages: ['English'],
  serviceAreas: ['Jimma Center'], availability: [{ dayOfWeek: 'Monday', startTime: '09:00', endTime: '11:00' }],
  rates: { amount: 100, pricingUnit: 'hour', currency: 'ETB' },
};

function setup(initial = null) {
  const userId = 'user-1';
  let profile = initial;
  const profiles = {
    findByUserId: async () => profile,
    findById: async () => profile,
    findPending: async () => [profile].filter(Boolean),
    create: async (value) => { profile = { ...value, _id: 'tutor-1', save: async () => {} }; return profile; },
  };
  return {
    userId,
    get profile() { return profile; },
    service: createTutorProfileService({ profiles, users: { findById: async () => ({ role: 'tutor' }) }, hasDocuments: async () => true }),
  };
}

test('tutor creates one Draft profile and duplicate creation is rejected', async () => {
  const context = setup();
  const profile = await context.service.create(context.userId, valid);
  assert.equal(profile.approvalStatus, 'Draft');
  assert.equal(profile.credentialStatus, 'None');
  await assert.rejects(context.service.create(context.userId, valid), { code: 'TUTOR_PROFILE_EXISTS' });
});

test('profile creation rejects missing required data', async () => {
  const context = setup();
  await assert.rejects(context.service.create(context.userId, { category: valid.category }), { code: 'VALIDATION_FAILED' });
});

test('non-tutor accounts cannot create tutor profiles', async () => {
  const context = setup();
  const service = createTutorProfileService({ profiles: { findByUserId: async () => null }, users: { findById: async () => ({ role: 'parent' }) } });
  await assert.rejects(service.create(context.userId, valid), { code: 'FORBIDDEN' });
});

test('submission requires supporting document metadata and enters Submitted', async () => {
  const context = setup({ ...valid, _id: 'tutor-1', approvalStatus: 'Draft', save: async () => {} });
  await context.service.submit(context.userId);
  assert.equal(context.profile.approvalStatus, 'Submitted');
});

test('minor fields publish immediately while material fields stay pending', async () => {
  const context = setup({ ...valid, _id: 'tutor-1', approvalStatus: 'Approved', credentialStatus: 'Verified', publishedProfile: { ...valid }, save: async () => {} });
  await context.service.update(context.userId, { description: 'Updated', rates: { amount: 120, pricingUnit: 'hour', currency: 'ETB' } });
  assert.equal(context.profile.publishedProfile.description, 'Updated');
  await context.service.update(context.userId, { institution: 'New Institution' });
  assert.equal(context.profile.institution, 'Jimma University');
  assert.equal(context.profile.pendingRevision.institution, 'New Institution');
  assert.equal(context.profile.credentialStatus, 'Pending');
});

test('rejecting a submitted revision leaves approved data unchanged', async () => {
  const context = setup({ ...valid, _id: 'tutor-1', approvalStatus: 'Approved', publishedProfile: { ...valid }, pendingRevision: { ...valid, institution: 'Proposed', submittedAt: new Date() }, save: async () => {} });
  await context.service.decideRevision('admin-1', 'tutor-1', 'reject');
  assert.equal(context.profile.institution, 'Jimma University');
  assert.equal(context.profile.publishedProfile.institution, 'Jimma University');
  assert.equal(context.profile.pendingRevision, undefined);
});

test('initial approval publishes profile without verifying credentials', async () => {
  const context = setup({ ...valid, _id: 'tutor-1', approvalStatus: 'Submitted', credentialStatus: 'Pending', save: async () => {} });
  await context.service.decide('admin-1', 'tutor-1', 'approve');
  assert.equal(context.profile.approvalStatus, 'Approved');
  assert.equal(context.profile.credentialStatus, 'Pending');
  assert.equal(context.profile.publishedProfile.institution, 'Jimma University');
});

test('admin cannot decide a profile outside Submitted state', async () => {
  const context = setup({ ...valid, _id: 'tutor-1', approvalStatus: 'Approved', save: async () => {} });
  await assert.rejects(context.service.decide('admin-1', 'tutor-1', 'reject'), { code: 'INVALID_PROFILE_STATE' });
});
