import { Text } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppButton } from '../../../components/AppButton';
import { useAuth } from '../../../context/AuthContext';

export function TutorHomeScreen({ navigation }) {
  const { logout } = useAuth();
  return <ScreenContainer><Text style={{ fontSize: 22, fontWeight: '700' }}>Tutor dashboard</Text><Text>Manage your profile, supporting documents, and review status.</Text><AppButton title="My tutor profile" onPress={() => navigation.navigate('TutorProfileForm')} /><AppButton title="Documents and review status" variant="secondary" onPress={() => navigation.navigate('TutorDocuments')} /><AppButton title="Change password" variant="ghost" onPress={() => navigation.navigate('ChangePassword')} /><AppButton title="Sign out" variant="danger" onPress={() => void logout()} /></ScreenContainer>;
}
