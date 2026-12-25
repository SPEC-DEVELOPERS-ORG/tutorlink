import { useCallback, useRef, useState } from 'react';
import { getErrorMessage } from '../../../i18n';
import { submitTutoringRequest } from '../services/requestFormApi';

function mapServerFieldErrors(details, fallbackMessage) {
  if (!Array.isArray(details)) return {};
  const mapped = {};
  for (const item of details) {
    if (item && typeof item.field === 'string' && item.field) {
      mapped[item.field] = item.message || fallbackMessage;
    }
  }
  return mapped;
}

/**
 * Manages R2 submission state around the reusable AY2 TutoringRequestForm.
 * Uses a ref guard to prevent duplicate submissions even on rapid double-taps.
 */
export function useRequestSubmission(submitFn = submitTutoringRequest) {
  const inFlightRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [serverFieldErrors, setServerFieldErrors] = useState({});
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const submit = useCallback(
    async (payload) => {
      if (inFlightRef.current) {
        return { ok: false, skipped: true };
      }

      inFlightRef.current = true;
      setSubmitting(true);
      setSubmitError(null);
      setServerFieldErrors({});

      try {
        const result = await submitFn(payload);
        setSubmittedRequest(result);
        return { ok: true, request: result };
      } catch (err) {
        const message = getErrorMessage(err?.code, err?.message);
        const mappedFields = mapServerFieldErrors(err?.details, message);
        setSubmitError(message);
        if (Object.keys(mappedFields).length > 0) {
          setServerFieldErrors(mappedFields);
        }
        return { ok: false, error: message, fieldErrors: mappedFields };
      } finally {
        inFlightRef.current = false;
        setSubmitting(false);
      }
    },
    [submitFn],
  );

  const resetSubmission = useCallback(() => {
    setSubmitError(null);
    setServerFieldErrors({});
    setSubmittedRequest(null);
  }, []);

  return {
    submitting,
    submitError,
    serverFieldErrors,
    submittedRequest,
    submit,
    resetSubmission,
  };
}
