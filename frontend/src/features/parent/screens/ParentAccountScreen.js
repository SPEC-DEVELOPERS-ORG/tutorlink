import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppButton } from '../../../components/AppButton';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';

export function ParentAccountScreen({ navigation, user, onSignOut }) {
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await onSignOut?.();
    } finally {
      setSigningOut(false);
      setConfirmSignOut(false);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('parent.accountSettings')}</Text>
      </View>

      <Card>
        <Text style={styles.label}>{t('parent.fullNameLabel')}</Text>
        <Text style={styles.value}>{user?.fullName || t('common.notProvided')}</Text>
        <Text style={styles.note}>{t('parent.privacyNote')}</Text>
      </Card>

      <Card style={styles.actionsCard}>
        <AppButton
          title={t('parent.changePasswordBtn')}
          variant="secondary"
          onPress={() => navigation?.navigate('ChangePassword')}
        />
        <AppButton
          title={t('parent.helpBtn')}
          variant="secondary"
          onPress={() => navigation?.navigate('Help')}
        />
        <AppButton
          title={t('parent.signOutBtn')}
          variant="danger"
          onPress={() => setConfirmSignOut(true)}
        />
      </Card>

      <ConfirmModal
        visible={confirmSignOut}
        title={t('parent.signOutTitle')}
        message={t('parent.signOutMessage')}
        confirmLabel={t('parent.signOutBtn')}
        variant="danger"
        loading={signingOut}
        onConfirm={handleConfirmSignOut}
        onCancel={() => setConfirmSignOut(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: { fontSize: 15, color: tokens.colors.textPrimary, fontWeight: '500' },
  note: { fontSize: 12, color: tokens.colors.textMuted, marginTop: 4 },
  actionsCard: { gap: tokens.spacing.sm },
});
