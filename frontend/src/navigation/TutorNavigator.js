import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { AppButton } from '../components/AppButton';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';
import { RequestsListScreen } from '../features/requests/screens/RequestsListScreen';
import { RequestDetailScreen } from '../features/requests/screens/RequestDetailScreen';
import { HelpScreen } from '../features/help/screens/HelpScreen';
import { HelpDetailScreen } from '../features/help/screens/HelpDetailScreen';
import { tokens } from '../theme/tokens';

const Stack = createNativeStackNavigator();

function TutorHome({ navigation }) {
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Tutor Dashboard</Text>
      <Text style={styles.subtitle}>Welcome to TutorLink</Text>
      <AppButton
        title="Incoming Requests"
        onPress={() => navigation.navigate('RequestsList')}
      />
      <AppButton
        title="Help & Information"
        variant="ghost"
        onPress={() => navigation.navigate('Help')}
      />
      <AppButton
        title="Change Password"
        variant="ghost"
        onPress={() => navigation.navigate('ChangePassword')}
      />
      <AppButton
        title="Sign Out"
        variant="danger"
        loading={signingOut}
        onPress={() => void handleSignOut()}
      />
    </View>
  );
}

export function TutorNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="TutorHome" component={TutorHome} options={{ title: 'Home' }} />
      <Stack.Screen
        name="RequestsList"
        component={RequestsListScreen}
        options={{ title: 'Incoming Requests' }}
      />
      <Stack.Screen
        name="RequestDetail"
        component={RequestDetailScreen}
        options={{ title: 'Request Details' }}
      />
      <Stack.Screen
        name="Help"
        component={HelpScreen}
        options={{ title: 'Help & Information' }}
      />
      <Stack.Screen
        name="HelpDetail"
        component={HelpDetailScreen}
        options={{ title: 'Help Article' }}
      />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Change Password' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.spacing.lg,
    gap: tokens.spacing.md,
    backgroundColor: tokens.colors.background,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: tokens.colors.textSecondary,
    marginBottom: tokens.spacing.lg,
  },
});
