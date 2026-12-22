import express from 'express';

import {
  validateParentProfileCreate,
  validateParentProfilePatch,
} from './parentProfileValidation.js';

function validateCreate(request, response, next) {
  try {
    request.validatedParentProfile = validateParentProfileCreate(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

function validatePatch(request, response, next) {
  try {
    request.validatedParentProfile = validateParentProfilePatch(request.body);
    return next();
  } catch (error) {
    return next(error);
  }
}

export default function createParentProfileRoutes({
  controller,
  authenticate,
  authorizeRoles,
}) {
  const router = express.Router();
  const requireParent = authenticate();
  const parentRole = authorizeRoles('parent');

  router.get('/me', requireParent, parentRole, controller.getOwnProfile);
  router.post('/me', requireParent, parentRole, validateCreate, controller.createOwnProfile);
  router.patch('/me', requireParent, parentRole, validatePatch, controller.updateOwnProfile);

  return router;
}
