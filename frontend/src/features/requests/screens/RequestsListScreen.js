import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { StatusBadge } from '../../../components/StatusBadge';
import { ChipSelector } from '../../../components/ChipSelector';
import { LoadingState } from '../../../components/LoadingState';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { getErrorMessage } from '../../../i18n';
import { listRequests } from '../services/requestsApi';
import { EXACT_REQUEST_STATUSES } from '../utils/requestGating';

/**
 * Displays the user's tutoring requests and arrangements.
 * PRIVACY RULE: Never renders phone numbers or serviceAddress in list items.
 */
export function RequestsListScreen({ navigation }) {
  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listRequests(statusFilter ? { status: statusFilter } : {});
      const items = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
      setRequests(items);
    } catch (err) {
      setError(getErrorMessage(err?.code));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const filterOptions = [
    { value: '', label: t('requests.filterAll') },
    ...EXACT_REQUEST_STATUSES.map((status) => ({
      value: status,
      label: t(`statuses.${status}`),
    })),
  ];

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('requests.listTitle')}</Text>
        <Text style={styles.subtitle}>{t('requests.listSubtitle')}</Text>
      </View>

      <ChipSelector
        options={filterOptions}
        selected={statusFilter}
        single
        onChange={(next) => setStatusFilter(next || '')}
      />

      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState
          title={t('common.errorTitle')}
          message={error}
          onRetry={load}
        />
      ) : requests.length === 0 ? (
        <EmptyState
          icon="document-text-outline"
          title={t('requests.emptyTitle')}
          message={t('requests.emptyMessage')}
        />
      ) : (
        <View style={styles.list}>
          {requests.map((item) => {
            const subjectsText = Array.isArray(item.subjects) ? item.subjects.join(', ') : '';
            const counterpartName = item.tutorName || item.parentName || '';
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${counterpartName || t('requests.detailTitle')}, ${item.status}`}
                onPress={() => navigation?.navigate('RequestDetail', { requestId: item.id })}
              >
                <Card>
                  <View style={styles.cardTop}>
                    <Text style={styles.cardTitle}>
                      {counterpartName || subjectsText || t('requests.detailTitle')}
                    </Text>
                    <StatusBadge status={item.status} label={t(`statuses.${item.status}`)} />
                  </View>
                  {subjectsText ? <Text style={styles.meta}>{subjectsText}</Text> : null}
                  <Text style={styles.meta}>
                    {item.learnerGradeLevel}
                    {item.neighborhood ? ` • ${item.neighborhood}` : ''}
                  </Text>
                  {item.preferredSchedule ? (
                    <Text style={styles.metaMuted}>{item.preferredSchedule}</Text>
                  ) : null}
                </Card>
              </Pressable>
            );
          })}
        </View>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary },
  list: { gap: tokens.spacing.md },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: tokens.colors.textPrimary },
  meta: { fontSize: 13, color: tokens.colors.textSecondary },
  metaMuted: { fontSize: 12, color: tokens.colors.textMuted },
});
