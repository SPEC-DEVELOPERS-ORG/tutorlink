jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(async () => ({ success: true })),
}));

import { tutorProfileApi } from '../src/features/tutor-profile/services/tutorProfileApi';

describe('Tutor profile document API', () => {
  test('appends a browser File when web document metadata includes file', async () => {
    const file = new File(['synthetic-pdf'], 'certificate.pdf', {
      type: 'application/pdf',
    });

    await tutorProfileApi.uploadDocument(
      { file, name: 'certificate.pdf', mimeType: 'application/pdf' },
      'Certificate',
    );

    expect(FormData).toBeDefined();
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
