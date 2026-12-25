import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPLETION_CONFIRMATION_WINDOW_MS,
  canDecideCompletion,
  canStartCompletion,
  isAutomaticCompletionDue,
} from '../../src/modules/tutoring-requests/domain/completionRules.js';

test('only Accepted arrangements can start completion confirmation', () => {
  assert.equal(canStartCompletion('Accepted'), true);
  for (const status of ['Pending', 'Completion Pending', 'Cancelled', 'Completed']) {
    assert.equal(canStartCompletion(status), false);
  }
});

test('only the other party may confirm or reject a pending completion', () => {
  assert.equal(canDecideCompletion({
    status: 'Completion Pending',
    completionPendingBy: 'parent-1',
    userId: 'tutor-1',
  }), true);
  assert.equal(canDecideCompletion({
    status: 'Completion Pending',
    completionPendingBy: 'parent-1',
    userId: 'parent-1',
  }), false);
  assert.equal(canDecideCompletion({
    status: 'Accepted',
    completionPendingBy: 'parent-1',
    userId: 'tutor-1',
  }), false);
  assert.equal(canDecideCompletion({
    status: 'Completion Pending',
    completionPendingBy: undefined,
    userId: 'tutor-1',
  }), false);
});

test('automatic completion becomes eligible after seven full days, not before', () => {
  const startedAt = new Date('2026-12-16T10:00:00.000Z');
  const now = new Date(startedAt.getTime() + COMPLETION_CONFIRMATION_WINDOW_MS);
  const input = { status: 'Completion Pending', completionPendingAt: startedAt, now };

  assert.equal(isAutomaticCompletionDue({ ...input, now: new Date(now.getTime() - 1) }), false);
  assert.equal(isAutomaticCompletionDue(input), true);
  assert.equal(isAutomaticCompletionDue({ ...input, status: 'Accepted' }), false);
  assert.equal(isAutomaticCompletionDue({ ...input, completionPendingAt: undefined }), false);
});
