import express from "express";
import helmet from "helmet";
import corsMiddleware from "./config/cors.js";

export const handleAppError = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.name === "ParentProfileError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err.message === "Origin not allowed by CORS") {
    return res.status(403).json({
      status: "error",
      message: "Origin not allowed",
    });
  }

  if (err.type === "entity.parse.failed") {
    return res.status(400).json({
      status: "error",
      message: "Invalid JSON payload",
    });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      status: "error",
      message: "Request body is too large",
    });
  }

  if (
    err.type === "encoding.unsupported" ||
    err.type === "charset.unsupported"
  ) {
    return res.status(415).json({
      status: "error",
      message: "Unsupported request encoding or charset",
    });
  }

  console.error(err);

  return res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
};

export const createApp = ({
  isDatabaseConnected,
  readinessState,
  parentProfileRoutes,
}) => {
  const app = express();

  // Security headers
  app.use(helmet());

  // Cross-Origin Resource Sharing
  app.use(corsMiddleware);

  // Parse incoming JSON requests
  app.use(express.json({ limit: "10kb" }));

  // Liveness check
  app.get("/health", (req, res) => {
    res.status(200).json({
      status: "success",
      message: "TutorLink backend is running",
    });
  });

  // Readiness check
  app.get("/ready", (req, res) => {
    if (readinessState.isShuttingDown || !isDatabaseConnected()) {
      return res.status(503).json({
        status: "error",
        message: "TutorLink backend is not ready",
      });
    }

    return res.status(200).json({
      status: "success",
      message: "TutorLink backend is ready",
    });
  });

  if (parentProfileRoutes) {
    app.use("/api/v1/parents", parentProfileRoutes);
  }

  // Handle unknown routes
  app.use((req, res) => {
    res.status(404).json({
      status: "error",
      message: `Route ${req.originalUrl} not found`,
    });
  });

  // Centralized error handler
  app.use(handleAppError);

  return app;
};

export default createApp;
