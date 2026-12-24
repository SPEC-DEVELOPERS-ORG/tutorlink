import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { tokens } from '../theme/tokens';

export function StarRating({
  value = 0,
  count,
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
  const numericCount = Number(count);
  const stars = Array.from({ length: max }, (_, index) => index + 1);

  return (
    <View
      style={[styles.row, style]}
      accessibilityRole={interactive ? 'radiogroup' : 'text'}
      accessibilityLabel={
        accessibilityLabel || (count === undefined
          ? `Rated ${clampedValue} out of ${max} stars`
          : numericCount > 0 ? `${clampedValue.toFixed(1)} (${numericCount})` : 'New')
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
      {count !== undefined ? (
        <Text style={styles.ratingText}>{numericCount > 0 ? `${clampedValue.toFixed(1)} (${numericCount})` : 'New'}</Text>
      ) : null}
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
  ratingText: { color: tokens.colors.textSecondary, fontWeight: '600', marginLeft: tokens.spacing.xs },
});

export default StarRating;
