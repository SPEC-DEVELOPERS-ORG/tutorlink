import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

import { createApp } from '../../src/app.js';
import createParentProfileModule from '../../src/modules/parents/index.js';
import ParentProfileError from '../../src/modules/parents/domain/ParentProfileError.js';

const identitiesByToken = new Map([
  ['parent-get-token', { userId: 'parent-get', role: 'parent' }],
  ['tutor-token', { userId: 'tutor-1', role: 'tutor' }],
  ['parent-create-token', { userId: 'parent-create', role: 'parent' }],
  ['parent-duplicate-token', { userId: 'parent-duplicate', role: 'parent' }],
  ['parent-patch-token', { userId: 'parent-patch', role: 'parent' }],
  ['parent-missing-token', { userId: 'parent-missing', role: 'parent' }],
  ['different-parent-token', { userId: 'different-parent', role: 'parent' }],
  ['parent-spoof-token', { userId: 'parent-spoof', role: 'parent' }],
  ['parent-protected-token', { userId: 'parent-protected', role: 'parent' }],
]);

function createMemoryParentProfileModel() {
  const profilesByUserId = new Map();
  const duplicateRaceUserIds = new Set();
  let nextId = 1;

  function copy(profile) {
    return profile ? { ...profile, subjects: profile.subjects?.slice() } : null;
  }

  function query(value) {
    return {
      lean: () => ({ exec: async () => copy(value) }),
    };
  }

  return {
    seed(profile) {
      const saved = { _id: `profile-${nextId++}`, ...profile };
      profilesByUserId.set(profile.userId, saved);
      return copy(saved);
    },
    getByUserId(userId) {
      return copy(profilesByUserId.get(userId));
    },
    simulateDuplicateRaceFor(userId) {
      duplicateRaceUserIds.add(userId);
    },
    findOne({ userId }) {
      return query(profilesByUserId.get(userId) ?? null);
    },
    async exists({ userId }) {
      if (duplicateRaceUserIds.has(userId)) return null;

      const profile = profilesByUserId.get(userId);
      return profile ? { _id: profile._id } : null;
    },
    async create(profile) {
      if (profilesByUserId.has(profile.userId)) {
        const error = new Error('Duplicate userId');
        error.code = 11000;
        throw error;
      }

      const saved = { _id: `profile-${nextId++}`, ...profile };
      profilesByUserId.set(profile.userId, saved);
      return { toObject: () => copy(saved) };
    },
    findOneAndUpdate({ userId }, update) {
      const existing = profilesByUserId.get(userId);
      if (!existing) return query(null);

      Object.assign(existing, update.$set);
      return query(existing);
    },
  };
}

// These adapters implement B2's middleware contract; they do not exercise B2 token verification.
function createAuthenticateAdapter() {
  return function authenticate() {
    return function authenticateRequest(request, response, next) {
      const authorization = request.get('authorization');
      const match = typeof authorization === 'string'
        ? /^Bearer ([^\s]+)$/i.exec(authorization.trim())
        : null;
      const identity = match ? identitiesByToken.get(match[1]) : null;

      if (!identity) {
        return next(
          new ParentProfileError({
            code: 'AUTHENTICATION_REQUIRED',
            message: 'A valid access token is required.',
            statusCode: 401,
          }),
        );
      }

      request.auth = { ...identity };
      return next();
    };
  };
}

function createAuthorizeRolesAdapter() {
  return function authorizeRoles(...allowedRoles) {
    return function authorizeRole(request, response, next) {
      if (!request.auth) {
        return next(
          new ParentProfileError({
            code: 'AUTHENTICATION_REQUIRED',
            message: 'Authentication is required.',
            statusCode: 401,
          }),
        );
      }

      if (!allowedRoles.includes(request.auth.role)) {
        return next(
          new ParentProfileError({
            code: 'FORBIDDEN',
            message: 'You do not have permission to perform this action.',
            statusCode: 403,
          }),
        );
      }

      return next();
    };
  };
}

let server;
let baseUrl;
let parentProfileModel;
// These empty routers satisfy createApp's composition guard; the tests below
// exercise the explicit B2-interface adapters, not live B2 authentication.
const unusedAuthRouters = {
  authRoutes: express.Router(),
  userAccountRoutes: express.Router(),
};

before(async () => {
  parentProfileModel = createMemoryParentProfileModel();
  const parentProfileModule = createParentProfileModule({
    authenticate: createAuthenticateAdapter(),
    authorizeRoles: createAuthorizeRolesAdapter(),
    models: { ParentProfile: parentProfileModel },
  });
  const app = createApp({
    isDatabaseConnected: () => true,
    readinessState: { isShuttingDown: false },
    authModule: unusedAuthRouters,
    adminDashboardOrigin: 'https://dashboard.example.test',
    trustProxyHops: 0,
    parentProfileRoutes: parentProfileModule.routes,
    // This adapter suite does not exercise TutorProfile; provide its required app router only.
    tutorProfileRoutes: express.Router(),
  });
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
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

function assertErrorEnvelope(body, { code, message, errors }) {
  const expected = { success: false, code, message };
  if (errors) expected.errors = errors;
  assert.deepEqual(body, expected);
}

for (const method of ['GET', 'POST', 'PATCH']) {
  test(`B2 interface adapter contract (not live B2 integration): unauthenticated ${method} returns 401`, async () => {
    const body = method === 'GET' ? undefined : { neighborhood: 'Jimma' };
    const { response, body: result } = await sendRequest(method, undefined, body);

    assert.equal(response.status, 401);
    assertErrorEnvelope(result, {
      code: 'AUTHENTICATION_REQUIRED',
      message: 'A valid access token is required.',
    });
  });

  test(`B2 interface adapter contract (not live B2 integration): wrong-role ${method} returns 403`, async () => {
    const body = method === 'GET' ? undefined : { neighborhood: 'Jimma' };
    const { response, body: result } = await sendRequest(method, 'tutor-token', body);

    assert.equal(response.status, 403);
    assertErrorEnvelope(result, {
      code: 'FORBIDDEN',
      message: 'You do not have permission to perform this action.',
    });
  });
}

test('B2 interface adapter contract (not live B2 integration): GET returns only allow-listed profile fields', async () => {
  parentProfileModel.seed({
    userId: 'parent-get',
    learnerGrade: 'Grade 8',
    subjects: ['Mathematics'],
    neighborhood: 'Jimma',
    phoneNumber: '+251900000000',
    privateNotes: 'Internal only',
  });

  const { response, body } = await sendRequest('GET', 'parent-get-token');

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

test('B2 interface adapter contract (not live B2 integration): POST creates under authenticated identity', async () => {
  const { response, body } = await sendRequest('POST', 'parent-create-token', {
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
  assert.equal(parentProfileModel.getByUserId('parent-create').learnerGrade, 'Grade 7');
  assert.equal(parentProfileModel.getByUserId('another-user'), null);
});

test('B2 interface adapter contract (not live B2 integration): PATCH updates only submitted fields for the owner', async () => {
  parentProfileModel.seed({
    userId: 'parent-patch',
    learnerGrade: 'Grade 8',
    subjects: ['Physics'],
    neighborhood: 'Old area',
    privateNotes: 'Keep private',
  });

  const { response, body } = await sendRequest('PATCH', 'parent-patch-token', {
    neighborhood: 'New area',
  });

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    message: 'Parent profile updated successfully.',
    data: {
      learnerGrade: 'Grade 8',
      subjects: ['Physics'],
      neighborhood: 'New area',
    },
  });
  const saved = parentProfileModel.getByUserId('parent-patch');
  assert.equal(saved.userId, 'parent-patch');
  assert.equal(saved.privateNotes, 'Keep private');
});

test('B2 interface adapter contract (not live B2 integration): duplicate POST returns 409 conflict', async () => {
  parentProfileModel.seed({
    userId: 'parent-duplicate',
    learnerGrade: 'Grade 9',
  });

  const { response, body } = await sendRequest('POST', 'parent-duplicate-token', {
    neighborhood: 'Jimma',
  });

  assert.equal(response.status, 409);
  assertErrorEnvelope(body, {
    code: 'CONFLICT',
    message: 'A parent profile already exists.',
  });
});

test('B2 interface adapter contract (not live B2 integration): missing and non-owner GET/PATCH return 404', async () => {
  const otherOwnerProfile = parentProfileModel.seed({
    userId: 'different-parent',
    learnerGrade: 'Grade 10',
    neighborhood: 'Private area',
  });

  const ownerResult = await sendRequest('GET', 'different-parent-token');
  assert.equal(ownerResult.response.status, 200);
  assert.deepEqual(ownerResult.body, {
    success: true,
    message: 'Parent profile retrieved successfully.',
    data: {
      learnerGrade: 'Grade 10',
      neighborhood: 'Private area',
    },
  });

  const getResult = await sendRequest('GET', 'parent-missing-token');
  assert.equal(getResult.response.status, 404);
  assertErrorEnvelope(getResult.body, {
    code: 'PROFILE_NOT_FOUND',
    message: 'Parent profile not found.',
  });

  const patchResult = await sendRequest('PATCH', 'parent-missing-token', {
    neighborhood: 'Jimma',
  });
  assert.equal(patchResult.response.status, 404);
  assertErrorEnvelope(patchResult.body, {
    code: 'PROFILE_NOT_FOUND',
    message: 'Parent profile not found.',
  });
  assert.deepEqual(
    parentProfileModel.getByUserId('different-parent'),
    otherOwnerProfile,
  );
});

test('B2 interface adapter contract (not live B2 integration): POST rejects a spoofed profile owner', async () => {
  const { response, body } = await sendRequest('POST', 'parent-spoof-token', {
    userId: 'victim-user',
    learnerGrade: 'Grade 8',
  });

  assert.equal(response.status, 400);
  assertErrorEnvelope(body, {
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    errors: [{ field: 'userId', message: 'This field is not accepted.' }],
  });
  assert.equal(parentProfileModel.getByUserId('victim-user'), null);
  assert.equal(parentProfileModel.getByUserId('parent-spoof'), null);
});

test('B2 interface adapter contract (not live B2 integration): PATCH rejects protected and unsupported fields without mutation', async () => {
  parentProfileModel.seed({
    userId: 'parent-protected',
    learnerGrade: 'Grade 6',
    neighborhood: 'Jimma',
    phoneNumber: '+251900000001',
    privateNotes: 'Internal only',
  });
  const before = parentProfileModel.getByUserId('parent-protected');

  const { response, body } = await sendRequest('PATCH', 'parent-protected-token', {
    userId: 'other-user',
    role: 'administrator',
    phoneNumber: '+251900000002',
    privateNotes: 'Changed',
    unsupportedField: true,
  });

  assert.equal(response.status, 400);
  assertErrorEnvelope(body, {
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    errors: [
      { field: 'userId', message: 'This field is not accepted.' },
      { field: 'role', message: 'This field is not accepted.' },
      { field: 'phoneNumber', message: 'This field is not accepted.' },
      { field: 'privateNotes', message: 'This field is not accepted.' },
      { field: 'unsupportedField', message: 'This field is not accepted.' },
    ],
  });
  assert.deepEqual(parentProfileModel.getByUserId('parent-protected'), before);
});

test('B2 interface adapter contract (not live B2 integration): HTTP validation errors include an envelope', async () => {
  const { response, body } = await sendRequest('POST', 'parent-create-token', {
    subjects: 'Mathematics',
  });

  assert.equal(response.status, 400);
  assertErrorEnvelope(body, {
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    errors: [{ field: 'subjects', message: 'Subjects must be an array of strings.' }],
  });
});

test('B2 interface adapter contract (not live B2 integration): PATCH rejects empty bodies over HTTP', async () => {
  const { response, body } = await sendRequest('PATCH', 'parent-patch-token', {});

  assert.equal(response.status, 400);
  assertErrorEnvelope(body, {
    code: 'VALIDATION_FAILED',
    message: 'Validation failed.',
    errors: [{ field: 'body', message: 'At least one field is required.' }],
  });
});

test('B2 interface adapter contract (not live B2 integration): duplicate-key race maps to 409 over HTTP', async () => {
  parentProfileModel.seed({
    userId: 'parent-duplicate',
    learnerGrade: 'Grade 9',
  });
  parentProfileModel.simulateDuplicateRaceFor('parent-duplicate');

  const { response, body } = await sendRequest('POST', 'parent-duplicate-token', {
    neighborhood: 'Jimma',
  });

  assert.equal(response.status, 409);
  assertErrorEnvelope(body, {
    code: 'CONFLICT',
    message: 'A parent profile already exists.',
  });
});
