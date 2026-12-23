import ParentProfile from './infrastructure/models/ParentProfile.js';
import createParentProfileService from './application/parentProfileService.js';
import createParentProfileController from './presentation/parentProfileController.js';
import createParentProfileRoutes from './presentation/parentProfileRoutes.js';

export default function createParentProfileModule({ authenticate, authorizeRoles, models = {} }) {
  if (typeof authenticate !== 'function') {
    throw new TypeError('The authentication middleware factory must be provided.');
  }
  if (typeof authorizeRoles !== 'function') {
    throw new TypeError('The role authorization middleware must be provided.');
  }

  const service = createParentProfileService({
    ParentProfile: models.ParentProfile ?? ParentProfile,
  });
  const controller = createParentProfileController({ parentProfileService: service });
  const routes = createParentProfileRoutes({
    controller,
    authenticate,
    authorizeRoles,
  });

  return { routes, service, controller };
}
