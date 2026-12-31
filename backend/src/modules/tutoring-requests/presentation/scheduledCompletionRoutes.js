import express from 'express';
import { timingSafeEqual } from 'node:crypto';

export default function createScheduledCompletionRoutes({ service, secret }) {
  const router = express.Router();
  router.post('/request-completion', async (request, response, next) => {
    const supplied = request.get('authorization') ?? '';
    const expected = `Bearer ${secret ?? ''}`;
    const actualBuffer = Buffer.from(supplied);
    const expectedBuffer = Buffer.from(expected);
    if (!secret || actualBuffer.length !== expectedBuffer.length || !timingSafeEqual(actualBuffer, expectedBuffer)) {
      return response.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Scheduler authorization required.' });
    }
    try {
      const result = await service.runAutomaticCompletionBatch();
      return response.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  });
  return router;
}
