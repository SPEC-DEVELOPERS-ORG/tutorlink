// TODO(MOCK): Replace with Hawetu's shared apiClient and real backend /reference and /requests endpoints once available.
import {
  GRADE_LEVELS,
  JIMMA_NEIGHBORHOODS,
  LANGUAGES,
  SUBJECTS,
} from '../../../config/constants';

let mockRequests = [];

function createHttpError(status, code, message, errors = []) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.envelope = {
    success: false,
    code,
    message,
    errors,
  };
  return error;
}

export function resetMockRequests() {
  mockRequests = [];
}

export async function mockRequestFormApi({ method, url, data }) {
  if (method === 'GET' && url === '/reference') {
    return {
      success: true,
      message: 'Reference data retrieved',
      data: {
        gradeLevels: [...GRADE_LEVELS],
        subjects: [...SUBJECTS],
        neighborhoods: [...JIMMA_NEIGHBORHOODS],
        languages: [...LANGUAGES],
      },
    };
  }

  if (method === 'POST' && url === '/requests') {
    const duplicate = mockRequests.find(
      (item) => item.tutorId === data?.tutorId && item.status === 'Pending',
    );
    if (duplicate) {
      throw createHttpError(
        409,
        'CONFLICT',
        'A pending request already exists for this tutor.',
      );
    }

    const created = {
      id: `req-mock-${mockRequests.length + 1}`,
      tutorId: data?.tutorId,
      learnerGradeLevel: data?.learnerGradeLevel,
      subjects: Array.isArray(data?.subjects) ? [...data.subjects] : [],
      academicNeeds: data?.academicNeeds,
      neighborhood: data?.neighborhood,
      preferredSchedule: data?.preferredSchedule,
      languagePreference: data?.languagePreference || undefined,
      tutorGenderPreference: data?.tutorGenderPreference || undefined,
      additionalRequirements: data?.additionalRequirements || undefined,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };

    mockRequests.push(created);

    return {
      success: true,
      message: 'Tutoring request submitted',
      data: created,
    };
  }

  throw createHttpError(404, 'NOT_FOUND', 'Mock route not found');
}
