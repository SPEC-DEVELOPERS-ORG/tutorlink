import { useCallback, useEffect, useState } from 'react';
import {
  getRequestReferenceOptions,
  submitTutoringRequest,
} from '../services/requestFormApi';
import { validateTutoringRequest } from '../utils/validateTutoringRequest';
import { getRequestFormErrorMessage } from '../utils/getRequestFormErrorMessage';

export function useTutoringRequestForm({ tutorId, initialValues = {} } = {}) {
  const [values, setValues] = useState({
    tutorId: tutorId || initialValues.tutorId || '',
    learnerGradeLevel: initialValues.learnerGradeLevel || '',
    subjects: Array.isArray(initialValues.subjects) ? initialValues.subjects : [],
    academicNeeds: initialValues.academicNeeds || '',
    neighborhood: initialValues.neighborhood || '',
    preferredSchedule: initialValues.preferredSchedule || '',
    languagePreference: initialValues.languagePreference || '',
    tutorGenderPreference: initialValues.tutorGenderPreference || '',
    additionalRequirements: initialValues.additionalRequirements || '',
  });
  const [referenceOptions, setReferenceOptions] = useState({
    gradeLevels: [],
    subjects: [],
    neighborhoods: [],
  });
  const [loadingReference, setLoadingReference] = useState(true);
  const [referenceError, setReferenceError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submittedRequest, setSubmittedRequest] = useState(null);

  const load = useCallback(async () => {
    setLoadingReference(true);
    setReferenceError(null);
    try {
      setReferenceOptions(await getRequestReferenceOptions());
    } catch (err) {
      setReferenceError(getRequestFormErrorMessage(err));
    } finally {
      setLoadingReference(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setField = useCallback((field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setSubmitError(null);
  }, []);

  const validate = useCallback(() => {
    const errors = validateTutoringRequest(values, referenceOptions);
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }, [values, referenceOptions]);

  const submit = useCallback(async () => {
    setSubmitError(null);
    const errors = validateTutoringRequest(values, referenceOptions);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    setSubmitting(true);
    try {
      const created = await submitTutoringRequest(values);
      setSubmittedRequest(created);
      return { ok: true, request: created };
    } catch (err) {
      const message = getRequestFormErrorMessage(err);
      setSubmitError(message);
      return { ok: false, error: message };
    } finally {
      setSubmitting(false);
    }
  }, [values, referenceOptions]);

  return {
    values,
    referenceOptions,
    loadingReference,
    referenceError,
    fieldErrors,
    submitting,
    submitError,
    submittedRequest,
    setField,
    validate,
    submit,
    reloadReference: load,
  };
}
