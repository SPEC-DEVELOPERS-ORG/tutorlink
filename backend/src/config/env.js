import dotenv from "dotenv";

dotenv.config();

const allowedEnvironments = ["development", "test", "production"];
const maxTimerDelayMs = 2_147_483_647;

const nodeEnv = process.env.NODE_ENV || "development";

if (!allowedEnvironments.includes(nodeEnv)) {
  throw new Error(
    `Invalid NODE_ENV: ${nodeEnv}. Must be development, test, or production.`,
  );
}

const port = Number(process.env.PORT || 5000);
const httpDrainTimeoutMs = Number(
  process.env.HTTP_DRAIN_TIMEOUT_MS || 10000,
);
const serverSelectionTimeoutMs = Number(
  process.env.SERVER_SELECTION_TIMEOUT_MS || 30000,
);
const shutdownTimeoutMs = Number(
  process.env.SHUTDOWN_TIMEOUT_MS || 60000,
);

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

const config = {
  nodeEnv,
  port,
  httpDrainTimeoutMs,
  shutdownTimeoutMs,
  isProduction: nodeEnv === "production",
  isDevelopment: nodeEnv === "development",
  isTest: nodeEnv === "test",

  database: {
    uri: process.env.MONGODB_URI || "",
    serverSelectionTimeoutMs,
  },

  auth: {
    accessTokenSecret: process.env.JWT_ACCESS_SECRET || "",
    accessTokenExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "30d",
  },

  storage: {
    accountId: process.env.R2_ACCOUNT_ID || "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
    bucketName: process.env.R2_BUCKET_NAME || "",
  },

  scheduler: {
    secret: process.env.SCHEDULER_SECRET || "",
  },

  cors: {
    adminDashboardOrigin: process.env.ADMIN_DASHBOARD_ORIGIN || "",
  },
};

export default Object.freeze(config);
