import TutorProfile from './infrastructure/models/TutorProfile.js';
import User from '../auth/infrastructure/models/User.js';
import AuditLog from '../administration/infrastructure/models/AuditLog.js';
import { withDatabaseTransaction } from '../../config/database.js';
import ProfileRevision from './infrastructure/models/ProfileRevision.js';
import { assertTutorDocumentReviewService } from './application/ports/TutorDocumentReviewService.js';
import MongoTutorProfileRepository from './infrastructure/repositories/MongoTutorProfileRepository.js';
import createTutorProfileService from './application/createTutorProfileService.js';
import createTutorRevisionController from './presentation/tutorRevisionController.js';
import createTutorRoutes from './presentation/tutorRoutes.js';
import createTutorProfileApiService from './application/tutorProfileService.js';
import createTutorProfileApiController from './presentation/tutorProfileController.js';
import createTutorProfileApiRoutes from './presentation/tutorProfileRoutes.js';
import createTutorSearchService from './application/tutorSearchService.js';

export default function createTutorModule({ authenticate, authorizeRoles, documentService, notifications, transactionRunner = withDatabaseTransaction, models = {} }) {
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
    notifications,
    withTransaction: transactionRunner,
  });
  const controller = createTutorRevisionController({ service });
  const revisionRoutes = createTutorRoutes({ controller, authenticate, authorizeRoles });
  const profileApiService = createTutorProfileApiService({ TutorProfile: TutorProfileModel });
  const tutorSearchService = createTutorSearchService({ TutorProfile: TutorProfileModel, User: UserModel });
  async function updateRatingSummary(tutorId, { ratingAvg, ratingCount, session } = {}) {
    const update = {
      ratingAvg,
      ratingCount,
      'publishedProfile.ratingAvg': ratingAvg,
      'publishedProfile.ratingCount': ratingCount,
    };
    await TutorProfileModel.updateOne(
      { userId: tutorId },
      { $set: update },
      session ? { session } : {},
    ).exec();
    return { ratingAvg, ratingCount };
  }
  async function getRequestEligibility(userId) {
    const [profile, user] = await Promise.all([
      TutorProfileModel.findOne({ userId, approvalStatus: 'Approved' }).select('_id').lean().exec(),
      UserModel.findOne({ _id: userId, role: 'tutor', status: 'active' }).select('_id').lean().exec(),
    ]);
    return profile && user ? { userId: String(user._id) } : null;
  }
  async function countApprovedTutors() {
    return TutorProfileModel.countDocuments({ approvalStatus: 'Approved' }).exec();
  }
  const profileApiController = createTutorProfileApiController({ tutorProfileService: profileApiService, tutorSearchService });
  const profileApiRoutes = createTutorProfileApiRoutes({ controller: profileApiController, authenticate, authorizeRoles });
  return {
    ...revisionRoutes,
    routes: profileApiRoutes,
    service,
    controller,
    profileApiService,
    tutorSearchService,
    getRequestEligibility,
    countApprovedTutors,
    updateRatingSummary,
    profileApiController,
  };
}
