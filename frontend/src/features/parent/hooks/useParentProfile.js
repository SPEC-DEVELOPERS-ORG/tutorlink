import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createMyParentProfile,
  getMyParentProfile,
  updateMyParentProfile,
} from '../services/parentApi';
import { getReferenceOptions } from '../../../services/referenceApi';
import { validateParentProfile } from '../utils/validateParentProfile';
import { getErrorMessage } from '../../../i18n';

export function useParentProfile(initialProfile = null) {
  const loadIdRef = useRef(0);
  const [profile, setProfile] = useState(initialProfile);
  const [referenceOptions, setReferenceOptions] = useState({
    gradeLevels: [],
    subjects: [],
    neighborhoods: [],
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveSuccess, setSaveSuccess] = useState(false);

  const load = useCallback(async () => {
    const requestId = ++loadIdRef.current;
    setLoading(true);
    setLoadError(null);
    try {
      const [options, fetchedProfile] = await Promise.all([
        getReferenceOptions(),
        getMyParentProfile().catch((err) => {
          if (err?.status === 404 && err?.code !== 'ENDPOINT_UNAVAILABLE') {
            return null;
          }
          throw err;
        }),
      ]);
      if (requestId !== loadIdRef.current) return;
      setReferenceOptions(options);
      setProfile(fetchedProfile);
    } catch (err) {
      if (requestId !== loadIdRef.current) return;
      setLoadError(getErrorMessage(err?.code));
    } finally {
      if (requestId === loadIdRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const save = useCallback(
    async (values) => {
      setSaveSuccess(false);
      setSaveError(null);
      const errors = validateParentProfile(values, referenceOptions);
      setFieldErrors(errors);
      if (Object.keys(errors).length > 0) {
        return { ok: false, errors };
      }

      setSaving(true);
      try {
        const updated = profile
          ? await updateMyParentProfile(values)
          : await createMyParentProfile(values);
        setProfile(updated);
        setSaveSuccess(true);
        return { ok: true, profile: updated };
      } catch (err) {
        const message = getErrorMessage(err?.code);
        setSaveError(message);
        if (Array.isArray(err?.details)) {
          const mapped = {};
          err.details.forEach((detail) => {
            if (detail?.field) mapped[detail.field] = detail.message || message;
          });
          if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
        }
        return { ok: false, error: message };
      } finally {
        setSaving(false);
      }
    },
    [profile, referenceOptions],
  );

  const clearFieldError = useCallback((field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }, []);

  return {
    profile,
    referenceOptions,
    loading,
    saving,
    loadError,
    saveError,
    fieldErrors,
    saveSuccess,
    reload: load,
    save,
    clearFieldError,
  };
}
