
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import app from "../../src/app.js";

let server;
let baseUrl;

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

test("GET /health returns 200 and success status", async () => {
  const response = await fetch(`${baseUrl}/health`);
  const body = await response.json();

  assert.equal(response.status, 200);
  assert.equal(body.status, "success");
  assert.equal(body.message, "TutorLink backend is running");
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
