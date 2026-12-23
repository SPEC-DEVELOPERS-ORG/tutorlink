import { NavigationContainer } from '@react-navigation/native';
import { Text } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from '../components/LoadingState';
import { AppButton } from '../components/AppButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';
import { AuthNavigator } from './AuthNavigator';
import { ParentNavigator } from './ParentNavigator';
import { TutorNavigator } from './TutorNavigator';

export function RootNavigator() {
  const { isAuthenticated, isRestoring, user, mustChangePassword, passwordChangeComplete, acknowledgePasswordChange, restoreError, refreshUser, logout } = useAuth();

  if (isRestoring) {
    return (
      <ScreenContainer scroll={false} topSafeArea>
        <LoadingState message="Restoring your TutorLink session..." />
      </ScreenContainer>
    );
  }

  if (!isAuthenticated && restoreError) {
    return (
      <ScreenContainer topSafeArea>
        <Text style={{ fontSize: 20, fontWeight: '700' }}>Session status unavailable</Text>
        <Text>{restoreError.message || 'TutorLink could not check your saved session.'}</Text>
        <AppButton title="Retry" onPress={() => void refreshUser()} />
      </ScreenContainer>
    );
  }

  return (
    <NavigationContainer>
      {isAuthenticated && (mustChangePassword || passwordChangeComplete) ? (
        <ChangePasswordScreen mandatoryChange onContinue={acknowledgePasswordChange} />
      ) : !isAuthenticated ? (
        <AuthNavigator />
      ) : user?.role === 'admin' ? (
        <ScreenContainer topSafeArea>
          <Text style={{ fontSize: 22, fontWeight: '700' }}>Administrator dashboard</Text>
          <Text>Administrator accounts use the TutorLink web dashboard and cannot use the mobile app.</Text>
          <AppButton title="Sign out" variant="danger" onPress={() => void logout()} />
        </ScreenContainer>
      ) : user?.role === 'parent' ? (
        <ParentNavigator />
      ) : user?.role === 'tutor' ? (
        <TutorNavigator />
      ) : (
        <ScreenContainer topSafeArea>
          <Text>Your account role could not be identified.</Text>
          <AppButton title="Sign out" variant="danger" onPress={() => void logout()} />
        </ScreenContainer>
      )}
    </NavigationContainer>
  );
}
