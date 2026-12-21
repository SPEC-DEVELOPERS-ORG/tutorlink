import TutorProfile from './infrastructure/models/TutorProfile.js';
import User from '../auth/infrastructure/models/User.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';
import { withDatabaseTransaction } from '../../config/database.js';
import ProfileRevision from './infrastructure/models/ProfileRevision.js';
import { assertTutorDocumentReviewService } from './application/ports/TutorDocumentReviewService.js';
import MongoTutorProfileRepository from './infrastructure/repositories/MongoTutorProfileRepository.js';
import createTutorProfileService from './application/createTutorProfileService.js';
import createTutorProfileController from './presentation/TutorProfileController.js';
import createTutorRoutes from './presentation/tutorRoutes.js';

export default function createTutorModule({ authenticate, authorizeRoles, documentService, transactionRunner = withDatabaseTransaction, models = {} }) {
  assertTutorDocumentReviewService(documentService);
  const TutorProfileModel = models.TutorProfile ?? TutorProfile;
  const UserModel = models.User ?? User;
  const AuditLogModel = models.AuditLog ?? AuditLog;
  const ProfileRevisionModel = models.ProfileRevision ?? ProfileRevision;
  const profiles = new MongoTutorProfileRepository({ TutorProfile: TutorProfileModel, ProfileRevision: ProfileRevisionModel });
  const service = createTutorProfileService({
    profiles,
    users: {
      findById: (id, { session } = {}) => UserModel.findById(id).select('role fullName').session(session ?? null),
      save: (user, { session } = {}) => user.save({ session }),
    },
    auditLog: AuditLogModel,
    documents: documentService,
    withTransaction: transactionRunner,
  });
  const controller = createTutorProfileController({ service });
  return { ...createTutorRoutes({ controller, authenticate, authorizeRoles }) };
}
