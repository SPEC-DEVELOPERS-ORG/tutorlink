// TODO(SHARED): replace with frontend/src/components/{LoadingState,ErrorState,EmptyState}.js once shared components exist.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';
import { ParentButton } from './ParentButton';

export function ParentLoadingView({ message }) {
  return (
    <View style={styles.container} testID="parent-loading-state">
      <ActivityIndicator color={tokens.colors.primary} />
      {message ? <Text style={styles.message}>{message}</Text> : null}
    </View>
  );
}

export function ParentErrorView({ title, message, actionLabel, onAction }) {
  return (
    <View style={styles.container} testID="parent-error-state">
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <ParentButton title={actionLabel} onPress={onAction} testID="parent-error-action" />
      ) : null}
    </View>
  );
}

export function ParentEmptyView({ title, message, actionLabel, onAction }) {
  return (
    <View style={styles.container} testID="parent-empty-state">
      <Text style={styles.title}>{title}</Text>
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {actionLabel && onAction ? (
        <ParentButton title={actionLabel} onPress={onAction} testID="parent-empty-action" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xl,
    paddingHorizontal: tokens.spacing.lg,
  },
  title: {
    ...typography.h2,
    textAlign: 'center',
  },
  message: {
    ...typography.body,
    textAlign: 'center',
  },
});
