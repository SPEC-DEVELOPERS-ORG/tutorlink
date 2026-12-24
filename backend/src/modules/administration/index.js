import { Router } from 'express';
import AccountWarning from './infrastructure/models/AccountWarning.js';
import AuditLog from './infrastructure/models/AuditLog.js';
import Report from './infrastructure/models/Report.js';
import createAdminAccountManagementService from './application/adminAccountManagementService.js';
import createAdminReportQueryService from './application/adminReportQueryService.js';
import createAdminAccountController from './presentation/adminAccountController.js';
import createAdminAccountRoutes from './presentation/adminAccountRoutes.js';
import createAdminReportController from './presentation/adminReportController.js';
import createAdminReportRoutes from './presentation/adminReportRoutes.js';

export default function createAdministrationModule({
  authenticate,
  authorizeRoles,
  accounts,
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

  const service = createAdminAccountManagementService({
    accounts,
    AccountWarning: models.AccountWarning ?? AccountWarning,
    AuditLog: models.AuditLog ?? AuditLog,
    withTransaction,
  });
  const controller = createAdminAccountController({ service });
  const reportService = createAdminReportQueryService({ Report: models.Report ?? Report });
  const reportController = createAdminReportController({ service: reportService });
  const routes = Router();
  routes.use(createAdminAccountRoutes({ controller, authenticate, authorizeRoles }));
  routes.use(createAdminReportRoutes({
    controller: reportController,
    authenticate,
    authorizeRoles,
  }));

  return { routes, service, controller, reportService, reportController };
}
