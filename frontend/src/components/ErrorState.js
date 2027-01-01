import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../theme/tokens';
import { AppButton } from './AppButton';
import { Card } from './Card';

export function ErrorState({
  title = 'Something went wrong',
  message,
  retryLabel = 'Retry',
  onRetry,
  style,
}) {
  return (
    <Card style={[styles.container, style]}>
      <View style={styles.content} accessibilityRole="alert">
        <View
          style={styles.iconCircle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Ionicons name="alert-circle-outline" size={28} color={tokens.colors.error} />
        </View>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
      {typeof onRetry === 'function' ? (
        <View style={styles.actionWrap}>
          <AppButton title={retryLabel} variant="secondary" onPress={onRetry} />
        </View>
      ) : null}
    </Card>
  );
}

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
});
