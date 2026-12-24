import { apiRequest } from '../src/services/apiClient';
import { listTutorReviews, submitReview } from '../src/features/reviews/services/reviewsApi';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../src/features/notifications/services/notificationsApi';
import {
  NOTIFICATION_EVENT_LABELS,
  getNotificationEventLabel,
} from '../src/features/notifications/utils/notificationLabels';

jest.mock('../src/services/apiClient', () => {
  const actual = jest.requireActual('../src/services/apiClient');
  return {
    ...actual,
    apiRequest: jest.fn(),
  };
});

describe('R4 notificationLabels (verified backend enum)', () => {
  const verifiedBackendEvents = [
    'NewTutoringRequest',
    'RequestAccepted',
    'RequestDeclined',
    'RequestWithdrawn',
    'ArrangementCancelled',
    'PendingRequestCancelledForTutorSuspension',
    'SuspensionReviewOutcome',
    'CompletionConfirmationRequested',
    'CompletionRejected',
    'CompletionConfirmedAutomatically',
    'ReviewAvailable',
    'TutorProfileApproved',
    'TutorProfileRejected',
    'TutorProfileChangesRequested',
    'CredentialVerificationResult',
    'WarningIssued',
    'AccountSuspended',
  ];

  test('maps every verified Notification.js eventType to a readable label', () => {
    for (const eventType of verifiedBackendEvents) {
      expect(NOTIFICATION_EVENT_LABELS[eventType]).toBeTruthy();
      expect(getNotificationEventLabel(eventType)).toBe(NOTIFICATION_EVENT_LABELS[eventType]);
    }
  });

  test('falls back safely for unknown or missing event types', () => {
    expect(getNotificationEventLabel('CustomEvent')).toBe('CustomEvent');
    expect(getNotificationEventLabel(null)).toBe('Notification');
  });
});

describe('R4 reviewsApi (current contract preserved pending B7 merge)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('submitReview preserves existing POST path and trims optional comment', async () => {
    apiRequest.mockResolvedValueOnce({ id: 'rev-1' });
    await submitReview({ requestId: 'req-123', rating: 5, comment: '  Great tutor  ' });
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-123/review', {
      method: 'POST',
      body: { rating: 5, comment: 'Great tutor' },
    });

    apiRequest.mockResolvedValueOnce({ id: 'rev-2' });
    await submitReview({ requestId: 'req-456', rating: 4, comment: '   ' });
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-456/review', {
      method: 'POST',
      body: { rating: 4 },
    });
  });

  test('listTutorReviews calls GET /tutors/:tutorId/reviews', async () => {
    apiRequest.mockResolvedValueOnce([]);
    await listTutorReviews('tutor-99', { page: 1 });
    expect(apiRequest).toHaveBeenCalledWith('/tutors/tutor-99/reviews', {
      method: 'GET',
      query: { page: 1 },
    });
  });
});

describe('R4 notificationsApi (current contract preserved pending A7 merge)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('calls expected notification list and read-state endpoints', async () => {
    apiRequest.mockResolvedValue({});

    await listNotifications({ page: 1 });
    expect(apiRequest).toHaveBeenCalledWith('/notifications', {
      method: 'GET',
      query: { page: 1 },
    });

    await markNotificationRead('ntf-1');
    expect(apiRequest).toHaveBeenCalledWith('/notifications/ntf-1/read', {
      method: 'PATCH',
    });

    await markAllNotificationsRead();
    expect(apiRequest).toHaveBeenCalledWith('/notifications/read-all', {
      method: 'PATCH',
    });
  });
});
