import assert from "node:assert/strict";
import test from "node:test";

const configEnvironment = {
  NODE_ENV: "test",
  PORT: "5000",
  HTTP_DRAIN_TIMEOUT_MS: "",
  SERVER_SELECTION_TIMEOUT_MS: "",
  SHUTDOWN_TIMEOUT_MS: "",
  TRUST_PROXY_HOPS: "0",
  ADMIN_DASHBOARD_ORIGIN: "http://localhost:5173",
  AUTH_PASSWORD_MIN_LENGTH: "8",
  AUTH_PASSWORD_MAX_LENGTH: "128",
  AUTH_REFRESH_COOKIE_SAME_SITE: "lax",
  AUTH_REFRESH_COOKIE_SECURE: "true",
  AUTH_LOGIN_RATE_WINDOW_MS: "",
  AUTH_LOGIN_RATE_LIMIT: "",
  AUTH_REGISTRATION_RATE_WINDOW_MS: "",
  AUTH_REGISTRATION_RATE_LIMIT: "",
  AUTH_PASSWORD_RATE_WINDOW_MS: "",
  AUTH_PASSWORD_RATE_LIMIT: "",
  REPORT_SUBMISSION_RATE_WINDOW_MS: "",
  REPORT_SUBMISSION_RATE_LIMIT: "",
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
  assert.equal(config.trustProxyHops, 0);
  assert.equal(config.auth.mobileRefreshTokenInResponse, true);
  assert.equal(config.auth.passwordChangeSessionScope, "others");
  assert.deepEqual(config.auth.passwordPolicy, { minLength: 8, maxLength: 128 });
  assert.equal(config.auth.refreshCookieSameSite, "lax");
  assert.equal(config.auth.refreshCookieSecure, true);
  assert.equal(config.auth.rateLimits.login.limit, 10);
});

test("auth configuration parses password, cookie, rate-limit, and proxy settings", async () => {
  const { default: config } = await loadConfig({
    TRUST_PROXY_HOPS: "1",
    AUTH_PASSWORD_MIN_LENGTH: "12",
    AUTH_PASSWORD_MAX_LENGTH: "128",
    AUTH_REFRESH_COOKIE_SAME_SITE: "lax",
    AUTH_REFRESH_COOKIE_SECURE: "true",
    AUTH_LOGIN_RATE_WINDOW_MS: "60000",
    AUTH_LOGIN_RATE_LIMIT: "7",
  });

  assert.equal(config.trustProxyHops, 1);
  assert.deepEqual(config.auth.passwordPolicy, { minLength: 12, maxLength: 128 });
  assert.equal(config.auth.refreshCookieSameSite, "lax");
  assert.equal(config.auth.refreshCookieSecure, true);
  assert.deepEqual(config.auth.rateLimits.login, { windowMs: 60_000, limit: 7 });
});

test("proxy, password, and rate-limit numeric configuration reject invalid values", async () => {
  const invalidCases = [
    ["TRUST_PROXY_HOPS", "-1", /TRUST_PROXY_HOPS/],
    ["TRUST_PROXY_HOPS", "11", /TRUST_PROXY_HOPS/],
    ["AUTH_PASSWORD_MIN_LENGTH", "0", /AUTH_PASSWORD_MIN_LENGTH/],
    ["AUTH_LOGIN_RATE_LIMIT", "invalid", /AUTH_LOGIN_RATE_LIMIT/],
    ["AUTH_LOGIN_RATE_WINDOW_MS", String(maxTimerDelayMs + 1), /AUTH_LOGIN_RATE_WINDOW_MS/],
    [
      "AUTH_REGISTRATION_RATE_WINDOW_MS",
      String(maxTimerDelayMs + 1),
      /AUTH_REGISTRATION_RATE_WINDOW_MS/,
    ],
    ["AUTH_PASSWORD_RATE_WINDOW_MS", String(maxTimerDelayMs + 1), /AUTH_PASSWORD_RATE_WINDOW_MS/],
  ];

  for (const [name, value, message] of invalidCases) {
    await assert.rejects(loadConfig({ [name]: value }), message);
  }
});

test("production requires an explicit proxy hop count", async () => {
  await assert.rejects(
    loadConfig({ NODE_ENV: "production", TRUST_PROXY_HOPS: "" }),
    /TRUST_PROXY_HOPS must be configured in production/,
  );
});

test("production requires an exact HTTPS dashboard origin", async () => {
  const baseProductionEnv = {
    NODE_ENV: "production",
    TRUST_PROXY_HOPS: "1",
    MONGODB_URI: "mongodb://synthetic.example.test:27017/test",
  };

  await assert.rejects(
    loadConfig({ ...baseProductionEnv, ADMIN_DASHBOARD_ORIGIN: "http://dashboard.example.test" }),
    /ADMIN_DASHBOARD_ORIGIN must be an exact HTTPS origin in production/,
  );
  const { default: config } = await loadConfig({
    ...baseProductionEnv,
    ADMIN_DASHBOARD_ORIGIN: "https://dashboard.example.test",
  });
  assert.equal(config.cors.adminDashboardOrigin, "https://dashboard.example.test");
});

test("cookie security configuration accepts only explicit boolean values", async () => {
  await assert.rejects(
    loadConfig({ AUTH_REFRESH_COOKIE_SECURE: "sometimes" }),
    /AUTH_REFRESH_COOKIE_SECURE must be either true or false/,
  );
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

test("report submission rate limiting has defaults and accepts timer-safe overrides", async () => {
  const { default: defaults } = await loadConfig();
  assert.deepEqual(defaults.auth.rateLimits.reportSubmission, { windowMs: 3_600_000, limit: 5 });

  const { default: overridden } = await loadConfig({
    REPORT_SUBMISSION_RATE_WINDOW_MS: String(maxTimerDelayMs),
    REPORT_SUBMISSION_RATE_LIMIT: "1",
  });
  assert.deepEqual(overridden.auth.rateLimits.reportSubmission, { windowMs: maxTimerDelayMs, limit: 1 });
});

test("report submission rate limiting rejects nonpositive, fractional, and overflowing settings", async () => {
  for (const [key, value] of [
    ["REPORT_SUBMISSION_RATE_WINDOW_MS", "0"],
    ["REPORT_SUBMISSION_RATE_WINDOW_MS", String(maxTimerDelayMs + 1)],
    ["REPORT_SUBMISSION_RATE_LIMIT", "0"],
    ["REPORT_SUBMISSION_RATE_LIMIT", "1.5"],
  ]) {
    await assert.rejects(loadConfig({ [key]: value }), new RegExp(key));
  }
});
