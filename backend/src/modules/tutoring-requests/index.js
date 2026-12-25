import TutoringRequest from './infrastructure/models/TutoringRequest.js';
import createTutoringRequestService from './application/tutoringRequestService.js';
import createTutoringRequestController from './presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from './presentation/tutoringRequestRoutes.js';
import createScheduledCompletionRoutes from './presentation/scheduledCompletionRoutes.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';

export default function createTutoringRequestModule({
  authenticate,
  authorizeRoles,
  getTutorEligibility,
  requestNotifications,
  schedulerSecret,
  withDatabaseTransaction,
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
    AuditLog: models.AuditLog ?? AuditLog,
    withDatabaseTransaction,
  });
  const controller = createTutoringRequestController({ service });
  const routes = createTutoringRequestRoutes({ controller, authenticate, authorizeRoles });
  const scheduledCompletionRoutes = createScheduledCompletionRoutes({ service, secret: schedulerSecret });
  async function countRequests() {
    return (models.TutoringRequest ?? TutoringRequest).countDocuments({}).exec();
  }
  return { routes, scheduledCompletionRoutes, service, controller, countRequests };
}
