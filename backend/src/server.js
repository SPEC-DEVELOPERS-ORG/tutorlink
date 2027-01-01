import createApp from "./app.js";
import config from "./config/env.js";
import createAuthModule from "./modules/auth/index.js";
import createParentProfileModule from "./modules/parents/index.js";
import createTutorProfileModule from "./modules/tutors/index.js";
import createTutorVerificationModule from "./modules/tutor-verification/index.js";
import createAdministrationModule from "./modules/administration/index.js";
import createNotificationModule from "./modules/notifications/index.js";
import createTutoringRequestModule from "./modules/tutoring-requests/index.js";
import createReviewModule from "./modules/reviews/index.js";
import { Router } from 'express';

import {
  connectDatabase,
  disconnectDatabase,
  isDatabaseConnected,
  withDatabaseTransaction,
} from "./config/database.js";

import { createServerLifecycle } from "./serverLifecycle.js";
const readinessState = {
  isShuttingDown: false,
};
const authModule = createAuthModule({
  config: {
    jwtAccessSecret: config.auth.accessTokenSecret,
    jwtAccessExpiresIn: config.auth.accessTokenExpiresIn,
    refreshTokenExpiresIn: config.auth.refreshTokenExpiresIn,
    passwordPolicy: config.auth.passwordPolicy,
    mobileRefreshTokenInResponse: config.auth.mobileRefreshTokenInResponse,
    passwordChangeSessionScope: config.auth.passwordChangeSessionScope,
    dashboardOrigin: config.cors.adminDashboardOrigin,
    refreshCookieSameSite: config.auth.refreshCookieSameSite,
    refreshCookieSecure: config.auth.refreshCookieSecure,
    rateLimits: config.auth.rateLimits,
  },
});
const parentProfileModule = createParentProfileModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
});
const notificationModule = createNotificationModule();
const tutorVerificationModule = createTutorVerificationModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
  config,
  withDatabaseTransaction,
  notifications: notificationModule.requestNotifications,
});
const tutorProfileModule = createTutorProfileModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
  documentService: tutorVerificationModule.service,
  notifications: notificationModule.requestNotifications,
});
const reviewModule = createReviewModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
  updateTutorRatingSummary: tutorProfileModule.updateRatingSummary,
  transactionRunner: withDatabaseTransaction,
});
const notificationRoutes = notificationModule.createRoutes({
  authenticate: authModule.authenticate,
});
const tutoringRequestModule = createTutoringRequestModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
  getTutorEligibility: tutorProfileModule.getRequestEligibility,
  getRequestContactDetails: authModule.getRequestContactDetails,
  requestNotifications: notificationModule.requestNotifications,
  schedulerSecret: config.scheduler.secret,
  completionSchedulerSecret: config.scheduler.completionSecret,
  withDatabaseTransaction,
});
const administrationModule = createAdministrationModule({
  authenticate: authModule.authenticate,
  authorizeRoles: authModule.authorizeRoles,
  accounts: authModule.administrativeAccounts,
  reviewReportTargets: reviewModule.reportTargets,
  reviewModeration: reviewModule.service.moderateReview,
  statistics: {
    countUsers: authModule.administrativeAccounts.countUsers,
    countApprovedTutors: tutorProfileModule.countApprovedTutors,
    countRequests: tutoringRequestModule.countRequests,
  },
  documentService: tutorVerificationModule.service,
  notifications: notificationModule.requestNotifications,
  reportOutcomeNotifications: notificationModule.requestNotifications,
  reportSubmissionRateLimiter: authModule.reportSubmissionRateLimiter,
  withTransaction: withDatabaseTransaction,
});
const app = createApp({
  isDatabaseConnected,
  readinessState,
  authModule,
  parentProfileRoutes: parentProfileModule.routes,
  tutorProfileRoutes: tutorProfileModule.routes,
  tutorModule: tutorProfileModule,
  administrationRoutes: administrationModule.routes,
  publicReportRoutes: administrationModule.publicReportRoutes,
  tutorVerificationRoutes: tutorVerificationModule.routes,
  tutorVerificationAdminRoutes: tutorVerificationModule.adminRoutes,
  tutoringRequestRoutes: tutoringRequestModule.routes,
  reviewRoutes: reviewModule.submit,
  tutorReviewRoutes: reviewModule.tutor,
  scheduledCleanupRoutes: (() => {
    const routes = Router();
    routes.use(tutorVerificationModule.scheduledCleanupRoutes);
    routes.use(tutoringRequestModule.scheduledServiceAddressCleanupRoutes);
    return routes;
  })(),
  notificationRoutes,
  scheduledCompletionRoutes: tutoringRequestModule.scheduledCompletionRoutes,
  adminDashboardOrigin: config.cors.adminDashboardOrigin,
  trustProxyHops: config.trustProxyHops,
});

const serverLifecycle = createServerLifecycle({
  app,
  port: config.port,
  nodeEnv: config.nodeEnv,
  connectDatabase,
  disconnectDatabase,
  httpDrainTimeoutMs: config.httpDrainTimeoutMs,
  shutdownTimeoutMs: config.shutdownTimeoutMs,
  readinessState,
});

// Register shutdown handlers before starting the server.
serverLifecycle.registerShutdownHandlers();

// Start the application.
serverLifecycle.start();
