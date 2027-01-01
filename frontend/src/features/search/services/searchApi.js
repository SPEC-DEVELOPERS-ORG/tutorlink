import { apiRequest } from '../../../services/apiClient';

function normalizeTutor(tutor) {
  if (!tutor) return null;
  const profile = tutor.publishedProfile ?? tutor.profile ?? tutor;
  const id = tutor.id ?? tutor.userId ?? tutor._id ?? profile.userId ?? profile.id;
  if (!id) return null;
  return {
    id,
    fullName: tutor.fullName ?? profile.fullName ?? 'Tutor',
    picture: tutor.picture ?? profile.picture,
    category: profile.category,
    education: profile.education,
    institution: profile.institution,
    experienceYears: profile.experienceYears,
    gender: profile.gender,
    description: profile.description,
    subjects: profile.subjects ?? [],
    gradeLevels: profile.gradeLevels ?? [],
    languages: profile.languages ?? [],
    serviceAreas: profile.serviceAreas ?? profile.neighborhoods ?? [],
    availability: profile.availability ?? [],
    rates: profile.rates,
    credentialStatus: tutor.credentialStatus ?? profile.credentialStatus ?? 'None',
    ratingAvg: Number(tutor.ratingAvg ?? profile.ratingAvg ?? 0),
    ratingCount: Number(tutor.ratingCount ?? profile.ratingCount ?? 0),
  };
}

export function buildTutorSearchParams(filters = {}) {
  const params = new URLSearchParams();
  const mapping = {
    subject: 'subject',
    gradeLevel: 'gradeLevel',
    neighborhood: 'neighborhood',
    minRate: 'minRate',
    maxRate: 'maxRate',
    gender: 'gender',
    language: 'language',
    schedule: 'schedule',
    sort: 'sort',
    query: 'query',
    page: 'page',
    limit: 'limit',
  };

  Object.entries(mapping).forEach(([key, param]) => {
    const value = filters[key];
    if (value !== undefined && value !== null && value !== '') {
      params.set(param, String(value));
    }
  });

  return params.toString();
}

export async function searchTutors(filters = {}) {
  const query = buildTutorSearchParams(filters);
  const response = await apiRequest(`/tutors${query ? `?${query}` : ''}`, { preserveResponse: true });
  if (!response || typeof response !== 'object') {
    const error = new Error('The tutor search response was malformed.');
    error.code = 'INVALID_SEARCH_RESPONSE';
    throw error;
  }
  const data = response?.data ?? response;
  const items = data?.items ?? data?.tutors ?? data?.results ?? (Array.isArray(data) ? data : null);
  if (!Array.isArray(items)) {
    const error = new Error('The tutor search response was malformed.');
    error.code = 'INVALID_SEARCH_RESPONSE';
    throw error;
  }

  return {
    tutors: items.map(normalizeTutor).filter(Boolean),
    pagination: data?.pagination ?? response?.pagination ?? null,
  };
}

export async function getTutorProfile(tutorId) {
  if (!tutorId) {
    const error = new Error('A valid tutor identifier is required.');
    error.code = 'INVALID_TUTOR_ID';
    throw error;
  }
  const response = await apiRequest(`/tutors/${encodeURIComponent(tutorId)}`);
  const data = response?.data ?? response;
  if (!data || typeof data !== 'object') {
    const error = new Error('The tutor profile response was malformed.');
    error.code = 'INVALID_PROFILE_RESPONSE';
    throw error;
  }
  const tutor = normalizeTutor(data?.tutor ?? data);
  if (!tutor) {
    const error = new Error('The tutor profile response was malformed.');
    error.code = 'INVALID_PROFILE_RESPONSE';
    throw error;
  }
  return tutor;
}

export { normalizeTutor };
