import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';

import createRequestNotificationService from '../../src/modules/notifications/application/requestNotificationService.js';
import Notification from '../../src/modules/notifications/infrastructure/models/Notification.js';

const userId = new mongoose.Types.ObjectId();
const reportId = new mongoose.Types.ObjectId();
const outcome = {
  userId,
  eventType: 'ReportOutcome',
  message: 'Your safety report was resolved.',
  relatedResourceType: 'report',
  relatedResourceId: reportId,
  deduplicationKey: `report:${reportId}:outcome:Resolved`,
};

test('report outcome notifications link to the report and keep the deduplication key private', async () => {
  const notification = new Notification(outcome);

  await notification.validate();
  assert.equal(notification.eventType, 'ReportOutcome');
  assert.equal(notification.relatedResourceType, 'report');
  assert.equal(String(notification.relatedResourceId), String(reportId));
  assert.equal(Object.hasOwn(notification.toJSON(), 'deduplicationKey'), false);
});

test('the report outcome insert uses the caller transaction session', async (context) => {
  const client = new mongoose.mongo.MongoClient('mongodb://127.0.0.1:27017');
  const session = client.startSession();
  context.after(() => client.close());

  // Keep Mongoose validation and save behavior in the test; intercept only the database call.
  const insert = context.mock.method(Notification.collection, 'insertOne', async (document) => ({
    acknowledged: true,
    insertedId: document._id,
  }));
  const service = createRequestNotificationService({ Notification });

  await service.create(outcome, { session });

  assert.equal(insert.mock.callCount(), 1);
  const [document, options] = insert.mock.calls[0].arguments;
  assert.equal(document.eventType, 'ReportOutcome');
  assert.equal(options?.session, session);
});
