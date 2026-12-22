import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { StarRating } from '../../../components/StarRating';
import { AppInput } from '../../../components/AppInput';
import { AppButton } from '../../../components/AppButton';
import { EmptyState } from '../../../components/EmptyState';
import { tokens } from '../../../theme/tokens';
import { t, getErrorMessage } from '../../../i18n';
import { submitReview } from '../services/reviewsApi';

export function ReviewFormScreen({ navigation, route, onSubmit }) {
  const requestId = route?.params?.requestId;
  const requestStatus = route?.params?.status || 'Completed';
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [ratingError, setRatingError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  if (!requestId || requestStatus !== 'Completed') {
    return (
      <ScreenContainer>
        <EmptyState
          icon="star-outline"
          title={t('reviews.ineligibleTitle')}
          message={t('reviews.ineligibleMessage')}
          actionLabel={t('common.back')}
          onAction={() => navigation?.goBack?.()}
        />
      </ScreenContainer>
    );
  }

  if (submitted) {
    return (
      <ScreenContainer>
        <Card style={styles.successCard}>
          <Text style={styles.successTitle}>{t('reviews.successTitle')}</Text>
          <Text style={styles.successMessage}>{t('reviews.successMessage')}</Text>
          <AppButton title={t('common.done')} onPress={() => navigation?.goBack?.()} />
        </Card>
      </ScreenContainer>
    );
  }

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      setRatingError(t('reviews.validation.ratingRequired'));
      return;
    }
    setRatingError(null);
    setSubmitting(true);
    try {
      const runner = typeof onSubmit === 'function' ? onSubmit : submitReview;
      await runner({ requestId, rating, comment });
      setSubmitted(true);
    } catch (err) {
      setSubmitError(getErrorMessage(err?.code));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('reviews.title')}</Text>
        <Text style={styles.subtitle}>{t('reviews.subtitle')}</Text>
      </View>

      {submitError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{submitError}</Text>
        </View>
      ) : null}

      <Card style={styles.formCard}>
        <View style={styles.ratingBlock}>
          <Text style={styles.label}>{t('reviews.ratingLabel')}</Text>
          <StarRating
            value={rating}
            size={32}
            onChange={(value) => {
              setRating(value);
              setRatingError(null);
            }}
          />
          {ratingError ? (
            <Text accessibilityRole="alert" style={styles.fieldError}>
              {ratingError}
            </Text>
          ) : null}
        </View>

        <AppInput
          label={t('reviews.commentLabel')}
          placeholder={t('reviews.commentPlaceholder')}
          value={comment}
          multiline
          onChangeText={setComment}
        />
      </Card>

      <AppButton
        title={submitting ? t('common.submitting') : t('reviews.submitButton')}
        loading={submitting}
        onPress={handleSubmit}
      />
      <AppButton
        title={t('common.cancel')}
        variant="secondary"
        disabled={submitting}
        onPress={() => navigation?.goBack?.()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary },
  formCard: { gap: tokens.spacing.lg },
  ratingBlock: { gap: 8 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  fieldError: { fontSize: 12, color: tokens.colors.error },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  errorText: { fontSize: 13, color: tokens.colors.error },
  successCard: { gap: tokens.spacing.md, padding: tokens.spacing.xl },
  successTitle: { fontSize: 20, fontWeight: '700', color: tokens.colors.success },
  successMessage: { fontSize: 14, color: tokens.colors.textSecondary },
});
