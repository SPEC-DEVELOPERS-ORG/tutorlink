import assert from 'node:assert/strict';
import test from 'node:test';
import createReviewService from '../../src/modules/reviews/application/reviewService.js';

const parentId = '65a000000000000000000001';
const tutorId = '65a000000000000000000002';
const requestId = '65a000000000000000000003';
const reviewId = '65a000000000000000000004';

function setup({ request = { _id: requestId, parentId, tutorId, status: 'Completed' }, duplicate = false, initialModerationStatus = 'Visible', ratingSummary = [{ ratingAvg: 5, ratingCount: 1 }] } = {}) {
  const saved = [];
  const queries = [];
  const aggregations = [];
  const aggregationSessions = [];
  const sessions = [];
  const paginationCalls = {};
  const reviewRows = [
    { _id: '65a000000000000000000004', tutorId, rating: 4, comment: 'Good', moderationStatus: 'Visible' },
    { _id: '65a000000000000000000005', tutorId, rating: 1, comment: 'Hidden', moderationStatus: 'Hidden' },
  ];
  const query = (value) => ({
    session(session) { sessions.push(session); return this; },
    select() { return this; },
    sort() { return this; },
    skip(value) { paginationCalls.skip = value; return this; },
    limit(value) { paginationCalls.limit = value; return this; },
    lean() { return this; },
    exec: async () => value,
  });
  const moderationReview = {
    _id: reviewId,
    tutorId,
    rating: 4,
    moderationStatus: initialModerationStatus,
    async save(options) { moderationReview.saveOptions = options; },
  };
  class Review {
    constructor(data) { Object.assign(this, data, { _id: '65a000000000000000000006' }); }
    async save() {
      if (duplicate) throw Object.assign(new Error('duplicate'), { code: 11000 });
      saved.push(this);
    }
    toJSON() { return { ...this }; }
    static aggregate(pipeline) {
      aggregations.push(pipeline);
      const aggregate = {
        session(session) { aggregationSessions.push(session); return this; },
        exec: async () => ratingSummary,
      };
      return aggregate;
    }
    static find(filter) {
      queries.push(filter);
      return query(reviewRows.filter((row) => row.tutorId === filter.tutorId && row.moderationStatus === filter.moderationStatus));
    }
    static countDocuments(filter) {
      queries.push(filter);
      return query(reviewRows.filter((row) => row.tutorId === filter.tutorId && row.moderationStatus === filter.moderationStatus).length);
    }
    static findById(id) {
      return query(id === reviewId ? moderationReview : null);
    }
  }
  let summaryUpdate;
  const service = createReviewService({
    Review,
    TutoringRequest: { findById: () => query(request) },
    TutorProfile: { findOne: () => query(request ? { _id: 'profile' } : null) },
    User: { findOne: () => query(request ? { _id: tutorId } : null) },
    updateTutorRatingSummary: async (id, options) => { summaryUpdate = { id: String(id), ...options }; },
    withTransaction: async (work) => work({ id: 'session' }),
  });
  return {
    service,
    saved,
    queries,
    aggregations,
    aggregationSessions,
    sessions,
    paginationCalls,
    moderationReview,
    getSummaryUpdate: () => summaryUpdate,
  };
}

test('a parent submits one review for a completed request and refreshes the tutor summary', async () => {
  const context = setup();
  const review = await context.service.submitReview(parentId, {
    requestId,
    rating: 5,
    comment: '  Helpful tutor  ',
  });

  assert.equal(context.saved.length, 1);
  assert.equal(review.id, '65a000000000000000000006');
  assert.equal(review.comment, 'Helpful tutor');
  assert.equal(review.tutorId, tutorId);
  assert.deepEqual(context.getSummaryUpdate(), {
    id: tutorId,
    ratingAvg: 5,
    ratingCount: 1,
    session: { id: 'session' },
  });
});

test('submission rejects a non-parent and every non-completed request state', async (t) => {
  for (const [name, request, actor] of [
    ['non-parent', { _id: requestId, parentId, tutorId, status: 'Completed' }, tutorId],
    ['pending', { _id: requestId, parentId, tutorId, status: 'Pending' }, parentId],
    ['accepted', { _id: requestId, parentId, tutorId, status: 'Accepted' }, parentId],
    ['completion pending', { _id: requestId, parentId, tutorId, status: 'Completion Pending' }, parentId],
    ['cancelled', { _id: requestId, parentId, tutorId, status: 'Cancelled' }, parentId],
  ]) {
    await t.test(name, async () => {
      const { service, saved } = setup({ request });
      await assert.rejects(service.submitReview(actor, { requestId, rating: 3 }), { code: 'REVIEW_NOT_ELIGIBLE' });
      assert.equal(saved.length, 0);
    });
  }
});

test('invalid ratings and unsupported fields are rejected', async () => {
  const { service } = setup();
  await assert.rejects(service.submitReview(parentId, { requestId, rating: 0 }), { code: 'VALIDATION_FAILED' });
  await assert.rejects(service.submitReview(parentId, { requestId, rating: 3.5 }), { code: 'VALIDATION_FAILED' });
  await assert.rejects(service.submitReview(parentId, { requestId, rating: 4, tutorId }), { code: 'VALIDATION_FAILED' });
});

test('a unique-index conflict is reported as a duplicate review', async () => {
  const { service } = setup({ duplicate: true });
  await assert.rejects(service.submitReview(parentId, { requestId, rating: 5 }), { code: 'REVIEW_ALREADY_EXISTS' });
});

test('retrieval returns visible reviews only for an approved active tutor', async () => {
  const context = setup();
  const result = await context.service.listTutorReviews(tutorId, { page: '2', limit: '10' });
  assert.equal(result.data.length, 1);
  assert.equal(result.data[0].id, '65a000000000000000000004');
  assert.deepEqual(context.queries[0], { tutorId, moderationStatus: 'Visible' });
  assert.deepEqual(result.pagination, { page: 2, limit: 10, totalItems: 1, totalPages: 1 });
  assert.deepEqual(context.paginationCalls, { skip: 10, limit: 10 });
});

test('review retrieval rejects unsupported and out-of-range pagination', async () => {
  const { service } = setup();
  await assert.rejects(service.listTutorReviews(tutorId, { limit: '51' }), { code: 'VALIDATION_FAILED' });
  await assert.rejects(service.listTutorReviews(tutorId, { page: '0' }), { code: 'VALIDATION_FAILED' });
  await assert.rejects(service.listTutorReviews(tutorId, { cursor: 'x' }), { code: 'VALIDATION_FAILED' });
});

test('moderation records the administrator decision and refreshes visible tutor ratings in the supplied session', async () => {
  const context = setup();
  const session = { id: 'moderation-transaction' };
  const result = await context.service.moderateReview({
    reviewId,
    actorUserId: parentId,
    status: 'Hidden',
    reason: 'The review contains inappropriate personal information.',
    session,
  });

  assert.equal(context.moderationReview.moderationStatus, 'Hidden');
  assert.equal(context.moderationReview.moderatedBy, parentId);
  assert.equal(context.moderationReview.moderationReason, 'The review contains inappropriate personal information.');
  assert.equal(context.moderationReview.saveOptions.session, session);
  assert.equal(context.sessions.at(-1), session);
  assert.equal(context.aggregationSessions.at(-1), session);
  assert.deepEqual(context.aggregations.at(-1)[0], {
    $match: { tutorId, moderationStatus: 'Visible' },
  });
  assert.deepEqual(context.getSummaryUpdate(), {
    id: tutorId,
    ratingAvg: 5,
    ratingCount: 1,
    session,
  });
  assert.equal(result.moderationStatus, 'Hidden');
  assert.equal(result.moderatedBy, parentId);
  assert.equal(Object.hasOwn(result, 'comment'), false);
});

test('review moderation requires valid IDs, status, reason, and transaction session', async () => {
  const { service } = setup();
  await assert.rejects(service.moderateReview({
    reviewId: 'invalid',
    actorUserId: parentId,
    status: 'Hidden',
    reason: 'Reason.',
    session: { id: 'session' },
  }), { code: 'VALIDATION_FAILED' });
  await assert.rejects(service.moderateReview({
    reviewId,
    actorUserId: parentId,
    status: 'Unknown',
    reason: 'Reason.',
    session: { id: 'session' },
  }), { code: 'VALIDATION_FAILED' });
  await assert.rejects(service.moderateReview({
    reviewId,
    actorUserId: parentId,
    status: 'Hidden',
    reason: 'Reason.',
  }), TypeError);
});

test('hiding the last visible review clears the tutor rating summary', async () => {
  const { service, getSummaryUpdate } = setup({ ratingSummary: [] });
  const session = { id: 'moderation-transaction' };

  await service.moderateReview({
    reviewId, actorUserId: parentId, status: 'Hidden', reason: 'Removed from public view.', session,
  });

  assert.deepEqual(getSummaryUpdate(), { id: tutorId, ratingAvg: 0, ratingCount: 0, session });
});

test('restoring a hidden review refreshes the public rating summary', async () => {
  const { service, moderationReview, getSummaryUpdate } = setup({
    initialModerationStatus: 'Hidden',
    ratingSummary: [{ ratingAvg: 4, ratingCount: 1 }],
  });
  const session = { id: 'moderation-transaction' };

  const result = await service.moderateReview({
    reviewId, actorUserId: parentId, status: 'Visible', reason: '  Restored after review.  ', session,
  });

  assert.equal(moderationReview.moderationStatus, 'Visible');
  assert.equal(moderationReview.saveOptions.session, session);
  assert.equal(result.moderationReason, 'Restored after review.');
  assert.deepEqual(getSummaryUpdate(), { id: tutorId, ratingAvg: 4, ratingCount: 1, session });
});

test('a missing review cannot change the tutor rating summary', async () => {
  const { service, aggregations, getSummaryUpdate } = setup();

  await assert.rejects(service.moderateReview({
    reviewId: requestId,
    actorUserId: parentId,
    status: 'Hidden',
    reason: 'Review flagged.',
    session: { id: 'moderation-transaction' },
  }), { code: 'RESOURCE_NOT_FOUND', statusCode: 404 });

  assert.deepEqual(aggregations, []);
  assert.equal(getSummaryUpdate(), undefined);
});
