import TutoringRequest from './infrastructure/models/TutoringRequest.js';
import createTutoringRequestService from './application/tutoringRequestService.js';
import createTutoringRequestController from './presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from './presentation/tutoringRequestRoutes.js';

export default function createTutoringRequestModule({
  authenticate,
  authorizeRoles,
  getTutorEligibility,
  requestNotifications,
  models = {},
}) {
  if (typeof getTutorEligibility !== 'function') {
    throw new TypeError('Tutor eligibility service is required.');
  }
  if (typeof requestNotifications?.create !== 'function') {
    throw new TypeError('Request notification service is required.');
  }
  const service = createTutoringRequestService({
    TutoringRequest: models.TutoringRequest ?? TutoringRequest,
    getTutorEligibility,
    notifications: requestNotifications,
  });
  const controller = createTutoringRequestController({ service });
  const routes = createTutoringRequestRoutes({ controller, authenticate, authorizeRoles });
  async function countRequests() {
    return (models.TutoringRequest ?? TutoringRequest).countDocuments({}).exec();
  }
  return { routes, service, controller, countRequests };
}
