jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(async () => ({ success: true })),
}));

import { apiRequest } from '../src/services/apiClient';
import { toTutorProfileDto, tutorProfileApi } from '../src/features/tutor-profile/services/tutorProfileApi';

describe('Tutor profile document API', () => {
  test('appends a browser File when web document metadata includes file', async () => {
    const file = new File(['synthetic-pdf'], 'certificate.pdf', {
      type: 'application/pdf',
    });

    await tutorProfileApi.uploadDocument(
      { file, name: 'certificate.pdf', mimeType: 'application/pdf' },
      'Certificate',
    );

    const [path, options] = apiRequest.mock.calls[0];
    expect(path).toBe('/tutors/me/documents');
    expect(options).toMatchObject({ method: 'POST' });
    expect(options.body).toBeInstanceOf(FormData);
    expect(options.body.get('documentType')).toBe('Certificate');
    expect(options.body.get('file')).toBe(file);
  });

  test('maps tutor form fields to the backend profile DTO', () => {
    expect(toTutorProfileDto({
      category: 'UniversityGraduate', education: 'BSc', institution: 'Jimma University',
      experienceYears: '2', bio: 'A tutor bio of sufficient length.', subjects: ['Math'],
      gradeLevels: ['Grade 9-10'], languages: ['English'], neighborhood: 'Jiren',
      availability: ['Weekends'], hourlyRateEtb: '250',
    })).toMatchObject({
      education: 'BSc', institution: 'Jimma University', experienceYears: 2,
      description: 'A tutor bio of sufficient length.', serviceAreas: ['Jiren'],
      rates: { amount: 250, pricingUnit: 'hour', currency: 'ETB' },
      availability: expect.arrayContaining([expect.objectContaining({ dayOfWeek: 'Saturday' })]),
    });
  });

  test('exports profile, submission, status, and document operations', () => {
    expect(tutorProfileApi.get).toBeDefined();
    expect(tutorProfileApi.create).toBeDefined();
    expect(tutorProfileApi.update).toBeDefined();
    expect(tutorProfileApi.submit).toBeDefined();
    expect(tutorProfileApi.status).toBeDefined();
    expect(tutorProfileApi.documents).toBeDefined();
    expect(tutorProfileApi.uploadDocument).toBeDefined();
  });
});
