import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { tokens } from '../theme/tokens';

export function LoadingState({ message, label }) {
  const text = label ?? message ?? 'Loading...';
  return (
    <View style={styles.box} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={tokens.colors.primary} />
      <Text style={styles.desc}>{text}</Text>
    </View>
  );
}

export default LoadingState;

const styles = StyleSheet.create({
  box: {
    padding: tokens.spacing.xl,
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radii.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    alignItems: 'center',
    gap: tokens.spacing.sm,
  },
  desc: { fontSize: 14, color: tokens.colors.textSecondary, textAlign: 'center' },
});
