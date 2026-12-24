import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '../../../components/Card';
import { AppInput } from '../../../components/AppInput';
import { AppSelect } from '../../../components/AppSelect';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { LANGUAGES, SCHEDULES } from '../../../config/constants';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import {
  hasRequestValidationErrors,
  normalizeTutoringRequestValues,
  validateTutoringRequest,
} from '../utils/validateTutoringRequest';

const DEFAULT_GENDER_PREFERENCES = ['No preference', 'Female', 'Male'];

/**
 * Reusable Parent Tutoring Request Form (AY2).
 *
 * Responsibilities:
 * - Form UI, local form state, required/optional field labeling, and client-side validation.
 * - Strictly excludes exact home/service address (only shared after acceptance).
 *
 * Handoff to R2:
 * - Pass `tutorId` (and optional `tutorName`) from tutor discovery or route params.
 * - Pass `onValidSubmit(normalizedPayload)` to handle API submission, loading, errors,
 *   duplicate-submission prevention, confirmation, and navigation.
 * - Optionally pass `submitting`, `submitError`, and `serverFieldErrors` from R2.
 */
export function TutoringRequestForm({
  tutorId = '',
  tutorName = '',
  initialValues = {},
  referenceOptions = {},
  loadingReference = false,
  referenceError = null,
  onRetryReference,
  submitting = false,
  submitError = null,
  serverFieldErrors = {},
  submitLabel,
  cancelLabel,
  onValidSubmit,
  onCancel,
}) {
  const resolvedTutorId = String(tutorId || initialValues.tutorId || '').trim();

  const [learnerGradeLevel, setLearnerGradeLevel] = useState(
    initialValues.learnerGradeLevel || '',
  );
  const [subjects, setSubjects] = useState(
    Array.isArray(initialValues.subjects) ? initialValues.subjects : [],
  );
  const [academicNeeds, setAcademicNeeds] = useState(initialValues.academicNeeds || '');
  const [neighborhood, setNeighborhood] = useState(initialValues.neighborhood || '');
  const [preferredSchedule, setPreferredSchedule] = useState(
    initialValues.preferredSchedule || '',
  );
  const [languagePreference, setLanguagePreference] = useState(
    initialValues.languagePreference || '',
  );
  const [tutorGenderPreference, setTutorGenderPreference] = useState(
    initialValues.tutorGenderPreference || '',
  );
  const [additionalRequirements, setAdditionalRequirements] = useState(
    initialValues.additionalRequirements || '',
  );
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (serverFieldErrors && Object.keys(serverFieldErrors).length > 0) {
      setFieldErrors((prev) => ({ ...prev, ...serverFieldErrors }));
    }
  }, [serverFieldErrors]);

  const gradeLevels = Array.isArray(referenceOptions.gradeLevels)
    ? referenceOptions.gradeLevels
    : [];
  const subjectOptions = Array.isArray(referenceOptions.subjects)
    ? referenceOptions.subjects
    : [];
  const neighborhoodOptions = Array.isArray(referenceOptions.neighborhoods)
    ? referenceOptions.neighborhoods
    : [];
  const languageOptions = Array.isArray(referenceOptions.languages)
    ? referenceOptions.languages
    : LANGUAGES;
  const scheduleOptions = Array.isArray(referenceOptions.schedules)
    ? referenceOptions.schedules
    : SCHEDULES;
  const genderOptions = Array.isArray(referenceOptions.genderPreferences)
    ? referenceOptions.genderPreferences
    : DEFAULT_GENDER_PREFERENCES;

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  };

  const handleSubmit = () => {
    if (submitting) return;

    const rawValues = {
      tutorId: resolvedTutorId,
      learnerGradeLevel,
      subjects,
      academicNeeds,
      neighborhood,
      preferredSchedule,
      languagePreference,
      tutorGenderPreference,
      additionalRequirements,
    };

    const errors = validateTutoringRequest(rawValues, {
      gradeLevels,
      subjects: subjectOptions,
      neighborhoods: neighborhoodOptions,
    });
    setFieldErrors(errors);

    if (hasRequestValidationErrors(errors)) {
      return;
    }

    const payload = normalizeTutoringRequestValues(rawValues);
    if (typeof onValidSubmit === 'function') {
      onValidSubmit(payload);
    }
  };

  if (loadingReference) {
    return <LoadingState message={t('requestForm.loadingOptions')} />;
  }

  if (referenceError) {
    return (
      <ErrorState
        title={t('requestForm.referenceErrorTitle')}
        message={referenceError}
        onRetry={onRetryReference}
      />
    );
  }

  return (
    <View style={styles.container}>
      <Card>
        <Text style={styles.sectionTitle}>{t('requestForm.tutorSectionTitle')}</Text>
        {resolvedTutorId ? (
          <View style={styles.tutorInfo}>
            <Text style={styles.tutorLabel}>
              {tutorName || t('requestForm.selectedTutorLabel')}
            </Text>
            <Text style={styles.tutorIdText}>ID: {resolvedTutorId}</Text>
          </View>
        ) : (
          <View style={styles.warningBox} accessibilityRole="alert">
            <Text style={styles.warningText}>{t('requestForm.validation.tutorRequired')}</Text>
          </View>
        )}
        {fieldErrors.tutorId && resolvedTutorId ? (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {fieldErrors.tutorId}
          </Text>
        ) : null}
      </Card>

      {submitError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorBannerText}>{submitError}</Text>
        </View>
      ) : null}

      <Card style={styles.formCard}>
        <Text style={styles.sectionTitle}>{t('requestForm.requiredSectionTitle')}</Text>

        <AppSelect
          label={`${t('requestForm.learnerGradeLabel')} *`}
          value={learnerGradeLevel}
          options={gradeLevels}
          placeholder={t('common.selectOption')}
          onChange={(val) => {
            setLearnerGradeLevel(val);
            clearFieldError('learnerGradeLevel');
          }}
          error={fieldErrors.learnerGradeLevel}
        />

        <ChipSelector
          label={`${t('requestForm.subjectsLabel')} *`}
          options={subjectOptions}
          selected={subjects}
          multi
          onChange={(next) => {
            setSubjects(next);
            clearFieldError('subjects');
          }}
          error={fieldErrors.subjects}
        />

        <AppInput
          label={`${t('requestForm.academicNeedsLabel')} *`}
          placeholder={t('requestForm.academicNeedsPlaceholder')}
          value={academicNeeds}
          multiline
          onChangeText={(val) => {
            setAcademicNeeds(val);
            clearFieldError('academicNeeds');
          }}
          error={fieldErrors.academicNeeds}
        />

        <AppSelect
          label={`${t('requestForm.neighborhoodLabel')} *`}
          value={neighborhood}
          options={neighborhoodOptions}
          placeholder={t('common.selectOption')}
          onChange={(val) => {
            setNeighborhood(val);
            clearFieldError('neighborhood');
          }}
          error={fieldErrors.neighborhood}
        />

        <AppSelect
          label={`${t('requestForm.preferredScheduleLabel')} *`}
          value={preferredSchedule}
          options={scheduleOptions}
          placeholder={t('common.selectOption')}
          onChange={(val) => {
            setPreferredSchedule(val);
            clearFieldError('preferredSchedule');
          }}
          error={fieldErrors.preferredSchedule}
        />
      </Card>

      <Card style={styles.formCard}>
        <Text style={styles.sectionTitle}>{t('requestForm.optionalSectionTitle')}</Text>

        <AppSelect
          label={t('requestForm.languagePreferenceLabel')}
          value={languagePreference}
          options={languageOptions}
          placeholder={t('requestForm.optionalPlaceholder')}
          onChange={setLanguagePreference}
        />

        <AppSelect
          label={t('requestForm.genderPreferenceLabel')}
          value={tutorGenderPreference}
          options={genderOptions}
          placeholder={t('requestForm.optionalPlaceholder')}
          onChange={setTutorGenderPreference}
        />

        <AppInput
          label={t('requestForm.additionalRequirementsLabel')}
          placeholder={t('requestForm.additionalRequirementsPlaceholder')}
          value={additionalRequirements}
          multiline
          onChangeText={setAdditionalRequirements}
        />
      </Card>

      <View style={styles.privacyBox} accessibilityRole="text">
        <Text style={styles.privacyText}>{t('requestForm.addressPrivacyNotice')}</Text>
      </View>

      <View style={styles.actions}>
        <AppButton
          title={submitLabel || t('requestForm.continueButton')}
          loading={submitting}
          disabled={submitting}
          onPress={handleSubmit}
        />
        {typeof onCancel === 'function' ? (
          <AppButton
            title={cancelLabel || t('common.cancel')}
            variant="secondary"
            disabled={submitting}
            onPress={onCancel}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: tokens.spacing.md },
  formCard: { gap: tokens.spacing.lg },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  tutorInfo: { gap: 2 },
  tutorLabel: { fontSize: 15, fontWeight: '600', color: tokens.colors.textPrimary },
  tutorIdText: { fontSize: 12, color: tokens.colors.textMuted },
  warningBox: {
    backgroundColor: tokens.colors.warningBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.sm,
  },
  warningText: { fontSize: 13, color: tokens.colors.warning, fontWeight: '500' },
  errorText: { fontSize: 12, color: tokens.colors.error },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  errorBannerText: { color: tokens.colors.error, fontSize: 13, fontWeight: '500' },
  privacyBox: {
    backgroundColor: tokens.colors.infoBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  privacyText: { fontSize: 12, color: tokens.colors.info, lineHeight: 18 },
  actions: { gap: tokens.spacing.sm },
});
