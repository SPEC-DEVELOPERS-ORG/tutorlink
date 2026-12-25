import TutorProfile from '../tutors/infrastructure/models/TutorProfile.js';
import ProfileRevision from '../tutors/infrastructure/models/ProfileRevision.js';
import VerificationDocument from './infrastructure/models/VerificationDocument.js';
import StorageCleanupJob from './infrastructure/models/StorageCleanupJob.js';
import DocumentRetentionHold from './infrastructure/models/DocumentRetentionHold.js';
import Report from '../administration/infrastructure/models/Report.js';
import Review from '../reviews/infrastructure/models/Review.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';
import createVerificationDocumentService from './application/verificationDocumentService.js';
import createVerificationDocumentController from './presentation/verificationDocumentController.js';
import createVerificationDocumentRoutes from './presentation/verificationDocumentRoutes.js';
import createSupabaseStorageAdapter from './infrastructure/storage/createSupabaseStorageAdapter.js';
import createScheduledDocumentCleanupRoutes from './presentation/scheduledDocumentCleanupRoutes.js';
import createAdminVerificationDocumentRoutes from './presentation/adminVerificationDocumentRoutes.js';

export default function createTutorVerificationModule({
  authenticate,
  authorizeRoles,
  config,
  models = {},
  storage,
  withDatabaseTransaction,
  notifications,
}) {
  if (typeof authenticate !== 'function') {
    throw new TypeError('The authentication middleware factory must be provided.');
  }
  if (typeof authorizeRoles !== 'function') {
    throw new TypeError('The role authorization middleware must be provided.');
  }

  const storageAdapter = storage ?? createSupabaseStorageAdapter(config?.storage ?? {});
  const service = createVerificationDocumentService({
    TutorProfile: models.TutorProfile ?? TutorProfile,
    ProfileRevision: models.ProfileRevision ?? ProfileRevision,
    VerificationDocument: models.VerificationDocument ?? VerificationDocument,
    StorageCleanupJob: models.StorageCleanupJob ?? StorageCleanupJob,
    DocumentRetentionHold: models.DocumentRetentionHold ?? DocumentRetentionHold,
    Report: models.Report ?? Report,
    Review: models.Review ?? Review,
    AuditLog: models.AuditLog ?? AuditLog,
    storage: storageAdapter,
    maxUploadBytes: config?.storage?.maxUploadBytes,
    withDatabaseTransaction,
    notifications,
  });
  const controller = createVerificationDocumentController({ service });
  const routes = createVerificationDocumentRoutes({
    controller,
    service,
    authenticate,
    authorizeRoles,
    maxUploadBytes: config?.storage?.maxUploadBytes,
  });
  const scheduledCleanupRoutes = createScheduledDocumentCleanupRoutes({
    service,
    secret: config?.scheduler?.secret,
  });
  const adminRoutes = createAdminVerificationDocumentRoutes({
    controller,
    authenticate,
    authorizeRoles,
    AuditLog: models.AuditLog ?? AuditLog,
  });

  return { routes, adminRoutes, scheduledCleanupRoutes, service, controller, storage: storageAdapter };
}
