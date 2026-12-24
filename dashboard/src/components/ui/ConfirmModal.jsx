import React, { useEffect, useRef } from 'react';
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
  confirmDisabled = false,
  onCancel,
  onConfirm,
  children,
}) {
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    previousFocusRef.current = document.activeElement;
    const dialog = dialogRef.current;
    const focusable = dialog?.querySelectorAll('button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
    (focusable?.[0] || dialog)?.focus();

    function handleKeyDown(event) {
      if (event.key !== 'Tab' || !dialog) return;
      const items = [...dialog.querySelectorAll('button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])')];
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
      if (previousFocusRef.current?.isConnected) previousFocusRef.current.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="admin-modal-backdrop">
      <section ref={dialogRef} className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-modal-title" tabIndex={-1}>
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
            disabled={confirmDisabled || (requireReason && !reason.trim())}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </div>
      </section>
    </div>
  );
}
