import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppButton } from '../../../components/AppButton';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { ENV } from '../../../config/env';
import { useAuth } from '../../../context/AuthContext';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';

export function ParentAccountScreen({ navigation, user: userProp, onSignOut }) {
  const auth = useAuth();
  const user = userProp ?? auth?.user ?? null;
  const signOut = onSignOut ?? auth?.logout;

  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleConfirmSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut?.();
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

      {ENV.USE_MOCKS ? (
        <View style={styles.mockBanner} accessibilityRole="text">
          <Text style={styles.mockBannerText}>{t('parent.mockModeNotice')}</Text>
        </View>
      ) : null}

      <Card>
        <Text style={styles.label}>{t('parent.fullNameLabel')}</Text>
        <Text style={styles.value}>{user?.fullName || t('common.notProvided')}</Text>
        {user?.role ? (
          <View style={styles.row}>
            <Text style={styles.label}>{t('parent.roleLabel')}</Text>
            <Text style={styles.value}>{user.role}</Text>
          </View>
        ) : null}
        <Text style={styles.note}>{t('parent.privacyNote')}</Text>
      </Card>

      <Card style={styles.actionsCard}>
        <AppButton
          title={t('parent.viewProfileBtn')}
          variant="secondary"
          onPress={() => navigation?.navigate('ParentProfile')}
        />
        <AppButton
          title={t('parent.changePasswordBtn')}
          variant="secondary"
          onPress={() => navigation?.navigate('ChangePassword')}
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
        confirmVariant="danger"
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
  mockBanner: {
    backgroundColor: tokens.colors.warningBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.sm,
    borderWidth: 1,
    borderColor: tokens.colors.warning,
  },
  mockBannerText: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.warning,
  },
  row: { gap: 2, marginTop: tokens.spacing.sm },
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
