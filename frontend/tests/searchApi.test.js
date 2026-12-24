jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(),
}));

import { apiRequest } from '../src/services/apiClient';
import {
  buildTutorSearchParams,
  getTutorProfile,
  normalizeTutor,
  searchTutors,
} from '../src/features/search/services/searchApi';

describe('H4 tutor search API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('builds documented tutor search query parameters', () => {
    expect(buildTutorSearchParams({
      subject: 'Mathematics',
      gradeLevel: 'Grade 9-10',
      neighborhood: 'Ginjo Guduru',
      minRate: 100,
      maxRate: 300,
      sort: 'rating',
      page: 2,
      limit: 10,
    })).toBe(
      'subject=Mathematics&gradeLevel=Grade+9-10&neighborhood=Ginjo+Guduru&minRate=100&maxRate=300&sort=rating&page=2&limit=10',
    );
  });

  test('normalizes a published tutor profile for cards and details', () => {
    expect(normalizeTutor({
      id: 'tutor-1',
      publishedProfile: {
        fullName: 'Hawetu Test',
        subjects: ['Mathematics'],
        gradeLevels: ['Grade 9-10'],
        serviceAreas: ['Ginjo Guduru'],
        rates: { amount: 200, currency: 'ETB', pricingUnit: 'hour' },
      },
      credentialStatus: 'Verified',
      ratingAvg: 4.5,
      ratingCount: 6,
    })).toMatchObject({
      id: 'tutor-1',
      fullName: 'Hawetu Test',
      subjects: ['Mathematics'],
      credentialStatus: 'Verified',
      ratingAvg: 4.5,
      ratingCount: 6,
    });
  });

  test('searches tutors and preserves pagination metadata', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: {
        items: [{ id: 'tutor-1', fullName: 'Hawetu Test' }],
        pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
      },
    });

    await expect(searchTutors({ subject: 'Mathematics', page: 1, limit: 10 }))
      .resolves.toEqual({
        tutors: [expect.objectContaining({ id: 'tutor-1', fullName: 'Hawetu Test' })],
        pagination: { page: 1, limit: 10, totalItems: 1, totalPages: 1 },
      });
  });

  test('loads an approved tutor profile by tutor user id', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: { tutor: { id: 'tutor-1', fullName: 'Hawetu Test' } },
    });

    await expect(getTutorProfile('tutor-1')).resolves.toMatchObject({
      id: 'tutor-1',
      fullName: 'Hawetu Test',
    });
  });

  test('includes the backend keyword query parameter', () => {
    expect(buildTutorSearchParams({
      query: 'Mathematics Jiren',
      page: 1,
    })).toBe('query=Mathematics+Jiren&page=1');
  });

  test('rejects tutor records without a canonical lookup id', () => {
    expect(normalizeTutor({
      publishedProfile: {
        fullName: 'Missing Id Tutor',
      },
    })).toBeNull();
  });

  test('rejects malformed successful search payloads', async () => {
    apiRequest.mockResolvedValue({
      success: true,
      data: { items: 'not-an-array' },
    });

    await expect(searchTutors()).rejects.toMatchObject({
      code: 'INVALID_SEARCH_RESPONSE',
    });
  });
});
