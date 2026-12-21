import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { ScreenContainer } from '../../../components/ScreenContainer';
import { AppInput } from '../../../components/AppInput';
import { AppSelect } from '../../../components/AppSelect';
import { ChipSelector } from '../../../components/ChipSelector';
import { AppButton } from '../../../components/AppButton';
import { LoadingState } from '../../../components/LoadingState';
import { tutorProfileApi } from '../services/tutorProfileApi';
import { validateTutorProfile } from '../../../utils/validators';
import { JIMMA_NEIGHBORHOODS, SUBJECTS, GRADE_LEVELS, LANGUAGES, SCHEDULES } from '../../../config/constants';

const TUTOR_CATEGORIES = [
  { value: 'CurrentUniversityStudent', label: 'Current university student' },
  { value: 'UniversityGraduate', label: 'University graduate' },
  { value: 'QualifiedTeacher', label: 'Qualified teacher' },
];

const blank = { category: '', neighborhood: '', subjects: [], gradeLevels: [], languages: [], availability: [], hourlyRateEtb: '', education: '', experienceYears: '', bio: '' };

export function TutorProfileFormScreen({ navigation }) {
  const [form, setForm] = useState(blank);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [profileExists, setProfileExists] = useState(false);
  const [profileResolved, setProfileResolved] = useState(false);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    let active = true;
    tutorProfileApi.get()
      .then((data) => {
        if (!active) return;
        if (data) {
          setProfileExists(true);
          setProfileResolved(true);
          setForm((current) => ({
            ...current,
            ...data,
            category: data.category || '',
            hourlyRateEtb: String(data.hourlyRateEtb ?? data.rates?.amount ?? ''),
            experienceYears: String(data.experienceYears ?? ''),
          }));
        } else {
          setProfileExists(false);
          setProfileResolved(true);
        }
      })
      .catch((e) => {
        if (!active) return;
        setProfileResolved(false);
        setMessage(e.isEndpointUnavailable
          ? 'Tutor profile service is unavailable.'
          : e.message);
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);
  const save = async () => {
    const next = validateTutorProfile(form); setErrors(next); setMessage('');
    if (Object.keys(next).length) return;
    setSaving(true);
    try {
      const payload = {
        ...form,
        hourlyRateEtb: Number(form.hourlyRateEtb),
        experienceYears: Number(form.experienceYears),
      };
      if (!profileResolved) {
        const current = await tutorProfileApi.get();
        setProfileExists(Boolean(current));
        setProfileResolved(true);
      }
      if (profileExists) await tutorProfileApi.update(payload);
      else await tutorProfileApi.create(payload);
      setProfileExists(true);
      setProfileResolved(true);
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
      options={TUTOR_CATEGORIES.map((category) => category.label)}
      onChange={(label) => {
        const selected = TUTOR_CATEGORIES.find((category) => category.label === label);
        set('category', selected?.value || '');
      }}
      error={errors.category}
    />
    <AppSelect label="Jimma neighborhood" value={form.neighborhood} options={JIMMA_NEIGHBORHOODS} onChange={(v) => set('neighborhood', v)} error={errors.neighborhood} />
    <ChipSelector label="Subjects" options={SUBJECTS} selected={form.subjects} onChange={(v) => set('subjects', v)} error={errors.subjects} />
    <ChipSelector label="Grade levels" options={GRADE_LEVELS} selected={form.gradeLevels} onChange={(v) => set('gradeLevels', v)} error={errors.gradeLevels} />
    <ChipSelector label="Languages" options={LANGUAGES} selected={form.languages} onChange={(v) => set('languages', v)} error={errors.languages} />
    <ChipSelector label="Availability" options={SCHEDULES} selected={form.availability} onChange={(v) => set('availability', v)} error={errors.availability} />
    <AppInput label="Education / qualification" value={form.education} onChangeText={(v) => set('education', v)} error={errors.education} />
    <AppInput label="Years of experience" keyboardType="numeric" value={form.experienceYears} onChangeText={(v) => set('experienceYears', v)} error={errors.experienceYears} />
    <AppInput label="Hourly rate (ETB)" keyboardType="numeric" value={form.hourlyRateEtb} onChangeText={(v) => set('hourlyRateEtb', v)} error={errors.hourlyRateEtb} />
    <AppInput label="About your teaching" multiline value={form.bio} onChangeText={(v) => set('bio', v)} error={errors.bio} />
    <AppButton title="Save profile" loading={saving} onPress={save} />
    <AppButton title="Documents and status" variant="secondary" onPress={() => navigation.navigate('TutorDocuments')} />
  </ScreenContainer>;
}
