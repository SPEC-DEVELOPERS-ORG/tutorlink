import express from 'express';

export default function createAdminVerificationDocumentRoutes({
  controller,
  authenticate,
  authorizeRoles,
}) {
  const router = express.Router();
  router.get(
    '/:id/documents/:docId/content',
    authenticate(),
    authorizeRoles('administrator'),
    controller.streamTutorDocument,
  );
  return router;
}
