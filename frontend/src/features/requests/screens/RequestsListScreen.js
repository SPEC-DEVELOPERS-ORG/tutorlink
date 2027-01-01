import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { LoadingState } from '../../../components/LoadingState';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { useAuth } from '../../../context/AuthContext';
import { getErrorMessage, t } from '../../../i18n';
import { tokens } from '../../../theme/tokens';
import { listRequests } from '../services/requestsApi';
import { RequestCard } from '../components/RequestCard';

function extractItems(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  return [];
}

/**
 * Displays the authenticated parent's or tutor's tutoring requests & arrangements.
 * PRIVACY RULE: Never shows phone numbers or exact service addresses on the list screen.
 */
export function RequestsListScreen({ navigation, role: roleProp }) {
  const auth = useAuth();
  const role = roleProp ?? auth?.user?.role ?? 'parent';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listRequests({ page: 1, limit: 20 });
      setItems(extractItems(result));
    } catch (err) {
      setError(getErrorMessage(err?.code, err?.message));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const isTutor = role === 'tutor';

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>
          {isTutor ? t('requests.tutorTitle') : t('requests.parentTitle')}
        </Text>
        <Text style={styles.subtitle}>
          {isTutor ? t('requests.tutorSubtitle') : t('requests.parentSubtitle')}
        </Text>
      </View>

      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState
          title={t('requests.loadErrorTitle')}
          message={error}
          onRetry={load}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title={t('requests.emptyTitle')}
          message={isTutor ? t('requests.tutorEmptyMessage') : t('requests.parentEmptyMessage')}
        />
      ) : (
        <View style={styles.list}>
          {items.map((item) => (
            <RequestCard
              key={item.id}
              request={item}
              onPress={() => navigation?.navigate('RequestDetail', { requestId: item.id })}
            />
          ))}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
  list: { gap: tokens.spacing.md },
});
