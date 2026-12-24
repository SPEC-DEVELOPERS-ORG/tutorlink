import { useCallback, useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppInput } from '../../../components/AppInput';
import { AppSelect } from '../../../components/AppSelect';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { toTutorProfileDto, toTutorProfileForm, tutorProfileApi } from '../services/tutorProfileApi';
import { validateTutorProfile } from '../../../utils/validators';
import { JIMMA_NEIGHBORHOODS, SUBJECTS, GRADE_LEVELS, LANGUAGES, SCHEDULES, TUTOR_CATEGORIES } from '../../../config/constants';
import { useAuth } from '../../../context/AuthContext';
import { authStorage } from '../../../services/authStorage';

const blank = { category: '', neighborhood: '', subjects: [], gradeLevels: [], languages: [], availability: [], hourlyRateEtb: '', education: '', institution: '', experienceYears: '', bio: '' };

export function TutorProfileFormScreen({ navigation }) {
  const { user, pendingTutorCategory, clearPendingTutorCategory } = useAuth();
  const [form, setForm] = useState({ ...blank, category: pendingTutorCategory || '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [profileExists, setProfileExists] = useState(false);
  const [profileResolved, setProfileResolved] = useState(false);
  const requestGeneration = useRef(0);
  const ownerGeneration = useRef(null);
  const operationGeneration = useRef(0);
  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    setMessage('');
  };
  const loadProfile = useCallback(async () => {
    const generation = ++operationGeneration.current;
    const token = await authStorage.getAccessToken();
    const sessionGeneration = authStorage.getSessionGeneration();
    if (operationGeneration.current !== generation) return;
    if (ownerGeneration.current !== null && ownerGeneration.current !== sessionGeneration) {
      setForm({ ...blank, category: pendingTutorCategory || '' });
      setProfileExists(false);
      setProfileResolved(false);
    }
    ownerGeneration.current = sessionGeneration;
    tutorProfileApi.get(token, sessionGeneration)
      .then(async (data) => {
        if (operationGeneration.current !== generation) return;
        if (!authStorage.isSessionGeneration(sessionGeneration)) return;
        if (data) {
          setProfileExists(true);
          setProfileResolved(true);
          setForm((current) => ({ ...current, ...toTutorProfileForm(data), category: data.category || current.category || pendingTutorCategory || '' }));
        } else {
          setProfileExists(false);
          setProfileResolved(true);
        }
      })
      .catch((e) => {
        if (operationGeneration.current !== generation) return;
        if (e.code === 'PROFILE_NOT_FOUND') {
          setProfileExists(false);
          setProfileResolved(true);
          setMessage('');
          return;
        }
        setProfileResolved(false);
        setMessage(e.isEndpointUnavailable
          ? 'Tutor profile service is unavailable.'
          : e.message);
      })
      .finally(() => {
        if (operationGeneration.current === generation) setLoading(false);
      });
  }, [pendingTutorCategory]);
  useEffect(() => {
    loadProfile();
    return () => { operationGeneration.current += 1; };
  }, []);
  useFocusEffect(useCallback(() => {
    loadProfile();
  }, [loadProfile]));
  const save = async () => {
    const next = validateTutorProfile(form); setErrors(next); setMessage('');
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const initiatingToken = await authStorage.getAccessToken();
      const initiatingGeneration = authStorage.getSessionGeneration();
      if (ownerGeneration.current === null) ownerGeneration.current = initiatingGeneration;
      if (ownerGeneration.current !== initiatingGeneration) {
        setMessage('Your tutor session changed. Reopen this profile before saving.');
        return;
      }
      const payload = {
        ...toTutorProfileDto(form),
      };
      let hasProfile = profileExists;
      if (!profileResolved) {
        try {
          const current = await tutorProfileApi.get(initiatingToken, initiatingGeneration);
          hasProfile = Boolean(current);
        } catch (error) {
          if (error.code !== 'PROFILE_NOT_FOUND') throw error;
          hasProfile = false;
        }
        setProfileExists(hasProfile);
        setProfileResolved(true);
      }
      if (ownerGeneration.current !== initiatingGeneration || !authStorage.isSessionGeneration(initiatingGeneration)) {
        throw new Error('Your tutor session changed. Reopen this profile before saving.');
      }
      if (hasProfile) await tutorProfileApi.update(payload, initiatingToken, initiatingGeneration);
      else await tutorProfileApi.create(payload, initiatingToken, initiatingGeneration);
      setProfileExists(true);
      setProfileResolved(true);
      clearPendingTutorCategory();
      setMessage('Profile saved.');
    }
    catch (e) { setMessage(e.message); } finally { setSaving(false); }
  };
  if (loading) return <ScreenContainer><LoadingState message="Loading your profile…" /></ScreenContainer>;
  return <ScreenContainer>
    <Text style={{ fontSize: 22, fontWeight: '700' }}>Tutor profile</Text>
    <Text>Complete your teaching details and service area.</Text>
    {message ? <Text accessibilityRole="alert">{message}</Text> : null}
    <AppSelect
      label="Tutor eligibility category"
      value={form.category}
      options={TUTOR_CATEGORIES}
      onChange={(value) => set('category', value)}
      error={errors.category}
    />
    <AppSelect label="Jimma neighborhood" value={form.neighborhood} options={JIMMA_NEIGHBORHOODS} onChange={(v) => set('neighborhood', v)} error={errors.neighborhood} />
    <ChipSelector label="Subjects" options={SUBJECTS} selected={form.subjects} onChange={(v) => set('subjects', v)} error={errors.subjects} />
    <ChipSelector label="Grade levels" options={GRADE_LEVELS} selected={form.gradeLevels} onChange={(v) => set('gradeLevels', v)} error={errors.gradeLevels} />
    <ChipSelector label="Languages" options={LANGUAGES} selected={form.languages} onChange={(v) => set('languages', v)} error={errors.languages} />
    <ChipSelector label="Availability" options={SCHEDULES} selected={form.availability} onChange={(v) => set('availability', v)} error={errors.availability} />
    <AppInput label="Education / qualification" value={form.education} onChangeText={(v) => set('education', v)} error={errors.education} />
    <AppInput label="Institution" value={form.institution} onChangeText={(v) => set('institution', v)} error={errors.institution} />
    <AppInput label="Years of experience" keyboardType="numeric" value={form.experienceYears} onChangeText={(v) => set('experienceYears', v)} error={errors.experienceYears} />
    <AppInput label="Hourly rate (ETB)" keyboardType="numeric" value={form.hourlyRateEtb} onChangeText={(v) => set('hourlyRateEtb', v)} error={errors.hourlyRateEtb} />
    <AppInput label="About your teaching" multiline value={form.bio} onChangeText={(v) => set('bio', v)} error={errors.bio} />
    <AppButton title="Save profile" loading={saving} onPress={save} />
    <AppButton title="Documents and status" variant="secondary" onPress={() => navigation.navigate('TutorDocuments')} />
  </ScreenContainer>;
}
