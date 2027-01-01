import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../theme/tokens';

/**
 * Displays credential-verification status separately from profile approval.
 * Uses the exact documented labels: "Credentials reviewed" and "Not yet verified".
 * Credential review confirms document review only and is not a background check.
 */
export function CredentialBadge({ status, showNote, style }) {
  const normalized = String(status || '').trim().toLowerCase();
  const isReviewed = normalized === 'verified';
  const label = isReviewed ? 'Credentials reviewed' : 'Not yet verified';
  const shouldShowNote = showNote !== undefined ? showNote : isReviewed;

  return (
    <View style={[styles.wrapper, style]}>
      <View
        style={[styles.badge, isReviewed ? styles.reviewedBadge : styles.unverifiedBadge]}
        accessibilityRole="text"
        accessibilityLabel={label}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons
            name={isReviewed ? 'document-text-outline' : 'time-outline'}
            size={14}
            color={isReviewed ? tokens.colors.secondary : tokens.colors.textSecondary}
          />
        </View>
        <Text
          style={[styles.text, isReviewed ? styles.reviewedText : styles.unverifiedText]}
        >
          {label}
        </Text>
      </View>
      {shouldShowNote ? (
        <Text style={styles.note}>
          Reviewed by TutorLink administrators (document review only; not a background check or safety guarantee).
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignSelf: 'flex-start',
    gap: tokens.spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: tokens.spacing.sm + 2,
    paddingVertical: tokens.spacing.xs,
    borderRadius: tokens.radii.full,
    borderWidth: 1,
  },
  reviewedBadge: {
    backgroundColor: tokens.colors.secondaryLight,
    borderColor: tokens.colors.secondary,
  },
  unverifiedBadge: {
    backgroundColor: tokens.colors.surfaceMuted,
    borderColor: tokens.colors.borderStrong,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
  reviewedText: {
    color: tokens.colors.secondary,
  },
  unverifiedText: {
    color: tokens.colors.textSecondary,
  },
  note: {
    fontSize: 11,
    color: tokens.colors.textMuted,
    lineHeight: 15,
  },
});
