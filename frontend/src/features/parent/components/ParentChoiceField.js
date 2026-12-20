// TODO(SHARED): replace with frontend/src/components/AppSelect.js and ChipSelector.js once shared components exist.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';

export function ParentChoiceField({
  label,
  options = [],
  value,
  onChange,
  multiple = false,
  error,
  hint,
  testID,
}) {
  const selectedValues = multiple
    ? Array.isArray(value)
      ? value
      : []
    : [value].filter(Boolean);

  const toggleOption = (option) => {
    if (!multiple) {
      onChange?.(option);
      return;
    }
    const isSelected = selectedValues.includes(option);
    const nextValue = isSelected
      ? selectedValues.filter((item) => item !== option)
      : [...selectedValues, option];
    onChange?.(nextValue);
  };

  return (
    <View style={styles.container} testID={testID}>
      <Text style={styles.label}>{label}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={styles.options} accessibilityRole={multiple ? 'list' : undefined}>
        {options.map((option) => {
          const isSelected = selectedValues.includes(option);
          return (
            <Pressable
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              onPress={() => toggleOption(option)}
              style={[styles.option, isSelected && styles.optionSelected]}
            >
              <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: tokens.spacing.xs,
  },
  label: {
    ...typography.label,
  },
  hint: {
    ...typography.caption,
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.sm,
  },
  option: {
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.full,
    backgroundColor: tokens.colors.surface,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.sm,
  },
  optionSelected: {
    borderColor: tokens.colors.primary,
    backgroundColor: tokens.colors.primaryLight,
  },
  optionLabel: {
    color: tokens.colors.textSecondary,
    fontSize: 14,
  },
  optionLabelSelected: {
    color: tokens.colors.primaryDark,
    fontWeight: '600',
  },
  error: {
    color: tokens.colors.error,
    fontSize: 13,
  },
});
