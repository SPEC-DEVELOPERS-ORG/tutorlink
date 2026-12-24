import express from 'express';
import { validateTutorProfileCreate } from './tutorProfileValidation.js';
import { validateTutorSearchQuery } from './tutorSearchValidation.js';

function validateCreate(request, response, next) {
  try {
    request.validatedTutorProfile = validateTutorProfileCreate(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export default function createTutorProfileRoutes({
  controller,
  authenticate,
  authorizeRoles,
}) {
  const router = express.Router();
  const requireAuthenticatedUser = authenticate();
  const tutorRole = authorizeRoles('tutor');
  const requireParent = authorizeRoles('parent');

  router.get('/', requireAuthenticatedUser, requireParent, (request, response, next) => {
    try {
      request.validatedTutorSearch = validateTutorSearchQuery(request.query);
      return next();
    } catch (error) {
      return next(error);
    }
  }, controller.search);

  router.get('/me', requireAuthenticatedUser, tutorRole, controller.getOwnProfile);
  router.get('/:id', requireAuthenticatedUser, requireParent, controller.getPublicProfile);
  router.post('/me', requireAuthenticatedUser, tutorRole, validateCreate, controller.createOwnProfile);

  return router;
}
