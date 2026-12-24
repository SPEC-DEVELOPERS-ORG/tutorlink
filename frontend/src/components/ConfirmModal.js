import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { tokens } from '../theme/tokens';
import { AppButton } from './AppButton';
import { Card } from './Card';

export function ConfirmModal({
  visible = false,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  confirmVariant = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      visible={Boolean(visible)}
      transparent
      animationType="fade"
      accessibilityViewIsModal
      accessibilityLabel={title || 'Confirmation dialog'}
      onRequestClose={loading ? undefined : onCancel}
    >
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no"
          focusable={false}
          disabled={loading}
          onPress={onCancel}
        />
        <Card style={styles.dialog}>
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {message ? <Text style={styles.message}>{message}</Text> : null}
          <View style={styles.actions}>
            <AppButton
              title={cancelLabel}
              variant="secondary"
              disabled={loading}
              onPress={onCancel}
              style={styles.button}
            />
            <AppButton
              title={confirmLabel}
              variant={confirmVariant}
              loading={loading}
              onPress={onConfirm}
              style={styles.button}
            />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: tokens.spacing.xl,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    gap: tokens.spacing.md,
    padding: tokens.spacing.xl,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: tokens.colors.textPrimary,
  },
  message: {
    fontSize: 14,
    color: tokens.colors.textSecondary,
    lineHeight: 20,
  },
  actions: {
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.xs,
  },
  button: {
    flex: 1,
  },
});
