import { apiRequest } from '../../../services/apiClient';

const ROOT = '/tutors/me';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const weekend = ['Saturday', 'Sunday'];

function windows(days, startTime, endTime) {
  return days.map((dayOfWeek) => ({ dayOfWeek, startTime, endTime }));
}

function availabilityToDto(selected) {
  const options = new Set(selected || []);
  if (options.has('Flexible')) return windows(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], '08:00', '20:00');
  return [
    ...(options.has('Weekday Mornings') ? windows(weekdays, '08:00', '12:00') : []),
    ...(options.has('Weekday Afternoons') ? windows(weekdays, '13:00', '17:00') : []),
    ...(options.has('Weekday Evenings') ? windows(weekdays, '17:00', '20:00') : []),
    ...(options.has('Weekends') ? windows(weekend, '08:00', '18:00') : []),
  ];
}

function availabilityFromDto(value) {
  if (Array.isArray(value) && value.every((entry) => typeof entry === 'string')) return value;
  if (!Array.isArray(value) || value.length === 0) return [];
  const windowsFor = (days, startTime, endTime) => windows(days, startTime, endTime);
  const matches = (expected) => expected.every((window) => value.some((entry) =>
    entry.dayOfWeek === window.dayOfWeek && entry.startTime === window.startTime && entry.endTime === window.endTime));
  const choices = [
    ['Weekday Mornings', windowsFor(weekdays, '08:00', '12:00')],
    ['Weekday Afternoons', windowsFor(weekdays, '13:00', '17:00')],
    ['Weekday Evenings', windowsFor(weekdays, '17:00', '20:00')],
    ['Weekends', windowsFor(weekend, '08:00', '18:00')],
  ];
  const selected = choices.filter(([, expected]) => matches(expected)).map(([label]) => label);
  if (matches(windowsFor(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], '08:00', '20:00'))) return ['Flexible'];
  return selected.length ? selected : ['Flexible'];
}

export function toTutorProfileDto(form) {
  return {
    category: form.category,
    education: form.education.trim(),
    institution: form.institution.trim(),
    experienceYears: Number(form.experienceYears),
    description: form.bio.trim(),
    subjects: form.subjects,
    gradeLevels: form.gradeLevels,
    languages: form.languages,
    serviceAreas: [form.neighborhood],
    availability: availabilityToDto(form.availability),
    rates: { amount: Number(form.hourlyRateEtb), pricingUnit: 'hour', currency: 'ETB' },
  };
}

export function toTutorProfileForm(profile) {
  return {
    category: profile.category || '',
    education: profile.education || '',
    institution: profile.institution || '',
    experienceYears: String(profile.experienceYears ?? ''),
    bio: profile.description || '',
    subjects: profile.subjects || [],
    gradeLevels: profile.gradeLevels || [],
    languages: profile.languages || [],
    neighborhood: profile.serviceAreas?.[0] || '',
    availability: availabilityFromDto(profile.availability),
    hourlyRateEtb: String(profile.rates?.amount ?? ''),
  };
}

export const tutorProfileApi = {
  get: (sessionAccessToken, sessionGeneration) => apiRequest(ROOT, { sessionAccessToken, sessionGeneration }),
  create: (profile, sessionAccessToken, sessionGeneration) => apiRequest(ROOT, { method: 'POST', body: profile, sessionAccessToken, sessionGeneration }),
  update: (profile, sessionAccessToken, sessionGeneration) => apiRequest(ROOT, { method: 'PATCH', body: profile, sessionAccessToken, sessionGeneration }),
  submit: () => apiRequest(`${ROOT}/submit`, { method: 'POST', body: {} }),
  status: () => apiRequest(`${ROOT}/review-status`),
  documents: (sessionAccessToken, sessionGeneration) => apiRequest(`${ROOT}/documents`, { sessionAccessToken, sessionGeneration }),
  uploadDocument: (asset, documentType, sessionAccessToken, sessionGeneration) => {
    const data = new FormData();
    data.append('documentType', documentType);
    if (asset.file) {
      data.append('file', asset.file);
    } else {
      data.append('file', {
        uri: asset.uri,
        name: asset.name,
        type: asset.mimeType || 'application/octet-stream',
      });
    }
    return apiRequest(`${ROOT}/documents`, { method: 'POST', body: data, sessionAccessToken, sessionGeneration });
  },
};
