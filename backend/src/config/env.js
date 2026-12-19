import dotenv from "dotenv";

dotenv.config();

const allowedEnvironments = ["development", "test", "production"];

const nodeEnv = process.env.NODE_ENV || "development";

if (!allowedEnvironments.includes(nodeEnv)) {
  throw new Error(
    `Invalid NODE_ENV: ${nodeEnv}. Must be development, test, or production.`,
  );
}

const port = Number(process.env.PORT || 5000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("PORT must be a valid integer between 1 and 65535.");
}

const config = {
  nodeEnv,
  port,
  isProduction: nodeEnv === "production",
  isDevelopment: nodeEnv === "development",
  isTest: nodeEnv === "test",

  database: {
    uri: process.env.MONGODB_URI || "",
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
