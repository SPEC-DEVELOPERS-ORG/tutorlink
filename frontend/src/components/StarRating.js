import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../theme/tokens';

export function StarRating({
  value = 0,
  max = 5,
  size = 20,
  onChange,
  disabled = false,
  accessibilityLabel,
  style,
}) {
  const interactive = typeof onChange === 'function' && !disabled;
  const numericValue = Number.isFinite(Number(value)) ? Number(value) : 0;
  const clampedValue = Math.max(0, Math.min(max, numericValue));
  const stars = Array.from({ length: max }, (_, index) => index + 1);

  return (
    <View
      style={[styles.row, style]}
      accessibilityRole={interactive ? 'radiogroup' : 'text'}
      accessibilityLabel={
        accessibilityLabel || `Rated ${clampedValue} out of ${max} stars`
      }
    >
      {stars.map((star) => {
        const filled = star <= Math.round(clampedValue);
        const iconName = filled ? 'star' : 'star-outline';
        const iconColor = filled ? tokens.colors.warning : tokens.colors.borderStrong;

        if (!interactive) {
          return (
            <View key={star} style={styles.star}>
              <Ionicons name={iconName} size={size} color={iconColor} />
            </View>
          );
        }

        return (
          <Pressable
            key={star}
            accessibilityRole="radio"
            accessibilityState={{ selected: filled }}
            accessibilityLabel={`Rate ${star} out of ${max} stars`}
            onPress={() => onChange(star)}
            hitSlop={6}
            style={({ pressed }) => [styles.star, pressed && styles.pressed]}
          >
            <Ionicons name={iconName} size={size} color={iconColor} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.spacing.xs,
  },
  star: {
    padding: 2,
  },
  pressed: {
    opacity: 0.7,
  },
});
