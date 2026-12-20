import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { parentStrings } from '../constants/parentStrings';
import { useParentProfile } from '../hooks/useParentProfile';
import { ParentButton } from '../components/ParentButton';
import { ParentScreenContainer } from '../components/ParentScreenContainer';
import {
  ParentEmptyView,
  ParentErrorView,
  ParentLoadingView,
} from '../components/ParentStateView';
import { tokens } from '../../../theme/tokens';
import { typography } from '../../../theme/typography';

function InfoRow({ label, value }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export function ParentProfileScreen({ navigation, route, user }) {
  const routeSuccessMessage = route?.params?.successMessage;
  const [successMessage, setSuccessMessage] = useState(routeSuccessMessage ?? null);

  const {
    profile,
    loading,
    loadError,
    reload,
  } = useParentProfile({ reloadKey: route?.params?.refreshKey });

  useEffect(() => {
    if (!routeSuccessMessage) return;
    setSuccessMessage(routeSuccessMessage);
    navigation?.setParams?.({ successMessage: undefined });
  }, [navigation, routeSuccessMessage]);

  useEffect(() => {
    if (!navigation?.addListener) return undefined;
    const unsubscribeFocus = navigation.addListener('focus', reload);
    const unsubscribeBlur = navigation.addListener('blur', () => {
      setSuccessMessage(null);
    });
    return () => {
      if (typeof unsubscribeFocus === 'function') unsubscribeFocus();
      if (typeof unsubscribeBlur === 'function') unsubscribeBlur();
    };
  }, [navigation, reload]);

  const openForm = () => {
    navigation?.navigate?.('ParentProfileForm');
  };

  return (
    <ParentScreenContainer testID="parent-profile-screen">
      <Text style={styles.title}>{parentStrings.profile.title}</Text>
      <Text style={styles.subtitle}>{parentStrings.profile.subtitle}</Text>

      {successMessage ? (
        <Text style={styles.success} accessibilityLiveRegion="polite">
          {successMessage}
        </Text>
      ) : null}

      {loading ? (
        <ParentLoadingView message={parentStrings.profile.loading} />
      ) : loadError ? (
        <ParentErrorView
          title={parentStrings.profile.loadErrorTitle}
          message={loadError.message || parentStrings.profile.loadErrorMessage}
          actionLabel={parentStrings.common.retry}
          onAction={reload}
        />
      ) : !profile ? (
        <ParentEmptyView
          title={parentStrings.profile.emptyTitle}
          message={parentStrings.profile.emptyMessage}
          actionLabel={parentStrings.profile.createButton}
          onAction={openForm}
        />
      ) : (
        <View style={styles.card}>
          <InfoRow
            label={parentStrings.profile.accountNameLabel}
            value={user?.fullName || parentStrings.account.fullNameUnavailable}
          />
          <InfoRow
            label={parentStrings.profile.learnerGradeLabel}
            value={profile.learnerGrade || parentStrings.common.notProvided}
          />
          <InfoRow
            label={parentStrings.profile.subjectsLabel}
            value={
              Array.isArray(profile.subjects) && profile.subjects.length > 0
                ? profile.subjects.join(', ')
                : parentStrings.common.notProvided
            }
          />
          <InfoRow
            label={parentStrings.profile.neighborhoodLabel}
            value={profile.neighborhood || parentStrings.common.notProvided}
          />
          <ParentButton
            title={parentStrings.profile.editButton}
            onPress={openForm}
            testID="parent-profile-edit-button"
          />
        </View>
      )}
    </ParentScreenContainer>
  );
}

const styles = StyleSheet.create({
  title: {
    ...typography.h1,
  },
  subtitle: {
    ...typography.body,
  },
  success: {
    color: tokens.colors.success,
    backgroundColor: tokens.colors.successBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
    fontSize: 14,
  },
  card: {
    backgroundColor: tokens.colors.surface,
    borderRadius: tokens.radii.lg,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    padding: tokens.spacing.lg,
    gap: tokens.spacing.md,
  },
  infoRow: {
    gap: tokens.spacing.xs,
  },
  infoLabel: {
    ...typography.label,
  },
  infoValue: {
    ...typography.body,
    color: tokens.colors.textPrimary,
  },
});
