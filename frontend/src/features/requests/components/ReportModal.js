import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { AppSelect } from '../../../components/AppSelect';
import { AppInput } from '../../../components/AppInput';
import { REPORT_CATEGORIES, REPORT_CATEGORY_LABELS } from '../../../config/constants';
import { t, getErrorMessage } from '../../../i18n';
import { tokens } from '../../../theme/tokens';
import { submitReport } from '../services/requestsApi';

export function ReportModal({ visible, targetType = 'user', targetId, onClose, onSubmitted }) {
  const [category, setCategory] = useState('');
  const [explanation, setExplanation] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);

  const categoryOptions = REPORT_CATEGORIES.map((value) => ({
    value,
    label: REPORT_CATEGORY_LABELS[value] || value,
  }));

  const handleConfirm = async () => {
    const nextErrors = {};
    if (!category) nextErrors.category = t('report.validation.categoryRequired');
    if (explanation.trim().length < 10) {
      nextErrors.explanation = t('report.validation.explanationRequired');
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setApiError(null);
    setSubmitting(true);
    try {
      await submitReport({
        targetType,
        targetId,
        reasonCategory: category,
        explanation,
      });
      setCategory('');
      setExplanation('');
      setErrors({});
      onSubmitted?.();
      onClose?.();
    } catch (err) {
      setApiError(getErrorMessage(err?.code));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ConfirmModal
      visible={visible}
      title={t('report.title')}
      message={t('report.subtitle')}
      confirmLabel={t('report.submitButton')}
      loading={submitting}
      onConfirm={handleConfirm}
      onCancel={onClose}
    >
      <View style={styles.fields}>
        {apiError ? (
          <Text accessibilityRole="alert" style={styles.apiError}>
            {apiError}
          </Text>
        ) : null}
        <AppSelect
          label={t('report.categoryLabel')}
          options={categoryOptions}
          value={category}
          onChange={(val) => {
            setCategory(val);
            setErrors((prev) => ({ ...prev, category: undefined }));
          }}
          error={errors.category}
        />
        <AppInput
          label={t('report.explanationLabel')}
          placeholder={t('report.explanationPlaceholder')}
          value={explanation}
          multiline
          onChangeText={(text) => {
            setExplanation(text);
            setErrors((prev) => ({ ...prev, explanation: undefined }));
          }}
          error={errors.explanation}
        />
      </View>
    </ConfirmModal>
  );
}

const styles = StyleSheet.create({
  fields: { gap: tokens.spacing.md },
  apiError: { fontSize: 13, color: tokens.colors.error },
});
