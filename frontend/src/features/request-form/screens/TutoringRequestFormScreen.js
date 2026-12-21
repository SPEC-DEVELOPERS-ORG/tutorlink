import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppInput } from '../../../components/AppInput';
import { AppSelect } from '../../../components/AppSelect';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { EmptyState } from '../../../components/EmptyState';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { useTutoringRequestForm } from '../hooks/useTutoringRequestForm';

export function TutoringRequestFormScreen({ navigation, route, controller }) {
  const tutorId = route?.params?.tutorId || '';
  const tutorName = route?.params?.tutorName || '';

  const fallbackController = useTutoringRequestForm({
    tutorId,
    initialValues: route?.params?.initialValues,
  });
  const form = controller || fallbackController;

  const {
    values,
    referenceOptions,
    loadingReference,
    referenceError,
    fieldErrors,
    setField,
    validate,
    reloadReference,
  } = form;

  if (!values.tutorId && !tutorId) {
    return (
      <ScreenContainer>
        <EmptyState
          icon="person-outline"
          title={t('requestForm.missingTutorTitle')}
          message={t('requestForm.missingTutorMessage')}
          actionLabel={t('common.back')}
          onAction={() => navigation?.goBack?.()}
        />
      </ScreenContainer>
    );
  }

  if (loadingReference) {
    return (
      <ScreenContainer>
        <LoadingState message={t('requestForm.loadingReference')} />
      </ScreenContainer>
    );
  }

  if (referenceError) {
    return (
      <ScreenContainer>
        <ErrorState
          title={t('requestForm.referenceErrorTitle')}
          message={referenceError}
          onRetry={reloadReference}
        />
      </ScreenContainer>
    );
  }

  const hasOptions =
    referenceOptions.gradeLevels.length > 0 &&
    referenceOptions.subjects.length > 0 &&
    referenceOptions.neighborhoods.length > 0;

  if (!hasOptions) {
    return (
      <ScreenContainer>
        <EmptyState
          title={t('requestForm.referenceEmptyMessage')}
          actionLabel={t('common.retry')}
          onAction={reloadReference}
        />
      </ScreenContainer>
    );
  }

  const genderOptions = [
    t('requestForm.genderNoPreference'),
    t('requestForm.genderFemale'),
    t('requestForm.genderMale'),
  ];

  const handleReview = () => {
    if (!validate()) return;
    navigation?.navigate('TutoringRequestReview', {
      tutorName,
      values,
    });
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('requestForm.title')}</Text>
        <Text style={styles.subtitle}>{t('requestForm.subtitle')}</Text>
      </View>

      {tutorName ? (
        <Card>
          <Text style={styles.label}>{t('requestForm.tutorLabel')}</Text>
          <Text style={styles.tutorName}>{tutorName}</Text>
        </Card>
      ) : null}

      <Card style={styles.formCard}>
        <ChipSelector
          label={t('requestForm.learnerGradeLevelLabel')}
          options={referenceOptions.gradeLevels}
          selected={values.learnerGradeLevel}
          single
          onChange={(val) => setField('learnerGradeLevel', val)}
          error={fieldErrors.learnerGradeLevel}
        />

        <ChipSelector
          label={t('requestForm.subjectsLabel')}
          hint={t('requestForm.subjectsHint')}
          options={referenceOptions.subjects}
          selected={values.subjects}
          onChange={(next) => setField('subjects', next)}
          error={fieldErrors.subjects}
        />

        <AppInput
          label={t('requestForm.academicNeedsLabel')}
          placeholder={t('requestForm.academicNeedsPlaceholder')}
          value={values.academicNeeds}
          multiline
          onChangeText={(text) => setField('academicNeeds', text)}
          error={fieldErrors.academicNeeds}
        />

        <AppSelect
          label={t('requestForm.neighborhoodLabel')}
          options={referenceOptions.neighborhoods}
          value={values.neighborhood}
          placeholder={t('common.selectOption')}
          onChange={(val) => setField('neighborhood', val)}
          error={fieldErrors.neighborhood}
        />

        <AppInput
          label={t('requestForm.preferredScheduleLabel')}
          placeholder={t('requestForm.preferredSchedulePlaceholder')}
          value={values.preferredSchedule}
          onChangeText={(text) => setField('preferredSchedule', text)}
          error={fieldErrors.preferredSchedule}
        />

        <AppSelect
          label={t('requestForm.languagePreferenceLabel')}
          options={referenceOptions.languages}
          value={values.languagePreference}
          placeholder={t('common.optional')}
          onChange={(val) => setField('languagePreference', val)}
        />

        <ChipSelector
          label={t('requestForm.tutorGenderPreferenceLabel')}
          hint={t('requestForm.tutorGenderPreferenceHint')}
          options={genderOptions}
          selected={values.tutorGenderPreference}
          single
          onChange={(val) => setField('tutorGenderPreference', val)}
        />

        <AppInput
          label={t('requestForm.additionalRequirementsLabel')}
          placeholder={t('requestForm.additionalRequirementsPlaceholder')}
          value={values.additionalRequirements}
          multiline
          onChangeText={(text) => setField('additionalRequirements', text)}
        />
      </Card>

      <Text style={styles.privacy}>{t('requestForm.privacyNotice')}</Text>

      <AppButton title={t('requestForm.reviewButton')} onPress={handleReview} />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  tutorName: { fontSize: 16, fontWeight: '700', color: tokens.colors.textPrimary },
  formCard: { gap: tokens.spacing.lg },
  privacy: { fontSize: 12, color: tokens.colors.textMuted, lineHeight: 18 },
});
