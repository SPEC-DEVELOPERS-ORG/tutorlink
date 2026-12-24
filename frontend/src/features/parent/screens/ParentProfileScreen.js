import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { EmptyState } from '../../../components/EmptyState';
import { ENV } from '../../../config/env';
import { useAuth } from '../../../context/AuthContext';
import { tokens } from '../../../theme/tokens';
import { t } from '../../../i18n';
import { formatList } from '../../../utils/formatters';
import { useParentProfile } from '../hooks/useParentProfile';

export function ParentProfileScreen({ navigation, user: userProp }) {
  const auth = useAuth();
  const user = userProp ?? auth?.user ?? null;
  const { profile, loading, loadError, reload } = useParentProfile();

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message={t('common.loading')} />
      </ScreenContainer>
    );
  }

  if (loadError) {
    return (
      <ScreenContainer>
        <ErrorState
          title={t('parent.loadErrorTitle')}
          message={loadError}
          onRetry={reload}
        />
      </ScreenContainer>
    );
  }

  const hasProfile =
    profile && (profile.learnerGrade || profile.neighborhood || profile.subjects?.length);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('parent.profileTitle')}</Text>
        <Text style={styles.subtitle}>{t('parent.profileSubtitle')}</Text>
      </View>

      {ENV.USE_MOCKS ? (
        <View style={styles.mockBanner} accessibilityRole="text">
          <Text style={styles.mockBannerText}>{t('parent.mockModeNotice')}</Text>
        </View>
      ) : null}

      {user?.fullName ? (
        <Card>
          <Text style={styles.label}>{t('parent.fullNameLabel')}</Text>
          <Text style={styles.value}>{user.fullName}</Text>
          <Text style={styles.note}>{t('parent.privacyNote')}</Text>
        </Card>
      ) : null}

      {!hasProfile ? (
        <EmptyState
          icon="person-outline"
          title={t('parent.noProfileTitle')}
          message={t('parent.noProfileMessage')}
          actionLabel={t('parent.createProfileBtn')}
          onAction={() => navigation?.navigate('ParentProfileForm', { profile: null })}
        />
      ) : (
        <Card>
          <View style={styles.row}>
            <Text style={styles.label}>{t('parent.learnerGradeLabel')}</Text>
            <Text style={styles.value}>{profile.learnerGrade || t('common.notProvided')}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t('parent.neighborhoodLabel')}</Text>
            <Text style={styles.value}>{profile.neighborhood || t('common.notProvided')}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.label}>{t('parent.subjectsLabel')}</Text>
            <Text style={styles.value}>
              {formatList(profile.subjects, t('common.notProvided'))}
            </Text>
          </View>
          <AppButton
            title={t('parent.editProfile')}
            variant="secondary"
            onPress={() => navigation?.navigate('ParentProfileForm', { profile })}
            style={styles.topGap}
          />
        </Card>
      )}

      <AppButton
        title={t('parent.accountSettings')}
        variant="secondary"
        onPress={() => navigation?.navigate('ParentAccount')}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { gap: 4 },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  subtitle: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 18 },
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
  row: { gap: 2, paddingVertical: 4 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: { fontSize: 15, color: tokens.colors.textPrimary, fontWeight: '500' },
  note: { fontSize: 12, color: tokens.colors.textMuted, marginTop: 4 },
  topGap: { marginTop: tokens.spacing.sm },
});
