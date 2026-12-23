import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { getAdministratorReports, moderateAdministratorReview } from '../../services/api/adminApi';
import Button from '../../components/ui/Button';
import ConfirmModal from '../../components/ui/ConfirmModal';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import StatusBadge from '../../components/ui/StatusBadge';

const idOf = (report) => report?.id || report?._id || '';
const isReviewReport = (report) => ['review', 'reviews'].includes(String(report?.targetType || '').toLowerCase());
const reviewOf = (report) => report?.review || report?.reportedReview || report?.target || null;

export default function ReviewModerationPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdministratorReports();
      if (!Array.isArray(data)) throw new Error('The report endpoint did not return a report array.');
      setReports(data);
    } catch (requestError) {
      setReports([]);
      setError(requestError.message || 'Unable to load reported reviews.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadReports(); }, [loadReports]);

  const reviewReports = useMemo(() => reports.filter(isReviewReport), [reports]);

  async function confirmModeration() {
    if (!action || !reason.trim()) return;
    setSaving(true);
    setError('');
    setActionError('');
    setNotice('');
    try {
      await moderateAdministratorReview(action.report.targetId, action.status, reason.trim());
      setNotice('Review moderation decision recorded.');
      setAction(null);
      await loadReports();
    } catch (requestError) {
      setActionError(requestError.message || 'The moderation decision was not recorded.');
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    { key: 'review', label: 'Reported review', render: (report) => {
      const review = reviewOf(report);
      if (!review) return `Review ${String(report.targetId || 'unavailable').slice(-8)} · content unavailable`;
      return `Review ${String(report.targetId || 'unavailable').slice(-8)} · ${review.rating ?? 'rating unavailable'} stars · ${review.comment || review.text || 'No written feedback'}`;
    } },
    { key: 'reason', label: 'Report category', render: (report) => String(report.reasonCategory || report.reason || 'Unavailable').replaceAll('_', ' ') },
    { key: 'explanation', label: 'Report details', render: (report) => report.explanation || 'No explanation provided' },
    { key: 'status', label: 'Report status', render: (report) => <StatusBadge status={report.status} /> },
    {
      key: 'actions', label: 'Actions', render: (report) => ['resolved', 'dismissed'].includes(String(report.status).toLowerCase())
        ? 'Closed'
        : !reviewOf(report)
          ? <span className="management-error">Review content is unavailable; moderation is disabled.</span>
        : (
          <div className="admin-row-actions">
            <Button variant="danger" onClick={() => { setAction({ report, status: 'hidden' }); setReason(''); setNotice(''); setActionError(''); }}>Hide review</Button>
            <Button variant="secondary" onClick={() => { setAction({ report, status: 'removed' }); setReason(''); setNotice(''); setActionError(''); }}>Remove review</Button>
          </div>
        ),
    },
  ];

  return (
    <div className="management-page">
      <PageHeader title="Review moderation" subtitle="Moderate reviews linked to reports. Decisions require a reason and are recorded by the backend." />
      {notice ? <p className="account-success" role="status">{notice}</p> : null}
      {error ? <ErrorState title="Review moderation unavailable" message={error} onRetry={loadReports} /> : null}
      {loading ? <Spinner label="Loading reported reviews..." /> : null}
      {!loading && !error && reviewReports.length === 0 ? <EmptyState title="No reported reviews" message="Review reports will appear here when submitted." /> : null}
      {!loading && !error && reviewReports.length > 0 ? <DataTable columns={columns} rows={reviewReports} getRowKey={(report, index) => idOf(report) || index} /> : null}
      <ConfirmModal
        open={Boolean(action)}
        title={action?.status === 'hidden' ? 'Hide reported review' : 'Remove reported review'}
        message="This action changes review visibility. Provide the moderation reason that should be recorded."
        confirmLabel={action?.status === 'hidden' ? 'Hide review' : 'Remove review'} confirmVariant="danger"
        reason={reason} onReasonChange={setReason} requireReason loading={saving}
        onCancel={() => setAction(null)} onConfirm={() => void confirmModeration()}
      >
        {actionError ? <p className="management-error" role="alert">{actionError}</p> : null}
      </ConfirmModal>
    </div>
  );
}
