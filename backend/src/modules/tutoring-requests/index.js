import TutoringRequest from './infrastructure/models/TutoringRequest.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';
import Report from '../administration/infrastructure/models/Report.js';
import Review from '../reviews/infrastructure/models/Review.js';
import createTutoringRequestService from './application/tutoringRequestService.js';
import createServiceAddressCleanupService from './application/serviceAddressCleanupService.js';
import createTutoringRequestController from './presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from './presentation/tutoringRequestRoutes.js';
import createScheduledServiceAddressCleanupRoutes from './presentation/scheduledServiceAddressCleanupRoutes.js';

export default function createTutoringRequestModule({
  authenticate,
  authorizeRoles,
  getTutorEligibility,
  getRequestContactDetails,
  requestNotifications,
  schedulerSecret,
  withTransaction,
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
  });
  const controller = createTutoringRequestController({ service });
  const routes = createTutoringRequestRoutes({ controller, authenticate, authorizeRoles });
  const serviceAddressCleanupService = createServiceAddressCleanupService({
    TutoringRequest: models.TutoringRequest ?? TutoringRequest,
    Report: models.Report ?? Report,
    Review: models.Review ?? Review,
    AuditLog: models.AuditLog ?? AuditLog,
    withTransaction,
  });
  const scheduledServiceAddressCleanupRoutes = createScheduledServiceAddressCleanupRoutes({
    service: serviceAddressCleanupService,
    secret: schedulerSecret,
  });
  async function countRequests() {
    return (models.TutoringRequest ?? TutoringRequest).countDocuments({}).exec();
  }
  return { routes, service, controller, countRequests, serviceAddressCleanupService, scheduledServiceAddressCleanupRoutes };
}
