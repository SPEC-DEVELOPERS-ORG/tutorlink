import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useTutoringRequestForm } from '../src/features/request-form/hooks/useTutoringRequestForm';
import { t } from '../src/i18n';

const mockReference = {
  gradeLevels: ['Grade 9-10'],
  subjects: ['Mathematics', 'Physics'],
  neighborhoods: ['Jiren'],
  languages: ['English'],
  schedules: ['Weekends'],
};

describe('useTutoringRequestForm', () => {
  it('loads reference options and blocks invalid submit without calling submitFn', async () => {
    const loadReference = jest.fn().mockResolvedValue(mockReference);
    const submitFn = jest.fn();

    const { result } = renderHook(() =>
      useTutoringRequestForm({ tutorId: 'tutor-1', loadReference, submitFn }),
    );

    await waitFor(() => expect(result.current.loadingReference).toBe(false));
    expect(result.current.referenceOptions.gradeLevels).toEqual(['Grade 9-10']);

    let outcome;
    await act(async () => {
      outcome = await result.current.submit();
    });

    expect(outcome.ok).toBe(false);
    expect(submitFn).not.toHaveBeenCalled();
    expect(result.current.fieldErrors.learnerGradeLevel).toBeTruthy();
  });

  it('submits valid values and maps error codes via i18n', async () => {
    const loadReference = jest.fn().mockResolvedValue(mockReference);
    const submitFn = jest.fn().mockRejectedValue({ code: 'DUPLICATE_PENDING_REQUEST' });

    const { result } = renderHook(() =>
      useTutoringRequestForm({
        tutorId: 'tutor-1',
        loadReference,
        submitFn,
        initialValues: {
          learnerGradeLevel: 'Grade 9-10',
          subjects: ['Mathematics'],
          academicNeeds: 'Algebra help',
          neighborhood: 'Jiren',
          preferredSchedule: 'Weekends',
        },
      }),
    );

    await waitFor(() => expect(result.current.loadingReference).toBe(false));

    let outcome;
    await act(async () => {
      outcome = await result.current.submit();
    });

    expect(outcome.ok).toBe(false);
    expect(result.current.submitError).toBe(t('errors.DUPLICATE_PENDING_REQUEST'));
  });
});
