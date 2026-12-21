import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';

const Stack = createNativeStackNavigator();

function ParentHome() {
  return null;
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
