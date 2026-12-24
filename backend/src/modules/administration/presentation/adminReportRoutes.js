import { Router } from 'express';

export default function createAdminReportRoutes({ controller, authenticate, authorizeRoles }) {
  const router = Router();
  router.use(authenticate(), authorizeRoles('administrator'));
  router.get('/statistics', controller.getStatistics);
  router.get('/reports', controller.listReports);
  router.patch('/reports/:id', controller.handleReport);
  return router;
}
