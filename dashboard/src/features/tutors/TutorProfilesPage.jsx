import React, { useCallback, useEffect, useState } from 'react';
import { decideTutorRevision, decideTutorSubmission, getPendingTutorSubmissions } from '../../services/api/adminApi';
import Button from '../../components/ui/Button';
import ConfirmModal from '../../components/ui/ConfirmModal';
import EmptyState from '../../components/ui/EmptyState';
import ErrorState from '../../components/ui/ErrorState';
import PageHeader from '../../components/ui/PageHeader';
import Spinner from '../../components/ui/Spinner';
import StatusBadge from '../../components/ui/StatusBadge';

const profileId = (entry) => entry?.profile?.id || entry?.profile?._id || '';
const displayValue = (value) => Array.isArray(value) ? value.join(', ') || '—' : value == null || value === '' ? '—' : String(value);

export default function TutorProfilesPage() {
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [action, setAction] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [decisionStatusUnknown, setDecisionStatusUnknown] = useState(false);
  const [checkingDecisionStatus, setCheckingDecisionStatus] = useState(false);
  const [notice, setNotice] = useState('');

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getPendingTutorSubmissions();
      if (!Array.isArray(data)) throw new Error('The tutor review endpoint did not return a submission array.');
      setSubmissions(data);
    } catch (requestError) {
      setSubmissions([]);
      setError(requestError.message || 'Unable to load tutor submissions.');
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => { void loadSubmissions(); }, [loadSubmissions]);

  function openDecision(entry, decision) {
    setReason('');
    setActionError('');
    setNotice('');
    setDecisionStatusUnknown(false);
    setAction({ entry, decision });
  }

  async function reconcileDecisionStatus(entry) {
    if (!entry?.submissionEventId) {
      setActionError('This submission has no event ID, so its decision status cannot be confirmed. Reload the queue before retrying.');
      setDecisionStatusUnknown(true);
      return;
    }

    setCheckingDecisionStatus(true);
    try {
      const current = await getPendingTutorSubmissions();
      if (!Array.isArray(current)) throw new Error('The tutor review endpoint did not return a submission array.');
      setSubmissions(current);

      const stillPending = current.some((submission) => (
        String(profileId(submission)) === String(profileId(entry))
        && String(submission.submissionEventId) === String(entry.submissionEventId)
      ));
      setDecisionStatusUnknown(false);
      if (stillPending) {
        setActionError('This submission is still pending. Review it again before retrying the decision.');
      } else {
        setAction(null);
        setActionError('');
        setNotice('This submission is no longer pending. The queue was refreshed; review any newer submission before acting.');
      }
    } catch {
      setDecisionStatusUnknown(true);
      setActionError('The decision result could not be confirmed. Check the submission status again before retrying.');
    } finally {
      setCheckingDecisionStatus(false);
    }
  }

  async function submitDecision() {
    if (!action || decisionStatusUnknown || checkingDecisionStatus) return;
    const reasonRequired = action.decision !== 'approve';
    if (reasonRequired && !reason.trim()) return;
    setSaving(true);
    setError('');
    setActionError('');
    setNotice('');
    const entry = action.entry;
    try {
      const decide = entry.revision?.revisionType === 'MaterialUpdate'
        ? decideTutorRevision
        : decideTutorSubmission;
      await decide(profileId(entry), action.decision, reason.trim(), entry.submissionEventId);
      setNotice('Tutor profile review decision was recorded.');
      setAction(null);
      await loadSubmissions();
    } catch {
      setDecisionStatusUnknown(true);
      setActionError('The decision response was interrupted. Checking whether the submission is still pending...');
      await reconcileDecisionStatus(entry);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="management-page">
      <PageHeader title="Tutor profile review" subtitle="Review submitted profiles and material revisions. Profile approval and credential review are separate decisions." />
      <p className="management-note">Approval publishes an eligible profile; it does not confirm credentials. Review credentials separately in Document Review.</p>
      {notice ? <p className="account-success" role="status">{notice}</p> : null}
      {error ? <ErrorState title="Tutor review unavailable" message={error} onRetry={loadSubmissions} /> : null}
      {loading ? <Spinner label="Loading tutor submissions..." /> : null}
      {!loading && !error && submissions.length === 0 ? <EmptyState title="No tutor profiles awaiting review" message="New submissions and material revisions will appear here." /> : null}
      {!loading && !error ? submissions.map((entry, index) => {
        const profile = entry.profile || {};
        const revision = entry.revision || {};
        const proposed = revision.proposedProfile || {};
        const baseline = revision.baseProfile || profile.publishedProfile || profile;
        const id = profileId(entry) || `submission-${index}`;
        return (
          <article className="management-card" key={id}>
            <div className="management-summary">
              <strong>Tutor profile {profileId(entry) ? `#${profileId(entry).slice(-8)}` : ''}</strong>
              <span>{revision.revisionType === 'MaterialUpdate' ? 'Material profile revision' : 'Initial profile submission'}</span>
              <span>Submitted {revision.submittedAt ? new Date(revision.submittedAt).toLocaleString() : 'date unavailable'}</span>
            </div>
            <div className="management-detail-grid" style={{ marginTop: '1rem' }}>
              <div className="management-detail">
                <span>Proposed full name</span>
                <strong>{displayValue(proposed.fullName || baseline.fullName || profile.userId?.fullName)}</strong>
                <span>Current: {displayValue(baseline.fullName || profile.userId?.fullName)}</span>
              </div>
              <div className="management-detail">
                <span>Proposed profile picture</span>
                {proposed.picture ? <img src={proposed.picture} alt="Proposed tutor profile" style={{ width: '96px', height: '96px', objectFit: 'cover', borderRadius: 'var(--radius-md)' }} /> : <strong>Not provided</strong>}
                <span>Current picture: {baseline.picture ? 'Available' : 'Not provided'}</span>
              </div>
            </div>
            <div className="management-detail-grid" style={{ marginTop: '1rem' }}>
              <div className="management-detail"><span>Category</span><strong>{displayValue(proposed.category || profile.category)}</strong></div>
              <div className="management-detail"><span>Education</span><strong>{displayValue(proposed.education)}</strong></div>
              <div className="management-detail"><span>Institution</span><strong>{displayValue(proposed.institution)}</strong></div>
              <div className="management-detail"><span>Experience</span><strong>{displayValue(proposed.experienceYears)} years</strong></div>
              <div className="management-detail"><span>Subjects</span><strong>{displayValue(proposed.subjects)}</strong></div>
              <div className="management-detail"><span>Grade levels</span><strong>{displayValue(proposed.gradeLevels)}</strong></div>
              <div className="management-detail"><span>Languages</span><strong>{displayValue(proposed.languages)}</strong></div>
              <div className="management-detail"><span>Service areas</span><strong>{displayValue(proposed.serviceAreas)}</strong></div>
              <div className="management-detail"><span>Rates</span><strong>{proposed.rates ? Object.entries(proposed.rates).map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`).join(', ') : '—'}</strong></div>
              <div className="management-detail"><span>Availability</span><strong>{Array.isArray(proposed.availability) && proposed.availability.length ? proposed.availability.map((slot) => `${slot.dayOfWeek || 'Day unavailable'} ${slot.startTime || ''}${slot.startTime || slot.endTime ? '–' : ''}${slot.endTime || ''}`).join(', ') : '—'}</strong></div>
              <div className="management-detail"><span>Gender</span><strong>{displayValue(proposed.gender)}</strong></div>
              <div className="management-detail"><span>Profile approval</span><strong><StatusBadge status={profile.approvalStatus} /></strong></div>
              <div className="management-detail"><span>Credential status</span><strong><StatusBadge status={profile.credentialStatus} /></strong></div>
            </div>
            {proposed.description ? <p>{proposed.description}</p> : null}
            <div className="admin-row-actions" style={{ marginTop: '1rem' }}>
              <Button onClick={() => openDecision(entry, 'approve')}>Approve profile</Button>
              <Button variant="secondary" onClick={() => openDecision(entry, 'requestChanges')}>Request corrections</Button>
              <Button variant="danger" onClick={() => openDecision(entry, 'reject')}>Reject</Button>
            </div>
          </article>
        );
      }) : null}
      <ConfirmModal
        open={Boolean(action)}
        title={action?.decision === 'approve' ? 'Approve tutor profile' : action?.decision === 'reject' ? 'Reject tutor submission' : 'Request profile corrections'}
        message="This decision is recorded against the submission event currently shown. If the submission changed, reload and review the latest version."
        confirmLabel={action?.decision === 'approve' ? 'Approve profile' : action?.decision === 'reject' ? 'Reject submission' : 'Request corrections'}
        confirmVariant={action?.decision === 'approve' ? 'primary' : 'danger'}
        reason={reason} onReasonChange={setReason} requireReason={action?.decision !== 'approve'}
        loading={saving} confirmDisabled={decisionStatusUnknown || checkingDecisionStatus}
        onCancel={() => setAction(null)} onConfirm={() => void submitDecision()}
      >
        {actionError ? <p className="management-error" role="alert">{actionError}</p> : null}
        {decisionStatusUnknown ? (
          <Button variant="secondary" loading={checkingDecisionStatus} disabled={checkingDecisionStatus} onClick={() => void reconcileDecisionStatus(action?.entry)}>
            Check submission status
          </Button>
        ) : null}
      </ConfirmModal>
    </div>
  );
}
