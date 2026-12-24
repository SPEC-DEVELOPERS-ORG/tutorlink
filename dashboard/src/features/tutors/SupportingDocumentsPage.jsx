import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../../services/api/client';
import { getPendingTutorSubmissions, getAdministratorTutorDocuments, updateAdministratorCredentialStatus } from '../../services/api/adminApi';
import Button from '../../components/ui/Button';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import StatusBadge from '../../components/ui/StatusBadge';

const profileId = (entry) => entry?.profile?.id || entry?.profile?._id || '';
const userId = (entry) => entry?.profile?.userId?.id || entry?.profile?.userId?._id || entry?.profile?.userId || '';
const documentId = (document) => document?.id || document?._id || '';

export default function SupportingDocumentsPage() {
  const [tutors, setTutors] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [documentsLoading, setDocumentsLoading] = useState(false);
  const [error, setError] = useState('');
  const [action, setAction] = useState(null);
  const [actionError, setActionError] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(null);
  const documentRequestId = useRef(0);
  const previewDialogRef = useRef(null);
  const previewTriggerRef = useRef(null);

  const loadTutors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getPendingTutorSubmissions();
      if (!Array.isArray(data)) throw new Error('The tutor review endpoint did not return a submission array.');
      const byUser = new Map();
      data.forEach((entry) => {
        const key = String(userId(entry));
        if (key && key !== 'undefined' && !byUser.has(key)) byUser.set(key, entry);
      });
      const values = [...byUser.values()];
      setTutors(values);
      setSelectedId((current) => values.some((entry) => String(userId(entry)) === current) ? current : String(userId(values[0]) || ''));
      return values;
    } catch (requestError) {
      setTutors([]);
      setError(requestError.message || 'Unable to load tutor document reviews.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadTutors(); }, [loadTutors]);

  const selectedTutor = useMemo(() => tutors.find((entry) => String(userId(entry)) === selectedId), [tutors, selectedId]);
  const loadDocuments = useCallback(async () => {
    const requestId = ++documentRequestId.current;
    if (!selectedId) { setDocuments([]); return; }
    setDocumentsLoading(true);
    setError('');
    try {
      const data = await getAdministratorTutorDocuments(selectedId);
      const list = Array.isArray(data) ? data : data?.documents;
      if (!Array.isArray(list)) throw new Error('The document endpoint did not return a document list.');
      if (requestId === documentRequestId.current) setDocuments(list);
    } catch (requestError) {
      if (requestId === documentRequestId.current) {
        setDocuments([]);
        setError(requestError.message || 'Unable to load submitted documents.');
      }
    } finally {
      if (requestId === documentRequestId.current) setDocumentsLoading(false);
    }
  }, [selectedId]);
  useEffect(() => { void loadDocuments(); }, [loadDocuments]);

  useEffect(() => () => {
    if (preview?.url) URL.revokeObjectURL(preview.url);
  }, [preview]);

  useEffect(() => {
    if (!preview) return undefined;
    const dialog = previewDialogRef.current;
    const trigger = previewTriggerRef.current;
    dialog?.focus();
    function handleKeyDown(event) {
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = [...dialog.querySelectorAll('button:not([disabled]), iframe, a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (!focusable.length) { event.preventDefault(); dialog.focus(); return; }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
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
  }, [preview]);

  async function openDocument(document) {
    const id = documentId(document);
    if (!selectedId || !id) return;
    const tutorId = selectedId;
    const requestId = ++documentRequestId.current;
    previewTriggerRef.current = globalThis.document.activeElement;
    setError('');
    try {
      const response = await apiRequest(`/admin/tutors/${encodeURIComponent(tutorId)}/documents/${encodeURIComponent(id)}/content`, {
        headers: { Accept: 'application/pdf,image/*' },
        rawResponse: true,
      });
      if (!response.ok) {
        const message = await response.text();
        let detail = message;
        try { detail = JSON.parse(message)?.message || message; } catch { /* Keep the server response text. */ }
        throw new Error(detail || `Document request failed (${response.status}).`);
      }
      const blob = await response.blob();
      if (requestId !== documentRequestId.current) return;
      const nextPreview = { url: URL.createObjectURL(blob), type: blob.type || response.headers.get('content-type') || 'application/octet-stream' };
      setPreview((current) => {
        if (current?.url) URL.revokeObjectURL(current.url);
        return nextPreview;
      });
    } catch (requestError) {
      if (requestId === documentRequestId.current) setError(requestError.message || 'Unable to open this document.');
    }
  }

  async function confirmCredentialDecision() {
    if (!action || !reason.trim()) return;
    setSaving(true);
    setError('');
    setActionError('');
    try {
      const reviewedDocuments = documents.map((document) => ({
        documentId: documentId(document),
        updatedAt: document.updatedAt || document.createdAt || null,
        status: document.status || document.verificationStatus || null,
      })).filter((document) => document.documentId);
      if (!reviewedDocuments.length) throw new Error('Reload the tutor’s submitted documents before recording a credential decision.');
      await updateAdministratorCredentialStatus(
        selectedId,
        action.status,
        reason.trim(),
        reviewedDocuments,
        selectedTutor?.profile?.credentialStatus || null,
      );
      const refreshedTutors = await loadTutors();
      setAction(null);
      if (refreshedTutors?.some((entry) => String(userId(entry)) === selectedId)) await loadDocuments();
    } catch (requestError) {
      setActionError(requestError.message || 'Credential status was not updated.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="management-page">
      <PageHeader title="Credential and document review" subtitle="Inspect submitted documents through the protected document stream and record credential decisions separately from profile approval." />
      <p className="management-note">Document review confirms only that submitted files match the platform’s review criteria. It is not a background check or a guarantee of safety.</p>
      {error ? <ErrorState title="Document review unavailable" message={error} onRetry={selectedId ? loadDocuments : loadTutors} /> : null}
      {loading ? <Spinner label="Loading tutor submissions..." /> : null}
      {!loading && !error && tutors.length === 0 ? <EmptyState title="No tutor submissions to review" message="The credential queue is populated from submitted tutor reviews." /> : null}
      {!loading && tutors.length > 0 ? (
        <div className="management-toolbar">
          <label className="admin-field" htmlFor="credential-tutor">Tutor submission</label>
          <select id="credential-tutor" className="management-filter" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
            {tutors.map((entry) => <option key={profileId(entry)} value={userId(entry)}>Profile {profileId(entry).slice(-8)} · {entry.profile?.credentialStatus || 'Pending'}</option>)}
          </select>
          <span>Credential status: <StatusBadge status={selectedTutor?.profile?.credentialStatus} /></span>
          <span>Profile status: <StatusBadge status={selectedTutor?.profile?.approvalStatus} /></span>
        </div>
      ) : null}
      {documentsLoading ? <Spinner label="Loading submitted documents..." /> : null}
      {!loading && !documentsLoading && !error && selectedId && documents.length === 0 ? <EmptyState title="No document metadata available" message="This tutor has no accessible submitted documents, or the document review API returned an empty list." /> : null}
      {!documentsLoading && !error && documents.length > 0 ? (
        <section className="management-card" aria-label="Submitted tutor documents">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th scope="col">Document type</th><th scope="col">Status</th><th scope="col">Submitted</th><th scope="col">Review</th></tr></thead>
              <tbody>{documents.map((document, index) => (
                <tr key={documentId(document) || index}>
                  <td data-label="Document type">{document.documentType || 'Type unavailable'}</td>
                  <td data-label="Status"><StatusBadge status={document.status || document.verificationStatus} /></td>
                  <td data-label="Submitted">{document.createdAt ? new Date(document.createdAt).toLocaleString() : '—'}</td>
                  <td data-label="Review"><Button variant="secondary" onClick={() => void openDocument(document)}>Open document</Button></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <div className="admin-row-actions" style={{ marginTop: '1rem' }}>
            <Button onClick={() => { setAction({ status: 'Verified' }); setReason(''); setActionError(''); }}>Mark credentials reviewed</Button>
            <Button variant="secondary" onClick={() => { setAction({ status: 'ChangesRequested' }); setReason(''); setActionError(''); }}>Request corrections</Button>
            <Button variant="danger" onClick={() => { setAction({ status: 'Rejected' }); setReason(''); setActionError(''); }}>Reject credentials</Button>
          </div>
        </section>
      ) : null}
      {preview ? (
        <div className="admin-modal-backdrop">
          <section ref={previewDialogRef} className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="document-preview-title" tabIndex={-1} style={{ width: 'min(900px, 100%)', height: 'min(85vh, 900px)' }}>
            <h2 id="document-preview-title">Submitted document</h2>
            <iframe title="Protected submitted document" src={preview.url} style={{ width: '100%', height: '100%', minHeight: '320px', border: '1px solid var(--color-border)' }} />
            <div className="admin-modal-actions"><Button variant="secondary" onClick={() => { URL.revokeObjectURL(preview.url); setPreview(null); }}>Close document</Button></div>
          </section>
        </div>
      ) : null}
      <ConfirmModal
        open={Boolean(action)}
        title={action?.status === 'Verified' ? 'Confirm credential review' : action?.status === 'Rejected' ? 'Reject credentials' : 'Request document corrections'}
        message="This changes credential status only. It does not approve or reject the tutor profile."
        confirmLabel={action?.status === 'Verified' ? 'Mark reviewed' : action?.status === 'Rejected' ? 'Reject credentials' : 'Request corrections'}
        confirmVariant={action?.status === 'Verified' ? 'primary' : 'danger'}
        reason={reason} onReasonChange={setReason} requireReason loading={saving}
        onCancel={() => setAction(null)} onConfirm={() => void confirmCredentialDecision()}
      >
        {actionError ? <p className="management-error" role="alert">{actionError}</p> : null}
      </ConfirmModal>
    </div>
  );
}
