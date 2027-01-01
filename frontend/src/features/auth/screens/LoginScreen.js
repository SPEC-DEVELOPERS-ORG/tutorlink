import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { validateLoginForm } from '../../../utils/validators';
import { normalizePhoneInput } from '../../../utils/phone';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppInput } from '../../../components/AppInput';
import { AppButton } from '../../../components/AppButton';
import { Card } from '../../../components/Card';
import { BrandLogo } from '../../../components/BrandLogo';

export function LoginScreen({ navigation }) {
  const { login, sessionNotice, canRetryLogout, canRetryLocalCleanup, retryServerLogout, retryLocalCleanup } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    const validation = validateLoginForm(phoneNumber, password);
    setErrors(validation);
    setSubmitError('');
    if (Object.keys(validation).length > 0) return;

    setLoading(true);
    try {
      await login({ phoneNumber: normalizePhoneInput(phoneNumber), password });
    } catch (err) {
      setSubmitError(err?.message || 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <BrandLogo variant="full" style={styles.logo} />
        <Text style={typography.h1}>Welcome to TutorLink</Text>
        <Text style={typography.body}>
          Sign in to connect with verified tutors or manage home tutoring in Jimma.
        </Text>
      </View>

      <Card>
        {sessionNotice ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{sessionNotice}</Text>
            {canRetryLogout ? <AppButton title="Retry server sign out" variant="secondary" onPress={() => void retryServerLogout()} /> : null}
            {canRetryLocalCleanup ? <AppButton title="Retry secure cleanup" variant="secondary" onPress={() => void retryLocalCleanup()} /> : null}
          </View>
        ) : null}
        {submitError ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{submitError}</Text>
          </View>
        ) : null}

        <AppInput
          label="Phone Number"
          placeholder="0911223344"
          keyboardType="phone-pad"
          value={phoneNumber}
          error={errors.phoneNumber}
          onChangeText={(value) => { setPhoneNumber(value); setErrors((current) => ({ ...current, phoneNumber: undefined })); setSubmitError(''); }}
        />

        <AppInput
          label="Password"
          placeholder="Enter your password"
          isPassword
          value={password}
          error={errors.password}
          onChangeText={(value) => { setPassword(value); setErrors((current) => ({ ...current, password: undefined })); setSubmitError(''); }}
        />

        <AppButton title="Sign In" loading={loading} onPress={() => void handleLogin()} />
      </Card>

      <AppButton
        title="Don't have an account? Register"
        variant="ghost"
        onPress={() => navigation.navigate('Register')}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6, marginTop: 8 },
  logo: { marginBottom: tokens.spacing.sm },
  errorBox: {
    backgroundColor: tokens.colors.errorBg,
    padding: tokens.spacing.md,
    borderRadius: tokens.radii.md,
  },
  errorText: { color: tokens.colors.error, fontSize: 13, fontWeight: '500' },
});
