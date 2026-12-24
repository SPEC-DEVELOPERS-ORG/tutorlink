import { Router } from 'express';
import { validateNotificationListQuery } from './notificationListValidation.js';

function validateList(request, response, next) {
  const result = validateNotificationListQuery(request.query);
  if (result.errors) {
    return response.status(400).json({
      success: false,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed.',
      errors: result.errors,
    });
  }

  request.validatedNotificationListQuery = result.value;
  return next();
}

export default function createNotificationRoutes({ controller, authenticate }) {
  const router = Router();
  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    return next();
  });
  router.use(authenticate());
  router.get('/', validateList, controller.list);
  router.patch('/read-all', controller.markAllRead);
  router.patch('/:id/read', controller.markRead);
  return router;
}
