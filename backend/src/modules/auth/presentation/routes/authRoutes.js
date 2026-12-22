import { Router } from 'express';

export default function createAuthRoutes({
  controller,
  authenticate,
  rateLimiters,
  requireDashboardCsrf,
}) {
  const router = Router();

  router.post('/register', rateLimiters.registration, controller.register);
  router.post('/login', rateLimiters.login, controller.login);
  router.post('/refresh', requireDashboardCsrf, controller.refresh);
  router.post('/logout', requireDashboardCsrf, controller.logout);
  router.get('/me', authenticate(), controller.currentUser);

  return router;
}
