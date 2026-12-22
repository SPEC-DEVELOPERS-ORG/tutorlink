import express from 'express';
import { validateTutorProfileCreate } from './tutorProfileValidation.js';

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
  const requireTutor = authenticate();
  const tutorRole = authorizeRoles('tutor');

  router.get('/me', requireTutor, tutorRole, controller.getOwnProfile);
  router.post('/me', requireTutor, tutorRole, validateCreate, controller.createOwnProfile);

  return router;
}
