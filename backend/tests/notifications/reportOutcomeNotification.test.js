import assert from 'node:assert/strict';
import test from 'node:test';

import createNotificationModule from '../../src/modules/notifications/index.js';
import Notification from '../../src/modules/notifications/infrastructure/models/Notification.js';

test('a report outcome is saved once with the caller transaction session', async (t) => {
  const session = { id: 'report-decision' };
  const userId = '507f1f77bcf86cd799439011';
  const reportId = '507f1f77bcf86cd799439099';
  // Keep Mongoose validation and create() option handling in the test.
  const insertOne = t.mock.method(Notification.collection, 'insertOne', async (document) => ({
    acknowledged: true,
    insertedId: document._id,
  }));
  const { requestNotifications } = createNotificationModule();

  const notification = await requestNotifications.create({
    userId,
    eventType: 'ReportOutcome',
    message: 'Your safety report was resolved.',
    relatedResourceType: 'report',
    relatedResourceId: reportId,
    deduplicationKey: `report:${reportId}:outcome:Resolved`,
  }, { session });

  assert.equal(insertOne.mock.callCount(), 1);
  const [document, options] = insertOne.mock.calls[0].arguments;
  assert.equal(options.session.id, session.id);
  assert.equal(String(document.userId), userId);
  assert.equal(document.eventType, 'ReportOutcome');
  assert.equal(document.relatedResourceType, 'report');
  assert.equal(String(document.relatedResourceId), reportId);
  assert.equal(document.isRead, false);
  assert.equal(String(notification._id), String(document._id));
});
