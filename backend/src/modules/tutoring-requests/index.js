import TutoringRequest from './infrastructure/models/TutoringRequest.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';
import Report from '../administration/infrastructure/models/Report.js';
import Review from '../reviews/infrastructure/models/Review.js';
import ServiceAddressRetentionFence from '../administration/infrastructure/models/ServiceAddressRetentionFence.js';
import createTutoringRequestService from './application/tutoringRequestService.js';
import createServiceAddressCleanupService from './application/serviceAddressCleanupService.js';
import createTutoringRequestController from './presentation/tutoringRequestController.js';
import createTutoringRequestRoutes from './presentation/tutoringRequestRoutes.js';
import createScheduledServiceAddressCleanupRoutes from './presentation/scheduledServiceAddressCleanupRoutes.js';
import createScheduledCompletionRoutes from './presentation/scheduledCompletionRoutes.js';

export default function createTutoringRequestModule({
  authenticate,
  authorizeRoles,
  getTutorEligibility,
  getRequestContactDetails,
  requestNotifications,
  schedulerSecret,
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
  const serviceAddressCleanupService = createServiceAddressCleanupService({
    TutoringRequest: models.TutoringRequest ?? TutoringRequest,
    Report: models.Report ?? Report,
    Review: models.Review ?? Review,
    ServiceAddressRetentionFence: models.ServiceAddressRetentionFence ?? ServiceAddressRetentionFence,
    AuditLog: models.AuditLog ?? AuditLog,
    withTransaction: withDatabaseTransaction,
  });
  const scheduledServiceAddressCleanupRoutes = createScheduledServiceAddressCleanupRoutes({
    service: serviceAddressCleanupService,
    secret: schedulerSecret,
  });
  const scheduledCompletionRoutes = createScheduledCompletionRoutes({ service, secret: completionSchedulerSecret });
  async function countRequests() {
    return (models.TutoringRequest ?? TutoringRequest).countDocuments({}).exec();
  }
  return {
    routes,
    scheduledCompletionRoutes,
    scheduledServiceAddressCleanupRoutes,
    service,
    controller,
    countRequests,
    serviceAddressCleanupService,
  };
}
