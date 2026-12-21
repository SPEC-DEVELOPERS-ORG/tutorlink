import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { Card } from '../../../components/Card';
import { StatusBadge } from '../../../components/StatusBadge';
import { AppButton } from '../../../components/AppButton';
import { AppInput } from '../../../components/AppInput';
import { ConfirmModal } from '../../../components/ConfirmModal';
import { LoadingState } from '../../../components/LoadingState';
import { ErrorState } from '../../../components/ErrorState';
import { ReportModal } from '../components/ReportModal';
import { tokens } from '../../../theme/tokens';
import { t, getErrorMessage } from '../../../i18n';
import {
  acceptRequest,
  cancelArrangement,
  confirmArrangementCompletion,
  declineRequest,
  getRequestDetail,
  markArrangementComplete,
  rejectArrangementCompletion,
  updateServiceAddress,
  withdrawRequest,
} from '../services/requestsApi';
import {
  canEditServiceAddress,
  canViewContactDetails,
  getAllowedRequestActions,
} from '../utils/requestGating';

/**
 * Request & arrangement detail screen.
 * PRIVACY RULE: Fetches with `noStore: true`. Phone numbers and `serviceAddress`
 * are displayed ONLY when status is Accepted or Completion Pending and are never
 * persisted to device storage or logged.
 */
export function RequestDetailScreen({ navigation, route, user }) {
  const requestId = route?.params?.requestId;
  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [actionSuccess, setActionSuccess] = useState(null);
  const [busy, setBusy] = useState(false);

  const [pendingAction, setPendingAction] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReasonError, setCancelReasonError] = useState(null);

  const [serviceAddressDraft, setServiceAddressDraft] = useState('');
  const [serviceAddressError, setServiceAddressError] = useState(null);
  const [savingAddress, setSavingAddress] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const load = useCallback(async () => {
    if (!requestId) {
      setLoading(false);
      setError(getErrorMessage('NOT_FOUND'));
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const detail = await getRequestDetail(requestId);
      setRequest(detail);
      if (canViewContactDetails(detail?.status)) {
        setServiceAddressDraft(detail?.serviceAddress || '');
      } else {
        setServiceAddressDraft('');
      }
    } catch (err) {
      setError(getErrorMessage(err?.code));
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    load();
    return () => {
      // Ensure sensitive fields are cleared from component state on unmount.
      setServiceAddressDraft('');
    };
  }, [load]);

  const runAction = async (fn, successKey) => {
    setActionError(null);
    setActionSuccess(null);
    setBusy(true);
    try {
      const updated = await fn();
      if (updated && typeof updated === 'object') {
        setRequest(updated);
        if (!canViewContactDetails(updated.status)) {
          setServiceAddressDraft('');
        }
      } else {
        await load();
      }
      setActionSuccess(t(successKey));
      setPendingAction(null);
      setCancelReason('');
      setCancelReasonError(null);
    } catch (err) {
      setActionError(getErrorMessage(err?.code));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmAction = async () => {
    switch (pendingAction) {
      case 'accept':
        await runAction(() => acceptRequest(request.id), 'requests.actionSuccess.accepted');
        break;
      case 'decline':
        await runAction(() => declineRequest(request.id), 'requests.actionSuccess.declined');
        break;
      case 'withdraw':
        await runAction(() => withdrawRequest(request.id), 'requests.actionSuccess.withdrawn');
        break;
      case 'cancel':
        if (cancelReason.trim().length < 5) {
          setCancelReasonError(t('requests.confirmations.cancelReasonRequired'));
          return;
        }
        await runAction(
          () => cancelArrangement(request.id, cancelReason),
          'requests.actionSuccess.cancelled',
        );
        break;
      case 'markComplete':
        await runAction(
          () => markArrangementComplete(request.id),
          'requests.actionSuccess.completionRequested',
        );
        break;
      case 'confirmCompletion':
        await runAction(
          () => confirmArrangementCompletion(request.id),
          'requests.actionSuccess.completionConfirmed',
        );
        break;
      case 'rejectCompletion':
        await runAction(
          () => rejectArrangementCompletion(request.id),
          'requests.actionSuccess.completionRejected',
        );
        break;
      default:
        setPendingAction(null);
    }
  };

  const handleSaveAddress = async () => {
    if (serviceAddressDraft.trim().length < 5) {
      setServiceAddressError(t('requests.serviceAddressError'));
      return;
    }
    setServiceAddressError(null);
    setActionError(null);
    setActionSuccess(null);
    setSavingAddress(true);
    try {
      const updated = await updateServiceAddress(request.id, serviceAddressDraft);
      if (updated) setRequest(updated);
      setActionSuccess(t('requests.serviceAddressSaved'));
    } catch (err) {
      setActionError(getErrorMessage(err?.code));
    } finally {
      setSavingAddress(false);
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <LoadingState message={t('common.loading')} />
      </ScreenContainer>
    );
  }

  if (error || !request) {
    return (
      <ScreenContainer>
        <ErrorState
          title={t('requests.detailErrorTitle')}
          message={error || getErrorMessage('NOT_FOUND')}
          onRetry={load}
        />
      </ScreenContainer>
    );
  }

  const actions = getAllowedRequestActions(request, user);
  const showContact = canViewContactDetails(request.status);
  const editableAddress = canEditServiceAddress(request.status, user?.role);
  const reportTargetId = user?.role === 'parent' ? request.tutorId : request.parentId;

  const confirmConfig = pendingAction
    ? {
        accept: {
          title: t('requests.confirmations.acceptTitle'),
          message: t('requests.confirmations.acceptMessage'),
          confirmLabel: t('requests.actions.accept'),
          variant: 'primary',
        },
        decline: {
          title: t('requests.confirmations.declineTitle'),
          message: t('requests.confirmations.declineMessage'),
          confirmLabel: t('requests.actions.decline'),
          variant: 'danger',
        },
        withdraw: {
          title: t('requests.confirmations.withdrawTitle'),
          message: t('requests.confirmations.withdrawMessage'),
          confirmLabel: t('requests.actions.withdraw'),
          variant: 'danger',
        },
        cancel: {
          title: t('requests.confirmations.cancelTitle'),
          message: t('requests.confirmations.cancelMessage'),
          confirmLabel: t('requests.actions.cancel'),
          variant: 'danger',
        },
        markComplete: {
          title: t('requests.confirmations.markCompleteTitle'),
          message: t('requests.confirmations.markCompleteMessage'),
          confirmLabel: t('requests.actions.markComplete'),
          variant: 'primary',
        },
        confirmCompletion: {
          title: t('requests.confirmations.confirmCompletionTitle'),
          message: t('requests.confirmations.confirmCompletionMessage'),
          confirmLabel: t('requests.actions.confirmCompletion'),
          variant: 'primary',
        },
        rejectCompletion: {
          title: t('requests.confirmations.rejectCompletionTitle'),
          message: t('requests.confirmations.rejectCompletionMessage'),
          confirmLabel: t('requests.actions.rejectCompletion'),
          variant: 'danger',
        },
      }[pendingAction]
    : null;

  return (
    <ScreenContainer>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{t('requests.detailTitle')}</Text>
        <StatusBadge status={request.status} label={t(`statuses.${request.status}`)} />
      </View>

      {actionError ? (
        <View style={styles.errorBanner} accessibilityRole="alert">
          <Text style={styles.errorText}>{actionError}</Text>
        </View>
      ) : null}

      {actionSuccess ? (
        <View style={styles.successBanner} accessibilityRole="status">
          <Text style={styles.successText}>{actionSuccess}</Text>
        </View>
      ) : null}

      {request.status === 'Completion Pending' ? (
        <View style={styles.infoBanner} accessibilityRole="text">
          <Text style={styles.infoText}>{t('requests.completionNotice')}</Text>
        </View>
      ) : null}

      <Card style={styles.section}>
        <DetailRow label={t('requests.gradeLabel')} value={request.learnerGradeLevel} />
        <DetailRow
          label={t('requests.subjectsLabel')}
          value={Array.isArray(request.subjects) ? request.subjects.join(', ') : ''}
        />
        <DetailRow label={t('requests.neighborhoodLabel')} value={request.neighborhood} />
        <DetailRow label={t('requests.scheduleLabel')} value={request.preferredSchedule} />
        <DetailRow label={t('requests.academicNeedsLabel')} value={request.academicNeeds} />
        {request.languagePreference ? (
          <DetailRow label={t('requests.languageLabel')} value={request.languagePreference} />
        ) : null}
        {request.tutorGenderPreference ? (
          <DetailRow label={t('requests.genderPrefLabel')} value={request.tutorGenderPreference} />
        ) : null}
        {request.additionalRequirements ? (
          <DetailRow label={t('requests.additionalLabel')} value={request.additionalRequirements} />
        ) : null}
        {request.status === 'Cancelled' && request.cancelledBy ? (
          <DetailRow label={t('requests.cancelledByLabel')} value={request.cancelledBy} />
        ) : null}
        {request.status === 'Cancelled' && request.cancellationReason ? (
          <DetailRow
            label={t('requests.cancellationReasonLabel')}
            value={request.cancellationReason}
          />
        ) : null}
      </Card>

      <Card style={styles.section} testID="contact-gating-card">
        <Text style={styles.sectionTitle}>{t('requests.contactSectionTitle')}</Text>
        {showContact ? (
          <>
            <Text style={styles.note}>{t('requests.contactAvailableNote')}</Text>
            <DetailRow
              label={t('requests.otherPartyPhoneLabel')}
              value={request.otherPartyPhone || t('common.notProvided')}
            />
            {editableAddress ? (
              <View style={styles.addressForm}>
                <AppInput
                  label={t('requests.serviceAddressLabel')}
                  placeholder={t('requests.serviceAddressPlaceholder')}
                  value={serviceAddressDraft}
                  onChangeText={(text) => {
                    setServiceAddressDraft(text);
                    setServiceAddressError(null);
                  }}
                  error={serviceAddressError}
                />
                <AppButton
                  title={t('requests.serviceAddressSaveBtn')}
                  variant="secondary"
                  loading={savingAddress}
                  onPress={handleSaveAddress}
                />
              </View>
            ) : (
              <DetailRow
                label={t('requests.serviceAddressLabel')}
                value={request.serviceAddress || t('common.notProvided')}
              />
            )}
          </>
        ) : (
          <Text style={styles.note}>{t('requests.contactHiddenNote')}</Text>
        )}
      </Card>

      <View style={styles.actions}>
        {actions.accept ? (
          <AppButton title={t('requests.actions.accept')} onPress={() => setPendingAction('accept')} />
        ) : null}
        {actions.decline ? (
          <AppButton
            title={t('requests.actions.decline')}
            variant="danger"
            onPress={() => setPendingAction('decline')}
          />
        ) : null}
        {actions.withdraw ? (
          <AppButton
            title={t('requests.actions.withdraw')}
            variant="danger"
            onPress={() => setPendingAction('withdraw')}
          />
        ) : null}
        {actions.markComplete ? (
          <AppButton
            title={t('requests.actions.markComplete')}
            onPress={() => setPendingAction('markComplete')}
          />
        ) : null}
        {actions.confirmCompletion ? (
          <AppButton
            title={t('requests.actions.confirmCompletion')}
            onPress={() => setPendingAction('confirmCompletion')}
          />
        ) : null}
        {actions.rejectCompletion ? (
          <AppButton
            title={t('requests.actions.rejectCompletion')}
            variant="danger"
            onPress={() => setPendingAction('rejectCompletion')}
          />
        ) : null}
        {actions.cancel ? (
          <AppButton
            title={t('requests.actions.cancel')}
            variant="danger"
            onPress={() => setPendingAction('cancel')}
          />
        ) : null}
        {actions.leaveReview ? (
          <AppButton
            title={t('requests.actions.leaveReview')}
            onPress={() =>
              navigation?.navigate('ReviewForm', {
                requestId: request.id,
                tutorId: request.tutorId,
              })
            }
          />
        ) : null}
        {actions.report ? (
          <AppButton
            title={t('requests.actions.reportIssue')}
            variant="ghost"
            onPress={() => setReportOpen(true)}
          />
        ) : null}
      </View>

      {confirmConfig ? (
        <ConfirmModal
          visible={Boolean(pendingAction)}
          title={confirmConfig.title}
          message={confirmConfig.message}
          confirmLabel={confirmConfig.confirmLabel}
          variant={confirmConfig.variant}
          loading={busy}
          onConfirm={handleConfirmAction}
          onCancel={() => {
            setPendingAction(null);
            setCancelReasonError(null);
          }}
        >
          {pendingAction === 'cancel' ? (
            <AppInput
              label={t('requests.confirmations.cancelReasonLabel')}
              placeholder={t('requests.confirmations.cancelReasonPlaceholder')}
              value={cancelReason}
              multiline
              onChangeText={(text) => {
                setCancelReason(text);
                setCancelReasonError(null);
              }}
              error={cancelReasonError}
            />
          ) : null}
        </ConfirmModal>
      ) : null}

      <ReportModal
        visible={reportOpen}
        targetType="user"
        targetId={reportTargetId}
        onClose={() => setReportOpen(false)}
        onSubmitted={() => setActionSuccess(t('report.successMessage'))}
      />
    </ScreenContainer>
  );
}

function DetailRow({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value || t('common.notProvided')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 22, fontWeight: '700', color: tokens.colors.textPrimary, flex: 1 },
  section: { gap: tokens.spacing.md },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: tokens.colors.textPrimary },
  row: { gap: 2 },
  rowLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: tokens.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  rowValue: { fontSize: 14, color: tokens.colors.textPrimary, lineHeight: 20 },
  note: { fontSize: 12, color: tokens.colors.textMuted, lineHeight: 18 },
  addressForm: { gap: tokens.spacing.sm },
  actions: { gap: tokens.spacing.sm },
  errorBanner: {
    backgroundColor: tokens.colors.errorBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  errorText: { fontSize: 13, color: tokens.colors.error },
  successBanner: {
    backgroundColor: tokens.colors.successBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  successText: { fontSize: 13, color: tokens.colors.success },
  infoBanner: {
    backgroundColor: tokens.colors.infoBg,
    borderRadius: tokens.radii.md,
    padding: tokens.spacing.md,
  },
  infoText: { fontSize: 13, color: tokens.colors.info, lineHeight: 18 },
});
