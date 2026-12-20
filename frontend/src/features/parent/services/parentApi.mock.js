// TODO(MOCK): replace this isolated mock module with the shared API client once backend endpoints are available.
export const mockReferenceData = {
  neighborhoods: ['Bossa', 'Hermata', 'Jiren'],
  subjects: ['Mathematics', 'English', 'Physics'],
  gradeLevels: ['Grade 7-8', 'Grade 9-10', 'Grade 11-12'],
};

let mockParentProfile = null;

function createMockError(status, code, message, errors = []) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.errors = errors;
  return error;
}

function cloneProfile(profile) {
  if (!profile) return null;
  return {
    ...profile,
    subjects: [...profile.subjects],
  };
}

export function resetParentApiMock() {
  mockParentProfile = null;
}

export function mockParentRequest({ method = 'GET', url, data } = {}) {
  const requestMethod = method.toUpperCase();

  if (requestMethod === 'GET' && url === '/parents/me') {
    return Promise.resolve({
      success: true,
      message: 'Parent profile retrieved',
      data: cloneProfile(mockParentProfile),
    });
  }

  if (requestMethod === 'POST' && url === '/parents/me') {
    if (mockParentProfile) {
      return Promise.reject(
        createMockError(409, 'CONFLICT', 'A parent profile already exists.'),
      );
    }

    mockParentProfile = {
      id: 'mock-parent-profile-1',
      learnerGrade: data?.learnerGrade ?? null,
      subjects: Array.isArray(data?.subjects) ? [...data.subjects] : [],
      neighborhood: data?.neighborhood ?? null,
    };

    return Promise.resolve({
      success: true,
      message: 'Parent profile created',
      data: cloneProfile(mockParentProfile),
    });
  }

  if (requestMethod === 'PATCH' && url === '/parents/me') {
    if (!mockParentProfile) {
      return Promise.reject(
        createMockError(404, 'NOT_FOUND', 'Parent profile not found.'),
      );
    }

    mockParentProfile = {
      ...mockParentProfile,
      learnerGrade: data?.learnerGrade ?? mockParentProfile.learnerGrade,
      subjects: Array.isArray(data?.subjects)
        ? [...data.subjects]
        : mockParentProfile.subjects,
      neighborhood: data?.neighborhood ?? mockParentProfile.neighborhood,
    };

    return Promise.resolve({
      success: true,
      message: 'Parent profile updated',
      data: cloneProfile(mockParentProfile),
    });
  }

  if (requestMethod === 'GET' && url === '/reference') {
    return Promise.resolve({
      success: true,
      message: 'Reference data retrieved',
      data: {
        neighborhoods: [...mockReferenceData.neighborhoods],
        subjects: [...mockReferenceData.subjects],
        gradeLevels: [...mockReferenceData.gradeLevels],
      },
    });
  }

  return Promise.reject(
    createMockError(404, 'NOT_FOUND', 'Mock endpoint not found.'),
  );
}
