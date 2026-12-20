import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { JIMMA_NEIGHBORHOODS } from '../../../config/constants';
import { validateRegisterForm } from '../../../utils/validators';
import { normalizePhoneInput } from '../../../utils/phone';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppInput } from '../../../components/AppInput';
import { AppSelect } from '../../../components/AppSelect';
import { AppButton } from '../../../components/AppButton';

export function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [role, setRole] = useState('parent');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    const validation = validateRegisterForm({ fullName, phone, password, confirmPassword });
    setErrors(validation);
    setSubmitError('');
    if (Object.keys(validation).length > 0) return;

    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        phone: normalizePhoneInput(phone),
        password,
        role,
        neighborhood: neighborhood || undefined,
      });
    } catch (err) {
      setSubmitError(err?.message || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={typography.h1}>Create Account</Text>
        <Text style={typography.body}>Register as a parent/guardian or home tutor in Jimma.</Text>
      </View>

      <Card>
        {submitError ? (
          <View style={styles.errorBox} accessibilityRole="alert">
            <Text style={styles.errorText}>{submitError}</Text>
          </View>
        ) : null}

        <ChipSelector
          label="I am registering as a"
          options={['Parent / Guardian', 'Tutor']}
          multi={false}
          selected={[role === 'tutor' ? 'Tutor' : 'Parent / Guardian']}
          onChange={(vals) => setRole(vals[0] === 'Tutor' ? 'tutor' : 'parent')}
        />

        <AppInput
          label="Full Name"
          placeholder="e.g., Tolossa Bekele"
          value={fullName}
          error={errors.fullName}
          onChangeText={setFullName}
        />

        <AppInput
          label="Phone Number"
          placeholder="0911223344"
          keyboardType="phone-pad"
          value={phone}
          error={errors.phone}
          onChangeText={setPhone}
        />

        <AppSelect
          label="Jimma Neighborhood (Optional)"
          value={neighborhood}
          options={JIMMA_NEIGHBORHOODS}
          placeholder="Select neighborhood"
          onChange={setNeighborhood}
        />

        <AppInput
          label="Password"
          placeholder="Minimum 6 characters"
          isPassword
          value={password}
          error={errors.password}
          onChangeText={setPassword}
        />

        <AppInput
          label="Confirm Password"
          placeholder="Re-enter password"
          isPassword
          value={confirmPassword}
          error={errors.confirmPassword}
          onChangeText={setConfirmPassword}
        />

        <AppButton title="Create Account" loading={loading} onPress={() => void handleRegister()} />
      </Card>

      <AppButton
        title="Already have an account? Sign In"
        variant="ghost"
        onPress={() => navigation.navigate('Login')}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 6 },
  errorBox: {
    backgroundColor: tokens.colors.errorBg,
    padding: tokens.spacing.md,
    borderRadius: tokens.radii.md,
  },
  errorText: { color: tokens.colors.error, fontSize: 13, fontWeight: '500' },
});
