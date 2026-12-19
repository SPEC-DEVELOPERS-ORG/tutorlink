import cors from "cors";
import config from "./env.js";

const allowedOrigin = config.cors.adminDashboardOrigin;

const corsOptions = {
  origin(origin, callback) {
    // Allow requests without an Origin header
    // (e.g. native mobile apps, curl, and server-to-server requests).
    if (!origin) {
      return callback(null, true);
    }

    if (origin === allowedOrigin) {
      return callback(null, true);
    }

    return callback(new Error("Origin not allowed by CORS"));
  },

  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

const corsMiddleware = cors(corsOptions);

export default corsMiddleware;
