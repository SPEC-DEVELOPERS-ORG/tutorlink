import { useState } from 'react';
import { Text } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppButton } from '../../../components/AppButton';
import { BrandLogo } from '../../../components/BrandLogo';
import { useAuth } from '../../../context/AuthContext';

export function TutorHomeScreen({ navigation }) {
  const { logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [logoutMessage, setLogoutMessage] = useState('');

  const handleSignOut = async () => {
    setSigningOut(true);
    setLogoutMessage('');
    try {
      const result = await logout();
      if (!result.localDeleted) {
        setLogoutMessage(
          'Signed out for this view, but secure credential cleanup failed. Remove the app session from device storage before continuing.',
        );
      }
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <ScreenContainer>
      <BrandLogo variant="full" />
      <Text style={{ fontSize: 22, fontWeight: '700' }}>Tutor dashboard</Text>
      <Text>Manage your profile, supporting documents, and review status.</Text>
      {logoutMessage ? <Text accessibilityRole="alert">{logoutMessage}</Text> : null}
      <AppButton
        title="My tutor profile"
        onPress={() => navigation.navigate('TutorProfileForm')}
      />
      <AppButton
        title="Documents and review status"
        variant="secondary"
        onPress={() => navigation.navigate('TutorDocuments')}
      />
      <AppButton
        title="Incoming requests"
        variant="secondary"
        onPress={() => navigation.navigate('RequestsList')}
      />
      <AppButton
        title="Change password"
        variant="ghost"
        onPress={() => navigation.navigate('ChangePassword')}
      />
      <AppButton
        title="Sign out"
        variant="danger"
        loading={signingOut}
        onPress={() => void handleSignOut()}
      />
    </ScreenContainer>
  );
}
