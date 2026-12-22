import express from 'express';
import { timingSafeEqual } from 'node:crypto';

export default function createScheduledDocumentCleanupRoutes({ service, secret }) {
  const router = express.Router();
  router.post('/document-cleanup', async (request, response, next) => {
    const supplied = request.get('authorization') ?? '';
    const expected = `Bearer ${secret ?? ''}`;
    const a = Buffer.from(supplied);
    const b = Buffer.from(expected);
    if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) {
      return response.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Scheduler authorization required.' });
    }
    try {
      const result = await service.runCleanupBatch();
      return response.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  });
  return router;
}
