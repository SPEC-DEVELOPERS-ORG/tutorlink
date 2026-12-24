import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { getReferenceOptions } from '../../../services/referenceApi';
import { getErrorMessage, t } from '../../../i18n';
import { tokens } from '../../../theme/tokens';
import { TutoringRequestForm } from '../components/TutoringRequestForm';

/**
 * AY2 Screen wrapper for TutoringRequestForm.
 * Loads reference options via referenceApi and delegates submission handling to R2
 * via `onValidSubmit` prop (or `route.params.onValidSubmit` if supplied).
 * Does NOT perform any API submission itself.
 */
export function TutoringRequestFormScreen({
  navigation,
  route,
  onValidSubmit,
  submitting = false,
  submitError = null,
  serverFieldErrors = {},
}) {
  const params = route?.params || {};
  const tutorId = params.tutorId || '';
  const tutorName = params.tutorName || '';
  const initialValues = params.initialValues || {};
  const handleValidSubmit = onValidSubmit || params.onValidSubmit;

  const [referenceOptions, setReferenceOptions] = useState({
    gradeLevels: [],
    subjects: [],
    neighborhoods: [],
  });
  const [loadingReference, setLoadingReference] = useState(true);
  const [referenceError, setReferenceError] = useState(null);

  const loadOptions = useCallback(async () => {
    setLoadingReference(true);
    setReferenceError(null);
    try {
      const options = await getReferenceOptions();
      setReferenceOptions(options || { gradeLevels: [], subjects: [], neighborhoods: [] });
    } catch (err) {
      setReferenceError(getErrorMessage(err?.code));
    } finally {
      setLoadingReference(false);
    }
  }, []);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('requestForm.title')}</Text>
        <Text style={styles.subtitle}>{t('requestForm.subtitle')}</Text>
      </View>

      <TutoringRequestForm
        tutorId={tutorId}
        tutorName={tutorName}
        initialValues={initialValues}
        referenceOptions={referenceOptions}
        loadingReference={loadingReference}
        referenceError={referenceError}
        onRetryReference={loadOptions}
        submitting={submitting}
        submitError={submitError}
        serverFieldErrors={serverFieldErrors}
        onValidSubmit={handleValidSubmit}
        onCancel={() => navigation?.goBack?.()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
});
