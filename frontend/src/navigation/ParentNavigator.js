import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { AppButton } from '../components/AppButton';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';
import { tokens } from '../theme/tokens';

const Stack = createNativeStackNavigator();

function ParentHome({ navigation }) {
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
      <Text style={styles.title}>Parent Dashboard</Text>
      <Text style={styles.subtitle}>Welcome to TutorLink</Text>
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

export function ParentNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="ParentHome" component={ParentHome} options={{ title: 'Home' }} />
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
