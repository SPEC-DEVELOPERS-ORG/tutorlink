import { NavigationContainer } from '@react-navigation/native';
import { Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from '../components/LoadingState';
import { AppButton } from '../components/AppButton';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';
import { AuthNavigator } from './AuthNavigator';
import { ParentNavigator } from './ParentNavigator';
import { TutorNavigator } from './TutorNavigator';

export function RootNavigator() {
  const {
    isAuthenticated,
    isRestoring,
    restoreError,
    logoutFeedback,
    clearLogoutFeedback,
    refreshUser,
    user,
    mustChangePassword,
    logout,
  } = useAuth();

  if (isRestoring) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <LoadingState message="Restoring your TutorLink session..." />
      </View>
    );
  }

  if (!isAuthenticated && restoreError) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        <Text style={{ textAlign: 'center', color: '#B91C1C', fontWeight: '700' }}>
          Unable to restore your TutorLink session.
        </Text>
        <Text style={{ textAlign: 'center', color: '#475569' }}>
          {restoreError?.message || 'Check your connection and try again.'}
        </Text>
        <AppButton title="Retry" onPress={() => void refreshUser(false)} />
      </View>
    );
  }

  if (!isAuthenticated && logoutFeedback) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16 }}>
        <Text style={{ textAlign: 'center', color: '#B91C1C', fontWeight: '700' }}>
          {logoutFeedback}
        </Text>
        <AppButton
          title="Continue to Sign In"
          onPress={clearLogoutFeedback}
        />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated && mustChangePassword ? (
        <ChangePasswordScreen navigation={{ goBack: () => {} }} />
      ) : !isAuthenticated ? (
        <AuthNavigator />
      ) : user?.role === 'tutor' ? (
        <TutorNavigator />
      ) : user?.role === 'admin' ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, gap: 16 }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: '#0F172A', textAlign: 'center' }}>
            Administrator Dashboard
          </Text>
          <Text style={{ color: '#475569', textAlign: 'center' }}>
            Administrator accounts use the TutorLink web dashboard. This mobile app does not provide administrator tools.
          </Text>
          <AppButton title="Sign Out" variant="danger" onPress={() => void logout()} />
        </View>
      ) : (
        <ParentNavigator />
      )}
    </NavigationContainer>
  );
}
