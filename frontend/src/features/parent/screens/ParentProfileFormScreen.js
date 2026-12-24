import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppSelect } from '../../../components/AppSelect';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { ENV } from '../../../config/env';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { useParentProfile } from '../hooks/useParentProfile';

export function ParentProfileFormScreen({ navigation, route }) {
  const initialProfile = route?.params?.profile || null;
  const {
    profile,
    referenceOptions,
    loading,
    saving,
    loadError,
    saveError,
    fieldErrors,
    saveSuccess,
    reload,
    save,
    clearFieldError,
  } = useParentProfile(initialProfile);

  const [learnerGrade, setLearnerGrade] = useState(initialProfile?.learnerGrade || '');
  const [subjects, setSubjects] = useState(
    Array.isArray(initialProfile?.subjects) ? initialProfile.subjects : [],
  );
  const [neighborhood, setNeighborhood] = useState(initialProfile?.neighborhood || '');

  useEffect(() => {
    if (!profile) return;
    setLearnerGrade(profile.learnerGrade || '');
    setSubjects(Array.isArray(profile.subjects) ? profile.subjects : []);
    setNeighborhood(profile.neighborhood || '');
  }, [profile]);

  if (loading && !profile) {
    return (
      <ScreenContainer>
        <LoadingState message={t('common.loading')} />
      </ScreenContainer>
    );
  }

  if (loadError) {
    return (
      <ScreenContainer>
        <ErrorState
          title={t('parent.loadErrorTitle')}
          message={loadError}
          onRetry={reload}
        />
      </ScreenContainer>
    );
  }

  const handleSubmit = async () => {
    const result = await save({ learnerGrade, subjects, neighborhood });
    if (result?.ok) {
      navigation?.goBack?.();
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>
          {profile ? t('parent.editProfile') : t('parent.createProfileTitle')}
        </Text>
        <Text style={styles.subtitle}>{t('parent.formSubtitle')}</Text>
      </View>

      {ENV.USE_MOCKS ? (
        <View style={styles.mockBanner} accessibilityRole="text">
          <Text style={styles.mockBannerText}>{t('parent.mockModeNotice')}</Text>
        </View>
      ) : null}

      {saveError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorBannerText}>{saveError}</Text>
        </View>
      ) : null}

      {saveSuccess ? (
        <View style={styles.successBanner} accessibilityRole="text">
          <Text style={styles.successBannerText}>{t('parent.saveSuccess')}</Text>
        </View>
      ) : null}

      <Card style={styles.formCard}>
        <AppSelect
          label={t('parent.learnerGradeLabel')}
          value={learnerGrade}
          options={referenceOptions.gradeLevels}
          placeholder={t('common.selectOption')}
          onChange={(val) => {
            setLearnerGrade(val);
            clearFieldError('learnerGrade');
          }}
          error={fieldErrors.learnerGrade}
        />

        <ChipSelector
          label={t('parent.subjectsLabel')}
          options={referenceOptions.subjects}
          selected={subjects}
          onChange={(next) => {
            setSubjects(next);
            clearFieldError('subjects');
          }}
          error={fieldErrors.subjects}
        />

        <AppSelect
          label={t('parent.neighborhoodLabel')}
          value={neighborhood}
          options={referenceOptions.neighborhoods}
          placeholder={t('common.selectOption')}
          onChange={(val) => {
            setNeighborhood(val);
            clearFieldError('neighborhood');
          }}
          error={fieldErrors.neighborhood}
        />
      </Card>

      <Text style={styles.privacy}>{t('parent.privacyNote')}</Text>

      <View style={styles.actions}>
        <AppButton
          title={saving ? t('common.saving') : t('common.save')}
          loading={saving}
          disabled={saving || loading}
          onPress={handleSubmit}
        />
        <AppButton
          title={t('common.cancel')}
          variant="secondary"
          disabled={saving}
          onPress={() => navigation?.goBack?.()}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
  mockBanner: {
    backgroundColor: tokens.colors.warningBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.sm,
    borderWidth: 1,
    borderColor: tokens.colors.warning,
  },
  mockBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.warning,
  },
  formCard: { gap: tokens.spacing.lg },
  privacy: { fontSize: 12, color: tokens.colors.textMuted, lineHeight: 18 },
  actions: { gap: tokens.spacing.sm },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  errorBannerText: { color: tokens.colors.error, fontSize: 13, fontWeight: '500' },
  successBanner: {
    backgroundColor: tokens.colors.successBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  successBannerText: { color: tokens.colors.success, fontSize: 13, fontWeight: '500' },
});
