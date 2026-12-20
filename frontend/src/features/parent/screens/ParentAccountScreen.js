import { useEffect } from 'react';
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

export function ParentAccountScreen({ navigation, user, onChangePassword }) {
  const hasUser = Boolean(user);
  const { profile, loading, loadError, reload } = useParentProfile({ enabled: hasUser });

  useEffect(() => {
    if (!hasUser || !navigation?.addListener) return undefined;
    const unsubscribeFocus = navigation.addListener('focus', reload);
    return () => {
      if (typeof unsubscribeFocus === 'function') unsubscribeFocus();
    };
  }, [hasUser, navigation, reload]);

  if (!user) {
    return (
      <ParentScreenContainer testID="parent-account-screen">
        <Text style={styles.title}>{parentStrings.account.title}</Text>
        <ParentEmptyView
          title={parentStrings.account.accountUnavailableTitle}
          message={parentStrings.account.accountUnavailableMessage}
        />
      </ParentScreenContainer>
    );
  }

  const canChangePassword =
    typeof onChangePassword === 'function' || typeof navigation?.navigate === 'function';

  const handleChangePassword = () => {
    if (typeof onChangePassword === 'function') {
      onChangePassword();
      return;
    }
    navigation?.navigate?.('ChangePassword');
  };

  const profileValue = (value) => value || parentStrings.common.notProvided;

  return (
    <ParentScreenContainer testID="parent-account-screen">
      <Text style={styles.title}>{parentStrings.account.title}</Text>

      <View style={styles.card}>
        <InfoRow
          label={parentStrings.account.fullNameLabel}
          value={user.fullName || parentStrings.account.fullNameUnavailable}
        />
        <Text style={styles.note}>{parentStrings.account.note}</Text>
      </View>

      <View style={styles.actions}>
        <ParentButton
          title={parentStrings.account.viewProfileButton}
          onPress={() => navigation?.navigate?.('ParentProfile')}
          testID="parent-account-view-profile-button"
        />
        <ParentButton
          title={parentStrings.account.changePasswordButton}
          variant="secondary"
          onPress={handleChangePassword}
          disabled={!canChangePassword}
          testID="parent-account-change-password-button"
        />
      </View>

      <Text style={styles.sectionTitle}>{parentStrings.account.profileSummaryTitle}</Text>
      {loading ? (
        <ParentLoadingView message={parentStrings.profile.loading} />
      ) : loadError ? (
        <ParentErrorView
          title={parentStrings.account.profileSummaryError}
          message={loadError.message || parentStrings.profile.loadErrorMessage}
          actionLabel={parentStrings.common.retry}
          onAction={reload}
        />
      ) : !profile ? (
        <Text style={styles.emptyText}>{parentStrings.account.profileSummaryEmpty}</Text>
      ) : (
        <View style={styles.card}>
          <InfoRow
            label={parentStrings.profile.learnerGradeLabel}
            value={profileValue(profile.learnerGrade)}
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
            value={profileValue(profile.neighborhood)}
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
  sectionTitle: {
    ...typography.h3,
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
  note: {
    ...typography.caption,
  },
  actions: {
    gap: tokens.spacing.sm,
  },
  emptyText: {
    ...typography.body,
  },
});
