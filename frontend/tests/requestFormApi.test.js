import {
  buildTutoringRequestPayload,
  submitTutoringRequest,
} from '../src/features/request-form/services/requestFormApi';
import {
  mockRequestFormApi,
  resetMockRequests,
} from '../src/features/request-form/services/requestFormApi.mock';

describe('requestFormApi', () => {
  beforeEach(() => {
    resetMockRequests();
  });

  it('builds request payload without serviceAddress or exact home address', () => {
    const payload = buildTutoringRequestPayload({
      tutorId: ' tutor-1 ',
      learnerGradeLevel: 'Grade 9-10',
      subjects: ['Mathematics'],
      academicNeeds: ' Algebra help ',
      neighborhood: 'Jiren',
      preferredSchedule: ' Weekends ',
      languagePreference: ' Amharic ',
      tutorGenderPreference: 'No preference',
      additionalRequirements: '   ',
      serviceAddress: 'House 42, Secret Street',
    });

    expect(payload).toEqual({
      tutorId: 'tutor-1',
      learnerGradeLevel: 'Grade 9-10',
      subjects: ['Mathematics'],
      academicNeeds: 'Algebra help',
      neighborhood: 'Jiren',
      preferredSchedule: 'Weekends',
      languagePreference: 'Amharic',
    });
    expect(payload).not.toHaveProperty('serviceAddress');
    expect(payload).not.toHaveProperty('tutorGenderPreference');
    expect(payload).not.toHaveProperty('additionalRequirements');
  });

  it('submits a tutoring request via POST /requests and rejects duplicate pending requests with 409', async () => {
    const values = {
      tutorId: 'tutor-1',
      learnerGradeLevel: 'Grade 9-10',
      subjects: ['Mathematics'],
      academicNeeds: 'Algebra help',
      neighborhood: 'Jiren',
      preferredSchedule: 'Weekends',
    };

    const created = await submitTutoringRequest(values, mockRequestFormApi);
    expect(created).toMatchObject({
      tutorId: 'tutor-1',
      status: 'Pending',
      subjects: ['Mathematics'],
    });
    expect(created).not.toHaveProperty('serviceAddress');

    await expect(submitTutoringRequest(values, mockRequestFormApi)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    });
  });

  it('calls global fetch with /api/v1/requests when no test runner is injected', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      headers: { get: () => 'application/json' },
      json: async () => ({ success: true, data: { id: 'req-99', status: 'Pending' } }),
    });

    const created = await submitTutoringRequest({
      tutorId: 'tutor-1',
      learnerGradeLevel: 'Grade 9-10',
      subjects: ['Mathematics'],
      academicNeeds: 'Algebra help',
      neighborhood: 'Jiren',
      preferredSchedule: 'Weekends',
    });

    expect(created).toEqual({ id: 'req-99', status: 'Pending' });
    const [url, options] = global.fetch.mock.calls[0];
    expect(url).toMatch(/\/api\/v1\/requests$/);
    expect(options.method).toBe('POST');
    expect(options.headers['X-Client-Type']).toBe('mobile');
  });
});
