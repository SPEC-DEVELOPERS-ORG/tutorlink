import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { validateChangePassword } from '../../../utils/validators';
import { tokens } from '../../../theme/tokens';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppInput } from '../../../components/AppInput';
import { AppButton } from '../../../components/AppButton';

export function ChangePasswordScreen({ navigation }) {
  const { changePassword, logout, mustChangePassword, user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState({ tone: '', text: '' });
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const resetDate =
    user?.passwordResetAt ||
    user?.temporaryPasswordIssuedAt ||
    user?.resetAt ||
    null;

  const handleSignOut = async () => {
    setSigningOut(true);
    setFeedback({ tone: '', text: '' });
    try {
      const result = await logout();
      if (!result.localDeleted || !result.serverLogoutSucceeded) {
        setFeedback({
          tone: 'error',
          text: !result.serverLogoutSucceeded
            ? 'Signed out locally, but server session revocation failed. Check your connection and try again.'
            : 'Server sign-out succeeded, but local credential cleanup failed.',
        });
      }
    } finally {
      setSigningOut(false);
    }
  };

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
    <ScreenContainer topSafeArea>
      <Card>
        {resetDate ? (
          <Text style={styles.resetNotice}>
            Administrator password reset date: {String(resetDate)}
          </Text>
        ) : null}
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

        <AppInput
          label="Current Password"
          isPassword
          value={currentPassword}
          error={errors.currentPassword}
          onChangeText={(value) => {
            setCurrentPassword(value);
            setErrors((prev) => ({ ...prev, currentPassword: undefined }));
            setFeedback({ tone: '', text: '' });
          }}
        />
        <AppInput
          label="New Password"
          isPassword
          value={newPassword}
          error={errors.newPassword}
          onChangeText={(value) => {
            setNewPassword(value);
            setErrors((prev) => ({ ...prev, newPassword: undefined, confirmPassword: undefined }));
            setFeedback({ tone: '', text: '' });
          }}
        />
        <AppInput
          label="Confirm New Password"
          isPassword
          value={confirmPassword}
          error={errors.confirmPassword}
          onChangeText={(value) => {
            setConfirmPassword(value);
            setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
            setFeedback({ tone: '', text: '' });
          }}
        />

        <AppButton title="Update Password" loading={loading} onPress={() => void handleSave()} />
        {mustChangePassword ? (
          <AppButton
            title="Sign Out"
            variant="danger"
            loading={signingOut}
            onPress={() => void handleSignOut()}
          />
        ) : (
          <AppButton title="Back" variant="secondary" onPress={() => navigation.goBack()} />
        )}
      </Card>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  banner: { padding: 12, borderRadius: 8 },
  resetNotice: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
  },
});
