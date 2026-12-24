import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import test from 'node:test';

import Report from '../../src/modules/administration/infrastructure/models/Report.js';

function reportValues(overrides = {}) {
  return {
    reporterUserId: new mongoose.Types.ObjectId(),
    targetType: 'user',
    targetId: new mongoose.Types.ObjectId(),
    reasonCategory: 'other',
    ...overrides,
  };
}

test('Report defaults immediateChildSafetyRisk to false and derives handling level', async () => {
  const report = new Report(reportValues({ reasonCategory: 'harassment', handlingLevel: 1 }));

  assert.equal(report.immediateChildSafetyRisk, false);
  await assert.doesNotReject(report.validate());
  assert.equal(report.handlingLevel, 2);
  assert.equal(report.isRetentionHoldActive, true);
});

test('Report persists the immediate-risk override and activates retention hold', async () => {
  const report = new Report(reportValues({
    reasonCategory: 'spam',
    immediateChildSafetyRisk: true,
    handlingLevel: 1,
  }));

  await report.validate();
  assert.equal(report.handlingLevel, 3);
  assert.equal(report.isRetentionHoldActive, true);
});

test('Report keeps level 1 reports unheld and releases a hold on closure', async () => {
  const standard = new Report(reportValues({ reasonCategory: 'other' }));
  await standard.validate();
  assert.equal(standard.handlingLevel, 1);
  assert.equal(standard.isRetentionHoldActive, false);

  const safety = new Report(reportValues({ reasonCategory: 'safety_concern' }));
  await safety.validate();
  safety.status = 'Resolved';
  await safety.validate();
  assert.equal(safety.isRetentionHoldActive, false);
  assert.ok(safety.retentionHoldReleasedAt instanceof Date);
});

test('Report rejects an invalid reason category through schema validation', async () => {
  const report = new Report(reportValues({ reasonCategory: 'unknown' }));
  await assert.rejects(report.validate(), mongoose.Error.ValidationError);
});

test('Report defaults preservation state to NotRequired and persists recovery details', async () => {
  const report = new Report(reportValues());
  await report.validate();
  assert.equal(report.documentPreservationStatus, 'NotRequired');

  report.documentPreservationStatus = 'PartialFailure';
  report.documentPreservationFailure = {
    reason: 'RETENTION_DELETION_IN_PROGRESS',
    occurredAt: new Date('2026-12-01T00:00:00.000Z'),
    followUpRequired: true,
    fencedDocumentIds: [new mongoose.Types.ObjectId()],
    crossedDeletionBoundaryDocuments: [{
      documentId: new mongoose.Types.ObjectId(),
      storageState: 'CleanupPending',
      cleanupJobStatus: 'NeedsReview',
      cleanupOutcome: 'RequiresReconciliation',
    }],
  };

  await report.validate();
  assert.equal(report.documentPreservationStatus, 'PartialFailure');
  assert.equal(report.documentPreservationFailure.followUpRequired, true);
  assert.equal(report.documentPreservationFailure.crossedDeletionBoundaryDocuments[0].cleanupJobStatus, 'NeedsReview');
  assert.equal(JSON.stringify(report).includes('storageKey'), false);
});

test('Report rejects invalid preservation status or recovery outcome', async () => {
  const report = new Report(reportValues({
    documentPreservationStatus: 'Maybe',
    documentPreservationFailure: {
      reason: 'UNKNOWN',
      occurredAt: new Date(),
      followUpRequired: true,
      fencedDocumentIds: [],
      crossedDeletionBoundaryDocuments: [],
    },
  }));

  await assert.rejects(report.validate(), mongoose.Error.ValidationError);
});
