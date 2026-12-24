import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import AuditLog from '../../src/modules/administration/infrastructure/models/AuditLog.js';

test('system cleanup audit records validate without a user actor', async () => {
  const tutorId = new mongoose.Types.ObjectId();
  const documentId = new mongoose.Types.ObjectId();
  const entry = new AuditLog({
    actorType: 'System',
    action: 'VerificationDocument.Deleted',
    targetType: 'VerificationDocument',
    targetId: documentId,
    tutorId,
    reason: 'Retention',
    outcome: 'Success',
    correlationId: 'cleanup-test',
  });

  await assert.doesNotReject(entry.validate());
  assert.equal(entry.actorUserId, undefined);
});

test('user audit records still require an actor user ID', async () => {
  const entry = new AuditLog({
    action: 'TutorProfileRevision.APPROVED',
    targetType: 'TutorProfile',
    targetId: new mongoose.Types.ObjectId(),
    outcome: 'Success',
    correlationId: 'user-audit-test',
  });

  await assert.rejects(entry.validate(), (error) => error.errors.actorUserId?.kind === 'required');
});
