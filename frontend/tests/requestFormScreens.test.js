jest.mock('../src/components/ScreenContainer', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    ScreenContainer: ({ children }) => React.createElement(View, null, children),
  };
});

jest.mock('../src/components/Card', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    Card: ({ children }) => React.createElement(View, null, children),
  };
});

jest.mock('../src/components/AppButton', () => {
  const React = require('react');
  const { Pressable, Text } = require('react-native');
  return {
    AppButton: ({ title, onPress, disabled }) =>
      React.createElement(
        Pressable,
        { onPress, disabled },
        React.createElement(Text, null, title),
      ),
  };
});

jest.mock('../src/components/AppInput', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    AppInput: ({ label, value, placeholder }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, label),
        React.createElement(Text, null, value || placeholder || ''),
      ),
  };
});

jest.mock('../src/components/AppSelect', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    AppSelect: ({ label, options = [] }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, label),
        ...options.map((option) => React.createElement(Text, { key: option }, option)),
      ),
  };
});

jest.mock('../src/components/ChipSelector', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    ChipSelector: ({ label, options = [] }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, label),
        ...options.map((option) => React.createElement(Text, { key: option }, option)),
      ),
  };
});

jest.mock('../src/components/LoadingState', () => ({
  LoadingState: () => null,
}));

jest.mock('../src/components/ErrorState', () => ({
  ErrorState: () => null,
}));

jest.mock('../src/components/EmptyState', () => {
  const React = require('react');
  const { Text, View } = require('react-native');
  return {
    EmptyState: ({ title, message }) =>
      React.createElement(
        View,
        null,
        React.createElement(Text, null, title),
        React.createElement(Text, null, message),
      ),
  };
});

jest.mock('../src/features/request-form/hooks/useTutoringRequestForm', () => ({
  useTutoringRequestForm: jest.fn(),
}));

jest.mock('../src/features/request-form/services/requestFormApi', () => ({
  submitTutoringRequest: jest.fn(),
}));

jest.mock('../src/i18n', () => ({
  t: (key, fallback) => fallback || key,
}));

import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { useTutoringRequestForm } from '../src/features/request-form/hooks/useTutoringRequestForm';
import { submitTutoringRequest } from '../src/features/request-form/services/requestFormApi';
import { TutoringRequestFormScreen } from '../src/features/request-form/screens/TutoringRequestFormScreen';
import { TutoringRequestReviewScreen } from '../src/features/request-form/screens/TutoringRequestReviewScreen';
import { t } from '../src/i18n';

const controller = (overrides = {}) => ({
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
  },
  loadingReference: false,
  referenceError: null,
  fieldErrors: {},
  setField: jest.fn(),
  validate: jest.fn(() => true),
  reloadReference: jest.fn(),
  ...overrides,
});

describe('R2 request form and review screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useTutoringRequestForm.mockReturnValue(controller());
  });

  it('shows a missing-tutor state when no tutor was selected', () => {
    useTutoringRequestForm.mockReturnValue(
      controller({ values: { ...controller().values, tutorId: '' } }),
    );

    const { getByText } = render(<TutoringRequestFormScreen route={{ params: {} }} />);

    expect(getByText(t('requestForm.missingTutorTitle'))).toBeTruthy();
  });

  it('uses the supplied reference options and exposes no address field', () => {
    const { getByText, queryByText } = render(
      <TutoringRequestFormScreen
        route={{ params: { tutorId: 'tutor-1', tutorName: 'Abebe B.' } }}
      />,
    );

    expect(getByText('Grade 9-10')).toBeTruthy();
    expect(getByText('Mathematics')).toBeTruthy();
    expect(getByText('Jiren')).toBeTruthy();
    expect(queryByText(/exact home address|service address/i)).toBeNull();
  });

  it('navigates to review with the selected tutor and form values', () => {
    const navigation = { navigate: jest.fn() };
    const form = controller();
    useTutoringRequestForm.mockReturnValue(form);
    const { getByText } = render(
      <TutoringRequestFormScreen
        navigation={navigation}
        route={{ params: { tutorId: 'tutor-1', tutorName: 'Abebe B.' } }}
      />,
    );

    fireEvent.press(getByText(t('requestForm.reviewButton')));

    expect(form.validate).toHaveBeenCalledTimes(1);
    expect(navigation.navigate).toHaveBeenCalledWith('TutoringRequestReview', {
      tutorName: 'Abebe B.',
      values: form.values,
    });
  });

  it('shows success after submission and navigates to the requests list', async () => {
    const values = controller().values;
    const navigation = { navigate: jest.fn(), popToTop: jest.fn() };
    submitTutoringRequest.mockResolvedValue({ id: 'request-1', status: 'Pending' });
    const { getByText } = render(
      <TutoringRequestReviewScreen
        navigation={navigation}
        route={{ params: { tutorName: 'Abebe B.', values } }}
      />,
    );

    fireEvent.press(getByText(t('requestForm.submitButton')));
    await waitFor(() => expect(getByText(t('requestForm.successTitle'))).toBeTruthy());
    expect(submitTutoringRequest).toHaveBeenCalledWith(values);

    fireEvent.press(getByText(t('requestForm.viewRequestsButton')));
    expect(navigation.navigate).toHaveBeenCalledWith('RequestsList');
  });

  it('displays a generic error when the API rejects submission', async () => {
    const values = controller().values;
    submitTutoringRequest.mockRejectedValue(new Error('Network unavailable'));
    const { getByText } = render(
      <TutoringRequestReviewScreen route={{ params: { values } }} />,
    );

    fireEvent.press(getByText(t('requestForm.submitButton')));

    await waitFor(() =>
      expect(
        getByText('Unable to complete your request. Please try again.'),
      ).toBeTruthy(),
    );
  });
});
