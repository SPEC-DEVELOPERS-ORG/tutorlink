import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { apiRequest, ApiError } from '../src/services/apiClient';
import {
  createMyParentProfile,
  getMyParentProfile,
  updateMyParentProfile,
} from '../src/features/parent/services/parentApi';
import { validateParentProfile } from '../src/features/parent/utils/validateParentProfile';
import { ParentProfileScreen } from '../src/features/parent/screens/ParentProfileScreen';
import * as parentProfileHook from '../src/features/parent/hooks/useParentProfile';
import { ParentProfileFormScreen } from '../src/features/parent/screens/ParentProfileFormScreen';
import { ParentAccountScreen } from '../src/features/parent/screens/ParentAccountScreen';
import {
  handleCreateMyParentProfile,
  handleGetMyParentProfile,
  handleUpdateMyParentProfile,
  registerParentMockHandlers,
  resetParentMockData,
  setActiveMockParentId,
} from '../src/mocks/services/parentMockService';
import { clearMockHandlers, handleMockRequest } from '../src/mocks/mockClient';
import { getErrorMessage } from '../src/i18n';
import { ENV } from '../src/config/env';

jest.mock('../src/services/apiClient', () => {
  const actual = jest.requireActual('../src/services/apiClient');
  return {
    ...actual,
    apiRequest: jest.fn(),
  };
});

jest.mock('../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: { fullName: 'Sample Parent', role: 'parent' },
    logout: jest.fn(async () => ({})),
  }),
}));

jest.mock('@react-navigation/native', () => {
  const actual = jest.requireActual('@react-navigation/native');
  return {
    ...actual,
    useFocusEffect: jest.fn(),
  };
});

const referenceOptions = {
  gradeLevels: ['Grade 5-6', 'Grade 7-8'],
  subjects: ['Mathematics', 'English'],
  neighborhoods: ['Ginjo Guduru', 'Merkato'],
};

describe('R1 parentApi (real API mode)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('calls documented /parents/me endpoints with Cache-Control header and exact DTO fields', async () => {
    apiRequest.mockResolvedValueOnce({ learnerGrade: 'Grade 7-8', subjects: ['Mathematics'], neighborhood: 'Ginjo Guduru' });
    await getMyParentProfile();
    expect(apiRequest).toHaveBeenCalledWith('/parents/me', {
      method: 'GET',
      headers: { 'Cache-Control': 'no-store' },
    });

    apiRequest.mockResolvedValueOnce({ ok: true });
    await createMyParentProfile({
      learnerGrade: ' Grade 7-8 ',
      subjects: ['Mathematics'],
      neighborhood: ' Ginjo Guduru ',
      extraIgnoredField: 'should-not-be-sent',
    });
    expect(apiRequest).toHaveBeenCalledWith('/parents/me', {
      method: 'POST',
      body: {
        learnerGrade: 'Grade 7-8',
        subjects: ['Mathematics'],
        neighborhood: 'Ginjo Guduru',
      },
    });

    apiRequest.mockResolvedValueOnce({ ok: true });
    await updateMyParentProfile({
      learnerGrade: 'Grade 5-6',
      subjects: ['English'],
      neighborhood: 'Merkato',
    });
    expect(apiRequest).toHaveBeenCalledWith('/parents/me', {
      method: 'PATCH',
      body: {
        learnerGrade: 'Grade 5-6',
        subjects: ['English'],
        neighborhood: 'Merkato',
      },
    });
  });
});

describe('R1 parentMockService (standalone mock mode)', () => {
  beforeEach(() => {
    clearMockHandlers();
    resetParentMockData();
    registerParentMockHandlers();
  });

  test('retrieves seeded fictional profile and updates it in session', async () => {
    const initial = await handleMockRequest('/parents/me', { method: 'GET' });
    expect(initial.learnerGrade).toBe('Grade 7-8');
    expect(initial.neighborhood).toBe('Ginjo Guduru');

    const updated = await handleMockRequest('/parents/me', {
      method: 'PATCH',
      body: { neighborhood: 'Merkato', subjects: ['Physics'] },
    });
    expect(updated.neighborhood).toBe('Merkato');
    expect(updated.subjects).toEqual(['Physics']);

    const refetched = await handleMockRequest('/parents/me', { method: 'GET' });
    expect(refetched.neighborhood).toBe('Merkato');

    resetParentMockData();
    const afterReset = await handleMockRequest('/parents/me', { method: 'GET' });
    expect(afterReset.neighborhood).toBe('Ginjo Guduru');
  });

  test('enforces 404 when missing, 409 on duplicate create, and VALIDATION_FAILED on bad body', () => {
    expect(handleCreateMyParentProfile({ body: { learnerGrade: 'Grade 7-8' } }).status).toBe(409);

    expect(
      handleUpdateMyParentProfile({ body: { unknownField: 'nope' } }),
    ).toMatchObject({
      success: false,
      status: 400,
      code: 'VALIDATION_FAILED',
    });

    setActiveMockParentId('mock-parent-new');
    expect(handleGetMyParentProfile()).toMatchObject({
      success: false,
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
    });

    const created = handleCreateMyParentProfile({
      body: {
        learnerGrade: 'Grade 5-6',
        subjects: ['English'],
        neighborhood: 'Kitto',
      },
    });
    expect(created.success).toBe(true);
    expect(created.data.userId).toBe('mock-parent-new');
  });
});

describe('R1 validation and error mapping', () => {
  test('validates required and allowed fields', () => {
    const emptyErrors = validateParentProfile({}, referenceOptions);
    expect(emptyErrors.learnerGrade).toBeTruthy();
    expect(emptyErrors.subjects).toBeTruthy();
    expect(emptyErrors.neighborhood).toBeTruthy();

    const invalidErrors = validateParentProfile(
      { learnerGrade: 'Invalid', subjects: ['Unknown'], neighborhood: 'Nowhere' },
      referenceOptions,
    );
    expect(invalidErrors.learnerGrade).toBeTruthy();
    expect(invalidErrors.subjects).toBeTruthy();
    expect(invalidErrors.neighborhood).toBeTruthy();

    expect(
      validateParentProfile(
        { learnerGrade: 'Grade 7-8', subjects: ['Mathematics'], neighborhood: 'Ginjo Guduru' },
        referenceOptions,
      ),
    ).toEqual({});
  });

  test('maps backend VALIDATION_FAILED code to a user-friendly message', () => {
    expect(getErrorMessage('VALIDATION_FAILED')).toBe(
      'The submitted data is invalid. Please check your entries and try again.',
    );
  });
});

describe('R1 screens', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    ENV.USE_MOCKS = false;
    jest.clearAllMocks();
  });

  test('ParentProfileScreen shows profile data and navigates to edit', () => {
    const navigation = { navigate: jest.fn() };
    jest.spyOn(parentProfileHook, 'useParentProfile').mockReturnValue({
      loading: false,
      loadError: null,
      reload: jest.fn(),
      profile: {
        userId: 'p1',
        learnerGrade: 'Grade 7-8',
        subjects: ['Mathematics', 'English'],
        neighborhood: 'Ginjo Guduru',
      },
    });

    const { getByText } = render(<ParentProfileScreen navigation={navigation} />);
    expect(getByText('Grade 7-8')).toBeTruthy();
    expect(getByText('Mathematics, English')).toBeTruthy();
    expect(getByText('Ginjo Guduru')).toBeTruthy();

    fireEvent.press(getByText('Edit Profile'));
    expect(navigation.navigate).toHaveBeenCalledWith(
      'ParentProfileForm',
      expect.objectContaining({
        profile: expect.objectContaining({ learnerGrade: 'Grade 7-8' }),
      }),
    );
  });

  test('ParentProfileScreen shows EmptyState on 404', async () => {
    const navigation = { navigate: jest.fn() };
    apiRequest.mockRejectedValueOnce(
      new ApiError({ status: 404, code: 'RESOURCE_NOT_FOUND', message: 'Not found' }),
    );

    const { getByText } = render(<ParentProfileScreen navigation={navigation} />);
    await waitFor(() => expect(getByText('No parent profile yet')).toBeTruthy());

    fireEvent.press(getByText('Create Profile'));
    expect(navigation.navigate).toHaveBeenCalledWith('ParentProfileForm', { profile: null });
  });

  test('ParentProfileScreen shows ErrorState on failure and retries', async () => {
    apiRequest.mockRejectedValueOnce(
      new ApiError({ status: 500, code: 'INTERNAL_SERVER_ERROR', message: 'Server error' }),
    );

    const { getByText } = render(<ParentProfileScreen navigation={{ navigate: jest.fn() }} />);
    await waitFor(() => expect(getByText('Unable to load profile')).toBeTruthy());

    apiRequest.mockResolvedValueOnce({
      userId: 'p1',
      learnerGrade: 'Grade 5-6',
      subjects: ['English'],
      neighborhood: 'Merkato',
    });
    fireEvent.press(getByText('Retry'));
    await waitFor(() => expect(getByText('Grade 5-6')).toBeTruthy());
  });

  test('ParentProfileFormScreen validates empty submission and navigates back on cancel', async () => {
    const navigation = { goBack: jest.fn() };
    apiRequest.mockRejectedValueOnce(
      new ApiError({ status: 404, code: 'RESOURCE_NOT_FOUND', message: 'Not found' }),
    );

    const { getByText } = render(<ParentProfileFormScreen navigation={navigation} route={{ params: {} }} />);
    await waitFor(() => expect(getByText('Create Parent Profile')).toBeTruthy());

    fireEvent.press(getByText('Save'));
    await waitFor(() => expect(getByText('Please select a learner grade level.')).toBeTruthy());

    fireEvent.press(getByText('Cancel'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });

  test('ParentAccountScreen navigates and confirms sign out with AY1 ConfirmModal', async () => {
    const navigation = { navigate: jest.fn() };
    const onSignOut = jest.fn(async () => undefined);

    const { getByText, getAllByText } = render(
      <ParentAccountScreen
        navigation={navigation}
        user={{ fullName: 'Fictional Parent', role: 'parent' }}
        onSignOut={onSignOut}
      />,
    );

    expect(getByText('Fictional Parent')).toBeTruthy();

    fireEvent.press(getByText('My Profile'));
    expect(navigation.navigate).toHaveBeenCalledWith('ParentProfile');

    fireEvent.press(getByText('Change Password'));
    expect(navigation.navigate).toHaveBeenCalledWith('ChangePassword');

    fireEvent.press(getByText('Sign Out'));
    expect(getByText('Sign out?')).toBeTruthy();
    const signOutButtons = getAllByText('Sign Out');
    fireEvent.press(signOutButtons[signOutButtons.length - 1]);
    await waitFor(() => expect(onSignOut).toHaveBeenCalledTimes(1));
  });
});
