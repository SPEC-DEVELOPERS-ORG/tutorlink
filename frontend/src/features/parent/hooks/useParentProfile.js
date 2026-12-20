import { useCallback, useEffect, useRef, useState } from 'react';
import { parentStrings } from '../constants/parentStrings';
import { createParentProfile, getParentProfile, updateParentProfile } from '../services/parentApi';
import { getReferenceData } from '../services/parentReferenceApi';
import { normalizeParentApiError } from '../services/parentApiError';
import { hasValidationErrors, validateParentProfile } from '../utils/validateParentProfile';

function getProfilePayload(values) {
  return {
    learnerGrade: values?.learnerGrade ?? null,
    subjects: Array.isArray(values?.subjects) ? values.subjects : [],
    neighborhood: values?.neighborhood ?? null,
  };
}

export function useParentProfile({ reloadKey, enabled = true } = {}) {
  const [profile, setProfile] = useState(null);
  const [reference, setReference] = useState(null);
  const [loading, setLoading] = useState(enabled);
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState(null);

  const mountedRef = useRef(true);
  const enabledRef = useRef(enabled);
  const inFlightRef = useRef(null);
  const requestIdRef = useRef(0);
  const prevReloadKeyRef = useRef(reloadKey);
  enabledRef.current = enabled;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback((options) => {
    if (!enabledRef.current) {
      setLoading(false);
      return Promise.resolve();
    }

    const force = options?.force === true;
    if (!force && inFlightRef.current) {
      return inFlightRef.current;
    }

    const requestId = requestIdRef.current + 1;
    requestIdRef.current = requestId;
    setLoading(true);
    setLoadError(null);

    const request = Promise.all([
      getParentProfile(),
      getReferenceData(),
    ])
      .then(([loadedProfile, loadedReference]) => {
        if (!mountedRef.current || !enabledRef.current || requestId !== requestIdRef.current) {
          return;
        }
        setProfile(loadedProfile);
        setReference(loadedReference);
      })
      .catch((error) => {
        if (!mountedRef.current || !enabledRef.current || requestId !== requestIdRef.current) {
          return;
        }
        setLoadError(normalizeParentApiError(error));
      })
      .finally(() => {
        if (inFlightRef.current === request) {
          inFlightRef.current = null;
        }
        if (mountedRef.current && enabledRef.current && requestId === requestIdRef.current) {
          setLoading(false);
        }
      });

    inFlightRef.current = request;
    return request;
  }, []);

  useEffect(() => {
    const reloadKeyChanged = prevReloadKeyRef.current !== reloadKey;
    prevReloadKeyRef.current = reloadKey;

    if (!enabled) {
      requestIdRef.current += 1;
      inFlightRef.current = null;
      setProfile(null);
      setReference(null);
      setLoadError(null);
      setLoading(false);
      return;
    }

    load({ force: reloadKeyChanged });
  }, [enabled, load, reloadKey]);

  const save = useCallback(
    async (values) => {
      const validationErrors = validateParentProfile(values, reference);
      setFieldErrors(validationErrors);
      setSaveError(null);
      setSuccessMessage(null);

      if (hasValidationErrors(validationErrors)) {
        return { ok: false, reason: 'validation' };
      }

      const isCreate = !profile;
      setSaving(true);
      try {
        const payload = getProfilePayload(values);
        const savedProfile = isCreate
          ? await createParentProfile(payload)
          : await updateParentProfile(payload);
        const message = isCreate
          ? parentStrings.profile.createdMessage
          : parentStrings.profile.updatedMessage;
        if (mountedRef.current && enabledRef.current) {
          setProfile(savedProfile);
          setSuccessMessage(message);
        }
        return { ok: true, profile: savedProfile, isCreate, message };
      } catch (error) {
        const normalized = normalizeParentApiError(error);
        if (mountedRef.current && enabledRef.current) {
          setSaveError(normalized);
          setFieldErrors(normalized.fieldErrors || {});
          setSuccessMessage(null);
        }
        return { ok: false, reason: 'api', error: normalized };
      } finally {
        if (mountedRef.current) {
          setSaving(false);
        }
      }
    },
    [profile, reference],
  );

  return {
    profile,
    reference,
    loading,
    loadError,
    saving,
    saveError,
    fieldErrors,
    successMessage,
    isCreateMode: !profile,
    reload: load,
    save,
  };
}
