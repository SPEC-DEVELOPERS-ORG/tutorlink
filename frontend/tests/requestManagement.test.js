import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { apiRequest, ApiError } from '../src/services/apiClient';
import {
  acceptRequest,
  cancelRequest,
  declineRequest,
  getRequestById,
  listRequests,
  withdrawRequest,
} from '../src/features/requests/services/requestsApi';
import {
  canViewPrivateContact,
  extractOtherPartyPhone,
  extractServiceAddress,
  getPermittedRequestActions,
} from '../src/features/requests/utils/requestGating';
import { RequestsListScreen } from '../src/features/requests/screens/RequestsListScreen';
import { RequestDetailScreen } from '../src/features/requests/screens/RequestDetailScreen';

jest.mock('../src/services/apiClient', () => {
  const actual = jest.requireActual('../src/services/apiClient');
  return {
    ...actual,
    apiRequest: jest.fn(),
  };
});

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'parent-1', role: 'parent' },
  }),
}));

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useFocusEffect: jest.fn(),
  };
});

const samplePendingRequest = {
  id: 'req-101',
  parentId: 'parent-1',
  tutorId: 'tutor-1',
  status: 'Pending',
  learnerGradeLevel: 'Grade 7-8',
  subjects: ['Mathematics', 'Physics'],
  academicNeeds: 'Exam preparation',
  neighborhood: 'Ginjo Guduru',
  preferredSchedule: 'Weekday Evenings',
  createdAt: '2026-12-23T10:00:00.000Z',
  tutorPhoneNumber: '+251911000000',
  serviceAddress: 'Hidden Street 123',
};

describe('R3 requestGating privacy & action rules', () => {
  test('enforces permitted B5 actions per role and status', () => {
    expect(getPermittedRequestActions('Pending', 'parent')).toEqual({
      canAccept: false,
      canDecline: false,
      canWithdraw: true,
      canCancel: false,
    });
    expect(getPermittedRequestActions('Pending', 'tutor')).toEqual({
      canAccept: true,
      canDecline: true,
      canWithdraw: false,
      canCancel: false,
    });
    expect(getPermittedRequestActions('Accepted', 'parent')).toEqual({
      canAccept: false,
      canDecline: false,
      canWithdraw: false,
      canCancel: true,
    });
    expect(getPermittedRequestActions('Completed', 'tutor')).toEqual({
      canAccept: false,
      canDecline: false,
      canWithdraw: false,
      canCancel: false,
    });
  });

  test('reveals contact details only when Accepted or Completion Pending', () => {
    expect(canViewPrivateContact('Pending', 'parent')).toBe(false);
    expect(canViewPrivateContact('Completed', 'parent')).toBe(false);
    expect(canViewPrivateContact('Cancelled', 'tutor')).toBe(false);
    expect(canViewPrivateContact('Accepted', 'parent')).toBe(true);
    expect(canViewPrivateContact('Completion Pending', 'tutor')).toBe(true);

    expect(extractOtherPartyPhone(samplePendingRequest, 'parent')).toBeNull();
    expect(extractServiceAddress(samplePendingRequest, 'parent')).toBeNull();

    const accepted = { ...samplePendingRequest, status: 'Accepted' };
    expect(extractOtherPartyPhone(accepted, 'parent')).toBe('+251911000000');
    expect(extractServiceAddress(accepted, 'parent')).toBe('Hidden Street 123');
  });
});

describe('R3 requestsApi (B5 endpoints)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('calls exact documented B5 endpoints and headers', async () => {
    apiRequest.mockResolvedValue({});

    await listRequests({ page: 1, limit: 20 });
    expect(apiRequest).toHaveBeenCalledWith('/requests', {
      method: 'GET',
      query: { page: 1, limit: 20 },
    });

    await getRequestById('req-101');
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-101', {
      method: 'GET',
      headers: { 'Cache-Control': 'no-store' },
    });

    await acceptRequest('req-101');
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-101/accept', { method: 'PATCH' });

    await declineRequest('req-101');
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-101/decline', { method: 'PATCH' });

    await withdrawRequest('req-101');
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-101/withdraw', { method: 'PATCH' });

    await cancelRequest('req-101');
    expect(apiRequest).toHaveBeenCalledWith('/requests/req-101/cancel', { method: 'PATCH' });
  });
});

describe('R3 RequestsListScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders requests without leaking contact info and navigates to detail', async () => {
    const navigation = { navigate: jest.fn() };
    apiRequest.mockResolvedValueOnce({ data: [samplePendingRequest] });

    const { getByText, queryByText } = render(
      <RequestsListScreen navigation={navigation} role="parent" />,
    );

    await waitFor(() => expect(getByText('Grade 7-8')).toBeTruthy());
    expect(getByText('Mathematics, Physics')).toBeTruthy();
    expect(queryByText('+251911000000')).toBeNull();
    expect(queryByText('Hidden Street 123')).toBeNull();

    fireEvent.press(getByText('Grade 7-8'));
    expect(navigation.navigate).toHaveBeenCalledWith('RequestDetail', { requestId: 'req-101' });
  });

  test('shows EmptyState when there are no requests', async () => {
    apiRequest.mockResolvedValueOnce({ data: [] });

    const { getByText } = render(<RequestsListScreen navigation={{ navigate: jest.fn() }} />);
    await waitFor(() => expect(getByText('No tutoring requests yet')).toBeTruthy());
  });

  test('shows ErrorState and retries on failure', async () => {
    apiRequest.mockRejectedValueOnce(
      new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'Failed' }),
    );

    const { getByText } = render(<RequestsListScreen navigation={{ navigate: jest.fn() }} />);
    await waitFor(() => expect(getByText('Unable to load requests')).toBeTruthy());

    apiRequest.mockResolvedValueOnce({ data: [samplePendingRequest] });
    fireEvent.press(getByText('Retry'));
    await waitFor(() => expect(getByText('Grade 7-8')).toBeTruthy());
  });
});

describe('R3 RequestDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('hides contact info when Pending and allows parent to withdraw via ConfirmModal', async () => {
    apiRequest.mockResolvedValueOnce(samplePendingRequest);

    const { getByText, queryByText, getAllByText } = render(
      <RequestDetailScreen route={{ params: { requestId: 'req-101' } }} role="parent" />,
    );

    await waitFor(() => expect(getByText('Request Details')).toBeTruthy());
    expect(queryByText('+251911000000')).toBeNull();
    expect(queryByText('Hidden Street 123')).toBeNull();
    expect(queryByText('Accept Request')).toBeNull();

    apiRequest.mockResolvedValueOnce({ ...samplePendingRequest, status: 'Withdrawn' });
    fireEvent.press(getByText('Withdraw Request'));
    expect(getByText('Withdraw tutoring request?')).toBeTruthy();

    const buttons = getAllByText('Withdraw Request');
    fireEvent.press(buttons[buttons.length - 1]);

    await waitFor(() => expect(getByText('Request status updated.')).toBeTruthy());
    expect(getByText('Withdrawn')).toBeTruthy();
  });

  test('shows contact info when Accepted and allows tutor to cancel', async () => {
    const accepted = {
      ...samplePendingRequest,
      status: 'Accepted',
      parentPhoneNumber: '+251922000000',
    };
    apiRequest.mockResolvedValueOnce(accepted);

    const { getByText, queryByText } = render(
      <RequestDetailScreen route={{ params: { requestId: 'req-101' } }} role="tutor" />,
    );

    await waitFor(() => expect(getByText('Accepted')).toBeTruthy());
    expect(getByText('+251922000000')).toBeTruthy();
    expect(getByText('Hidden Street 123')).toBeTruthy();
    expect(queryByText('Accept Request')).toBeNull();
    expect(getByText('Cancel Arrangement')).toBeTruthy();
  });

  test('shows error banner when transition fails with 409', async () => {
    apiRequest.mockResolvedValueOnce(samplePendingRequest);
    const { getByText, getAllByText } = render(
      <RequestDetailScreen route={{ params: { requestId: 'req-101' } }} role="tutor" />,
    );

    await waitFor(() => expect(getByText('Accept Request')).toBeTruthy());
    apiRequest.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'INVALID_STATE_TRANSITION',
        message: 'Already changed',
      }),
    );

    fireEvent.press(getByText('Accept Request'));
    const buttons = getAllByText('Accept Request');
    fireEvent.press(buttons[buttons.length - 1]);

    await waitFor(() =>
      expect(getByText('This action is not allowed in the current status.')).toBeTruthy(),
    );
  });
});
