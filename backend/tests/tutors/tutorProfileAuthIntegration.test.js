import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';

import { createApp } from '../../src/app.js';
import createAuthModule from '../../src/modules/auth/index.js';
import JwtAccessTokenService from '../../src/modules/auth/infrastructure/security/JwtAccessTokenService.js';
import createParentProfileModule from '../../src/modules/parents/index.js';
import createTutorProfileModule from '../../src/modules/tutors/index.js';

const adminDashboardOrigin = 'https://dashboard.example.test';
const jwtAccessSecret = 'synthetic-tutor-profile-integration-secret';
const authConfig = {
  jwtAccessSecret,
  jwtAccessExpiresIn: '15m',
  refreshTokenExpiresIn: '30d',
  passwordPolicy: { minLength: 12, maxLength: 128 },
  mobileRefreshTokenInResponse: true,
  passwordChangeSessionScope: 'others',
  dashboardOrigin: adminDashboardOrigin,
  refreshCookieSameSite: 'strict',
  refreshCookieSecure: true,
};

function createMemoryAuthModels() {
  const users = new Map();
  const sessions = new Map();

  return {
    users,
    sessions,
    User: {
      async findById(userId) {
        return users.get(String(userId)) ?? null;
      },
    },
    AuthenticationSession: {
      async findOne({ _id: sessionId, expiresAt }) {
        const session = sessions.get(String(sessionId));
        if (!session || session.revokedAt) return null;
        if (session.expiresAt <= expiresAt.$gt) return null;
        return session;
      },
    },
  };
}

function clone(profile) {
  return profile ? JSON.parse(JSON.stringify(profile)) : null;
}

function createMemoryTutorProfileModel() {
  const profilesByUserId = new Map();
  let nextId = 1;
  let searchResult = [];

  function query(profile) {
    return { lean: () => ({ exec: async () => clone(profile) }) };
  }

  return {
    clear() {
      profilesByUserId.clear();
      nextId = 1;
      searchResult = [];
    },
    setSearchResult(result) { searchResult = result; },
    aggregate() { return { exec: async () => searchResult }; },
    seed(profile) {
      const saved = { _id: `tutor-profile-${nextId++}`, ...profile };
      profilesByUserId.set(profile.userId, saved);
      return clone(saved);
    },
    getByUserId(userId) {
      return clone(profilesByUserId.get(userId));
    },
    findOne({ userId }) {
      return query(profilesByUserId.get(userId) ?? null);
    },
    async exists({ userId }) {
      const profile = profilesByUserId.get(userId);
      return profile ? { _id: profile._id } : null;
    },
    async create(profile) {
      if (profilesByUserId.has(profile.userId)) {
        const error = new Error('Duplicate userId');
        error.code = 11000;
        throw error;
      }

      const saved = {
        _id: `tutor-profile-${nextId++}`,
        credentialStatus: 'None',
        ...profile,
      };
      profilesByUserId.set(profile.userId, saved);
      return { toObject: () => clone(saved) };
    },
  };
}

let server;
let baseUrl;
let authModels;
let tutorProfileModel;
let accessTokens;
const tokens = {};

async function addAuthenticatedUser({ userId, sessionId, role }) {
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  authModels.users.set(userId, {
    _id: userId,
    role,
    status: 'active',
    mustChangePassword: false,
    credentialVersion: 0,
  });
  authModels.sessions.set(sessionId, {
    _id: sessionId,
    userId,
    clientType: 'mobile',
    credentialVersion: 0,
    expiresAt,
    revokedAt: null,
  });

  return accessTokens.issue({
    userId,
    role,
    sessionId,
    issuedAt: new Date(),
  });
}

before(async () => {
  authModels = createMemoryAuthModels();
  tutorProfileModel = createMemoryTutorProfileModel();
  const authModule = createAuthModule({ config: authConfig, models: authModels });
  accessTokens = new JwtAccessTokenService({
    secret: jwtAccessSecret,
    expiresIn: authConfig.jwtAccessExpiresIn,
  });

  tokens.owner = await addAuthenticatedUser({
    userId: '65b000000000000000000001',
    sessionId: '65b000000000000000000011',
    role: 'tutor',
  });
  tokens.otherTutor = await addAuthenticatedUser({
    userId: '65b000000000000000000002',
    sessionId: '65b000000000000000000012',
    role: 'tutor',
  });
  tokens.parent = await addAuthenticatedUser({
    userId: '65b000000000000000000003',
    sessionId: '65b000000000000000000013',
    role: 'parent',
  });

  const parentProfileModule = createParentProfileModule({
    authenticate: authModule.authenticate,
    authorizeRoles: authModule.authorizeRoles,
  });
  const tutorProfileModule = createTutorProfileModule({
    authenticate: authModule.authenticate,
    authorizeRoles: authModule.authorizeRoles,
    models: { TutorProfile: tutorProfileModel },
  });
  const app = createApp({
    isDatabaseConnected: () => true,
    readinessState: { isShuttingDown: false },
    authModule,
    parentProfileRoutes: parentProfileModule.routes,
    tutorProfileRoutes: tutorProfileModule.routes,
    adminDashboardOrigin,
    trustProxyHops: 0,
  });

  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(() => {
  tutorProfileModel.clear();
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function sendRequest(method, token, body, path = '/api/v1/tutors/me') {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  return { response, body: await response.json() };
}

test('real B4 HTTP integration: tutor search requires a logged-in parent', async () => {
  const anonymous = await sendRequest('GET', undefined, undefined, '/api/v1/tutors');
  assert.equal(anonymous.response.status, 401);
  const tutor = await sendRequest('GET', tokens.owner, undefined, '/api/v1/tutors');
  assert.equal(tutor.response.status, 403);
});

test('real B4 HTTP integration: parent search validates filters and returns a safe paginated response', async () => {
  tutorProfileModel.setSearchResult([{
    metadata: [{ totalItems: 1 }],
    data: [{
      userId: '65b000000000000000000001',
      credentialStatus: 'Verified',
      publishedProfile: {
        fullName: 'Public Tutor', subjects: ['Mathematics'], ratingAvg: 4.8, ratingCount: 2,
        phoneNumber: '+251900000000', serviceAddress: 'private', adminNotes: 'private',
      },
    }],
  }]);

  const { response, body } = await sendRequest('GET', tokens.parent, undefined, '/api/v1/tutors?subject=Mathematics&page=1&limit=5');
  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    data: [{
      id: '65b000000000000000000001', credentialStatus: 'Verified',
      fullName: 'Public Tutor', subjects: ['Mathematics'], ratingAvg: 4.8, ratingCount: 2,
    }],
    pagination: { page: 1, limit: 5, totalItems: 1, totalPages: 1 },
  });
  const invalid = await sendRequest('GET', tokens.parent, undefined, '/api/v1/tutors?sort=unknown');
  assert.equal(invalid.response.status, 400);
  assert.equal(invalid.body.code, 'VALIDATION_FAILED');
});

function assertErrorEnvelope(body, code, message, errors) {
  assert.deepEqual(body, {
    success: false,
    code,
    message,
    ...(errors ? { errors } : {}),
  });
}

for (const method of ['GET', 'POST']) {
  test(`real B2 HTTP integration: unauthenticated ${method} returns 401`, async () => {
    const { response, body } = await sendRequest(method, undefined, method === 'POST' ? {} : undefined);

    assert.equal(response.status, 401);
    assertErrorEnvelope(
      body,
      'AUTHENTICATION_REQUIRED',
      'A valid access token is required.',
    );
  });

  test(`real B2 HTTP integration: parent ${method} is rejected with 403`, async () => {
    const { response, body } = await sendRequest(method, tokens.parent, method === 'POST' ? {} : undefined);

    assert.equal(response.status, 403);
    assertErrorEnvelope(
      body,
      'FORBIDDEN',
      'You do not have permission to perform this action.',
    );
  });
}

test('real B2 HTTP integration: GET is owner-scoped and returns the safe DTO', async () => {
  tutorProfileModel.seed({
    userId: '65b000000000000000000001',
    category: 'QualifiedTeacher',
    education: 'BEd',
    subjects: ['Mathematics'],
    serviceAreas: ['Ginjo'],
    approvalStatus: 'Submitted',
    credentialStatus: 'Pending',
    _id: 'private-document-id',
    ratingAvg: 4.5,
    ratingCount: 12,
    publishedProfile: { phoneNumber: 'private' },
    pendingRevision: { internalReview: 'private' },
    verificationEvidence: 'private',
    adminReviewNotes: 'private',
  });
  tutorProfileModel.seed({
    userId: '65b000000000000000000002',
    category: 'UniversityGraduate',
    approvalStatus: 'Draft',
    credentialStatus: 'None',
  });

  const { response, body } = await sendRequest('GET', tokens.owner);
  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    message: 'Tutor profile retrieved successfully.',
    data: {
      approvalStatus: 'Submitted',
      credentialStatus: 'Pending',
      category: 'QualifiedTeacher',
      education: 'BEd',
      subjects: ['Mathematics'],
      serviceAreas: ['Ginjo'],
    },
  });
  assert.equal(body.data.userId, undefined);
  assert.equal(body.data.publishedProfile, undefined);
  assert.equal(body.data.pendingRevision, undefined);
  assert.equal(body.data.adminReviewNotes, undefined);

  const otherOwner = await sendRequest('GET', tokens.otherTutor);
  assert.equal(otherOwner.response.status, 200);
  assert.equal(otherOwner.body.data.category, 'UniversityGraduate');
});

test('real B2 HTTP integration: GET returns 404 for a missing own profile', async () => {
  const { response, body } = await sendRequest('GET', tokens.owner);

  assert.equal(response.status, 404);
  assertErrorEnvelope(body, 'PROFILE_NOT_FOUND', 'Tutor profile not found.');
});

test('real B2 HTTP integration: POST creates an empty profile as Draft for the authenticated user', async () => {
  const { response, body } = await sendRequest('POST', tokens.owner, {});

  assert.equal(response.status, 201);
  assert.deepEqual(body, {
    success: true,
    message: 'Tutor profile created successfully.',
    data: {
      approvalStatus: 'Draft',
      credentialStatus: 'None',
    },
  });
  assert.deepEqual(tutorProfileModel.getByUserId('65b000000000000000000001'), {
    _id: 'tutor-profile-1',
    credentialStatus: 'None',
    userId: '65b000000000000000000001',
    approvalStatus: 'Draft',
  });
});

test('real B2 HTTP integration: POST accepts supported profile data and keeps optional omissions unset', async () => {
  const { response, body } = await sendRequest('POST', tokens.owner, {
    category: 'QualifiedTeacher',
    experienceYears: 2,
    subjects: ['Mathematics'],
    rates: { amount: 120, pricingUnit: 'hour', currency: 'ETB' },
  });

  assert.equal(response.status, 201);
  assert.deepEqual(body.data, {
    approvalStatus: 'Draft',
    credentialStatus: 'None',
    category: 'QualifiedTeacher',
    experienceYears: 2,
    subjects: ['Mathematics'],
    rates: { amount: 120, pricingUnit: 'hour', currency: 'ETB' },
  });
  assert.equal('education' in body.data, false);
  assert.equal('userId' in body.data, false);
});

test('real B2 HTTP integration: POST rejects an unvalidated picture reference', async () => {
  const { response, body } = await sendRequest('POST', tokens.owner, {
    picture: 'unvalidated-picture-reference',
  });

  assert.equal(response.status, 400);
  assertErrorEnvelope(body, 'VALIDATION_FAILED', 'Validation failed.', [
    { field: 'picture', message: 'This field is not accepted.' },
  ]);
  assert.equal(tutorProfileModel.getByUserId('65b000000000000000000001'), null);
});

test('real B2 HTTP integration: POST rejects a client-supplied owner ID', async () => {
  const { response, body } = await sendRequest('POST', tokens.owner, {
    userId: '65b000000000000000000002',
  });

  assert.equal(response.status, 400);
  assertErrorEnvelope(body, 'VALIDATION_FAILED', 'Validation failed.', [
    { field: 'userId', message: 'This field is not accepted.' },
  ]);
  assert.equal(tutorProfileModel.getByUserId('65b000000000000000000001'), null);
  assert.equal(tutorProfileModel.getByUserId('65b000000000000000000002'), null);
});

for (const field of [
  'approvalStatus',
  'credentialStatus',
  'ratingAvg',
  'ratingCount',
  'publishedProfile',
  'pendingRevision',
  'reviewNotes',
]) {
  test(`real B2 HTTP integration: POST rejects protected field ${field}`, async () => {
    const { response, body } = await sendRequest('POST', tokens.owner, { [field]: 'client-value' });

    assert.equal(response.status, 400);
    assertErrorEnvelope(body, 'VALIDATION_FAILED', 'Validation failed.', [
      { field, message: 'This field is not accepted.' },
    ]);
  });
}

test('real B2 HTTP integration: POST rejects unknown nested fields and explicit nulls', async () => {
  const unknown = await sendRequest('POST', tokens.owner, {
    rates: { amount: 120, pricingUnit: 'hour', internalNote: 'private' },
  });
  assert.equal(unknown.response.status, 400);
  assertErrorEnvelope(unknown.body, 'VALIDATION_FAILED', 'Validation failed.', [
    { field: 'rates.internalNote', message: 'This field is not accepted.' },
  ]);

  const nullValue = await sendRequest('POST', tokens.owner, {
    availability: [{ dayOfWeek: 'Monday', startTime: null }],
  });
  assert.equal(nullValue.response.status, 400);
  assertErrorEnvelope(nullValue.body, 'VALIDATION_FAILED', 'Validation failed.', [
    { field: 'availability[0].startTime', message: 'Null values are not accepted.' },
  ]);
});

test('real B2 HTTP integration: POST reports duplicate profiles with 409', async () => {
  const first = await sendRequest('POST', tokens.owner, {});
  const duplicate = await sendRequest('POST', tokens.owner, {});

  assert.equal(first.response.status, 201);
  assert.equal(duplicate.response.status, 409);
  assertErrorEnvelope(duplicate.body, 'CONFLICT', 'A tutor profile already exists.');
});
