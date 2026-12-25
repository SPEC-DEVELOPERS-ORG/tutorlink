import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { StatusBadge } from '../../../components/StatusBadge';
import { AppButton } from '../../../components/AppButton';
import { formatDateTime, formatList } from '../../../utils/formatters';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { TutoringRequestFormScreen } from './TutoringRequestFormScreen';
import { useRequestSubmission } from '../hooks/useRequestSubmission';

/**
 * R2 Request Submission Screen.
 * Reuses AY2's TutoringRequestFormScreen directly without duplicating form UI or validation.
 * Displays confirmation after a successful POST /api/v1/requests response.
 */
export function RequestSubmissionScreen({ navigation, route, onSubmitRequest }) {
  const {
    submitting,
    submitError,
    serverFieldErrors,
    submittedRequest,
    submit,
  } = useRequestSubmission(onSubmitRequest);

  const hasTutorId = Boolean(
    String(route?.params?.tutorId || route?.params?.initialValues?.tutorId || '').trim(),
  );
  const showPreviewNotice = !hasTutorId;

  const handleDone = () => {
    const nextRoute = route?.params?.returnTo;
    if (nextRoute && typeof navigation?.navigate === 'function') {
      navigation.navigate(nextRoute, { requestId: submittedRequest?.id });
      return;
    }
    navigation?.goBack?.();
  };

  if (submittedRequest) {
    return (
      <ScreenContainer>
        <View style={styles.header}>
          <Text style={styles.successTitle}>{t('requestSubmission.successTitle')}</Text>
          <Text style={styles.subtitle}>{t('requestSubmission.successMessage')}</Text>
        </View>

        <Card style={styles.summaryCard}>
          <View style={styles.statusRow}>
            <Text style={styles.label}>{t('requestSubmission.statusLabel')}</Text>
            <StatusBadge status={submittedRequest.status || 'Pending'} type="request" />
          </View>

          {submittedRequest.id ? (
            <View style={styles.row}>
              <Text style={styles.label}>{t('requestSubmission.requestIdLabel')}</Text>
              <Text style={styles.value}>{submittedRequest.id}</Text>
            </View>
          ) : null}

          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.learnerGradeLabel')}</Text>
            <Text style={styles.value}>
              {submittedRequest.learnerGradeLevel || t('common.notProvided')}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.subjectsLabel')}</Text>
            <Text style={styles.value}>
              {formatList(submittedRequest.subjects, t('common.notProvided'))}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.neighborhoodLabel')}</Text>
            <Text style={styles.value}>
              {submittedRequest.neighborhood || t('common.notProvided')}
            </Text>
          </View>

          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.preferredScheduleLabel')}</Text>
            <Text style={styles.value}>
              {submittedRequest.preferredSchedule || t('common.notProvided')}
            </Text>
          </View>

          {submittedRequest.createdAt ? (
            <View style={styles.row}>
              <Text style={styles.label}>{t('requestSubmission.submittedAtLabel')}</Text>
              <Text style={styles.value}>{formatDateTime(submittedRequest.createdAt)}</Text>
            </View>
          ) : null}
        </Card>

        <View style={styles.privacyBox} accessibilityRole="text">
          <Text style={styles.privacyText}>{t('requestSubmission.nextStepsNotice')}</Text>
        </View>

        <AppButton title={t('common.done')} onPress={handleDone} />
      </ScreenContainer>
    );
  }

  return (
    <View style={styles.screenWrap}>
      {showPreviewNotice ? (
        <View style={styles.previewBanner} accessibilityRole="text">
          <Text style={styles.previewBannerText}>
            {t('requestSubmission.previewBanner')}
          </Text>
        </View>
      ) : null}
      <TutoringRequestFormScreen
        navigation={navigation}
        route={route}
        submitting={submitting}
        submitError={submitError}
        serverFieldErrors={serverFieldErrors}
        onValidSubmit={submit}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screenWrap: { flex: 1, backgroundColor: tokens.colors.background },
  previewBanner: {
    backgroundColor: tokens.colors.warningBg,
    borderBottomWidth: 1,
    borderBottomColor: tokens.colors.warning,
    paddingHorizontal: tokens.spacing.lg,
    paddingVertical: tokens.spacing.sm,
  },
  previewBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.warning,
    lineHeight: 17,
  },
  header: { gap: 4 },
  successTitle: { fontSize: 22, fontWeight: '700', color: tokens.colors.success },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
  summaryCard: { gap: tokens.spacing.md },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  row: { gap: 2 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: { fontSize: 15, color: tokens.colors.textPrimary, fontWeight: '500' },
  privacyBox: {
    backgroundColor: tokens.colors.infoBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  privacyText: { fontSize: 12, color: tokens.colors.info, lineHeight: 18 },
});
