import { Router } from 'express';
import AccountWarning from './infrastructure/models/AccountWarning.js';
import AuditLog from './infrastructure/models/AuditLog.js';
import Report from './infrastructure/models/Report.js';
import ServiceAddressRetentionFence from './infrastructure/models/ServiceAddressRetentionFence.js';
import createAdminAccountManagementService from './application/adminAccountManagementService.js';
import createAdminReviewModerationService from './application/adminReviewModerationService.js';
import createAdminReportQueryService from './application/adminReportQueryService.js';
import createAdminAccountController from './presentation/adminAccountController.js';
import createAdminAccountRoutes from './presentation/adminAccountRoutes.js';
import createAdminReviewController from './presentation/adminReviewController.js';
import createAdminReviewRoutes from './presentation/adminReviewRoutes.js';
import createAdminReportController from './presentation/adminReportController.js';
import createAdminReportRoutes from './presentation/adminReportRoutes.js';
import createReportSubmissionService from './application/reportSubmissionService.js';
import createReportSubmissionController from './presentation/reportSubmissionController.js';
import createReportSubmissionRoutes from './presentation/reportSubmissionRoutes.js';

export default function createAdministrationModule({
  authenticate,
  authorizeRoles,
  accounts,
  reviewReportTargets,
  reviewModeration,
  statistics,
  documentService,
  reportOutcomeNotifications,
  notifications,
  reportSubmissionRateLimiter,
  withTransaction,
  models = {},
}) {
  if (typeof authenticate !== 'function' || typeof authorizeRoles !== 'function') {
    throw new TypeError('Authentication and role authorization must be provided.');
  }
  if (!accounts || ['listAccounts', 'getAccount', 'changeStatus'].some(
    (operation) => typeof accounts[operation] !== 'function',
  )) {
    throw new TypeError('The Auth administrative account service must be provided.');
  }
  if (typeof reportSubmissionRateLimiter !== 'function') {
    throw new TypeError('The report-submission rate limiter must be provided.');
  }
  if (typeof reviewModeration !== 'function') {
    throw new TypeError('The Review moderation interface must be provided.');
  }
  if (!statistics || ['countUsers', 'countApprovedTutors', 'countRequests'].some(
    (operation) => typeof statistics[operation] !== 'function',
  )) {
    throw new TypeError('Platform statistics interfaces must be provided.');
  }

  const service = createAdminAccountManagementService({
    accounts,
    AccountWarning: models.AccountWarning ?? AccountWarning,
    AuditLog: models.AuditLog ?? AuditLog,
    notifications,
    withTransaction,
  });
  const controller = createAdminAccountController({ service });
  const reportService = createAdminReportQueryService({
    Report: models.Report ?? Report,
    AuditLog: models.AuditLog ?? AuditLog,
    statistics,
    reportOutcomeNotifications,
    withTransaction,
  });
  const reportController = createAdminReportController({ service: reportService });
  const reviewModerationService = createAdminReviewModerationService({
    moderateReview: reviewModeration,
    AuditLog: models.AuditLog ?? AuditLog,
    withTransaction,
  });
  const reviewController = createAdminReviewController({ service: reviewModerationService });
  const reportSubmissionService = createReportSubmissionService({
    Report: models.Report ?? Report,
    ServiceAddressRetentionFence: models.ServiceAddressRetentionFence ?? ServiceAddressRetentionFence,
    AuditLog: models.AuditLog ?? AuditLog,
    accounts,
    reviewReportTargets,
    documentService,
    withTransaction,
  });
  const reportSubmissionController = createReportSubmissionController({ service: reportSubmissionService });
  const publicReportRoutes = createReportSubmissionRoutes({
    controller: reportSubmissionController,
    authenticate,
    authorizeRoles,
    rateLimiter: reportSubmissionRateLimiter,
  });
  const routes = Router();
  routes.use(createAdminAccountRoutes({ controller, authenticate, authorizeRoles }));
  routes.use(createAdminReportRoutes({
    controller: reportController,
    authenticate,
    authorizeRoles,
  }));
  routes.use(createAdminReviewRoutes({
    controller: reviewController,
    authenticate,
    authorizeRoles,
  }));

  return {
    routes,
    publicReportRoutes,
    service,
    controller,
    reportService,
    reportController,
    reviewModerationService,
    reviewController,
    reportSubmissionService,
    reportSubmissionController,
  };
}
