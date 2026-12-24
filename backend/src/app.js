import express from "express";
import helmet from "helmet";
import createCorsMiddleware from "./config/cors.js";
import { toAuthHttpError } from "./modules/auth/presentation/errors/authErrorHttpStatus.js";
import ReviewError from './modules/reviews/domain/ReviewError.js';

export const handleAppError = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  if (err?.name === "VerificationDocumentError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }
  if (err?.name === "ParentProfileError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err?.name === "TutoringRequestError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err?.name === "ReviewError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err?.name === "TutorProfileError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err?.name === "AuthError") {
    const authError = toAuthHttpError(err);
    return res.status(authError.statusCode).json({
      success: false,
      code: authError.code,
      message: authError.message,
      ...(authError.errors ? { errors: authError.errors } : {}),
    });
  }

  if (err?.name === "TutorProfileError") {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
  }

  if (err?.name === "AdministrationError") {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
    });
  }

  if (err?.name === ReviewError.name) {
    return res.status(err.statusCode ?? 500).json({
      success: false,
      code: err.code,
      message: err.message,
    });
  }

  if (err?.name === "ValidationError" || err?.name === "CastError") {
    return res.status(400).json({
      success: false,
      code: "VALIDATION_FAILED",
      message: "Validation failed.",
      ...(err.errors ? { errors: Object.entries(err.errors).map(([field, issue]) => ({ field, message: issue.message })) } : {}),
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      success: false,
      code: "RESOURCE_CONFLICT",
      message: "A resource with these details already exists.",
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

  console.error("Unhandled request error");

  return res.status(500).json({
    status: "error",
    message: "Internal server error",
  });
};

export const createApp = ({
  isDatabaseConnected,
  readinessState,
  parentProfileRoutes,
  tutorProfileRoutes,
  tutorVerificationRoutes,
  tutorVerificationAdminRoutes,
  tutoringRequestRoutes,
  reviewRoutes,
  tutorReviewRoutes,
  notificationRoutes,
  scheduledCleanupRoutes,
  scheduledCompletionRoutes,
  authModule,
  tutorModule,
  administrationRoutes,
  publicReportRoutes,
  adminDashboardOrigin,
  trustProxyHops = 0,
}) => {
  if (!authModule?.authRoutes || !authModule?.userAccountRoutes) {
    throw new TypeError(
      "The authentication module must be provided to the application.",
    );
  }
  if (typeof parentProfileRoutes !== "function") {
    throw new TypeError(
      "The ParentProfile routes must be provided to the application.",
    );
  }
  if (typeof tutorProfileRoutes !== "function") {
    throw new TypeError(
      "The TutorProfile routes must be provided to the application.",
    );
  }
  if (
    !Number.isSafeInteger(trustProxyHops) ||
    trustProxyHops < 0 ||
    trustProxyHops > 10
  ) {
    throw new TypeError("TRUST_PROXY_HOPS must be an integer between 0 and 10.");
  }

  const app = express();
  app.set("trust proxy", trustProxyHops);

  // Security headers
  app.use(helmet());

  // Cross-Origin Resource Sharing
  app.use(createCorsMiddleware({ adminDashboardOrigin }));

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

  app.use("/api/v1/auth", authModule.authRoutes);
  app.use("/api/v1/users", authModule.userAccountRoutes);
  app.use("/api/v1/parents", parentProfileRoutes);
  if (tutorReviewRoutes) app.use('/api/v1/tutors', tutorReviewRoutes);
  app.use("/api/v1/tutors", tutorProfileRoutes);
  if (tutorVerificationAdminRoutes) {
    app.use("/api/v1/admin/tutors", tutorVerificationAdminRoutes);
  }
  if (administrationRoutes) {
    app.use("/api/v1/admin", administrationRoutes);
  }
  if (publicReportRoutes) {
    app.use("/api/v1/reports", publicReportRoutes);
  }
  if (tutorModule?.tutorRoutes) {
    app.use("/api/v1/tutors", tutorModule.tutorRoutes);
  }
  if (tutorVerificationRoutes) {
    app.use("/api/v1/tutors", tutorVerificationRoutes);
  }
  if (tutorModule?.adminTutorRoutes) {
    app.use("/api/v1/admin/tutors", tutorModule.adminTutorRoutes);
  }
  if (tutoringRequestRoutes) {
    app.use('/api/v1/requests', tutoringRequestRoutes);
  }
  if (reviewRoutes) app.use('/api/v1/reviews', reviewRoutes);
  if (notificationRoutes) app.use('/api/v1/notifications', notificationRoutes);
  if (scheduledCleanupRoutes) {
    app.use('/api/v1/internal/scheduled', scheduledCleanupRoutes);
  }
  if (scheduledCompletionRoutes) {
    app.use('/api/v1/internal/scheduled', scheduledCompletionRoutes);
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
