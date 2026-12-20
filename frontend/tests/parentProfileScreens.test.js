import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { parentStrings } from '../src/features/parent/constants/parentStrings';
import { useParentProfile } from '../src/features/parent/hooks/useParentProfile';
import { ParentAccountScreen } from '../src/features/parent/screens/ParentAccountScreen';
import { ParentProfileFormScreen } from '../src/features/parent/screens/ParentProfileFormScreen';
import { ParentProfileScreen } from '../src/features/parent/screens/ParentProfileScreen';

jest.mock('../src/features/parent/hooks/useParentProfile', () => ({
  useParentProfile: jest.fn(),
}));

const reference = {
  gradeLevels: ['Grade 7-8', 'Grade 9-10'],
  subjects: ['Mathematics', 'English'],
  neighborhoods: ['Bossa', 'Jiren'],
};

const profile = {
  id: 'profile-1',
  learnerGrade: 'Grade 9-10',
  subjects: ['Mathematics', 'English'],
  neighborhood: 'Bossa',
};

function setUpHook(overrides = {}) {
  const state = {
    profile: null,
    reference,
    loading: false,
    loadError: null,
    saving: false,
    saveError: null,
    fieldErrors: {},
    successMessage: null,
    isCreateMode: true,
    reload: jest.fn(),
    save: jest.fn().mockResolvedValue({ ok: true, message: parentStrings.profile.createdMessage }),
    ...overrides,
  };
  useParentProfile.mockReturnValue(state);
  return state;
}

describe('ParentProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows loading state', () => {
    setUpHook({ loading: true });
    const { getByTestId } = render(<ParentProfileScreen />);
    expect(getByTestId('parent-loading-state')).toBeTruthy();
  });

  it('shows empty state and opens the create form', () => {
    setUpHook();
    const navigation = { navigate: jest.fn() };
    const { getByText, getByTestId } = render(<ParentProfileScreen navigation={navigation} />);

    expect(getByText(parentStrings.profile.emptyTitle)).toBeTruthy();
    fireEvent.press(getByTestId('parent-empty-action'));
    expect(navigation.navigate).toHaveBeenCalledWith('ParentProfileForm');
  });

  it('shows the saved profile and opens the edit form', () => {
    setUpHook({ profile, isCreateMode: false });
    const navigation = { navigate: jest.fn() };
    const user = { fullName: 'Test Parent' };
    const { getByText, getByTestId } = render(
      <ParentProfileScreen
        navigation={navigation}
        route={{ params: { successMessage: parentStrings.profile.createdMessage } }}
        user={user}
      />,
    );

    expect(getByText('Test Parent')).toBeTruthy();
    expect(getByText('Grade 9-10')).toBeTruthy();
    expect(getByText('Mathematics, English')).toBeTruthy();
    expect(getByText('Bossa')).toBeTruthy();
    expect(getByText(parentStrings.profile.createdMessage)).toBeTruthy();

    fireEvent.press(getByTestId('parent-profile-edit-button'));
    expect(navigation.navigate).toHaveBeenCalledWith('ParentProfileForm');
  });

  it('shows load error and retries', () => {
    const state = setUpHook({ loadError: { message: 'Connection failed' } });
    const { getByText, getByTestId } = render(<ParentProfileScreen />);

    expect(getByText(parentStrings.profile.loadErrorTitle)).toBeTruthy();
    expect(getByText('Connection failed')).toBeTruthy();
    fireEvent.press(getByTestId('parent-error-action'));
    expect(state.reload).toHaveBeenCalledTimes(1);
  });

  it('clears route.params.successMessage after displaying it and clears the banner on blur', () => {
    const state = setUpHook({ profile, isCreateMode: false });
    const listeners = {};
    const unsubscribeFocus = jest.fn();
    const unsubscribeBlur = jest.fn();
    const navigation = {
      navigate: jest.fn(),
      setParams: jest.fn(),
      addListener: jest.fn((event, handler) => {
        listeners[event] = handler;
        return event === 'focus' ? unsubscribeFocus : unsubscribeBlur;
      }),
    };

    const { getByText, queryByText, unmount } = render(
      <ParentProfileScreen
        navigation={navigation}
        route={{ params: { successMessage: parentStrings.profile.updatedMessage } }}
        user={{ fullName: 'Test Parent' }}
      />,
    );

    expect(getByText(parentStrings.profile.updatedMessage)).toBeTruthy();
    expect(navigation.setParams).toHaveBeenCalledWith({ successMessage: undefined });

    act(() => {
      listeners.focus();
    });
    expect(state.reload).toHaveBeenCalledTimes(1);

    act(() => {
      listeners.blur();
    });
    expect(queryByText(parentStrings.profile.updatedMessage)).toBeNull();

    unmount();
    expect(unsubscribeFocus).toHaveBeenCalledTimes(1);
    expect(unsubscribeBlur).toHaveBeenCalledTimes(1);
  });
});

describe('ParentProfileFormScreen', () => {
  it('renders reference options and saves selected values', async () => {
    const state = setUpHook();
    state.save.mockResolvedValue({
      ok: true,
      message: parentStrings.profile.createdMessage,
      profile,
    });
    const onSaved = jest.fn();

    const { getByText, getByTestId } = render(
      <ParentProfileFormScreen onSaved={onSaved} />,
    );

    fireEvent.press(getByText('Grade 9-10'));
    fireEvent.press(getByText('Mathematics'));
    fireEvent.press(getByText('English'));
    fireEvent.press(getByText('Bossa'));
    fireEvent.press(getByTestId('parent-profile-save-button'));

    await waitFor(() => {
      expect(state.save).toHaveBeenCalledWith({
        learnerGrade: 'Grade 9-10',
        subjects: ['Mathematics', 'English'],
        neighborhood: 'Bossa',
      });
    });
    expect(onSaved).toHaveBeenCalledWith({
      ok: true,
      message: parentStrings.profile.createdMessage,
      profile,
    });
    expect(getByText(parentStrings.profile.createdMessage)).toBeTruthy();
  });

  it('shows a success message when navigation is unavailable', async () => {
    setUpHook({
      save: jest.fn().mockResolvedValue({
        ok: true,
        message: parentStrings.profile.createdMessage,
      }),
    });

    const { getByText, getByTestId } = render(<ParentProfileFormScreen />);
    fireEvent.press(getByTestId('parent-profile-save-button'));

    await waitFor(() => {
      expect(getByText(parentStrings.profile.createdMessage)).toBeTruthy();
    });
  });

  it('navigates to the profile screen after saving', async () => {
    const state = setUpHook({
      profile,
      isCreateMode: false,
      save: jest.fn().mockResolvedValue({
        ok: true,
        isCreate: false,
        profile,
        message: parentStrings.profile.updatedMessage,
      }),
    });
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };

    const { getByTestId } = render(<ParentProfileFormScreen navigation={navigation} />);
    fireEvent.press(getByTestId('parent-profile-save-button'));

    await waitFor(() => {
      expect(state.save).toHaveBeenCalled();
      expect(navigation.navigate).toHaveBeenCalledWith('ParentProfile', {
        successMessage: parentStrings.profile.updatedMessage,
        refreshKey: expect.any(Number),
      });
    });
  });

  it('shows field validation errors', () => {
    setUpHook({
      fieldErrors: {
        learnerGrade: parentStrings.validation.gradeRequired,
        subjects: parentStrings.validation.subjectsRequired,
        neighborhood: parentStrings.validation.neighborhoodRequired,
      },
    });

    const { getByText } = render(<ParentProfileFormScreen />);
    expect(getByText(parentStrings.validation.gradeRequired)).toBeTruthy();
    expect(getByText(parentStrings.validation.subjectsRequired)).toBeTruthy();
    expect(getByText(parentStrings.validation.neighborhoodRequired)).toBeTruthy();
  });

  it('shows API save errors', () => {
    setUpHook({ saveError: { message: parentStrings.errors.conflict } });
    const { getByText } = render(<ParentProfileFormScreen />);
    expect(getByText(parentStrings.profileForm.saveErrorTitle)).toBeTruthy();
    expect(getByText(parentStrings.errors.conflict)).toBeTruthy();
  });

  it('shows loading state while profile options load', () => {
    setUpHook({ loading: true });
    const { getByTestId } = render(<ParentProfileFormScreen />);
    expect(getByTestId('parent-loading-state')).toBeTruthy();
  });

  it('shows load errors and retries', () => {
    const state = setUpHook({ loadError: { message: 'Connection failed' } });
    const { getByText, getByTestId } = render(<ParentProfileFormScreen />);

    expect(getByText(parentStrings.profile.loadErrorTitle)).toBeTruthy();
    fireEvent.press(getByTestId('parent-error-action'));
    expect(state.reload).toHaveBeenCalledTimes(1);
  });

  it('shows the empty reference state', () => {
    const state = setUpHook({
      reference: { gradeLevels: [], subjects: [], neighborhoods: [] },
    });
    const { getByText, getByTestId } = render(<ParentProfileFormScreen />);

    expect(getByText(parentStrings.profileForm.referenceEmptyMessage)).toBeTruthy();
    fireEvent.press(getByTestId('parent-error-action'));
    expect(state.reload).toHaveBeenCalledTimes(1);
  });

  it('goes back when cancel is pressed', () => {
    setUpHook();
    const navigation = { navigate: jest.fn(), goBack: jest.fn() };
    const { getByTestId } = render(<ParentProfileFormScreen navigation={navigation} />);

    fireEvent.press(getByTestId('parent-profile-cancel-button'));
    expect(navigation.goBack).toHaveBeenCalledTimes(1);
  });
});

describe('ParentAccountScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows unavailable state and disables profile fetching when the account user is missing', () => {
    setUpHook();
    const navigation = { navigate: jest.fn(), addListener: jest.fn() };
    const { getByText } = render(<ParentAccountScreen navigation={navigation} />);
    expect(getByText(parentStrings.account.accountUnavailableTitle)).toBeTruthy();
    expect(useParentProfile).toHaveBeenCalledWith({ enabled: false });
    expect(navigation.addListener).not.toHaveBeenCalled();
  });

  it('refreshes the account summary on focus when a user is present', () => {
    const state = setUpHook({ profile, isCreateMode: false });
    const listeners = {};
    const unsubscribeFocus = jest.fn();
    const navigation = {
      navigate: jest.fn(),
      addListener: jest.fn((event, handler) => {
        listeners[event] = handler;
        return unsubscribeFocus;
      }),
    };

    const { unmount } = render(
      <ParentAccountScreen navigation={navigation} user={{ fullName: 'Test Parent' }} />,
    );

    expect(useParentProfile).toHaveBeenCalledWith({ enabled: true });
    expect(navigation.addListener).toHaveBeenCalledWith('focus', state.reload);

    act(() => {
      listeners.focus();
    });
    expect(state.reload).toHaveBeenCalledTimes(1);

    unmount();
    expect(unsubscribeFocus).toHaveBeenCalledTimes(1);
  });

  it('shows the account full name and profile summary actions', () => {
    setUpHook({ profile, isCreateMode: false });
    const navigation = { navigate: jest.fn() };
    const onChangePassword = jest.fn();
    const { getByText, getByTestId } = render(
      <ParentAccountScreen
        navigation={navigation}
        user={{ fullName: 'Test Parent' }}
        onChangePassword={onChangePassword}
      />,
    );

    expect(getByText('Test Parent')).toBeTruthy();
    expect(getByText(parentStrings.account.profileSummaryTitle)).toBeTruthy();
    expect(getByText('Grade 9-10')).toBeTruthy();

    fireEvent.press(getByTestId('parent-account-view-profile-button'));
    expect(navigation.navigate).toHaveBeenCalledWith('ParentProfile');

    fireEvent.press(getByTestId('parent-account-change-password-button'));
    expect(onChangePassword).toHaveBeenCalledTimes(1);
  });

  it('shows the empty profile summary state', () => {
    setUpHook();
    const { getByText } = render(<ParentAccountScreen user={{ fullName: 'Test Parent' }} />);
    expect(getByText(parentStrings.account.profileSummaryEmpty)).toBeTruthy();
  });

  it('shows profile summary loading state', () => {
    setUpHook({ loading: true });
    const { getByTestId } = render(<ParentAccountScreen user={{ fullName: 'Test Parent' }} />);
    expect(getByTestId('parent-loading-state')).toBeTruthy();
  });

  it('shows profile summary error and retries', () => {
    const state = setUpHook({ loadError: { message: 'Connection failed' } });
    const { getByText, getByTestId } = render(<ParentAccountScreen user={{ fullName: 'Test Parent' }} />);

    expect(getByText(parentStrings.account.profileSummaryError)).toBeTruthy();
    fireEvent.press(getByTestId('parent-error-action'));
    expect(state.reload).toHaveBeenCalledTimes(1);
  });

  it('falls back to the ChangePassword route when no callback is provided', () => {
    setUpHook();
    const navigation = { navigate: jest.fn() };
    const { getByTestId } = render(
      <ParentAccountScreen navigation={navigation} user={{ fullName: 'Test Parent' }} />,
    );

    fireEvent.press(getByTestId('parent-account-change-password-button'));
    expect(navigation.navigate).toHaveBeenCalledWith('ChangePassword');
  });
});
