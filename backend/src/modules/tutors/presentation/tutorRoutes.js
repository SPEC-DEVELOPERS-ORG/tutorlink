import { Router } from 'express';

export default function createTutorRoutes({ controller, authenticate, authorizeRoles }) {
  const tutor = Router();
  const admin = Router();
  tutor.use(authenticate());
  tutor.use(authorizeRoles('tutor'));
  tutor.get('/me', controller.getMine);
  tutor.post('/me', controller.create);
  tutor.patch('/me', controller.update);
  tutor.post('/me/submit', controller.submit);
  tutor.get('/me/review-status', controller.reviewStatus);
  admin.use(authenticate());
  admin.use(authorizeRoles('administrator'));
  admin.get('/pending', controller.pending);
  admin.patch('/:id/approval', controller.decide);
  admin.patch('/:id/revision', controller.decideRevision);
  return { tutorRoutes: tutor, adminTutorRoutes: admin };
}
