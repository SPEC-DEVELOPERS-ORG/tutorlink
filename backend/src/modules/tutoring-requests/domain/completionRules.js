export const COMPLETION_CONFIRMATION_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function canStartCompletion(status) {
  return status === 'Accepted';
}

export function canDecideCompletion({ status, completionPendingBy, userId }) {
  return status === 'Completion Pending' && completionPendingBy != null &&
    String(completionPendingBy) !== String(userId);
}

export function isAutomaticCompletionDue({
  status,
  completionPendingAt,
  now = new Date(),
}) {
  if (status !== 'Completion Pending' || !completionPendingAt) return false;
  const startedAt = new Date(completionPendingAt).getTime();
  const currentTime = new Date(now).getTime();
  if (!Number.isFinite(startedAt) || !Number.isFinite(currentTime)) return false;
  return currentTime - startedAt >= COMPLETION_CONFIRMATION_WINDOW_MS;
}
