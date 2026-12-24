import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { validateChangePassword } from '../../../utils/validators';
import { tokens } from '../../../theme/tokens';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppInput } from '../../../components/AppInput';
import { AppButton } from '../../../components/AppButton';

export function ChangePasswordScreen({ navigation, mandatoryChange = false, onContinue }) {
  const { changePassword, logout, passwordChangeComplete } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState({ tone: '', text: '' });
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    const validation = validateChangePassword({ currentPassword, newPassword, confirmPassword });
    setErrors(validation);
    setFeedback({ tone: '', text: '' });
    if (Object.keys(validation).length > 0) return;

    setLoading(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setFeedback({ tone: 'success', text: 'Password updated successfully.' });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setFeedback({ tone: 'error', text: err?.message || 'Unable to update password.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer topSafeArea={mandatoryChange}>
      <Card>
        {feedback.text ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor:
                  feedback.tone === 'success' ? tokens.colors.successBg : tokens.colors.errorBg,
              },
            ]}
          >
            <Text
              style={{
                color: feedback.tone === 'success' ? tokens.colors.success : tokens.colors.error,
                fontSize: 13,
              }}
            >
              {feedback.text}
            </Text>
          </View>
        ) : null}

        {!passwordChangeComplete ? <AppInput
          label="Current Password"
          isPassword
          value={currentPassword}
          error={errors.currentPassword}
          onChangeText={(value) => { setCurrentPassword(value); setErrors((current) => ({ ...current, currentPassword: undefined })); setFeedback({ tone: '', text: '' }); }}
        /> : null}
        {!passwordChangeComplete ? <AppInput
          label="New Password"
          isPassword
          value={newPassword}
          error={errors.newPassword}
          onChangeText={(value) => { setNewPassword(value); setErrors((current) => ({ ...current, newPassword: undefined, confirmPassword: undefined })); setFeedback({ tone: '', text: '' }); }}
        /> : null}
        {!passwordChangeComplete ? <AppInput
          label="Confirm New Password"
          isPassword
          value={confirmPassword}
          error={errors.confirmPassword}
          onChangeText={(value) => { setConfirmPassword(value); setErrors((current) => ({ ...current, confirmPassword: undefined })); setFeedback({ tone: '', text: '' }); }}
        /> : null}

        {!passwordChangeComplete ? <AppButton title="Update Password" loading={loading} onPress={() => void handleSave()} /> : null}
        {mandatoryChange && passwordChangeComplete ? (
          <AppButton title="Continue" onPress={onContinue} />
        ) : null}
        {mandatoryChange ? (
          <AppButton title="Sign out" variant="secondary" loading={loading} onPress={() => void logout()} />
        ) : (
          <AppButton title="Back" variant="secondary" onPress={() => navigation.goBack()} />
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  banner: { padding: 12, borderRadius: 8 },
});
