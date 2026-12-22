import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { StarRating } from '../../../components/StarRating';
import { LoadingState } from '../../../components/LoadingState';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { tokens } from '../../../theme/tokens';
import { t, getErrorMessage } from '../../../i18n';
import { listTutorReviews } from '../services/reviewsApi';

/**
 * Displays Visible reviews for a tutor.
 * PRIVACY RULE: Never shows parent phone numbers or service addresses.
 */
export function TutorReviewsScreen({ route }) {
  const tutorId = route?.params?.tutorId;
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!tutorId) {
      setReviews([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await listTutorReviews(tutorId);
      const items = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
      setReviews(items.filter((review) => review.moderationStatus !== 'Hidden'));
    } catch (err) {
      setError(getErrorMessage(err?.code));
    } finally {
      setLoading(false);
    }
  }, [tutorId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScreenContainer>
      <Text style={styles.title}>{t('reviews.listTitle')}</Text>
      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState title={t('common.errorTitle')} message={error} onRetry={load} />
      ) : reviews.length === 0 ? (
        <EmptyState
          icon="star-outline"
          title={t('reviews.emptyTitle')}
          message={t('reviews.emptyMessage')}
        />
      ) : (
        <View style={styles.list}>
          {reviews.map((review) => (
            <Card key={review.id}>
              <StarRating value={review.rating} size={18} />
              {review.comment ? <Text style={styles.comment}>{review.comment}</Text> : null}
              {review.createdAt ? (
                <Text style={styles.date}>{new Date(review.createdAt).toLocaleDateString()}</Text>
              ) : null}
            </Card>
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  list: { gap: tokens.spacing.md },
  comment: { fontSize: 14, color: tokens.colors.textPrimary, lineHeight: 20 },
  date: { fontSize: 12, color: tokens.colors.textMuted },
});
