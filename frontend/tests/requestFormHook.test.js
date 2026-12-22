jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(),
}));

jest.mock('../src/i18n', () => ({
  t: (key, fallback) => fallback || key,
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { apiRequest } from '../src/services/apiClient';
import { useTutoringRequestForm } from '../src/features/request-form/hooks/useTutoringRequestForm';

const referenceOptions = {
  gradeLevels: ['Grade 9-10'],
  subjects: ['Mathematics', 'Physics'],
  neighborhoods: ['Jiren'],
};

const validValues = {
  learnerGradeLevel: 'Grade 9-10',
  subjects: ['Mathematics'],
  academicNeeds: 'Algebra help',
  neighborhood: 'Jiren',
  preferredSchedule: 'Weekends',
};

describe('useTutoringRequestForm', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('loads reference options from the API and blocks invalid submissions', async () => {
    apiRequest.mockResolvedValue(referenceOptions);
    const { result } = renderHook(() => useTutoringRequestForm({ tutorId: 'tutor-1' }));

    await waitFor(() => expect(result.current.loadingReference).toBe(false));
    expect(apiRequest).toHaveBeenCalledWith('/reference', { method: 'GET' });
    expect(result.current.referenceOptions).toEqual(referenceOptions);

    let outcome;
    await act(async () => {
      outcome = await result.current.submit();
    });

    expect(outcome.ok).toBe(false);
    expect(result.current.fieldErrors.learnerGradeLevel).toBeTruthy();
    expect(apiRequest).toHaveBeenCalledTimes(1);
  });

  it('submits valid values to the request API', async () => {
    const created = { id: 'request-1', status: 'Pending' };
    apiRequest.mockResolvedValueOnce(referenceOptions).mockResolvedValueOnce(created);
    const { result } = renderHook(() =>
      useTutoringRequestForm({ tutorId: 'tutor-1', initialValues: validValues }),
    );

    await waitFor(() => expect(result.current.loadingReference).toBe(false));
    await act(async () => {
      await result.current.submit();
    });

    expect(apiRequest).toHaveBeenLastCalledWith('/requests', {
      method: 'POST',
      body: {
        tutorId: 'tutor-1',
        ...validValues,
      },
    });
    expect(result.current.submittedRequest).toEqual(created);
  });

  it('surfaces a user-facing message when the request API rejects submission', async () => {
    apiRequest
      .mockResolvedValueOnce(referenceOptions)
      .mockRejectedValueOnce(new Error('Network unavailable'));
    const { result } = renderHook(() =>
      useTutoringRequestForm({ tutorId: 'tutor-1', initialValues: validValues }),
    );

    await waitFor(() => expect(result.current.loadingReference).toBe(false));
    await act(async () => {
      await result.current.submit();
    });

    expect(result.current.submitError).toBe(
      'Unable to complete your request. Please try again.',
    );
    expect(result.current.fieldErrors).toEqual({});
  });

  it('surfaces invalid reference API data as an error instead of using local options', async () => {
    apiRequest.mockResolvedValue({ subjects: ['Mathematics'] });
    const { result } = renderHook(() => useTutoringRequestForm({ tutorId: 'tutor-1' }));

    await waitFor(() => expect(result.current.loadingReference).toBe(false));

    expect(result.current.referenceError).toBe(
      'Unable to complete your request. Please try again.',
    );
    expect(result.current.referenceOptions.gradeLevels).toEqual([]);
  });
});
