import TutorProfile from './infrastructure/models/TutorProfile.js';
import createTutorProfileService from './application/tutorProfileService.js';
import createTutorProfileController from './presentation/tutorProfileController.js';
import createTutorProfileRoutes from './presentation/tutorProfileRoutes.js';

export default function createTutorProfileModule({
  authenticate,
  authorizeRoles,
  models = {},
}) {
  if (typeof authenticate !== 'function') {
    throw new TypeError('The authentication middleware factory must be provided.');
  }
  if (typeof authorizeRoles !== 'function') {
    throw new TypeError('The role authorization middleware must be provided.');
  }

  const service = createTutorProfileService({
    TutorProfile: models.TutorProfile ?? TutorProfile,
  });
  const controller = createTutorProfileController({ tutorProfileService: service });
  const routes = createTutorProfileRoutes({
    controller,
    authenticate,
    authorizeRoles,
  });

  return { routes, service, controller };
}
