import TutoringRequest from './infrastructure/models/TutoringRequest.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';
import createTutoringRequestService from './application/tutoringRequestService.js';
import createTutoringRequestController from './presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from './presentation/tutoringRequestRoutes.js';
import createScheduledCompletionRoutes from './presentation/scheduledCompletionRoutes.js';

export default function createTutoringRequestModule({
  authenticate,
  authorizeRoles,
  getTutorEligibility,
  getRequestContactDetails,
  requestNotifications,
  completionSchedulerSecret,
  withDatabaseTransaction,
  models = {},
}) {
  if (typeof getTutorEligibility !== 'function') {
    throw new TypeError('Tutor eligibility service is required.');
  }
  if (typeof getRequestContactDetails !== 'function') {
    throw new TypeError('Request contact lookup is required.');
  }
  if (typeof requestNotifications?.create !== 'function') {
    throw new TypeError('Request notification service is required.');
  }
  const service = createTutoringRequestService({
    TutoringRequest: models.TutoringRequest ?? TutoringRequest,
    getTutorEligibility,
    getRequestContactDetails,
    AuditLog: models.AuditLog ?? AuditLog,
    notifications: requestNotifications,
    withDatabaseTransaction,
  });
  const controller = createTutoringRequestController({ service });
  const routes = createTutoringRequestRoutes({ controller, authenticate, authorizeRoles });
  const scheduledCompletionRoutes = createScheduledCompletionRoutes({ service, secret: completionSchedulerSecret });
  async function countRequests() {
    return (models.TutoringRequest ?? TutoringRequest).countDocuments({}).exec();
  }
  return { routes, scheduledCompletionRoutes, service, controller, countRequests };
}
