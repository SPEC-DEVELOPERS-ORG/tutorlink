import { StyleSheet, Text, View } from 'react-native';
import { tokens } from '../theme/tokens';

function normalizeStatusKey(status) {
  return String(status || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

const REQUEST_STATUS_STYLES = {
  pending: {
    label: 'Pending',
    bg: tokens.colors.warningBg,
    text: tokens.colors.warning,
  },
  accepted: {
    label: 'Accepted',
    bg: tokens.colors.infoBg,
    text: tokens.colors.info,
  },
  completion_pending: {
    label: 'Completion Pending',
    bg: tokens.colors.primaryLight,
    text: tokens.colors.primaryDark,
  },
  completed: {
    label: 'Completed',
    bg: tokens.colors.successBg,
    text: tokens.colors.success,
  },
  declined: {
    label: 'Declined',
    bg: tokens.colors.surfaceMuted,
    text: tokens.colors.textSecondary,
  },
  withdrawn: {
    label: 'Withdrawn',
    bg: tokens.colors.surfaceMuted,
    text: tokens.colors.textSecondary,
  },
  cancelled: {
    label: 'Cancelled',
    bg: tokens.colors.errorBg,
    text: tokens.colors.error,
  },
};

const PROFILE_STATUS_STYLES = {
  draft: {
    label: 'Draft',
    bg: tokens.colors.surfaceMuted,
    text: tokens.colors.textSecondary,
  },
  submitted: {
    label: 'Submitted',
    bg: tokens.colors.warningBg,
    text: tokens.colors.warning,
  },
  pending: {
    label: 'Pending Review',
    bg: tokens.colors.warningBg,
    text: tokens.colors.warning,
  },
  approved: {
    label: 'Approved',
    bg: tokens.colors.successBg,
    text: tokens.colors.success,
  },
  rejected: {
    label: 'Rejected',
    bg: tokens.colors.errorBg,
    text: tokens.colors.error,
  },
  changesrequested: {
    label: 'Changes Requested',
    bg: tokens.colors.warningBg,
    text: tokens.colors.warning,
  },
  changes_requested: {
    label: 'Changes Requested',
    bg: tokens.colors.warningBg,
    text: tokens.colors.warning,
  },
  corrections_requested: {
    label: 'Corrections Requested',
    bg: tokens.colors.warningBg,
    text: tokens.colors.warning,
  },
  suspended: {
    label: 'Suspended',
    bg: tokens.colors.errorBg,
    text: tokens.colors.error,
  },
};

export function StatusBadge({ status, type = 'request', label, style }) {
  const key = normalizeStatusKey(status);
  const compactKey = key.replace(/_/g, '');
  const map = type === 'profile' ? PROFILE_STATUS_STYLES : REQUEST_STATUS_STYLES;
  const config = map[key] || map[compactKey] || {
    label: status ? String(status) : 'Unknown',
    bg: tokens.colors.surfaceMuted,
    text: tokens.colors.textSecondary,
  };
  const displayLabel = label || config.label;

  return (
    <View
      style={[styles.badge, { backgroundColor: config.bg }, style]}
      accessibilityRole="text"
      accessibilityLabel={`Status: ${displayLabel}`}
    >
      <Text style={[styles.text, { color: config.text }]}>{displayLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: tokens.spacing.sm + 2,
    paddingVertical: tokens.spacing.xs,
    borderRadius: tokens.radii.full,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
