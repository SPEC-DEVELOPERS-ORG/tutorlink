import { Router } from 'express';

export default function createUserAccountRoutes({ controller, authenticate, passwordRateLimiter }) {
  const router = Router();

  router.patch(
    '/me/password',
    authenticate({ allowMustChangePassword: true }),
    passwordRateLimiter,
    controller.changePassword,
  );

  return router;
}
