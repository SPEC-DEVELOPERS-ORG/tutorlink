import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card } from '../../../components/Card';
import { StatusBadge } from '../../../components/StatusBadge';
import { formatDate, formatList } from '../../../utils/formatters';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';

/**
 * Displays a summary card for a tutoring request or arrangement.
 * PRIVACY RULE: Never displays phone numbers or exact service addresses.
 */
export function RequestCard({ request, onPress }) {
  if (!request) return null;

  const subjectsText = formatList(request.subjects, t('common.notProvided'));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${request.status || 'Pending'} request for ${subjectsText}`}
      onPress={() => onPress?.(request)}
      style={({ pressed }) => [pressed && styles.pressed]}
    >
      <Card>
        <View style={styles.topRow}>
          <Text style={styles.grade} numberOfLines={1}>
            {request.learnerGradeLevel || t('common.notProvided')}
          </Text>
          <StatusBadge status={request.status || 'Pending'} type="request" />
        </View>

        <Text style={styles.subjects} numberOfLines={2}>
          {subjectsText}
        </Text>

        <View style={styles.metaRow}>
          <Text style={styles.meta} numberOfLines={1}>
            {request.neighborhood || t('common.notProvided')}
          </Text>
          <Text style={styles.metaDot}>•</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {request.preferredSchedule || t('common.notProvided')}
          </Text>
        </View>

        {request.createdAt ? (
          <Text style={styles.date}>{formatDate(request.createdAt)}</Text>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  grade: {
    fontSize: 15,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
    flex: 1,
  },
  subjects: {
    fontSize: 14,
    fontWeight: '500',
    color: tokens.colors.textSecondary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  meta: {
    fontSize: 12,
    color: tokens.colors.textMuted,
    flexShrink: 1,
  },
  metaDot: {
    fontSize: 12,
    color: tokens.colors.borderStrong,
  },
  date: {
    fontSize: 11,
    color: tokens.colors.textMuted,
  },
});
