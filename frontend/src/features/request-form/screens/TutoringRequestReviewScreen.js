import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppButton } from '../../../components/AppButton';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { submitTutoringRequest } from '../services/requestFormApi';
import { getRequestFormErrorMessage } from '../utils/getRequestFormErrorMessage';

export function TutoringRequestReviewScreen({ navigation, route }) {
  const values = route?.params?.values || {};
  const tutorName = route?.params?.tutorName || '';
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await submitTutoringRequest(values);
      setSubmitted(true);
    } catch (err) {
      setError(getRequestFormErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <ScreenContainer>
        <Card style={styles.successCard}>
          <Text style={styles.successTitle}>{t('requestForm.successTitle')}</Text>
          <Text style={styles.successMessage}>{t('requestForm.successMessage')}</Text>
          <AppButton
            title={t('requestForm.viewRequestsButton')}
            onPress={() => navigation?.navigate('RequestsList')}
          />
          <AppButton
            title={t('common.done')}
            variant="secondary"
            onPress={() => navigation?.popToTop?.()}
          />
        </Card>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('requestForm.reviewTitle')}</Text>
        <Text style={styles.subtitle}>{t('requestForm.reviewSubtitle')}</Text>
      </View>

      {error ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorTitle}>{t('requestForm.saveErrorTitle')}</Text>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      <Card style={styles.summaryCard}>
        {tutorName ? (
          <SummaryRow label={t('requestForm.tutorLabel')} value={tutorName} />
        ) : null}
        <SummaryRow
          label={t('requestForm.learnerGradeLevelLabel')}
          value={values.learnerGradeLevel}
        />
        <SummaryRow
          label={t('requestForm.subjectsLabel')}
          value={Array.isArray(values.subjects) ? values.subjects.join(', ') : ''}
        />
        <SummaryRow
          label={t('requestForm.academicNeedsLabel')}
          value={values.academicNeeds}
        />
        <SummaryRow label={t('requestForm.neighborhoodLabel')} value={values.neighborhood} />
        <SummaryRow
          label={t('requestForm.preferredScheduleLabel')}
          value={values.preferredSchedule}
        />
        {values.languagePreference ? (
          <SummaryRow
            label={t('requestForm.languagePreferenceLabel')}
            value={values.languagePreference}
          />
        ) : null}
        {values.tutorGenderPreference ? (
          <SummaryRow
            label={t('requestForm.tutorGenderPreferenceLabel')}
            value={values.tutorGenderPreference}
          />
        ) : null}
        {values.additionalRequirements ? (
          <SummaryRow
            label={t('requestForm.additionalRequirementsLabel')}
            value={values.additionalRequirements}
          />
        ) : null}
      </Card>

      <Text style={styles.privacy}>{t('requestForm.privacyNotice')}</Text>

      <View style={styles.actions}>
        <AppButton
          title={submitting ? t('requestForm.submittingButton') : t('requestForm.submitButton')}
          loading={submitting}
          disabled={submitting}
          onPress={handleSubmit}
        />
        <AppButton
          title={t('requestForm.editButton')}
          variant="secondary"
          disabled={submitting}
          onPress={() => navigation?.goBack?.()}
        />
      </View>
    </ScreenContainer>
  );
}

function SummaryRow({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || t('common.notProvided')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
  summaryCard: { gap: tokens.spacing.md },
  row: { gap: 2 },
  rowLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  rowValue: { fontSize: 14, color: tokens.colors.textPrimary, lineHeight: 20 },
  privacy: { fontSize: 12, color: tokens.colors.textMuted, lineHeight: 18 },
  actions: { gap: tokens.spacing.sm },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
    gap: 4,
  },
  errorTitle: { fontSize: 14, fontWeight: '700', color: tokens.colors.error },
  errorText: { fontSize: 13, color: tokens.colors.error },
  successCard: { gap: tokens.spacing.md, padding: tokens.spacing.xl },
  successTitle: { fontSize: 20, fontWeight: '700', color: tokens.colors.success },
  successMessage: { fontSize: 14, color: tokens.colors.textSecondary, lineHeight: 20 },
});
