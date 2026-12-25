import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { StatusBadge } from '../../../components/StatusBadge';
import { AppButton } from '../../../components/AppButton';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { useAuth } from '../../../context/AuthContext';
import { formatDateTime, formatList } from '../../../utils/formatters';
import { getErrorMessage, t } from '../../../i18n';
import { tokens } from '../../../theme/tokens';
import {
  acceptRequest,
  cancelRequest,
  declineRequest,
  getRequestById,
  withdrawRequest,
} from '../services/requestsApi';
import {
  canViewPrivateContact,
  extractOtherPartyPhone,
  extractServiceAddress,
  getPermittedRequestActions,
} from '../utils/requestGating';

const ACTION_CONFIG = {
  accept: {
    fn: acceptRequest,
    titleKey: 'requests.actions.acceptTitle',
    messageKey: 'requests.actions.acceptMessage',
    confirmKey: 'requests.actions.acceptBtn',
    variant: 'primary',
  },
  decline: {
    fn: declineRequest,
    titleKey: 'requests.actions.declineTitle',
    messageKey: 'requests.actions.declineMessage',
    confirmKey: 'requests.actions.declineBtn',
    variant: 'danger',
  },
  withdraw: {
    fn: withdrawRequest,
    titleKey: 'requests.actions.withdrawTitle',
    messageKey: 'requests.actions.withdrawMessage',
    confirmKey: 'requests.actions.withdrawBtn',
    variant: 'danger',
  },
  cancel: {
    fn: cancelRequest,
    titleKey: 'requests.actions.cancelTitle',
    messageKey: 'requests.actions.cancelMessage',
    confirmKey: 'requests.actions.cancelBtn',
    variant: 'danger',
  },
};

/**
 * Displays a single tutoring request or arrangement and enforces B5 status-based actions.
 * Privacy rule: phone numbers and optional service address are displayed only when status
 * is Accepted or Completion Pending AND explicitly returned by GET /api/v1/requests/:id.
 */
export function RequestDetailScreen({ route, role: roleProp }) {
  const auth = useAuth();
  const role = roleProp ?? auth?.user?.role ?? 'parent';
  const requestId = route?.params?.requestId;

  const actionInFlightRef = useRef(false);
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [submittingAction, setSubmittingAction] = useState(false);

  const load = useCallback(async () => {
    if (!requestId) {
      setLoadError(t('requests.missingIdError'));
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await getRequestById(requestId);
      setRequest(data);
    } catch (err) {
      setLoadError(getErrorMessage(err?.code, err?.message));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirmAction = async () => {
    if (!pendingAction || actionInFlightRef.current) return;
    const config = ACTION_CONFIG[pendingAction];
    if (!config) return;

    actionInFlightRef.current = true;
    setSubmittingAction(true);
    setActionError(null);
    setActionSuccess(null);

    try {
      const updated = await config.fn(requestId);
      setRequest(updated);
      setActionSuccess(t('requests.actionSuccess'));
    } catch (err) {
      setActionError(getErrorMessage(err?.code, err?.message));
      if (err?.status === 409 || err?.code === 'INVALID_STATE_TRANSITION' || err?.code === 'CONFLICT') {
        try {
          const latest = await getRequestById(requestId);
          setRequest(latest);
        } catch {
          // Keep the conflict error banner visible if refresh also fails.
        }
      }
    } finally {
      actionInFlightRef.current = false;
      setSubmittingAction(false);
      setPendingAction(null);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message={t('common.loading')} />
      </ScreenContainer>
    );
  }

  if (loadError || !request) {
    return (
      <ScreenContainer>
        <ErrorState
          title={t('requests.detailErrorTitle')}
          message={loadError || t('requests.missingIdError')}
          onRetry={requestId ? load : undefined}
        />
      </ScreenContainer>
    );
  }

  const actions = getPermittedRequestActions(request.status, role);
  const hasAnyAction =
    actions.canAccept || actions.canDecline || actions.canWithdraw || actions.canCancel;
  const showContactSection = canViewPrivateContact(request.status, role);
  const otherPartyPhone = extractOtherPartyPhone(request, role);
  const serviceAddress = extractServiceAddress(request, role);
  const activeConfig = pendingAction ? ACTION_CONFIG[pendingAction] : null;

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <Text style={styles.title}>{t('requests.detailTitle')}</Text>
        <StatusBadge status={request.status} type="request" />
      </View>

      {actionError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorBannerText}>{actionError}</Text>
        </View>
      ) : null}

      {actionSuccess ? (
        <View style={styles.successBanner} accessibilityRole="text">
          <Text style={styles.successBannerText}>{actionSuccess}</Text>
        </View>
      ) : null}

      <Card style={styles.sectionCard}>
        <View style={styles.row}>
          <Text style={styles.label}>{t('requestForm.learnerGradeLabel')}</Text>
          <Text style={styles.value}>{request.learnerGradeLevel || t('common.notProvided')}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{t('requestForm.subjectsLabel')}</Text>
          <Text style={styles.value}>{formatList(request.subjects, t('common.notProvided'))}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{t('requestForm.academicNeedsLabel')}</Text>
          <Text style={styles.value}>{request.academicNeeds || t('common.notProvided')}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{t('requestForm.neighborhoodLabel')}</Text>
          <Text style={styles.value}>{request.neighborhood || t('common.notProvided')}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.label}>{t('requestForm.preferredScheduleLabel')}</Text>
          <Text style={styles.value}>{request.preferredSchedule || t('common.notProvided')}</Text>
        </View>
        {request.languagePreference ? (
          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.languagePreferenceLabel')}</Text>
            <Text style={styles.value}>{request.languagePreference}</Text>
          </View>
        ) : null}
        {request.tutorGenderPreference ? (
          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.genderPreferenceLabel')}</Text>
            <Text style={styles.value}>{request.tutorGenderPreference}</Text>
          </View>
        ) : null}
        {request.additionalRequirements ? (
          <View style={styles.row}>
            <Text style={styles.label}>{t('requestForm.additionalRequirementsLabel')}</Text>
            <Text style={styles.value}>{request.additionalRequirements}</Text>
          </View>
        ) : null}
        {request.createdAt ? (
          <View style={styles.row}>
            <Text style={styles.label}>{t('requestSubmission.submittedAtLabel')}</Text>
            <Text style={styles.value}>{formatDateTime(request.createdAt)}</Text>
          </View>
        ) : null}
      </Card>

      <Card style={styles.sectionCard}>
        <Text style={styles.sectionTitle}>{t('requests.contactSectionTitle')}</Text>
        {showContactSection && (otherPartyPhone || serviceAddress) ? (
          <>
            {otherPartyPhone ? (
              <View style={styles.row}>
                <Text style={styles.label}>{t('requests.phoneLabel')}</Text>
                <Text style={styles.value}>{otherPartyPhone}</Text>
              </View>
            ) : null}
            {serviceAddress ? (
              <View style={styles.row}>
                <Text style={styles.label}>{t('requests.serviceAddressLabel')}</Text>
                <Text style={styles.value}>{serviceAddress}</Text>
              </View>
            ) : null}
          </>
        ) : (
          <Text style={styles.privacyNote}>{t('requests.contactHiddenNotice')}</Text>
        )}
      </Card>

      {hasAnyAction ? (
        <Card style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>{t('requests.actionsTitle')}</Text>
          <View style={styles.actionsList}>
            {actions.canAccept ? (
              <AppButton
                title={t('requests.actions.acceptBtn')}
                disabled={submittingAction}
                onPress={() => setPendingAction('accept')}
              />
            ) : null}
            {actions.canDecline ? (
              <AppButton
                title={t('requests.actions.declineBtn')}
                variant="danger"
                disabled={submittingAction}
                onPress={() => setPendingAction('decline')}
              />
            ) : null}
            {actions.canWithdraw ? (
              <AppButton
                title={t('requests.actions.withdrawBtn')}
                variant="danger"
                disabled={submittingAction}
                onPress={() => setPendingAction('withdraw')}
              />
            ) : null}
            {actions.canCancel ? (
              <AppButton
                title={t('requests.actions.cancelBtn')}
                variant="danger"
                disabled={submittingAction}
                onPress={() => setPendingAction('cancel')}
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      <ConfirmModal
        visible={Boolean(activeConfig)}
        title={activeConfig ? t(activeConfig.titleKey) : ''}
        message={activeConfig ? t(activeConfig.messageKey) : ''}
        confirmLabel={activeConfig ? t(activeConfig.confirmKey) : t('common.confirm')}
        confirmVariant={activeConfig?.variant || 'primary'}
        loading={submittingAction}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingAction(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.spacing.sm,
  },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary },
  sectionCard: { gap: tokens.spacing.sm },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: tokens.colors.textPrimary },
  row: { gap: 2, paddingVertical: 2 },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  value: { fontSize: 15, color: tokens.colors.textPrimary, fontWeight: '500' },
  privacyNote: { fontSize: 13, color: tokens.colors.textSecondary, lineHeight: 19 },
  actionsList: { gap: tokens.spacing.sm },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  errorBannerText: { color: tokens.colors.error, fontSize: 13, fontWeight: '500' },
  successBanner: {
    backgroundColor: tokens.colors.successBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  successBannerText: { color: tokens.colors.success, fontSize: 13, fontWeight: '500' },
});
