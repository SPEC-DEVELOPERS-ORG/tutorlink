import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createApp, handleAppError } from "../../src/app.js";
import createAuthModule from "../../src/modules/auth/index.js";
import createParentProfileModule from "../../src/modules/parents/index.js";
import createTutorProfileModule from "../../src/modules/tutors/index.js";
import createAdminVerificationDocumentRoutes from "../../src/modules/tutor-verification/presentation/adminVerificationDocumentRoutes.js";
import createAdminAccountRoutes from "../../src/modules/administration/presentation/adminAccountRoutes.js";
import createNotificationModule from "../../src/modules/notifications/index.js";

let server;
let baseUrl;
let databaseConnected = false;

const readinessState = {
  isShuttingDown: false,
};
const adminDashboardOrigin = "https://dashboard.example.test";
const authModule = createAuthModule({
  config: {
    jwtAccessSecret: "synthetic-integration-test-secret-32-bytes-minimum",
    jwtAccessExpiresIn: "15m",
    refreshTokenExpiresIn: "30d",
    passwordPolicy: { minLength: 12, maxLength: 128 },
    mobileRefreshTokenInResponse: true,
    passwordChangeSessionScope: "others",
    dashboardOrigin: adminDashboardOrigin,
    refreshCookieSameSite: "strict",
    refreshCookieSecure: true,
    rateLimits: {
      login: { windowMs: 60_000, limit: 1 },
    },
  },
});
const parentProfileModule = createParentProfileModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
});
const tutorProfileModule = createTutorProfileModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
});
const notificationModule = createNotificationModule({
  models: {
    Notification: {
      updateMany: () => ({ exec: async () => ({ modifiedCount: 2 }) }),
    },
  },
});
const notificationRoutes = notificationModule.createRoutes({
  authenticate: () => (request, response, next) => {
    request.auth = { userId: "notification-test-user" };
    return next();
  },
});

const app = createApp({
  isDatabaseConnected: () => databaseConnected,
  readinessState,
  authModule,
  parentProfileRoutes: parentProfileModule.routes,
  tutorProfileRoutes: tutorProfileModule.routes,
  notificationRoutes,
  adminDashboardOrigin,
  trustProxyHops: 1,
});

before(async () => {
  server = app.listen(0);

  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });

  const address = server.address();
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
});

test("GET /ready returns 503 when shutdown has started", async () => {
  readinessState.isShuttingDown = true;

  const response = await fetch(`${baseUrl}/ready`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.status, "error");
  assert.equal(body.message, "TutorLink backend is not ready");

  readinessState.isShuttingDown = false;
});

test("GET /health returns 200 and success status", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, "success");
  assert.equal(body.message, "TutorLink backend is running");
  assert.equal(app.get("trust proxy"), 1);
});

test("notification routes are mounted under /api/v1/notifications", async () => {
  const response = await fetch(`${baseUrl}/api/v1/notifications/read-all`, {
    method: "PATCH",
  });
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.deepEqual(body, { success: true, data: { updatedCount: 2 } });
});

test("GET /ready returns 200 when database is connected", async () => {
  databaseConnected = true;

  const response = await fetch(`${baseUrl}/ready`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, "success");
  assert.equal(body.message, "TutorLink backend is ready");

  databaseConnected = false;
});

test("GET /ready returns 503 when database is disconnected", async () => {
  const response = await fetch(`${baseUrl}/ready`);
  const body = await response.json();

  assert.equal(response.status, 503);
  assert.equal(body.status, "error");
  assert.equal(body.message, "TutorLink backend is not ready");
});

test("unknown routes return 404", async () => {
  const response = await fetch(`${baseUrl}/unknown-route`);
  const body = await response.json();

  assert.equal(response.status, 404);
  assert.equal(body.status, "error");
  assert.equal(body.message, "Route /unknown-route not found");
});

test("document router audits a non-administrator denial before the broad tutor admin router", async () => {
  const auditEntries = [];
  const authenticate = () => (request, _response, next) => {
    request.auth = { userId: "65a000000000000000000001", role: "parent" };
    next();
  };
  const tutorRoutes = express.Router();
  const adminTutorRoutes = express.Router();
  adminTutorRoutes.use(authenticate());
  adminTutorRoutes.use((_request, response) => response.sendStatus(403));
  const administrationRoutes = createAdminAccountRoutes({
    controller: {
      listUsers() {},
      getUser() {},
      getWarnings() {},
      issueWarning() {},
      changeUserStatus() {},
    },
    authenticate,
    authorizeRoles: (role) => (request, response, next) => {
      if (request.auth?.role !== role) return response.sendStatus(403);
      return next();
    },
  });
  const AuditLog = { create: async (entry) => { auditEntries.push(entry); } };
  const tutorVerificationAdminRoutes = createAdminVerificationDocumentRoutes({
    controller: {
      streamTutorDocument: (_request, response) => response.sendStatus(200),
      decideTutorDocument: (_request, response) => response.sendStatus(200),
    },
    authenticate,
    authorizeRoles: (role) => (request, response, next) => {
      if (request.auth?.role !== role) return response.sendStatus(403);
      return next();
    },
    AuditLog,
  });
  const integrationApp = createApp({
    isDatabaseConnected: () => true,
    readinessState: { isShuttingDown: false },
    authModule: { authRoutes: express.Router(), userAccountRoutes: express.Router() },
    parentProfileRoutes: express.Router(),
    tutorProfileRoutes: express.Router(),
    tutorModule: { tutorRoutes, adminTutorRoutes },
    administrationRoutes,
    tutorVerificationAdminRoutes,
    adminDashboardOrigin,
  });
  const integrationServer = integrationApp.listen(0);
  try {
    await new Promise((resolve, reject) => {
      integrationServer.once("listening", resolve);
      integrationServer.once("error", reject);
    });
    const response = await fetch(
      `http://127.0.0.1:${integrationServer.address().port}/api/v1/admin/tutors/65a000000000000000000002/documents/65a000000000000000000003/content`,
    );
    assert.equal(response.status, 403);
    assert.equal(auditEntries.length, 1);
    assert.equal(auditEntries[0].outcome, "Denied");
  } finally {
    await new Promise((resolve, reject) => integrationServer.close((error) => error ? reject(error) : resolve()));
  }
});

test("profile routes are required and mounted with B2 authentication", async () => {
  assert.throws(
    () => createApp({
      isDatabaseConnected: () => databaseConnected,
      readinessState,
      authModule,
      adminDashboardOrigin,
      trustProxyHops: 1,
    }),
    /ParentProfile routes must be provided/,
  );
  assert.throws(
    () => createApp({
      isDatabaseConnected: () => databaseConnected,
      readinessState,
      authModule,
      parentProfileRoutes: parentProfileModule.routes,
      adminDashboardOrigin,
      trustProxyHops: 1,
    }),
    /TutorProfile routes must be provided/,
  );

  const response = await fetch(`${baseUrl}/api/v1/parents/me`);
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.deepEqual(body, {
    success: false,
    code: "AUTHENTICATION_REQUIRED",
    message: "A valid access token is required.",
  });

  const tutorResponse = await fetch(`${baseUrl}/api/v1/tutors/me`);
  const tutorBody = await tutorResponse.json();
  assert.equal(tutorResponse.status, 401);
  assert.deepEqual(tutorBody, {
    success: false,
    code: "AUTHENTICATION_REQUIRED",
    message: "A valid access token is required.",
  });
});

test("auth routers are mounted under the versioned API and map validation errors", async () => {
  const registerResponse = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const registerBody = await registerResponse.json();
  const passwordResponse = await fetch(`${baseUrl}/api/v1/users/me/password`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const passwordBody = await passwordResponse.json();

  assert.equal(registerResponse.status, 400);
  assert.equal(registerBody.success, false);
  assert.equal(registerBody.code, "VALIDATION_FAILED");
  assert.equal(passwordResponse.status, 401);
  assert.equal(passwordBody.code, "AUTHENTICATION_REQUIRED");
});

test("protected auth account endpoint rejects requests without access tokens", async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/me`);
  const body = await response.json();

  assert.equal(response.status, 401);
  assert.equal(body.success, false);
  assert.equal(body.code, "AUTHENTICATION_REQUIRED");
});

test("dashboard preflight allows only the configured origin and auth headers", async () => {
  const allowedResponse = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
    method: "OPTIONS",
    headers: {
      Origin: adminDashboardOrigin,
      "Access-Control-Request-Method": "POST",
      "Access-Control-Request-Headers": "content-type,x-client-type,x-csrf-token",
    },
  });
  const allowedHeaders = allowedResponse.headers.get("access-control-allow-headers");
  const deniedResponse = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
    method: "OPTIONS",
    headers: {
      Origin: "https://untrusted.example.test",
      "Access-Control-Request-Method": "POST",
    },
  });

  assert.equal(allowedResponse.status, 204);
  assert.equal(allowedResponse.headers.get("access-control-allow-origin"), adminDashboardOrigin);
  assert.equal(allowedResponse.headers.get("access-control-allow-credentials"), "true");
  assert.match(allowedHeaders, /x-client-type/i);
  assert.match(allowedHeaders, /x-csrf-token/i);
  assert.equal(deniedResponse.status, 403);
});

test("dashboard refresh requires a CSRF token and trusted Origin", async () => {
  const response = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
    method: "POST",
    headers: {
      Origin: adminDashboardOrigin,
      "X-Client-Type": "dashboard",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({}),
  });
  const body = await response.json();

  assert.equal(response.status, 403);
  assert.equal(body.code, "CSRF_VALIDATION_FAILED");
});

test("login rate limit returns the documented 429 auth error envelope", async () => {
  const request = () => fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Client-Type": "mobile",
    },
    body: JSON.stringify({}),
  });

  const firstResponse = await request();
  const secondResponse = await request();
  const body = await secondResponse.json();

  assert.equal(firstResponse.status, 400);
  assert.equal(secondResponse.status, 429);
  assert.equal(body.success, false);
  assert.equal(body.code, "RATE_LIMIT_EXCEEDED");
});

test("malformed JSON returns 400", async () => {
  const response = await fetch(`${baseUrl}/health`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: '{"invalid":',
  });

  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.message, "Invalid JSON payload");
});

test("JSON payloads larger than 10kb return 413", async () => {
  const response = await fetch(`${baseUrl}/health`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ data: "a".repeat(11 * 1024) }),
  });

  const body = await response.json();

  assert.equal(response.status, 413);
  assert.equal(body.message, "Request body is too large");
});

test("unsupported request encoding returns 415", async () => {
  const response = await fetch(`${baseUrl}/health`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Content-Encoding": "unsupported",
    },
    body: "{}",
  });

  const body = await response.json();

  assert.equal(response.status, 415);
  assert.deepEqual(body, {
    status: "error",
    message: "Unsupported request encoding or charset",
  });
});

test("unsupported request charset returns 415", async () => {
  const response = await fetch(`${baseUrl}/health`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=iso-8859-1",
    },
    body: "{}",
  });

  const body = await response.json();

  assert.equal(response.status, 415);
  assert.deepEqual(body, {
    status: "error",
    message: "Unsupported request encoding or charset",
  });
});

test("unexpected errors return 500 without internal details", async () => {
  const response = {
    headersSent: false,
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };

  const originalConsoleError = console.error;
  const loggedArguments = [];
  console.error = (...arguments_) => loggedArguments.push(arguments_);

  try {
    handleAppError(
      new Error("Internal test failure"),
      {},
      response,
      () => {},
    );
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, {
    status: "error",
    message: "Internal server error",
  });
  assert.equal("Internal test failure" in response.body, false);
  assert.deepEqual(loggedArguments, [["Unhandled request error"]]);
});
