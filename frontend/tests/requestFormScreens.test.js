import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { TutoringRequestFormScreen } from '../src/features/request-form/screens/TutoringRequestFormScreen';
import { TutoringRequestReviewScreen } from '../src/features/request-form/screens/TutoringRequestReviewScreen';
import { t } from '../src/i18n';

const mockController = (overrides = {}) => ({
  values: {
    tutorId: 'tutor-1',
    learnerGradeLevel: 'Grade 9-10',
    subjects: ['Mathematics'],
    academicNeeds: 'Algebra exam preparation',
    neighborhood: 'Jiren',
    preferredSchedule: 'Weekends',
    languagePreference: '',
    tutorGenderPreference: '',
    additionalRequirements: '',
  },
  referenceOptions: {
    gradeLevels: ['Grade 9-10'],
    subjects: ['Mathematics', 'Physics'],
    neighborhoods: ['Jiren'],
    languages: ['English'],
    schedules: ['Weekends'],
  },
  loadingReference: false,
  referenceError: null,
  fieldErrors: {},
  setField: jest.fn(),
  validate: jest.fn(() => true),
  reloadReference: jest.fn(),
  ...overrides,
});

describe('TutoringRequestFormScreen & TutoringRequestReviewScreen', () => {
  it('shows missing tutor state when tutorId is not provided', () => {
    const controller = mockController({
      values: { ...mockController().values, tutorId: '' },
    });
    const { getByText } = render(
      <TutoringRequestFormScreen route={{ params: {} }} controller={controller} />,
    );
    expect(getByText(t('requestForm.missingTutorTitle'))).toBeTruthy();
  });

  it('does not render any exact home address or service address input', () => {
    const controller = mockController();
    const { queryByText } = render(
      <TutoringRequestFormScreen
        route={{ params: { tutorId: 'tutor-1', tutorName: 'Abebe B.' } }}
        controller={controller}
      />,
    );
    expect(queryByText(/home address/i)).toBeNull();
    expect(queryByText(/service address/i)).toBeNull();
  });

  it('submits valid request on review screen and shows success state', async () => {
    const onSubmit = jest.fn().mockResolvedValue({ id: 'req-1', status: 'Pending' });
    const { getByText } = render(
      <TutoringRequestReviewScreen
        route={{ params: { tutorName: 'Abebe B.', values: mockController().values } }}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.press(getByText(t('requestForm.submitButton')));
    await waitFor(() => expect(getByText(t('requestForm.successTitle'))).toBeTruthy());
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('shows localized i18n error message on duplicate pending conflict', async () => {
    const onSubmit = jest.fn().mockRejectedValue({ code: 'DUPLICATE_PENDING_REQUEST' });
    const { getByText } = render(
      <TutoringRequestReviewScreen
        route={{ params: { tutorName: 'Abebe B.', values: mockController().values } }}
        onSubmit={onSubmit}
      />,
    );

    fireEvent.press(getByText(t('requestForm.submitButton')));
    await waitFor(() =>
      expect(getByText(t('errors.DUPLICATE_PENDING_REQUEST'))).toBeTruthy(),
    );
  });
});
