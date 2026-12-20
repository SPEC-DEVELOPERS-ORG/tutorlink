import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { createApp, handleAppError } from "../../src/app.js";

let server;
let baseUrl;
let databaseConnected = false;

const readinessState = {
  isShuttingDown: false,
};

const app = createApp({
  isDatabaseConnected: () => databaseConnected,
  readinessState,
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
  console.error = () => {};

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
});
