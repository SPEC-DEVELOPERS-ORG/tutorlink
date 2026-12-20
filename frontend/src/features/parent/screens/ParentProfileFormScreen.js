import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { parentStrings } from '../constants/parentStrings';
import { useParentProfile } from '../hooks/useParentProfile';
import { ParentButton } from '../components/ParentButton';
import { ParentChoiceField } from '../components/ParentChoiceField';
import { ParentScreenContainer } from '../components/ParentScreenContainer';
import {
  ParentErrorView,
  ParentLoadingView,
} from '../components/ParentStateView';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';

const EMPTY_VALUES = {
  learnerGrade: null,
  subjects: [],
  neighborhood: null,
};

export function ParentProfileFormScreen({ navigation, onSaved }) {
  const {
    profile,
    reference,
    loading,
    loadError,
    saving,
    saveError,
    fieldErrors,
    reload,
    save,
  } = useParentProfile();

  const [values, setValues] = useState(EMPTY_VALUES);
  const [savedMessage, setSavedMessage] = useState(null);

  useEffect(() => {
    if (loading || !reference) return;
    setValues({
      learnerGrade: profile?.learnerGrade ?? null,
      subjects: Array.isArray(profile?.subjects) ? [...profile.subjects] : [],
      neighborhood: profile?.neighborhood ?? null,
    });
  }, [loading, profile, reference]);

  const isEdit = Boolean(profile);
  const title = isEdit
    ? parentStrings.profileForm.editTitle
    : parentStrings.profileForm.createTitle;

  const gradeLevels = reference?.gradeLevels ?? [];
  const subjectOptions = reference?.subjects ?? [];
  const neighborhoods = reference?.neighborhoods ?? [];
  const hasReferenceOptions =
    gradeLevels.length > 0 && subjectOptions.length > 0 && neighborhoods.length > 0;

  const updateValues = (field, value) => {
    setSavedMessage(null);
    setValues((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async () => {
    setSavedMessage(null);
    const result = await save(values);
    if (!result?.ok) return;

    setSavedMessage(result.message);

    if (typeof onSaved === 'function') {
      onSaved(result);
      return;
    }
    if (navigation?.navigate) {
      navigation.navigate('ParentProfile', {
        successMessage: result.message,
        refreshKey: Date.now(),
      });
      return;
    }
    navigation?.goBack?.();
  };

  return (
    <ParentScreenContainer testID="parent-profile-form-screen">
      <Text style={styles.title}>{title}</Text>

      {loading ? (
        <ParentLoadingView message={parentStrings.profileForm.loadingReference} />
      ) : loadError ? (
        <ParentErrorView
          title={parentStrings.profile.loadErrorTitle}
          message={loadError.message || parentStrings.profile.loadErrorMessage}
          actionLabel={parentStrings.common.retry}
          onAction={reload}
        />
      ) : !hasReferenceOptions ? (
        <ParentErrorView
          title={parentStrings.profileForm.referenceErrorTitle}
          message={parentStrings.profileForm.referenceEmptyMessage}
          actionLabel={parentStrings.common.retry}
          onAction={reload}
        />
      ) : (
        <View style={styles.form}>
          {savedMessage ? (
            <View style={styles.successBanner} testID="parent-profile-save-success">
              <Text style={styles.successText} accessibilityLiveRegion="polite">
                {savedMessage}
              </Text>
            </View>
          ) : null}

          {saveError ? (
            <View style={styles.errorBanner} testID="parent-profile-save-error">
              <Text style={styles.errorTitle}>{parentStrings.profileForm.saveErrorTitle}</Text>
              <Text style={styles.errorText}>{saveError.message}</Text>
            </View>
          ) : null}

          <ParentChoiceField
            label={parentStrings.profile.learnerGradeLabel}
            options={gradeLevels}
            value={values.learnerGrade}
            onChange={(learnerGrade) => updateValues('learnerGrade', learnerGrade)}
            error={fieldErrors.learnerGrade}
            testID="parent-profile-grade-field"
          />

          <ParentChoiceField
            label={parentStrings.profile.subjectsLabel}
            options={subjectOptions}
            value={values.subjects}
            onChange={(subjects) => updateValues('subjects', subjects)}
            multiple
            hint={parentStrings.profileForm.subjectsHint}
            error={fieldErrors.subjects}
            testID="parent-profile-subjects-field"
          />

          <ParentChoiceField
            label={parentStrings.profile.neighborhoodLabel}
            options={neighborhoods}
            value={values.neighborhood}
            onChange={(neighborhood) => updateValues('neighborhood', neighborhood)}
            error={fieldErrors.neighborhood}
            testID="parent-profile-neighborhood-field"
          />

          <View style={styles.actions}>
            <ParentButton
              title={
                saving
                  ? parentStrings.profileForm.savingButton
                  : parentStrings.profileForm.saveButton
              }
              onPress={handleSave}
              loading={saving}
              testID="parent-profile-save-button"
            />
            <ParentButton
              title={parentStrings.common.cancel}
              variant="secondary"
              onPress={() => navigation?.goBack?.()}
              disabled={saving}
              testID="parent-profile-cancel-button"
            />
          </View>
        </View>
      )}
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.h1,
  },
  form: {
    gap: tokens.spacing.lg,
  },
  actions: {
    gap: tokens.spacing.sm,
  },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
    gap: tokens.spacing.xs,
  },
  successBanner: {
    backgroundColor: tokens.colors.successBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  successText: {
    color: tokens.colors.success,
    fontSize: 14,
  },
  errorTitle: {
    color: tokens.colors.error,
    fontWeight: '700',
    fontSize: 15,
  },
  errorText: {
    color: tokens.colors.error,
    fontSize: 14,
  },
});
