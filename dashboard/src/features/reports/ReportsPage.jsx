import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { decideAdministratorReport, getAdministratorReports } from '../../services/api/adminApi';
import Button from '../../components/ui/Button';
import ConfirmModal from '../../components/ui/ConfirmModal';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import StatusBadge from '../../components/ui/StatusBadge';

const idOf = (report) => report?.id || report?._id || '';
const levelOf = (report) => Number(report?.handlingLevel || report?.level || 1);
const dateOf = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : '—';
};

export default function ReportsPage() {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [statusFilter, setStatusFilter] = useState('open');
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
      setError(requestError.message || 'Unable to load reports.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadReports(); }, [loadReports]);

  const visibleReports = useMemo(() => reports
    .filter((report) => statusFilter === 'all' || (statusFilter === 'open' ? !['resolved', 'dismissed'].includes(String(report.status).toLowerCase()) : String(report.status).toLowerCase() === statusFilter))
    .sort((a, b) => levelOf(b) - levelOf(a) || new Date(a.createdAt || 0) - new Date(b.createdAt || 0)), [reports, statusFilter]);

  async function confirmAction() {
    if (!action || !reason.trim()) return;
    setSaving(true);
    setError('');
    setActionError('');
    setNotice('');
    try {
      await decideAdministratorReport(idOf(action.report), action.decision, reason.trim());
      setNotice('Report handling decision recorded.');
      setAction(null);
      await loadReports();
    } catch (requestError) {
      setActionError(requestError.message || 'The report decision was not recorded.');
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    { key: 'level', label: 'Priority', render: (report) => <StatusBadge status={levelOf(report) === 3 ? 'Urgent' : levelOf(report) === 2 ? 'Safety concern' : 'Standard'} /> },
    { key: 'target', label: 'Reported item', render: (report) => `${report.targetType || 'Target'}${report.targetId ? ` · ${String(report.targetId).slice(-8)}` : ''}` },
    { key: 'reason', label: 'Category', render: (report) => String(report.reasonCategory || report.reason || 'Reason unavailable').replaceAll('_', ' ') },
    { key: 'explanation', label: 'Explanation', render: (report) => report.explanation || 'No explanation provided' },
    { key: 'created', label: 'Submitted', render: (report) => dateOf(report.createdAt) },
    { key: 'status', label: 'Status', render: (report) => <StatusBadge status={report.status} /> },
    {
      key: 'actions', label: 'Actions', render: (report) => {
        const open = !['resolved', 'dismissed'].includes(String(report.status).toLowerCase());
        return open ? (
          <div className="admin-row-actions">
            <Button variant="secondary" onClick={() => { setAction({ report, decision: 'dismiss' }); setReason(''); setNotice(''); setActionError(''); }}>Dismiss</Button>
            <Button variant="secondary" onClick={() => { setAction({ report, decision: 'warn' }); setReason(''); setNotice(''); setActionError(''); }}>Warn</Button>
            <Button variant="secondary" onClick={() => { setAction({ report, decision: 'requestCorrections' }); setReason(''); setNotice(''); setActionError(''); }}>Request corrections</Button>
            <Button variant="danger" onClick={() => { setAction({ report, decision: 'suspend' }); setReason(''); setNotice(''); setActionError(''); }}>Suspend account</Button>
          </div>
        ) : <span>Closed</span>;
      },
    },
  ];

  return (
    <div className="management-page">
      <PageHeader title="Reports" subtitle="Review reports in safety priority order and record an auditable outcome." />
      <p className="management-note management-warning">TutorLink is not an emergency service. Level 3 reports require immediate safeguarding escalation and the reporter should be directed to police or emergency services.</p>
      {notice ? <p className="account-success" role="status">{notice}</p> : null}
      {error ? <ErrorState title="Report queue unavailable" message={error} onRetry={loadReports} /> : null}
      <div className="management-toolbar">
        <label htmlFor="report-status">Show reports</label>
        <select id="report-status" className="management-filter" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="open">Open reports</option><option value="all">All reports</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option>
        </select>
        <span className="management-summary">{reports.filter((report) => levelOf(report) > 1 && !['resolved', 'dismissed'].includes(String(report.status).toLowerCase())).length} safety or urgent reports open</span>
      </div>
      {loading ? <Spinner label="Loading reports..." /> : null}
      {!loading && !error && reports.length === 0 ? <EmptyState title="No reports" message="There are no reports in the administrator queue." /> : null}
      {!loading && !error && reports.length > 0 ? <DataTable columns={columns} rows={visibleReports} getRowKey={(report, index) => idOf(report) || index} emptyMessage="No reports match this status." /> : null}
      <ConfirmModal
        open={Boolean(action)}
        title={`Confirm report action: ${action?.decision || ''}`}
        message="The reporter’s identity is not shown. Provide the reason that should be recorded with this decision."
        confirmLabel="Record decision" confirmVariant={action?.decision === 'suspend' ? 'danger' : 'primary'}
        reason={reason} onReasonChange={setReason} requireReason loading={saving}
        onCancel={() => setAction(null)} onConfirm={() => void confirmAction()}
      >
        {actionError ? <p className="management-error" role="alert">{actionError}</p> : null}
      </ConfirmModal>
    </div>
  );
}
