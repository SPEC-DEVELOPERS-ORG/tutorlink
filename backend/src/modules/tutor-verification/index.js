import TutorProfile from '../tutors/infrastructure/models/TutorProfile.js';
import VerificationDocument from './infrastructure/models/VerificationDocument.js';
import StorageCleanupJob from './infrastructure/models/StorageCleanupJob.js';
import createVerificationDocumentService from './application/verificationDocumentService.js';
import createVerificationDocumentController from './presentation/verificationDocumentController.js';
import createVerificationDocumentRoutes from './presentation/verificationDocumentRoutes.js';
import createSupabaseStorageAdapter from './infrastructure/storage/createSupabaseStorageAdapter.js';
import createScheduledDocumentCleanupRoutes from './presentation/scheduledDocumentCleanupRoutes.js';

export default function createTutorVerificationModule({
  authenticate,
  authorizeRoles,
  config,
  models = {},
  storage,
  withDatabaseTransaction,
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
    VerificationDocument: models.VerificationDocument ?? VerificationDocument,
    StorageCleanupJob: models.StorageCleanupJob ?? StorageCleanupJob,
    storage: storageAdapter,
    maxUploadBytes: config?.storage?.maxUploadBytes,
    withDatabaseTransaction,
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

  return { routes, scheduledCleanupRoutes, service, controller, storage: storageAdapter };
}
