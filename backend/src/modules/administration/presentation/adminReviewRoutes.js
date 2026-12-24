import { Router } from 'express';

export default function createAdminReviewRoutes({ controller, authenticate, authorizeRoles }) {
  const router = Router();
  router.use(authenticate(), authorizeRoles('administrator'));
  router.patch('/reviews/:id', controller.moderateReview);
  return router;
}
