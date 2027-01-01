import { Router } from 'express';
import { timingSafeEqual } from 'node:crypto';

export default function createScheduledServiceAddressCleanupRoutes({ service, secret }) {
  const router = Router();
  router.post('/service-address-cleanup', async (request, response, next) => {
    const supplied = Buffer.from(request.get('authorization') ?? '');
    const expected = Buffer.from(`Bearer ${secret ?? ''}`);
    if (!secret || supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return response.status(401).json({ success: false, code: 'UNAUTHORIZED', message: 'Scheduler authorization required.' });
    }
    try {
      const result = await service.runBatch();
      return response.status(200).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  });
  return router;
}
