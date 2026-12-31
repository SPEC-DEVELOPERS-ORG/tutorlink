import { Router } from 'express';
import { validateRequestListQuery } from './tutoringRequestValidation.js';

function validateList(request, response, next) {
  try {
    request.validatedRequestListQuery = validateRequestListQuery(request.query);
    return next();
  } catch (error) {
    return next(error);
  }
}

export default function createTutoringRequestRoutes({ controller, authenticate, authorizeRoles }) {
  const router = Router();
  router.use(authenticate());
  router.get('/', authorizeRoles('parent', 'tutor'), validateList, controller.list);
  router.post('/', authorizeRoles('parent'), controller.create);
  router.get('/:id', authorizeRoles('parent', 'tutor'), controller.get);
  router.patch('/:id/accept', authorizeRoles('tutor'), controller.accept);
  router.patch('/:id/decline', authorizeRoles('tutor'), controller.decline);
  router.patch('/:id/withdraw', authorizeRoles('parent'), controller.withdraw);
  router.patch('/:id/cancel', authorizeRoles('parent', 'tutor'), controller.cancel);
  router.patch('/:id/completion/request', authorizeRoles('parent', 'tutor'), controller.requestCompletion);
  router.patch('/:id/completion/confirm', authorizeRoles('parent', 'tutor'), controller.confirmCompletion);
  router.patch('/:id/completion/reject', authorizeRoles('parent', 'tutor'), controller.rejectCompletion);
  router.patch('/:id/complete', authorizeRoles('parent', 'tutor'), controller.complete);
  router.patch('/:id/complete/confirm', authorizeRoles('parent', 'tutor'), controller.confirmCompletion);
  router.patch('/:id/complete/reject', authorizeRoles('parent', 'tutor'), controller.rejectCompletion);
  return router;
}
