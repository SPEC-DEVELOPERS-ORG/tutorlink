import dotenv from "dotenv";

dotenv.config();

const allowedEnvironments = ["development", "test", "production"];
const maxTimerDelayMs = 2_147_483_647;

function parseOptionalInteger(
  name,
  { minimum = 1, maximum = Number.MAX_SAFE_INTEGER } = {},
) {
  const rawValue = process.env[name]?.trim();
  if (!rawValue) return undefined;

  const parsedValue = Number(rawValue);
  if (
    !Number.isSafeInteger(parsedValue) ||
    parsedValue < minimum ||
    parsedValue > maximum
  ) {
    throw new Error(
      `${name} must be an integer between ${minimum} and ${maximum}.`,
    );
  }

  return parsedValue;
}

function parseInteger(name, defaultValue, options = {}) {
  return parseOptionalInteger(name, options) ?? defaultValue;
}

function parseOptionalBoolean(name) {
  const rawValue = process.env[name]?.trim().toLowerCase();
  if (!rawValue) return undefined;
  if (rawValue === "true") return true;
  if (rawValue === "false") return false;

  throw new Error(`${name} must be either true or false.`);
}

function parseProxyTrustHops(nodeEnv) {
  if (nodeEnv === "production" && !process.env.TRUST_PROXY_HOPS?.trim()) {
    throw new Error("TRUST_PROXY_HOPS must be configured in production.");
  }

  return parseInteger("TRUST_PROXY_HOPS", 0, { minimum: 0, maximum: 10 });
}

const nodeEnv = process.env.NODE_ENV || "development";

if (!allowedEnvironments.includes(nodeEnv)) {
  throw new Error(
    `Invalid NODE_ENV: ${nodeEnv}. Must be development, test, or production.`,
  );
}

const port = Number(process.env.PORT || 5000);
const adminDashboardOrigin = process.env.ADMIN_DASHBOARD_ORIGIN || "";
const httpDrainTimeoutMs = Number(
  process.env.HTTP_DRAIN_TIMEOUT_MS || 10000,
);
const serverSelectionTimeoutMs = Number(
  process.env.SERVER_SELECTION_TIMEOUT_MS || 30000,
);
const shutdownTimeoutMs = Number(
  process.env.SHUTDOWN_TIMEOUT_MS || 60000,
);
const trustProxyHops = parseProxyTrustHops(nodeEnv);

if (
  !Number.isInteger(httpDrainTimeoutMs) ||
  httpDrainTimeoutMs < 1000 ||
  httpDrainTimeoutMs > maxTimerDelayMs
) {
  throw new Error(
    `HTTP_DRAIN_TIMEOUT_MS must be an integer between 1000 and ${maxTimerDelayMs} milliseconds.`,
  );
}

if (
  !Number.isInteger(serverSelectionTimeoutMs) ||
  serverSelectionTimeoutMs < 1000 ||
  serverSelectionTimeoutMs > maxTimerDelayMs
) {
  throw new Error(
    `SERVER_SELECTION_TIMEOUT_MS must be an integer between 1000 and ${maxTimerDelayMs} milliseconds.`,
  );
}

if (
  !Number.isInteger(shutdownTimeoutMs) ||
  shutdownTimeoutMs < 1000 ||
  shutdownTimeoutMs > maxTimerDelayMs
) {
  throw new Error(
    `SHUTDOWN_TIMEOUT_MS must be an integer between 1000 and ${maxTimerDelayMs} milliseconds.`,
  );
}

if (
  shutdownTimeoutMs <= httpDrainTimeoutMs ||
  shutdownTimeoutMs <= serverSelectionTimeoutMs
) {
  throw new Error(
    "SHUTDOWN_TIMEOUT_MS must exceed HTTP_DRAIN_TIMEOUT_MS and SERVER_SELECTION_TIMEOUT_MS.",
  );
}

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid integer between 1 and 65535.");
}

if (nodeEnv === "production") {
  let parsedDashboardOrigin;
  try {
    parsedDashboardOrigin = new URL(adminDashboardOrigin);
  } catch {
    throw new Error("ADMIN_DASHBOARD_ORIGIN must be a configured HTTPS origin in production.");
  }
  if (
    parsedDashboardOrigin.protocol !== "https:" ||
    parsedDashboardOrigin.origin !== adminDashboardOrigin
  ) {
    throw new Error("ADMIN_DASHBOARD_ORIGIN must be an exact HTTPS origin in production.");
  }
}

const config = {
  nodeEnv,
  port,
  httpDrainTimeoutMs,
  shutdownTimeoutMs,
  isProduction: nodeEnv === "production",
  isDevelopment: nodeEnv === "development",
  isTest: nodeEnv === "test",
  trustProxyHops,

  database: {
    uri: process.env.MONGODB_URI || "",
    serverSelectionTimeoutMs,
  },

  auth: {
    accessTokenSecret: process.env.JWT_ACCESS_SECRET || "",
    accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "30d",
    passwordPolicy: {
      minLength: parseOptionalInteger("AUTH_PASSWORD_MIN_LENGTH"),
      maxLength: parseOptionalInteger("AUTH_PASSWORD_MAX_LENGTH"),
    },
    mobileRefreshTokenInResponse: true,
    passwordChangeSessionScope: "others",
    refreshCookieSameSite:
      process.env.AUTH_REFRESH_COOKIE_SAME_SITE?.trim().toLowerCase() || undefined,
    refreshCookieSecure: parseOptionalBoolean("AUTH_REFRESH_COOKIE_SECURE"),
    rateLimits: {
      login: {
        windowMs: parseInteger("AUTH_LOGIN_RATE_WINDOW_MS", 15 * 60_000, {
          maximum: maxTimerDelayMs,
        }),
        limit: parseInteger("AUTH_LOGIN_RATE_LIMIT", 10),
      },
      registration: {
        windowMs: parseInteger(
          "AUTH_REGISTRATION_RATE_WINDOW_MS",
          60 * 60_000,
          { maximum: maxTimerDelayMs },
        ),
        limit: parseInteger("AUTH_REGISTRATION_RATE_LIMIT", 5),
      },
      password: {
        windowMs: parseInteger("AUTH_PASSWORD_RATE_WINDOW_MS", 15 * 60_000, {
          maximum: maxTimerDelayMs,
        }),
        limit: parseInteger("AUTH_PASSWORD_RATE_LIMIT", 5),
      },
      reportSubmission: {
        windowMs: parseInteger("REPORT_SUBMISSION_RATE_WINDOW_MS", 60 * 60_000, {
          maximum: maxTimerDelayMs,
        }),
        limit: parseInteger("REPORT_SUBMISSION_RATE_LIMIT", 5),
      },
    },
  },

  storage: {
    url: process.env.SUPABASE_URL || "",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    bucketName: process.env.SUPABASE_STORAGE_BUCKET || "",
    maxUploadBytes: parseOptionalInteger("DOCUMENT_MAX_UPLOAD_BYTES"),
  },

  scheduler: {
    secret: process.env.SCHEDULER_SECRET || "",
    completionSecret: process.env.COMPLETION_SCHEDULER_SECRET || "",
  },

  cors: {
    adminDashboardOrigin,
  },
};

export default Object.freeze(config);
