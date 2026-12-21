import assert from 'node:assert/strict';
import test, { after, before, beforeEach } from 'node:test';

import { createApp } from '../../src/app.js';
import createAuthModule from '../../src/modules/auth/index.js';
import JwtAccessTokenService from '../../src/modules/auth/infrastructure/security/JwtAccessTokenService.js';
import createParentProfileModule from '../../src/modules/parents/index.js';
import createTutorProfileModule from '../../src/modules/tutors/index.js';

const adminDashboardOrigin = 'https://dashboard.example.test';
const jwtAccessSecret = 'synthetic-parent-profile-integration-secret';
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

function createMemoryParentProfileModel() {
  const profilesByUserId = new Map();
  let nextId = 1;

  function copy(profile) {
    return profile
      ? { ...profile, subjects: profile.subjects?.slice() }
      : null;
  }

  function query(profile) {
    return {
      lean: () => ({ exec: async () => copy(profile) }),
    };
  }

  return {
    clear() {
      profilesByUserId.clear();
    },
    seed(profile) {
      const saved = { _id: `parent-profile-${nextId++}`, ...profile };
      profilesByUserId.set(profile.userId, saved);
      return copy(saved);
    },
    getByUserId(userId) {
      return copy(profilesByUserId.get(userId));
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

      const saved = { _id: `parent-profile-${nextId++}`, ...profile };
      profilesByUserId.set(profile.userId, saved);
      return { toObject: () => copy(saved) };
    },
    findOneAndUpdate({ userId }, update) {
      const profile = profilesByUserId.get(userId);
      if (!profile) return query(null);

      Object.assign(profile, update.$set);
      return query(profile);
    },
  };
}

let server;
let baseUrl;
let authModels;
let parentProfileModel;
let authModule;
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
  parentProfileModel = createMemoryParentProfileModel();
  authModule = createAuthModule({ config: authConfig, models: authModels });
  accessTokens = new JwtAccessTokenService({
    secret: jwtAccessSecret,
    expiresIn: authConfig.jwtAccessExpiresIn,
  });

  tokens.owner = await addAuthenticatedUser({
    userId: '65a000000000000000000001',
    sessionId: '65a000000000000000000011',
    role: 'parent',
  });
  tokens.otherParent = await addAuthenticatedUser({
    userId: '65a000000000000000000002',
    sessionId: '65a000000000000000000012',
    role: 'parent',
  });
  tokens.tutor = await addAuthenticatedUser({
    userId: '65a000000000000000000003',
    sessionId: '65a000000000000000000013',
    role: 'tutor',
  });

  const parentProfileModule = createParentProfileModule({
    authenticate: authModule.authenticate,
    authorizeRoles: authModule.authorizeRoles,
    models: { ParentProfile: parentProfileModel },
  });
  const tutorProfileModule = createTutorProfileModule({
    authenticate: authModule.authenticate,
    authorizeRoles: authModule.authorizeRoles,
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
  parentProfileModel.clear();
});

after(async () => {
  if (!server) return;
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

async function sendRequest(method, token, body) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}/api/v1/parents/me`, {
    method,
    headers,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  return { response, body: await response.json() };
}

function assertErrorEnvelope(body, code, message) {
  assert.deepEqual(body, { success: false, code, message });
}

for (const method of ['GET', 'POST', 'PATCH']) {
  test(`real B2 HTTP integration: unauthenticated ${method} returns mapped 401`, async () => {
    const body = method === 'GET' ? undefined : {};
    const { response, body: result } = await sendRequest(method, undefined, body);

    assert.equal(response.status, 401);
    assertErrorEnvelope(
      result,
      'AUTHENTICATION_REQUIRED',
      'A valid access token is required.',
    );
  });

  test(`real B2 HTTP integration: tutor ${method} is rejected with mapped 403`, async () => {
    const body = method === 'GET' ? undefined : { neighborhood: 'Jimma' };
    const { response, body: result } = await sendRequest(method, tokens.tutor, body);

    assert.equal(response.status, 403);
    assertErrorEnvelope(
      result,
      'FORBIDDEN',
      'You do not have permission to perform this action.',
    );
  });
}

test('real B2 HTTP integration: GET returns only the owner DTO', async () => {
  parentProfileModel.seed({
    userId: '65a000000000000000000001',
    learnerGrade: 'Grade 8',
    subjects: ['Mathematics'],
    neighborhood: 'Jimma',
    phoneNumber: '+251900000000',
    privateNotes: 'Internal only',
  });

  const { response, body } = await sendRequest('GET', tokens.owner);

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    message: 'Parent profile retrieved successfully.',
    data: {
      learnerGrade: 'Grade 8',
      subjects: ['Mathematics'],
      neighborhood: 'Jimma',
    },
  });
});

test('real B2 HTTP integration: POST uses authenticated identity and returns 201', async () => {
  const userId = '65a000000000000000000001';
  const { response, body } = await sendRequest('POST', tokens.owner, {
    learnerGrade: 'Grade 7',
    subjects: ['English'],
    neighborhood: 'Jimma',
  });

  assert.equal(response.status, 201);
  assert.deepEqual(body, {
    success: true,
    message: 'Parent profile created successfully.',
    data: {
      learnerGrade: 'Grade 7',
      subjects: ['English'],
      neighborhood: 'Jimma',
    },
  });
  assert.equal(parentProfileModel.getByUserId(userId).learnerGrade, 'Grade 7');
});

test('real B2 HTTP integration: PATCH updates the authenticated owner only', async () => {
  const userId = '65a000000000000000000001';
  parentProfileModel.seed({
    userId,
    learnerGrade: 'Grade 8',
    neighborhood: 'Old area',
  });

  const { response, body } = await sendRequest('PATCH', tokens.owner, {
    neighborhood: 'New area',
  });

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    message: 'Parent profile updated successfully.',
    data: {
      learnerGrade: 'Grade 8',
      neighborhood: 'New area',
    },
  });
  assert.equal(parentProfileModel.getByUserId(userId).neighborhood, 'New area');
});

test('real B2 HTTP integration: duplicate creation returns 409', async () => {
  parentProfileModel.seed({
    userId: '65a000000000000000000001',
    learnerGrade: 'Grade 8',
  });

  const { response, body } = await sendRequest('POST', tokens.owner, {
    neighborhood: 'Jimma',
  });

  assert.equal(response.status, 409);
  assertErrorEnvelope(body, 'CONFLICT', 'A parent profile already exists.');
});

test('real B2 HTTP integration: missing and non-owner profiles return 404', async () => {
  parentProfileModel.seed({
    userId: '65a000000000000000000001',
    learnerGrade: 'Grade 10',
  });

  const nonOwner = await sendRequest('GET', tokens.otherParent);
  assert.equal(nonOwner.response.status, 404);
  assertErrorEnvelope(
    nonOwner.body,
    'PROFILE_NOT_FOUND',
    'Parent profile not found.',
  );

  const missing = await sendRequest('PATCH', tokens.otherParent, {
    neighborhood: 'Jimma',
  });
  assert.equal(missing.response.status, 404);
  assertErrorEnvelope(missing.body, 'PROFILE_NOT_FOUND', 'Parent profile not found.');
});

test('real B2 HTTP integration: POST rejects a spoofed profile owner', async () => {
  const { response, body } = await sendRequest('POST', tokens.owner, {
    userId: '65a000000000000000000099',
    learnerGrade: 'Grade 8',
  });

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.equal(body.code, 'VALIDATION_FAILED');
  assert.equal(body.errors[0].field, 'userId');
  assert.equal(parentProfileModel.getByUserId('65a000000000000000000099'), null);
  assert.equal(parentProfileModel.getByUserId('65a000000000000000000001'), null);
});

test('real B2 HTTP integration: spoofed and private fields cannot be modified', async () => {
  const userId = '65a000000000000000000001';
  parentProfileModel.seed({
    userId,
    learnerGrade: 'Grade 6',
    neighborhood: 'Jimma',
    phoneNumber: '+251900000001',
    privateNotes: 'Keep private',
  });
  const original = parentProfileModel.getByUserId(userId);

  const { response, body } = await sendRequest('PATCH', tokens.owner, {
    userId: '65a000000000000000000099',
    role: 'administrator',
    phoneNumber: '+251900000002',
    privateNotes: 'Changed',
  });

  assert.equal(response.status, 400);
  assert.equal(body.success, false);
  assert.equal(body.code, 'VALIDATION_FAILED');
  assert.equal(body.message, 'Validation failed.');
  assert.equal(body.errors.length, 4);
  assert.deepEqual(parentProfileModel.getByUserId(userId), original);
  assert.equal(
    parentProfileModel.getByUserId('65a000000000000000000099'),
    null,
  );
});
