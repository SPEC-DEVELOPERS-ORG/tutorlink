import { NavigationContainer } from '@react-navigation/native';
import { View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { LoadingState } from '../components/LoadingState';
import { AuthNavigator } from './AuthNavigator';
import { ParentNavigator } from './ParentNavigator';
import { TutorNavigator } from './TutorNavigator';

export function RootNavigator() {
  const { isAuthenticated, isRestoring, user } = useAuth();

  if (isRestoring) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', padding: 24 }}>
        <LoadingState message="Restoring your TutorLink session..." />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {!isAuthenticated ? (
        <AuthNavigator />
      ) : user?.role === 'tutor' ? (
        <TutorNavigator />
      ) : (
        <ParentNavigator />
      )}
    </NavigationContainer>
  );
}
