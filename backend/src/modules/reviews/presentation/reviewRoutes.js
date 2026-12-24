import { Router } from 'express';

export default function createReviewRoutes({ controller, authenticate, authorizeRoles }) {
  const submit = Router();
  submit.use(authenticate());
  submit.post('/', authorizeRoles('parent'), controller.submit);

  const tutor = Router({ mergeParams: true });
  tutor.use(authenticate());
  tutor.get('/:id/reviews', authorizeRoles('parent', 'tutor', 'administrator'), controller.listForTutor);
  return { submit, tutor };
}
