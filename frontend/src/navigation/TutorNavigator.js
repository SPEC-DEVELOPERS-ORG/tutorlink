import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';

const Stack = createNativeStackNavigator();

function TutorHome() {
  return null;
}

export function TutorNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen name="TutorHome" component={TutorHome} options={{ title: 'Home' }} />
      <Stack.Screen
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Change Password' }}
      />
    </Stack.Navigator>
  );
}
