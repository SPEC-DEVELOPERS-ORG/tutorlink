import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { tokens } from '../../../theme/tokens';
import { t, getErrorMessage } from '../../../i18n';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notificationsApi';
import { getNotificationEventLabel } from '../utils/notificationLabels';

/**
 * Displays in-app notifications.
 * PRIVACY RULE: Never displays phone numbers or exact service addresses.
 */
export function NotificationsScreen({ navigation }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listNotifications();
      const list = Array.isArray(result) ? result : Array.isArray(result?.data) ? result.data : [];
      setItems(list);
    } catch (err) {
      setError(getErrorMessage(err?.code));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unreadCount = items.filter((item) => !item.isRead).length;

  const handleOpen = async (item) => {
    if (!item.isRead) {
      try {
        await markNotificationRead(item.id);
        setItems((prev) =>
          prev.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)),
        );
      } catch {
        // Keep navigation responsive; user can refresh.
      }
    }
    if (item.relatedResourceType === 'tutoringRequest' && item.relatedResourceId) {
      const routeNames = navigation?.getState?.()?.routeNames;
      if (!Array.isArray(routeNames) || routeNames.includes('RequestDetail')) {
        navigation?.navigate?.('RequestDetail', { requestId: item.relatedResourceId });
      }
    }
  };

  const handleMarkAll = async () => {
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((entry) => ({ ...entry, isRead: true })));
    } catch (err) {
      setError(getErrorMessage(err?.code));
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.title}>{t('notifications.title')}</Text>
          {unreadCount > 0 ? (
            <Text style={styles.unread}>
              {t('notifications.unreadCount', { count: unreadCount })}
            </Text>
          ) : null}
        </View>
        {unreadCount > 0 ? (
          <AppButton
            title={t('common.markAllRead')}
            variant="ghost"
            loading={markingAll}
            onPress={handleMarkAll}
          />
        ) : null}
      </View>

      {loading ? (
        <LoadingState message={t('common.loading')} />
      ) : error ? (
        <ErrorState
          title={t('notifications.errorTitle')}
          message={error}
          onRetry={load}
        />
      ) : items.length === 0 ? (
        <EmptyState
          icon="notifications-outline"
          title={t('notifications.emptyTitle')}
          message={t('notifications.emptyMessage')}
        />
      ) : (
        <View style={styles.list}>
          {items.map((item) => {
            const eventTitle = getNotificationEventLabel(item.eventType);
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`${eventTitle}${item.isRead ? '' : `, ${t('common.unread')}`}`}
                onPress={() => handleOpen(item)}
              >
                <Card style={!item.isRead && styles.unreadCard}>
                  <View style={styles.itemTop}>
                    <Text style={styles.itemTitle}>{eventTitle}</Text>
                    {!item.isRead ? <View style={styles.dot} /> : null}
                  </View>
                  <Text style={styles.message}>{item.message}</Text>
                  {item.createdAt ? (
                    <Text style={styles.date}>{new Date(item.createdAt).toLocaleString()}</Text>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  titleBlock: { flex: 1, gap: 2 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  unread: { fontSize: 12, fontWeight: '600', color: tokens.colors.primary },
  list: { gap: tokens.spacing.sm },
  unreadCard: { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.primaryLight },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '700', color: tokens.colors.textPrimary, flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: tokens.colors.primary },
  message: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
  date: { fontSize: 11, color: tokens.colors.textMuted },
});
