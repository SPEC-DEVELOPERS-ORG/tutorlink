import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BrandLogo } from '../components/BrandLogo';
import { ChangePasswordScreen } from '../features/auth/screens/ChangePasswordScreen';
import { TutorHomeScreen } from '../features/tutor-profile/screens/TutorHomeScreen';
import { TutorProfileFormScreen } from '../features/tutor-profile/screens/TutorProfileFormScreen';
import { TutorDocumentsScreen } from '../features/tutor-profile/screens/TutorDocumentsScreen';
import { TutorStatusScreen } from '../features/tutor-profile/screens/TutorStatusScreen';
import { RequestsListScreen } from '../features/requests/screens/RequestsListScreen';
import { RequestDetailScreen } from '../features/requests/screens/RequestDetailScreen';

const Stack = createNativeStackNavigator();

export function TutorNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="TutorHome"
        component={TutorHomeScreen}
        options={{
          title: 'Home',
          headerTitle: () => <BrandLogo variant="header" title="TutorLink" />,
        }}
      />
      <Stack.Screen name="TutorProfileForm" component={TutorProfileFormScreen} options={{ title: 'Tutor profile' }} />
      <Stack.Screen name="TutorDocuments" component={TutorDocumentsScreen} options={{ title: 'Documents' }} />
      <Stack.Screen name="TutorStatus" component={TutorStatusScreen} options={{ title: 'Review status' }} />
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
        name="ChangePassword"
        component={ChangePasswordScreen}
        options={{ title: 'Change Password' }}
      />
    </Stack.Navigator>
  );
}
