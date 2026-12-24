import { Router } from 'express';

export default function createAdminAccountRoutes({ controller, authenticate, authorizeRoles }) {
  const router = Router();
  router.use(authenticate(), authorizeRoles('administrator'));

  router.get('/users', controller.listUsers);
  router.get('/users/:id/warnings', controller.getWarnings);
  router.post('/users/:id/warnings', controller.issueWarning);
  router.patch('/users/:id/status', controller.changeUserStatus);
  router.get('/users/:id', controller.getUser);

  return router;
}
