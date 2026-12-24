import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../theme/tokens';
import { Card } from './Card';

export function ErrorState({
  title = 'Something went wrong',
  message = 'Something went wrong.',
  retryLabel = 'Retry',
  onRetry,
  style,
}) {
  return (
    <Card style={[styles.container, style]}>
      <View style={styles.content} accessibilityRole="alert">
        <View style={styles.iconCircle}>
          <Ionicons name="alert-circle-outline" size={28} color={tokens.colors.error} />
        </View>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
      {typeof onRetry === 'function' ? (
        <View style={styles.actionWrap}>
          <Pressable accessibilityRole="button" accessibilityLabel={retryLabel} onPress={onRetry} style={styles.retryButton}>
            <Text style={styles.retryText}>{retryLabel}</Text>
          </Pressable>
        </View>
      ) : null}
    </Card>
  );
}

export default ErrorState;

const styles = StyleSheet.create({
  container: {
    borderColor: tokens.colors.errorBg,
    paddingVertical: tokens.spacing.xl,
    paddingHorizontal: tokens.spacing.lg,
    gap: tokens.spacing.md,
  },
  content: {
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: tokens.radii.full,
    backgroundColor: tokens.colors.errorBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: tokens.spacing.xs,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: tokens.colors.error,
    textAlign: 'center',
  },
  message: {
    fontSize: 14,
    color: tokens.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  actionWrap: {
    alignSelf: 'stretch',
  },
  retryButton: {
    alignItems: 'center',
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.md,
    borderWidth: 1,
    paddingVertical: tokens.spacing.sm,
  },
  retryText: { color: tokens.colors.primary, fontWeight: '700' },
});
