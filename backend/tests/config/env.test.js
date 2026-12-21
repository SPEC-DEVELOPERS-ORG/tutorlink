import assert from "node:assert/strict";
import test from "node:test";

const configEnvironment = {
  NODE_ENV: "test",
  PORT: "5000",
  HTTP_DRAIN_TIMEOUT_MS: "",
  SERVER_SELECTION_TIMEOUT_MS: "",
  SHUTDOWN_TIMEOUT_MS: "",
};

const maxTimerDelayMs = 2_147_483_647;
let importSequence = 0;

const loadConfig = async (overrides = {}) => {
  const originalValues = new Map();
  const values = { ...configEnvironment, ...overrides };

  for (const [key, value] of Object.entries(values)) {
    originalValues.set(key, process.env[key]);
    process.env[key] = value;
  }

  try {
    return await import(
      `../../src/config/env.js?env-test=${importSequence++}`
    );
  } finally {
    for (const [key, value] of originalValues) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
};

test("timeout configuration uses the documented defaults", async () => {
  const { default: config } = await loadConfig();

  assert.equal(config.httpDrainTimeoutMs, 10000);
  assert.equal(config.database.serverSelectionTimeoutMs, 30000);
  assert.equal(config.shutdownTimeoutMs, 60000);
});

test("timeout configuration accepts valid explicit values", async () => {
  const { default: config } = await loadConfig({
    HTTP_DRAIN_TIMEOUT_MS: "5000",
    SERVER_SELECTION_TIMEOUT_MS: "15000",
    SHUTDOWN_TIMEOUT_MS: "45000",
  });

  assert.equal(config.httpDrainTimeoutMs, 5000);
  assert.equal(config.database.serverSelectionTimeoutMs, 15000);
  assert.equal(config.shutdownTimeoutMs, 45000);
});

test("timeout configuration rejects non-integers and values below the minimum", async () => {
  const invalidCases = [
    ["HTTP_DRAIN_TIMEOUT_MS", "500.5", /HTTP_DRAIN_TIMEOUT_MS/],
    ["SERVER_SELECTION_TIMEOUT_MS", "0", /SERVER_SELECTION_TIMEOUT_MS/],
    ["SHUTDOWN_TIMEOUT_MS", "invalid", /SHUTDOWN_TIMEOUT_MS/],
  ];

  for (const [name, value, message] of invalidCases) {
    await assert.rejects(loadConfig({ [name]: value }), message);
  }
});

test("overall timeout must exceed the HTTP drain and server selection timeouts", async () => {
  await assert.rejects(
    loadConfig({
      HTTP_DRAIN_TIMEOUT_MS: "20000",
      SERVER_SELECTION_TIMEOUT_MS: "30000",
      SHUTDOWN_TIMEOUT_MS: "30000",
    }),
    /SHUTDOWN_TIMEOUT_MS must exceed/,
  );
});

test("timer configuration accepts the largest values allowed by the overall timeout", async () => {
  const { default: config } = await loadConfig({
    HTTP_DRAIN_TIMEOUT_MS: String(maxTimerDelayMs - 1),
    SERVER_SELECTION_TIMEOUT_MS: String(maxTimerDelayMs - 1),
    SHUTDOWN_TIMEOUT_MS: String(maxTimerDelayMs),
  });

  assert.equal(config.httpDrainTimeoutMs, maxTimerDelayMs - 1);
  assert.equal(
    config.database.serverSelectionTimeoutMs,
    maxTimerDelayMs - 1,
  );
  assert.equal(config.shutdownTimeoutMs, maxTimerDelayMs);
});

test("timer configuration rejects the first value above Node's maximum delay", async () => {
  const invalidCases = [
    ["HTTP_DRAIN_TIMEOUT_MS", maxTimerDelayMs + 1],
    ["SERVER_SELECTION_TIMEOUT_MS", maxTimerDelayMs + 1],
    ["SHUTDOWN_TIMEOUT_MS", maxTimerDelayMs + 1],
  ];

  for (const [name, value] of invalidCases) {
    await assert.rejects(
      loadConfig({ [name]: String(value) }),
      new RegExp(`${name} must be an integer between 1000 and ${maxTimerDelayMs}`),
    );
  }
});

test("HTTP drain and server selection timeouts cannot equal the overall timeout", async () => {
  for (const name of ["HTTP_DRAIN_TIMEOUT_MS", "SERVER_SELECTION_TIMEOUT_MS"]) {
    await assert.rejects(
      loadConfig({
        [name]: String(maxTimerDelayMs),
        SHUTDOWN_TIMEOUT_MS: String(maxTimerDelayMs),
      }),
      /SHUTDOWN_TIMEOUT_MS must exceed/,
    );
  }
});
