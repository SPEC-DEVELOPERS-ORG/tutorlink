import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { JIMMA_NEIGHBORHOODS, TUTOR_CATEGORIES } from '../../../config/constants';
import { validateRegisterAcknowledgments, validateRegisterForm } from '../../../utils/validators';
import { normalizePhoneInput } from '../../../utils/phone';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppInput } from '../../../components/AppInput';
import { AppSelect } from '../../../components/AppSelect';
import { AppButton } from '../../../components/AppButton';

const PARENT_ACKNOWLEDGMENTS = [
  { key: 'termsAccepted', label: 'I accept the Terms of Use.' },
  { key: 'privacyAccepted', label: 'I accept the Privacy Notice.' },
  { key: 'learnerDataConsent', label: 'I consent to learner data processing.' },
];

const TUTOR_ACKNOWLEDGMENTS = [
  { key: 'termsAccepted', label: 'I accept the Terms of Use.' },
  { key: 'privacyAccepted', label: 'I accept the Privacy Notice.' },
  { key: 'conductAccepted', label: 'I accept the Tutor Code of Conduct.' },
  { key: 'ageConfirmed', label: 'I confirm I am at least 18 years old.' },
];

export function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const [role, setRole] = useState('parent');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [category, setCategory] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acknowledgments, setAcknowledgments] = useState({});
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);

  const acknowledgmentsList = role === 'tutor' ? TUTOR_ACKNOWLEDGMENTS : PARENT_ACKNOWLEDGMENTS;

  const toggleAcknowledgment = (key) => {
    setAcknowledgments((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleRegister = async () => {
    const formValidation = validateRegisterForm({ fullName, phoneNumber, password, confirmPassword, role, category });
    const ackValidation = validateRegisterAcknowledgments(role, acknowledgments);
    setErrors({ ...formValidation, ...ackValidation });
    setSubmitError('');
    if (Object.keys(formValidation).length > 0 || Object.keys(ackValidation).length > 0) return;

    setLoading(true);
    try {
      await register({
        fullName: fullName.trim(),
        phoneNumber: normalizePhoneInput(phoneNumber),
        password,
        role,
        neighborhood: neighborhood || undefined,
        category: role === 'tutor' ? category : undefined,
        acknowledgments: Object.fromEntries(
          Object.entries(acknowledgments).map(([key, accepted]) => [
            key,
            accepted ? new Date().toISOString() : null,
          ])
        ),
      });
      setRegistered(true);
    } catch (err) {
      setSubmitError(err?.message || 'Registration failed. Please check your details.');
    } finally {
      setLoading(false);
    }
  };

  if (registered) {
    return (
      <ScreenContainer>
        <View style={styles.successContainer}>
          <Text style={typography.h1}>Account Created</Text>
          <Text style={typography.body}>
            Your account has been created successfully. Please sign in to continue.
          </Text>
          <AppButton
            title="Sign In"
            variant="primary"
            onPress={() => navigation.navigate('Login')}
          />
          <AppButton
            title="Create Another Account"
            variant="ghost"
            onPress={() => {
              setFullName(''); setPhoneNumber(''); setNeighborhood(''); setCategory('');
              setPassword(''); setConfirmPassword(''); setAcknowledgments({}); setErrors({});
              setSubmitError(''); setRegistered(false);
            }}
          />
        </View>
      </ScreenContainer>
    );
  }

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
          onChange={(vals) => { setRole(vals[0] === 'Tutor' ? 'tutor' : 'parent'); setErrors({}); setSubmitError(''); }}
        />

        <AppInput
          label="Full Name"
          placeholder="e.g., Tolossa Bekele"
          value={fullName}
          error={errors.fullName}
          onChangeText={(value) => { setFullName(value); setErrors((current) => ({ ...current, fullName: undefined })); setSubmitError(''); }}
        />

        <AppInput
          label="Phone Number"
          placeholder="0911223344"
          keyboardType="phone-pad"
          value={phoneNumber}
          error={errors.phoneNumber}
          onChangeText={(value) => { setPhoneNumber(value); setErrors((current) => ({ ...current, phoneNumber: undefined })); setSubmitError(''); }}
        />

        <AppSelect
          label="Jimma Neighborhood (Optional)"
          value={neighborhood}
          options={JIMMA_NEIGHBORHOODS}
          placeholder="Select neighborhood"
          onChange={setNeighborhood}
        />

        {role === 'tutor' ? (
          <AppSelect label="Tutor eligibility category" value={category} options={TUTOR_CATEGORIES}
            onChange={(value) => { setCategory(value); setErrors((current) => ({ ...current, category: undefined })); setSubmitError(''); }}
            error={errors.category} />
        ) : null}

        <AppInput
          label="Password"
          placeholder="Minimum 6 characters"
          isPassword
          value={password}
          error={errors.password}
          onChangeText={(value) => { setPassword(value); setErrors((current) => ({ ...current, password: undefined })); setSubmitError(''); }}
        />

        <AppInput
          label="Confirm Password"
          placeholder="Re-enter password"
          isPassword
          value={confirmPassword}
          error={errors.confirmPassword}
          onChangeText={(value) => { setConfirmPassword(value); setErrors((current) => ({ ...current, confirmPassword: undefined })); setSubmitError(''); }}
        />

        <View style={styles.ackSection}>
          <Text style={styles.ackTitle}>Required acknowledgments</Text>
          {acknowledgmentsList.map((item) => (
            <Pressable
              key={item.key}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: Boolean(acknowledgments[item.key]) }}
              onPress={() => { toggleAcknowledgment(item.key); setErrors((current) => ({ ...current, [item.key]: undefined })); setSubmitError(''); }}
              style={[styles.ackRow, acknowledgments[item.key] && styles.ackRowActive]}
            >
              <Text style={[styles.ackCheckbox, acknowledgments[item.key] && styles.ackCheckboxChecked]}>
                {acknowledgments[item.key] ? '\u2713' : '\u2717'}
              </Text>
              <Text style={styles.ackLabel}>{item.label}</Text>
            </Pressable>
          ))}
          {errors.termsAccepted || errors.privacyAccepted || errors.learnerDataConsent || errors.conductAccepted || errors.ageConfirmed ? (
            <Text style={styles.errorText}>
              {errors.termsAccepted || errors.privacyAccepted || errors.learnerDataConsent || errors.conductAccepted || errors.ageConfirmed}
            </Text>
          ) : null}
        </View>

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
  ackSection: { marginTop: tokens.spacing.md, gap: tokens.spacing.sm },
  ackTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: tokens.spacing.sm,
  },
  ackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.sm,
    paddingVertical: 4,
  },
  ackRowActive: { opacity: 0.85 },
  ackCheckbox: {
    width: 20,
    height: 20,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ackCheckboxChecked: {
    backgroundColor: tokens.colors.primary,
    borderColor: tokens.colors.primary,
  },
  ackLabel: { fontSize: 13, color: tokens.colors.textPrimary },
  successContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.spacing.lg,
    gap: tokens.spacing.md,
  },
});
