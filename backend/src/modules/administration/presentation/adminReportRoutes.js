import { Router } from 'express';

export default function createAdminReportRoutes({ controller, authenticate, authorizeRoles }) {
  const router = Router();
  router.use(authenticate(), authorizeRoles('administrator'));
  router.get('/reports', controller.listReports);
  return router;
}
