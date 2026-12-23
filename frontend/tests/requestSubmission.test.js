import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';
import { apiRequest, ApiError } from '../src/services/apiClient';
import { submitTutoringRequest } from '../src/features/request-form/services/requestFormApi';
import { useRequestSubmission } from '../src/features/request-form/hooks/useRequestSubmission';
import { RequestSubmissionScreen } from '../src/features/request-form/screens/RequestSubmissionScreen';
import { getReferenceOptions } from '../src/services/referenceApi';

jest.mock('../src/services/apiClient', () => {
  const actual = jest.requireActual('../src/services/apiClient');
  return {
    ...actual,
    apiRequest: jest.fn(),
  };
});

jest.mock('../src/services/referenceApi', () => ({
  getReferenceOptions: jest.fn(),
}));

const referenceOptions = {
  gradeLevels: ['Grade 7-8', 'Grade 9-10'],
  subjects: ['Mathematics', 'Physics', 'English'],
  neighborhoods: ['Ginjo Guduru', 'Merkato'],
  languages: ['English', 'Amharic'],
  schedules: ['Weekday Evenings', 'Weekends'],
};

const validPayload = {
  tutorId: '65f000000000000000000001',
  learnerGradeLevel: 'Grade 7-8',
  subjects: ['Mathematics', 'Physics'],
  academicNeeds: 'Midterm exam preparation',
  neighborhood: 'Ginjo Guduru',
  preferredSchedule: 'Weekday Evenings',
};

describe('R2 requestFormApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('submits POST /requests with sanitized B5 payload and omits serviceAddress/empty optionals', async () => {
    apiRequest.mockResolvedValueOnce({ id: 'req-1', status: 'Pending', ...validPayload });

    const res = await submitTutoringRequest({
      ...validPayload,
      subjects: ['Mathematics', ' Mathematics ', 'Physics'],
      languagePreference: '  ',
      additionalRequirements: ' Focus on algebra ',
      serviceAddress: 'Should never be sent',
    });

    expect(apiRequest).toHaveBeenCalledWith('/requests', {
      method: 'POST',
      body: {
        ...validPayload,
        additionalRequirements: 'Focus on algebra',
      },
    });
    expect(res.status).toBe('Pending');
  });
});

describe('R2 useRequestSubmission', () => {
  test('prevents duplicate submissions while a request is in flight', async () => {
    let resolveSubmit;
    const submitFn = jest.fn(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        }),
    );

    const { result } = renderHook(() => useRequestSubmission(submitFn));

    let firstPromise;
    let secondResult;
    act(() => {
      firstPromise = result.current.submit(validPayload);
    });
    await act(async () => {
      secondResult = await result.current.submit(validPayload);
    });

    expect(secondResult).toEqual({ ok: false, skipped: true });
    expect(submitFn).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveSubmit({ id: 'req-1', status: 'Pending', ...validPayload });
      await firstPromise;
    });

    expect(result.current.submitting).toBe(false);
    expect(result.current.submittedRequest.id).toBe('req-1');
  });

  test('maps server validation details, auth errors, tutor eligibility, and network errors', async () => {
    const submitFn = jest.fn();
    const { result } = renderHook(() => useRequestSubmission(submitFn));

    submitFn.mockRejectedValueOnce(
      new ApiError({
        status: 400,
        code: 'VALIDATION_FAILED',
        message: 'Validation failed.',
        details: [{ field: 'tutorId', message: 'A valid tutor ID is required.' }],
      }),
    );
    await act(async () => {
      await result.current.submit(validPayload);
    });
    expect(result.current.serverFieldErrors).toEqual({
      tutorId: 'A valid tutor ID is required.',
    });

    submitFn.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'TUTOR_NOT_ELIGIBLE',
        message: 'Tutor unavailable',
      }),
    );
    await act(async () => {
      await result.current.submit(validPayload);
    });
    expect(result.current.submitError).toBe(
      'This tutor is not currently available to accept tutoring requests.',
    );

    submitFn.mockRejectedValueOnce(
      new ApiError({
        status: 401,
        code: 'AUTHENTICATION_REQUIRED',
        message: 'Please sign in.',
      }),
    );
    await act(async () => {
      await result.current.submit(validPayload);
    });
    expect(result.current.submitError).toBe('Please sign in to continue.');

    submitFn.mockRejectedValueOnce(
      new ApiError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network down',
        isNetworkError: true,
      }),
    );
    await act(async () => {
      await result.current.submit(validPayload);
    });
    expect(result.current.submitError).toContain('Cannot connect to TutorLink server');
  });
});

describe('R2 RequestSubmissionScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getReferenceOptions.mockResolvedValue(referenceOptions);
  });

  test('submits valid AY2 form, shows confirmation summary, and navigates on Done', async () => {
    const navigation = { goBack: jest.fn(), navigate: jest.fn() };
    apiRequest.mockResolvedValueOnce({
      id: 'req-123',
      status: 'Pending',
      createdAt: '2026-12-23T12:00:00.000Z',
      ...validPayload,
    });

    const { getByText } = render(
      <RequestSubmissionScreen
        navigation={navigation}
        route={{
          params: {
            tutorId: validPayload.tutorId,
            tutorName: 'Dawit Tesfaye',
            initialValues: validPayload,
            returnTo: 'ParentHome',
          },
        }}
      />,
    );

    await waitFor(() => expect(getByText('Dawit Tesfaye')).toBeTruthy());
    fireEvent.press(getByText('Continue'));

    await waitFor(() => expect(getByText('Request Submitted')).toBeTruthy());
    expect(getByText('Pending')).toBeTruthy();
    expect(getByText('req-123')).toBeTruthy();
    expect(getByText('Mathematics, Physics')).toBeTruthy();

    fireEvent.press(getByText('Done'));
    expect(navigation.navigate).toHaveBeenCalledWith('ParentHome', { requestId: 'req-123' });
  });

  test('preserves form values and shows error banner when server rejects submission', async () => {
    const navigation = { goBack: jest.fn() };
    apiRequest.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'DUPLICATE_RESOURCE',
        message: 'A pending request already exists for this tutor.',
      }),
    );

    const { getByText, getByDisplayValue } = render(
      <RequestSubmissionScreen
        navigation={navigation}
        route={{
          params: {
            tutorId: validPayload.tutorId,
            tutorName: 'Dawit Tesfaye',
            initialValues: validPayload,
          },
        }}
      />,
    );

    await waitFor(() => expect(getByText('Dawit Tesfaye')).toBeTruthy());
    fireEvent.press(getByText('Continue'));

    await waitFor(() => expect(getByText('This item already exists.')).toBeTruthy());
    expect(getByDisplayValue('Midterm exam preparation')).toBeTruthy();
  });

  test('shows safe UI preview banner and blocks submission when tutorId is missing', async () => {
    const { getByText } = render(
      <RequestSubmissionScreen
        navigation={{ goBack: jest.fn() }}
        route={{ params: {} }}
      />,
    );

    expect(getByText(/UI Preview Mode \(no tutor selected\)/i)).toBeTruthy();
    await waitFor(() =>
      expect(
        getByText('Please select a tutor from Tutor Search before creating a request.'),
      ).toBeTruthy(),
    );
    fireEvent.press(getByText('Continue'));
    expect(apiRequest).not.toHaveBeenCalled();
  });
});
