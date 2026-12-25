import { randomUUID } from 'node:crypto';
import express from 'express';

export default function createAdminVerificationDocumentRoutes({
  controller,
  authenticate,
  authorizeRoles,
  AuditLog,
}) {
  const router = express.Router();
  const requireAdministrator = authorizeRoles('administrator');

  async function auditAdministratorDenial(request, response, next) {
    if (request.auth?.userId && request.auth.role !== 'administrator' &&
      /^[a-f\d]{24}$/i.test(request.params.id) && AuditLog) {
      try {
        await AuditLog.create({
          actorUserId: request.auth.userId,
          action: 'DOCUMENT_CONTENT_READ:RoleDenied',
          targetType: 'TutorProfile',
          targetId: request.params.id,
          outcome: 'Denied',
          correlationId: randomUUID(),
        });
      } catch (error) {
        return next(error);
      }
    }
    return requireAdministrator(request, response, next);
  }

  router.get(
    '/:id/documents/:docId/content',
    authenticate(),
    auditAdministratorDenial,
    controller.streamTutorDocument,
  );
  router.patch(
    '/:id/documents/:docId/verification',
    authenticate(),
    requireAdministrator,
    controller.decideTutorDocument,
  );
  return router;
}
