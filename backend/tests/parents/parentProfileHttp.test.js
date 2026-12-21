import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../../src/app.js';
import createParentProfileRoutes from '../../src/modules/parents/presentation/parentProfileRoutes.js';
import createParentProfileController from '../../src/modules/parents/presentation/parentProfileController.js';
import ParentProfileError from '../../src/modules/parents/domain/ParentProfileError.js';

let server;
let baseUrl;
let authenticatedRole = 'parent';
let authenticatedUserId = 'parent-1';

function authenticate() {
  return function authenticateRequest(request, response, next) {
    if (!authenticatedUserId) {
      return next(
        new ParentProfileError({
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required.',
          statusCode: 401,
        }),
      );
    }
    request.auth = { userId: authenticatedUserId, role: authenticatedRole };
    return next();
  };
}

function authorizeRoles(...allowedRoles) {
  return function authorizeRole(request, response, next) {
    if (!allowedRoles.includes(request.auth?.role)) {
      return next(
        new ParentProfileError({
          code: 'FORBIDDEN',
          message: 'You do not have permission.',
          statusCode: 403,
        }),
      );
    }
    return next();
  };
}

const service = {
  async getOwnProfile(userId) {
    if (userId === 'missing') {
      throw new ParentProfileError({
        code: 'PROFILE_NOT_FOUND',
        message: 'Parent profile not found.',
        statusCode: 404,
      });
    }
    return { learnerGrade: 'Grade 8', neighborhood: 'Jimma' };
  },
  async createOwnProfile(userId, data) {
    return data;
  },
  async updateOwnProfile(userId, data) {
    return data;
  },
};

const controller = createParentProfileController({ parentProfileService: service });

before(async () => {
  const parentProfileRoutes = createParentProfileRoutes({
    controller,
    authenticate,
    authorizeRoles,
  });
  const app = createApp({
    isDatabaseConnected: () => true,
    readinessState: { isShuttingDown: false },
    parentProfileRoutes,
  });
  server = app.listen(0);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test('GET /parents/me requires parent authentication and returns an allow-listed DTO', async () => {
  const response = await fetch(`${baseUrl}/api/v1/parents/me`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    success: true,
    message: 'Parent profile retrieved successfully.',
    data: { learnerGrade: 'Grade 8', neighborhood: 'Jimma' },
  });
});

test('GET /parents/me rejects wrong roles with 403', async () => {
  authenticatedRole = 'tutor';
  const response = await fetch(`${baseUrl}/api/v1/parents/me`);
  authenticatedRole = 'parent';

  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, 'FORBIDDEN');
});

test('POST /parents/me derives ownership and rejects unknown fields', async () => {
  const response = await fetch(`${baseUrl}/api/v1/parents/me`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ learnerGrade: 'Grade 8', userId: 'other-user' }),
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'VALIDATION_FAILED');
});

test('PATCH /parents/me rejects empty bodies', async () => {
  const response = await fetch(`${baseUrl}/api/v1/parents/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });

  assert.equal(response.status, 400);
  assert.equal((await response.json()).code, 'VALIDATION_FAILED');
});
