import { Router } from 'express';

export default function createReportSubmissionRoutes({
  controller,
  authenticate,
  authorizeRoles,
  rateLimiter,
}) {
  const router = Router();
  router.post('/', authenticate(), authorizeRoles('parent', 'tutor'), rateLimiter, controller.createReport);
  return router;
}
