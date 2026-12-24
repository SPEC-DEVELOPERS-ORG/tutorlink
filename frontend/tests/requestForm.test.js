import { fireEvent, render, waitFor } from '@testing-library/react-native';
import {
  normalizeTutoringRequestValues,
  validateTutoringRequest,
} from '../src/features/request-form/utils/validateTutoringRequest';
import { TutoringRequestForm } from '../src/features/request-form/components/TutoringRequestForm';
import { TutoringRequestFormScreen } from '../src/features/request-form/screens/TutoringRequestFormScreen';
import { getReferenceOptions } from '../src/services/referenceApi';

jest.mock('../src/services/referenceApi', () => ({
  getReferenceOptions: jest.fn(),
}));

const mockReferenceOptions = {
  gradeLevels: ['Grade 5-6', 'Grade 7-8', 'Grade 9-10'],
  subjects: ['Mathematics', 'Physics', 'English'],
  neighborhoods: ['Ginjo Guduru', 'Merkato', 'Kitto'],
  languages: ['English', 'Amharic', 'Afaan Oromoo'],
  schedules: ['Weekday Evenings', 'Weekends'],
};

describe('AY2 validateTutoringRequest', () => {
  test('flags all required fields when empty', () => {
    const errors = validateTutoringRequest({}, mockReferenceOptions);
    expect(errors.tutorId).toBeTruthy();
    expect(errors.learnerGradeLevel).toBeTruthy();
    expect(errors.subjects).toBeTruthy();
    expect(errors.academicNeeds).toBeTruthy();
    expect(errors.neighborhood).toBeTruthy();
    expect(errors.preferredSchedule).toBeTruthy();
  });

  test('rejects invalid grade, subject, and neighborhood values', () => {
    const errors = validateTutoringRequest(
      {
        tutorId: 'tutor-123',
        learnerGradeLevel: 'Invalid Grade',
        subjects: ['Unknown Subject'],
        academicNeeds: 'Exam prep',
        neighborhood: 'Unknown Area',
        preferredSchedule: 'Weekends',
      },
      mockReferenceOptions,
    );
    expect(errors.learnerGradeLevel).toBeTruthy();
    expect(errors.subjects).toBeTruthy();
    expect(errors.neighborhood).toBeTruthy();
  });

  test('accepts valid required fields with optional fields omitted', () => {
    const errors = validateTutoringRequest(
      {
        tutorId: 'tutor-123',
        learnerGradeLevel: 'Grade 7-8',
        subjects: ['Mathematics', 'Physics'],
        academicNeeds: 'Prepare for mid-term exams',
        neighborhood: 'Ginjo Guduru',
        preferredSchedule: 'Weekday Evenings',
      },
      mockReferenceOptions,
    );
    expect(errors).toEqual({});
  });

  test('normalizeTutoringRequestValues trims, deduplicates subjects, and omits empty optionals', () => {
    const normalized = normalizeTutoringRequestValues({
      tutorId: ' tutor-123 ',
      learnerGradeLevel: ' Grade 7-8 ',
      subjects: ['Mathematics', ' Mathematics ', 'Physics'],
      academicNeeds: ' Help with algebra ',
      neighborhood: ' Ginjo Guduru ',
      preferredSchedule: ' Weekends ',
      languagePreference: '   ',
      tutorGenderPreference: 'Female',
      additionalRequirements: '',
      serviceAddress: 'Should never be included',
    });

    expect(normalized).toEqual({
      tutorId: 'tutor-123',
      learnerGradeLevel: 'Grade 7-8',
      subjects: ['Mathematics', 'Physics'],
      academicNeeds: 'Help with algebra',
      neighborhood: 'Ginjo Guduru',
      preferredSchedule: 'Weekends',
      tutorGenderPreference: 'Female',
    });
    expect(normalized.serviceAddress).toBeUndefined();
    expect(normalized.languagePreference).toBeUndefined();
    expect(normalized.additionalRequirements).toBeUndefined();
  });
});

describe('AY2 TutoringRequestForm', () => {
  test('shows tutor warning when tutorId is missing and blocks submission', () => {
    const onValidSubmit = jest.fn();
    const { getByText } = render(
      <TutoringRequestForm
        referenceOptions={mockReferenceOptions}
        onValidSubmit={onValidSubmit}
      />,
    );

    expect(
      getByText('Please select a tutor from Tutor Search before creating a request.'),
    ).toBeTruthy();

    fireEvent.press(getByText('Continue'));
    expect(onValidSubmit).not.toHaveBeenCalled();
    expect(getByText('Please select the learner grade level.')).toBeTruthy();
  });

  test('supports multi-select subjects, preserves values on validation error, and calls onValidSubmit with normalized payload', () => {
    const onValidSubmit = jest.fn();
    const { getByText, getByLabelText, queryByText } = render(
      <TutoringRequestForm
        tutorId="tutor-abc"
        tutorName="Sample Tutor"
        initialValues={{
          learnerGradeLevel: 'Grade 7-8',
          neighborhood: 'Ginjo Guduru',
          preferredSchedule: 'Weekday Evenings',
        }}
        referenceOptions={mockReferenceOptions}
        onValidSubmit={onValidSubmit}
      />,
    );

    expect(getByText('Sample Tutor')).toBeTruthy();
    expect(getByText(/Do not include your exact home address/i)).toBeTruthy();

    // Multi-select subjects
    fireEvent.press(getByText('Mathematics'));
    fireEvent.press(getByText('Physics'));

    // Try submitting with academicNeeds empty -> validation error, values preserved
    fireEvent.press(getByText('Continue'));
    expect(getByText('Please describe the learner academic needs.')).toBeTruthy();
    expect(onValidSubmit).not.toHaveBeenCalled();

    // Fill academicNeeds and submit
    fireEvent.changeText(getByLabelText('Academic Needs *'), '  Focus on algebra and motion  ');
    fireEvent.press(getByText('Continue'));

    expect(queryByText('Please describe the learner academic needs.')).toBeNull();
    expect(onValidSubmit).toHaveBeenCalledTimes(1);
    expect(onValidSubmit).toHaveBeenCalledWith({
      tutorId: 'tutor-abc',
      learnerGradeLevel: 'Grade 7-8',
      subjects: ['Mathematics', 'Physics'],
      academicNeeds: 'Focus on algebra and motion',
      neighborhood: 'Ginjo Guduru',
      preferredSchedule: 'Weekday Evenings',
    });
  });

  test('displays loading and error states with retry for reference data', () => {
    const onRetry = jest.fn();
    const { getByText, rerender } = render(
      <TutoringRequestForm
        tutorId="tutor-abc"
        loadingReference
      />,
    );
    expect(getByText('Loading request options...')).toBeTruthy();

    rerender(
      <TutoringRequestForm
        tutorId="tutor-abc"
        referenceError="Network error"
        onRetryReference={onRetry}
      />,
    );
    expect(getByText('Unable to load options')).toBeTruthy();
    fireEvent.press(getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('AY2 TutoringRequestFormScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('loads reference options and forwards valid submission to R2 callback', async () => {
    getReferenceOptions.mockResolvedValueOnce(mockReferenceOptions);
    const onValidSubmit = jest.fn();
    const navigation = { goBack: jest.fn() };

    const { getByText } = render(
      <TutoringRequestFormScreen
        navigation={navigation}
        route={{
          params: {
            tutorId: 'tutor-999',
            tutorName: 'Demo Tutor',
            initialValues: {
              learnerGradeLevel: 'Grade 9-10',
              subjects: ['English'],
              academicNeeds: 'Essay writing',
              neighborhood: 'Merkato',
              preferredSchedule: 'Weekends',
            },
          },
        }}
        onValidSubmit={onValidSubmit}
      />,
    );

    await waitFor(() => expect(getByText('Demo Tutor')).toBeTruthy());

    fireEvent.press(getByText('Continue'));
    expect(onValidSubmit).toHaveBeenCalledWith({
      tutorId: 'tutor-999',
      learnerGradeLevel: 'Grade 9-10',
      subjects: ['English'],
      academicNeeds: 'Essay writing',
      neighborhood: 'Merkato',
      preferredSchedule: 'Weekends',
    });

    fireEvent.press(getByText('Cancel'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  test('shows error state and retries when referenceApi fails', async () => {
    getReferenceOptions.mockRejectedValueOnce({ code: 'NETWORK_ERROR' });

    const { getByText } = render(
      <TutoringRequestFormScreen
        navigation={{ goBack: jest.fn() }}
        route={{ params: { tutorId: 'tutor-999' } }}
      />,
    );

    await waitFor(() => expect(getByText('Unable to load options')).toBeTruthy());

    getReferenceOptions.mockResolvedValueOnce(mockReferenceOptions);
    fireEvent.press(getByText('Retry'));
    await waitFor(() => expect(getByText('Required Details')).toBeTruthy());
  });
});
