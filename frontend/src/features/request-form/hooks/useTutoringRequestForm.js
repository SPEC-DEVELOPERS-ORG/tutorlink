import { useCallback, useEffect, useState } from 'react';
import { getReferenceOptions } from '../../../services/referenceApi';
import { submitTutoringRequest } from '../services/requestFormApi';
import { validateTutoringRequest } from '../utils/validateTutoringRequest';
import { getErrorMessage } from '../../../i18n';

export function useTutoringRequestForm({ tutorId, initialValues = {}, loadReference, submitFn } = {}) {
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
    languages: [],
    schedules: [],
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
      const loader = typeof loadReference === 'function' ? loadReference : getReferenceOptions;
      const options = await loader();
      setReferenceOptions({
        gradeLevels: Array.isArray(options?.gradeLevels) ? options.gradeLevels : [],
        subjects: Array.isArray(options?.subjects) ? options.subjects : [],
        neighborhoods: Array.isArray(options?.neighborhoods) ? options.neighborhoods : [],
        languages: Array.isArray(options?.languages) ? options.languages : [],
        schedules: Array.isArray(options?.schedules) ? options.schedules : [],
      });
    } catch (err) {
      setReferenceError(getErrorMessage(err?.code));
    } finally {
      setLoadingReference(false);
    }
  }, [loadReference]);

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
      const runner = typeof submitFn === 'function' ? submitFn : submitTutoringRequest;
      const created = await runner(values);
      setSubmittedRequest(created);
      return { ok: true, request: created };
    } catch (err) {
      const message = getErrorMessage(err?.code);
      setSubmitError(message);
      if (Array.isArray(err?.details || err?.errors)) {
        const mapped = {};
        (err.details || err.errors).forEach((detail) => {
          if (detail?.field) mapped[detail.field] = detail.message || message;
        });
        if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      }
      return { ok: false, error: message };
    } finally {
      setSubmitting(false);
    }
  }, [values, referenceOptions, submitFn]);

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
