import cors from "cors";

const allowedHeaders = [
  "Content-Type",
  "Authorization",
  "X-Client-Type",
  "X-App-Version",
  "X-CSRF-Token",
];

export default function createCorsMiddleware({ adminDashboardOrigin }) {
  if (typeof adminDashboardOrigin !== "string" || !adminDashboardOrigin) {
    throw new TypeError("The administrator dashboard origin must be configured.");
  }
  let parsedOrigin;
  try {
    parsedOrigin = new URL(adminDashboardOrigin);
  } catch {
    throw new TypeError("The administrator dashboard origin is invalid.");
  }
  if (
    !["http:", "https:"].includes(parsedOrigin.protocol) ||
    parsedOrigin.origin !== adminDashboardOrigin
  ) {
    throw new TypeError(
      "The administrator dashboard origin must be an exact HTTP or HTTPS origin.",
    );
  }

  return cors({
    origin(origin, callback) {
      // Native mobile and server-to-server requests do not send Origin.
      if (!origin || origin === adminDashboardOrigin) {
        return callback(null, true);
      }

      return callback(new Error("Origin not allowed by CORS"));
    },
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders,
  });
}
