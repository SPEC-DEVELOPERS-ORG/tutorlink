import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getAdministratorUsers, issueAdministratorWarning, updateAdministratorUserStatus } from '../../services/api/adminApi';
import Button from '../../components/ui/Button';
import ConfirmModal from '../../components/ui/ConfirmModal';
import DataTable from '../../components/ui/DataTable';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import StatusBadge from '../../components/ui/StatusBadge';

const idOf = (user) => user?.id || user?._id || '';
const dateOf = (value) => {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : '—';
};

export default function UsersPage() {
  const { administrator } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('all');
  const [status, setStatus] = useState('all');
  const [detailsUser, setDetailsUser] = useState(null);
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const detailsDialogRef = useRef(null);
  const detailsTriggerRef = useRef(null);

  useEffect(() => {
    if (!detailsUser) return undefined;
    const dialog = detailsDialogRef.current;
    const trigger = detailsTriggerRef.current;
    const focusable = dialog?.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    (focusable?.[0] || dialog)?.focus();
    function handleKeyDown(event) {
      if (event.key !== 'Tab' || !dialog) return;
      const items = [...dialog.querySelectorAll('button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!items.length) { event.preventDefault(); dialog.focus(); return; }
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (trigger?.isConnected) trigger.focus();
    };
  }, [detailsUser]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getAdministratorUsers();
      if (!Array.isArray(data)) throw new Error('The documented user-list endpoint did not return a user array.');
      setUsers(data);
    } catch (requestError) {
      setUsers([]);
      setError(requestError.message || 'Unable to load registered users.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return users.filter((user) => {
      const matchesText = !needle || [user.fullName, user.phoneNumber, user.role]
        .some((value) => String(value || '').toLowerCase().includes(needle));
      return matchesText && (role === 'all' || user.role === role) && (status === 'all' || user.status === status);
    });
  }, [users, query, role, status]);

  function openAction(user, type, nextStatus) {
    setAction({ user, type, nextStatus });
    setReason('');
    setNotice('');
    setActionError('');
  }

  async function confirmAction() {
    if (!action || !reason.trim()) return;
    setSaving(true);
    setNotice('');
    try {
      if (action.type === 'warning') {
        await issueAdministratorWarning(idOf(action.user), reason.trim());
        setNotice(`Warning recorded for ${action.user.fullName}.`);
      } else {
        await updateAdministratorUserStatus(idOf(action.user), action.nextStatus, reason.trim());
        setNotice(`Account status updated for ${action.user.fullName}.`);
      }
      setAction(null);
      await loadUsers();
    } catch (requestError) {
      setActionError(requestError.message || 'The account action was not completed.');
    } finally {
      setSaving(false);
    }
  }

  const columns = [
    { key: 'name', label: 'Name', render: (user) => user.fullName || 'Name unavailable' },
    { key: 'phone', label: 'Phone', render: (user) => user.phoneNumber || '—' },
    { key: 'role', label: 'Role', render: (user) => user.role || '—' },
    { key: 'status', label: 'Status', render: (user) => <StatusBadge status={user.status} /> },
    { key: 'created', label: 'Registered', render: (user) => dateOf(user.createdAt) },
    {
      key: 'actions', label: 'Actions', render: (user) => {
        const isAdmin = ['admin', 'administrator'].includes(user.role);
        const isSelf = String(idOf(user)) === String(administrator?.id || administrator?._id || '');
        const canManage = !isAdmin && !isSelf;
        return (
          <div className="admin-row-actions">
            <Button variant="secondary" onClick={(event) => { detailsTriggerRef.current = event.currentTarget; setDetailsUser(user); }}>Details</Button>
            {canManage && user.status === 'active' ? <Button variant="danger" onClick={() => openAction(user, 'status', 'suspended')}>Suspend</Button> : null}
            {canManage && user.status === 'suspended' ? <Button variant="secondary" onClick={() => openAction(user, 'status', 'active')}>Reactivate</Button> : null}
            {canManage && user.status !== 'deactivated' ? <Button variant="danger" onClick={() => openAction(user, 'status', 'deactivated')}>Deactivate</Button> : null}
            {canManage && user.status === 'active' ? <Button variant="secondary" onClick={() => openAction(user, 'warning')}>Warn</Button> : null}
          </div>
        );
      },
    },
  ];

  return (
    <div className="management-page">
      <PageHeader title="User management" subtitle="Find registered users, inspect account details, and manage account status." />
      {notice ? <p className="account-success" role="status">{notice}</p> : null}
      {error ? <ErrorState title="User management unavailable" message={error} onRetry={loadUsers} /> : null}
      <div className="management-toolbar" aria-label="User filters">
        <input className="management-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name, phone, or role" aria-label="Search users" />
        <select className="management-filter" value={role} onChange={(event) => setRole(event.target.value)} aria-label="Filter by role">
          <option value="all">All roles</option><option value="parent">Parents</option><option value="tutor">Tutors</option><option value="administrator">Administrators</option>
        </select>
        <select className="management-filter" value={status} onChange={(event) => setStatus(event.target.value)} aria-label="Filter by account status">
          <option value="all">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option><option value="deactivated">Deactivated</option>
        </select>
        <span className="management-summary">Showing {filteredUsers.length} of {users.length}</span>
      </div>
      {loading ? <Spinner label="Loading registered users..." /> : null}
      {!loading && !error && users.length === 0 ? <EmptyState title="No registered users" message="The administrator user list is empty." /> : null}
      {!loading && !error && users.length > 0 ? <DataTable columns={columns} rows={filteredUsers} getRowKey={(user, index) => idOf(user) || index} emptyMessage="No users match these filters." /> : null}
      {detailsUser ? (
        <div className="admin-modal-backdrop">
          <section ref={detailsDialogRef} className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="user-details-title" tabIndex={-1}>
            <h2 id="user-details-title">Account details</h2>
            <div className="management-detail-grid">
              <div className="management-detail"><span>Full name</span><strong>{detailsUser.fullName || '—'}</strong></div>
              <div className="management-detail"><span>Phone number</span><strong>{detailsUser.phoneNumber || '—'}</strong></div>
              <div className="management-detail"><span>Role</span><strong>{detailsUser.role || '—'}</strong></div>
              <div className="management-detail"><span>Status</span><strong><StatusBadge status={detailsUser.status} /></strong></div>
              <div className="management-detail"><span>Registered</span><strong>{dateOf(detailsUser.createdAt)}</strong></div>
              <div className="management-detail"><span>User ID</span><strong>{idOf(detailsUser) || '—'}</strong></div>
            </div>
            <div className="admin-modal-actions"><Button variant="secondary" onClick={() => setDetailsUser(null)}>Close</Button></div>
          </section>
        </div>
      ) : null}
      <ConfirmModal
        open={Boolean(action)}
        title={action?.type === 'warning' ? 'Issue account warning' : `Confirm ${action?.nextStatus || 'account'} action`}
        message={action?.type === 'warning' ? `Record a warning for ${action?.user.fullName}?` : `Change ${action?.user.fullName}'s account status to ${action?.nextStatus}?`}
        confirmLabel={action?.type === 'warning' ? 'Issue warning' : 'Confirm status change'}
        reason={reason} onReasonChange={setReason} requireReason loading={saving}
        onCancel={() => setAction(null)} onConfirm={() => void confirmAction()}
      >
        {actionError ? <p className="management-error" role="alert">{actionError}</p> : null}
      </ConfirmModal>
    </div>
  );
}
