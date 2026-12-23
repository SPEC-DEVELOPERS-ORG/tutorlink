import React from 'react';
import Button from './Button';

export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  confirmVariant = 'danger',
  reason = '',
  onReasonChange,
  requireReason = false,
  loading = false,
  onCancel,
  onConfirm,
  children,
}) {
  if (!open) return null;

  return (
    <div className="admin-modal-backdrop">
      <section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title">
        <h2 id="admin-modal-title">{title}</h2>
        {message ? <p>{message}</p> : null}
        {children}
        {onReasonChange ? (
          <label className="admin-field">
            <span>Reason {requireReason ? '(required)' : '(optional)'}</span>
            <textarea
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              rows={3}
              required={requireReason}
            />
          </label>
        ) : null}
        <div className="admin-modal-actions">
          <Button variant="secondary" disabled={loading} onClick={onCancel}>Cancel</Button>
          <Button
            variant={confirmVariant}
            loading={loading}
            disabled={requireReason && !reason.trim()}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </section>
    </div>
  );
}
