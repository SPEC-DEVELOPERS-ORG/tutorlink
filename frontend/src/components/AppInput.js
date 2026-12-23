import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { tokens } from '../theme/tokens';

export function AppInput({ label, error, hint, isPassword = false, multiline, style, ...rest }) {
  const [hidden, setHidden] = useState(isPassword);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={tokens.colors.textMuted}
          secureTextEntry={isPassword ? hidden : false}
          multiline={multiline}
          style={[
            styles.input,
            multiline && styles.multiline,
            isPassword && styles.withToggle,
            error ? styles.inputError : null,
            style,
          ]}
          {...rest}
        />
        {isPassword ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((prev) => !prev)}
            style={styles.toggleBtn}
          >
            <Text style={styles.toggleText}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  inputRow: { position: 'relative', justifyContent: 'center' },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radii.md,
    backgroundColor: tokens.colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: tokens.colors.textPrimary,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  withToggle: { paddingRight: 64 },
  inputError: { borderColor: tokens.colors.error },
  toggleBtn: { position: 'absolute', right: 12, paddingVertical: 6, paddingHorizontal: 6 },
  toggleText: { fontSize: 12, fontWeight: '600', color: tokens.colors.primary },
  error: { fontSize: 12, color: tokens.colors.error },
  hint: { fontSize: 12, color: tokens.colors.textMuted },
});
