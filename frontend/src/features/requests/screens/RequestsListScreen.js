import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppButton } from '../../../components/AppButton';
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

function extractPagination(result, fallbackPage) {
  const pagination = result?.pagination;
  if (!pagination || typeof pagination !== 'object') {
    return { page: fallbackPage, totalPages: fallbackPage };
  }
  return {
    page: Number(pagination.page) || fallbackPage,
    totalPages: Number(pagination.totalPages) || fallbackPage,
  };
}

/**
 * Displays the authenticated parent's or tutor's tutoring requests & arrangements.
 * PRIVACY RULE: Never shows phone numbers or exact service addresses on the list screen.
 */
export function RequestsListScreen({ navigation, role: roleProp }) {
  const auth = useAuth();
  const role = roleProp ?? auth?.user?.role ?? 'parent';
  const loadIdRef = useRef(0);
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async (targetPage = 1, append = false) => {
    const requestId = ++loadIdRef.current;
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const result = await listRequests({ page: targetPage, limit: 20 });
      if (requestId !== loadIdRef.current) return;
      const nextItems = extractItems(result);
      const nextPagination = extractPagination(result, targetPage);
      setItems((prev) => {
        if (!append) return nextItems;
        const seen = new Set(prev.map((entry) => entry.id));
        return [...prev, ...nextItems.filter((entry) => !seen.has(entry.id))];
      });
      setPage(nextPagination.page);
      setTotalPages(nextPagination.totalPages);
    } catch (err) {
      if (requestId !== loadIdRef.current) return;
      setError(getErrorMessage(err?.code, err?.message));
    } finally {
      if (requestId === loadIdRef.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    load(1, false);
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      load(1, false);
    }, [load]),
  );

  const isTutor = role === 'tutor';
  const hasMore = page < totalPages;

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
          {hasMore ? (
            <AppButton
              title={loadingMore ? t('common.loading') : 'Load More'}
              variant="secondary"
              loading={loadingMore}
              disabled={loadingMore}
              onPress={() => load(page + 1, true)}
            />
          ) : null}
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
