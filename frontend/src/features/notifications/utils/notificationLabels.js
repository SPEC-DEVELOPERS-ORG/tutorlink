/**
 * Labels for the exact notificationEventTypes enum verified in:
 * backend/src/modules/notifications/infrastructure/models/Notification.js
 */
export const NOTIFICATION_EVENT_LABELS = {
  NewTutoringRequest: 'New tutoring request',
  RequestAccepted: 'Request accepted',
  RequestDeclined: 'Request declined',
  RequestWithdrawn: 'Request withdrawn',
  ArrangementCancelled: 'Arrangement cancelled',
  PendingRequestCancelledForTutorSuspension: 'Request cancelled (tutor suspended)',
  SuspensionReviewOutcome: 'Suspension review update',
  CompletionConfirmationRequested: 'Completion confirmation requested',
  CompletionRejected: 'Completion not confirmed',
  CompletionConfirmedAutomatically: 'Arrangement completed automatically',
  ReviewAvailable: 'Leave a review',
  TutorProfileApproved: 'Tutor profile approved',
  TutorProfileRejected: 'Tutor profile rejected',
  TutorProfileChangesRequested: 'Profile changes requested',
  CredentialVerificationResult: 'Credential review update',
  WarningIssued: 'Account warning issued',
  AccountSuspended: 'Account suspended',
};

export function getNotificationEventLabel(eventType) {
  if (!eventType || typeof eventType !== 'string') {
    return 'Notification';
  }
  return NOTIFICATION_EVENT_LABELS[eventType] || eventType;
}
