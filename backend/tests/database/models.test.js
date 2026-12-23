import assert from 'node:assert/strict';
import test from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import mongoose from 'mongoose';

import AuditLog from '../../src/modules/administration/infrastructure/models/AuditLog.js';
import Report from '../../src/modules/administration/infrastructure/models/Report.js';
import User from '../../src/modules/auth/infrastructure/models/User.js';
import Notification from '../../src/modules/notifications/infrastructure/models/Notification.js';
import ParentProfile from '../../src/modules/parents/infrastructure/models/ParentProfile.js';
import Review from '../../src/modules/reviews/infrastructure/models/Review.js';
import VerificationDocument from '../../src/modules/tutor-verification/infrastructure/models/VerificationDocument.js';
import TutoringRequest, {
  MAX_STATUS_HISTORY_ENTRIES,
  requestNotificationEventTypes,
} from '../../src/modules/tutoring-requests/infrastructure/models/TutoringRequest.js';
import TutorProfile, {
  MAX_AVAILABILITY_WINDOWS,
} from '../../src/modules/tutors/infrastructure/models/TutorProfile.js';
import ProfileRevision from '../../src/modules/tutors/infrastructure/models/ProfileRevision.js';

const models = [
  User,
  ParentProfile,
  TutorProfile,
  ProfileRevision,
  VerificationDocument,
  TutoringRequest,
  Review,
  Notification,
  Report,
  AuditLog,
];

function hasIndex(model, key, predicate = () => true) {
  return model.schema
    .indexes()
    .some(([fields, options]) => isDeepStrictEqual(fields, key) && predicate(options));
}

test('every model serializes its ObjectId as a string id', () => {
  for (const Model of models) {
    const objectId = new mongoose.Types.ObjectId();
    const json = new Model({ _id: objectId }).toJSON();

    assert.equal(json.id, objectId.toString(), Model.modelName);
    assert.equal(Object.hasOwn(json, '_id'), false, Model.modelName);
    assert.equal(Object.hasOwn(json, '__v'), false, Model.modelName);
  }
});

test('user serialization omits phone number and password hash', () => {
  const json = new User({
    fullName: 'Tutor Link',
    phoneNumber: '+251911111111',
    passwordHash: 'hashed-value',
    role: 'parent',
  }).toJSON();

  assert.equal(Object.hasOwn(json, 'phoneNumber'), false);
  assert.equal(Object.hasOwn(json, 'passwordHash'), false);
});

test('private document, service address, and report reporter fields stay out of JSON', () => {
  const storageKeyJson = new VerificationDocument({ storageKey: 'private/key' }).toJSON();
  const addressJson = new TutoringRequest({ serviceAddress: 'private address' }).toJSON();
  const reportJson = new Report({ reporterUserId: new mongoose.Types.ObjectId() }).toJSON();

  assert.equal(Object.hasOwn(storageKeyJson, 'storageKey'), false);
  assert.equal(Object.hasOwn(addressJson, 'serviceAddress'), false);
  assert.equal(Object.hasOwn(reportJson, 'reporterUserId'), false);
});

test('documented unique and partial indexes are declared', () => {
  assert.equal(
    hasIndex(User, { phoneNumber: 1 }, (options) => options.unique === true),
    true,
  );
  assert.equal(
    hasIndex(ParentProfile, { userId: 1 }, (options) => options.unique === true),
    true,
  );
  assert.equal(
    hasIndex(Review, { requestId: 1 }, (options) => options.unique === true),
    true,
  );
  assert.equal(
    hasIndex(TutoringRequest, { parentId: 1, tutorId: 1 }, (options) =>
      options.unique === true &&
      options.partialFilterExpression?.status === 'Pending',
    ),
    true,
  );
});

test('profile revisions preserve immutable submission snapshots and unique tutor revision numbers', async () => {
  const revision = new ProfileRevision({
    tutorId: new mongoose.Types.ObjectId(),
    revisionNumber: 1,
    revisionType: 'InitialSubmission',
    proposedProfile: { fullName: 'Tutor Name' },
    status: 'Submitted',
    revisionEvents: [{
      eventType: 'SUBMITTED',
      actorUserId: new mongoose.Types.ObjectId(),
      snapshot: { profile: { fullName: 'Tutor Name' }, documentChanges: [] },
    }],
  });
  await assert.doesNotReject(revision.validate());
  assert.equal(hasIndex(ProfileRevision, { tutorId: 1, revisionNumber: 1 }, (options) => options.unique === true), true);
  assert.ok(revision.revisionEvents[0]._id);
  assert.equal(hasIndex(AuditLog, { revisionId: 1, createdAt: 1 }), true);
});

test('tutor availability is weekly, non-overlapping, and bounded', async () => {
  const validProfile = new TutorProfile({
    userId: new mongoose.Types.ObjectId(),
    availability: [
      { dayOfWeek: 'Monday', startTime: '09:00', endTime: '12:00' },
      { dayOfWeek: 'Monday', startTime: '13:00', endTime: '15:00' },
    ],
  });
  await assert.doesNotReject(validProfile.validate());

  const overlappingProfile = new TutorProfile({
    userId: new mongoose.Types.ObjectId(),
    availability: [
      { dayOfWeek: 'Monday', startTime: '09:00', endTime: '12:00' },
      { dayOfWeek: 'Monday', startTime: '11:00', endTime: '13:00' },
    ],
  });
  await assert.rejects(overlappingProfile.validate(), mongoose.Error.ValidationError);

  const weekdays = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];
  const fullWeek = Array.from({ length: MAX_AVAILABILITY_WINDOWS }, (_, index) => ({
    dayOfWeek: weekdays[Math.floor(index / 4)],
    startTime: `${String(8 + (index % 4) * 3).padStart(2, '0')}:00`,
    endTime: `${String(9 + (index % 4) * 3).padStart(2, '0')}:00`,
  }));
  const boundedProfile = new TutorProfile({
    userId: new mongoose.Types.ObjectId(),
    availability: fullWeek,
  });
  await assert.doesNotReject(boundedProfile.validate());
  boundedProfile.availability.push({
    dayOfWeek: 'Monday',
    startTime: '22:00',
    endTime: '23:00',
  });
  await assert.rejects(boundedProfile.validate(), mongoose.Error.ValidationError);
});

test('rates require a positive amount and use ETB for the MVP', async () => {
  const profile = new TutorProfile({
    userId: new mongoose.Types.ObjectId(),
    rates: { amount: 0, pricingUnit: 'hour' },
  });

  await assert.rejects(profile.validate(), mongoose.Error.ValidationError);
  assert.equal(profile.rates.currency, 'ETB');
});

test('notification event content is finite and carries an idempotency key', async () => {
  const completeNotification = new Notification({
    userId: new mongoose.Types.ObjectId(),
    eventType: 'NewTutoringRequest',
    message: 'You have a new tutoring request.',
    deduplicationKey: 'request-created:request-1:user-1',
  });
  await assert.doesNotReject(completeNotification.validate());

  const missingKey = new Notification({
    userId: new mongoose.Types.ObjectId(),
    eventType: 'NewTutoringRequest',
    message: 'You have a new tutoring request.',
  });
  await assert.rejects(missingKey.validate(), mongoose.Error.ValidationError);

  const requestWithdrawn = new Notification({
    userId: new mongoose.Types.ObjectId(),
    eventType: 'RequestWithdrawn',
    message: 'A tutoring request was withdrawn.',
    deduplicationKey: 'request:1:withdrawn:2',
  });
  await assert.doesNotReject(requestWithdrawn.validate());
});

test('request status history is actor-aware and capped', async () => {
  const requestFields = {
    parentId: new mongoose.Types.ObjectId(),
    tutorId: new mongoose.Types.ObjectId(),
    learnerGradeLevel: 'Grade 8',
    subjects: ['Mathematics'],
    academicNeeds: 'Algebra support',
    neighborhood: 'Jimma Center',
    preferredSchedule: 'Weekends',
  };
  const withinLimit = new TutoringRequest({
    ...requestFields,
    statusHistory: Array.from({ length: MAX_STATUS_HISTORY_ENTRIES }, () => ({
      toStatus: 'Pending',
      actorType: 'SYSTEM',
    })),
  });
  await assert.doesNotReject(withinLimit.validate());

  withinLimit.statusHistory.push({ toStatus: 'Accepted', actorType: 'SYSTEM' });
  await assert.rejects(withinLimit.validate(), mongoose.Error.ValidationError);

  const missingActor = new TutoringRequest({
    ...requestFields,
    statusHistory: [{ toStatus: 'Pending', actorType: 'parent' }],
  });
  await assert.rejects(missingActor.validate(), mongoose.Error.ValidationError);
});

test('request notification events use the finite lifecycle events and keep delivery state', async () => {
  const request = new TutoringRequest({
    parentId: new mongoose.Types.ObjectId(),
    tutorId: new mongoose.Types.ObjectId(),
    learnerGradeLevel: 'Grade 8',
    subjects: ['Mathematics'],
    academicNeeds: 'Algebra support',
    neighborhood: 'Jimma Center',
    preferredSchedule: 'Weekends',
    notificationEvents: [{
      eventType: 'RequestWithdrawn',
      recipientUserId: new mongoose.Types.ObjectId(),
      deduplicationKey: 'request:1:withdrawn:2',
    }],
  });
  await assert.doesNotReject(request.validate());
  assert.ok(requestNotificationEventTypes.includes('RequestWithdrawn'));

  request.notificationEvents[0].eventType = 'UnknownEvent';
  await assert.rejects(request.validate(), mongoose.Error.ValidationError);
});

test('report fields use the selected finite status and reason enums', async () => {
  const report = new Report({
    reporterUserId: new mongoose.Types.ObjectId(),
    targetType: 'user',
    targetId: new mongoose.Types.ObjectId(),
    reasonCategory: 'safety_concern',
    handlingLevel: 2,
  });
  await assert.doesNotReject(report.validate());
  assert.equal(report.isRetentionHoldActive, true);

  report.reasonCategory = 'unknown_category';
  await assert.rejects(report.validate(), mongoose.Error.ValidationError);

  report.reasonCategory = 'safety_concern';
  report.status = 'Resolved';
  await report.validate();
  assert.equal(report.isRetentionHoldActive, false);
  assert.ok(report.retentionHoldReleasedAt instanceof Date);
});

test('audit log query mutations are rejected', async () => {
  await assert.rejects(
    AuditLog.updateOne({}, { $set: { outcome: 'changed' } }).exec(),
    /append-only/,
  );
  await assert.rejects(AuditLog.deleteMany({}).exec(), /append-only/);
});
