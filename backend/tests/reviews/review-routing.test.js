import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { createApp } from '../../src/app.js';

test('tutor review retrieval is mounted before tutor-only profile routes', async () => {
  const tutorOnlyRoutes = express.Router();
  tutorOnlyRoutes.use((request, response) => response.status(403).json({ code: 'FORBIDDEN' }));
  const reviewRoutes = express.Router();
  reviewRoutes.get('/:id/reviews', (request, response) => response.status(200).json({ tutorId: request.params.id }));
  const app = createApp({
    isDatabaseConnected: () => true,
    readinessState: { isShuttingDown: false },
    authModule: { authRoutes: express.Router(), userAccountRoutes: express.Router() },
    parentProfileRoutes: express.Router(),
    tutorProfileRoutes: express.Router(),
    tutorModule: { tutorRoutes: tutorOnlyRoutes },
    tutorReviewRoutes: reviewRoutes,
    adminDashboardOrigin: 'https://dashboard.example.test',
  });
  const layers = app.router.stack;
  const reviewIndex = layers.findIndex((layer) => layer.handle === reviewRoutes);
  const tutorGuardIndex = layers.findIndex((layer) => layer.handle === tutorOnlyRoutes);
  assert.notEqual(reviewIndex, -1);
  assert.notEqual(tutorGuardIndex, -1);
  assert.ok(reviewIndex < tutorGuardIndex);
});
