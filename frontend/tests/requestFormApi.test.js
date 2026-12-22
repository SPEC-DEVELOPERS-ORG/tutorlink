jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(),
}));

import { apiRequest } from '../src/services/apiClient';
import {
  buildTutoringRequestPayload,
  getRequestReferenceOptions,
  submitTutoringRequest,
} from '../src/features/request-form/services/requestFormApi';

const validValues = {
  tutorId: 'tutor-1',
  learnerGradeLevel: 'Grade 9-10',
  subjects: ['Mathematics'],
  academicNeeds: 'Algebra help',
  neighborhood: 'Jiren',
  preferredSchedule: 'Weekends',
};

describe('requestFormApi', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('loads required options from the documented reference endpoint', async () => {
    const options = {
      gradeLevels: ['Grade 9-10'],
      subjects: ['Mathematics'],
      neighborhoods: ['Jiren'],
    };
    apiRequest.mockResolvedValue(options);

    await expect(getRequestReferenceOptions()).resolves.toEqual(options);
    expect(apiRequest).toHaveBeenCalledWith('/reference', { method: 'GET' });
  });

  it('rejects a malformed reference response instead of substituting local lists', async () => {
    apiRequest.mockResolvedValue({ subjects: ['Mathematics'] });

    await expect(getRequestReferenceOptions()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    });
  });

  it('builds a request payload without an exact address or unrelated fields', () => {
    const payload = buildTutoringRequestPayload({
      ...validValues,
      academicNeeds: ' Algebra help ',
      neighborhood: ' Jiren ',
      preferredSchedule: ' Weekends ',
      languagePreference: ' Amharic ',
      tutorGenderPreference: 'No preference',
      additionalRequirements: '   ',
      serviceAddress: 'Exact private address',
      parentPhone: '+251900000000',
    });

    expect(payload).toEqual({
      ...validValues,
      academicNeeds: 'Algebra help',
      neighborhood: 'Jiren',
      preferredSchedule: 'Weekends',
      languagePreference: 'Amharic',
    });
    expect(payload).not.toHaveProperty('serviceAddress');
    expect(payload).not.toHaveProperty('parentPhone');
    expect(payload).not.toHaveProperty('tutorGenderPreference');
  });

  it('submits the documented payload to POST /requests and returns API data', async () => {
    const created = { id: 'request-1', status: 'Pending' };
    apiRequest.mockResolvedValue(created);

    await expect(
      submitTutoringRequest({
        ...validValues,
        serviceAddress: 'Exact private address',
      }),
    ).resolves.toEqual(created);

    expect(apiRequest).toHaveBeenCalledWith('/requests', {
      method: 'POST',
      body: buildTutoringRequestPayload(validValues),
    });
  });

  it('preserves API errors for the form to localize', async () => {
    const networkError = new Error('Network unavailable');
    apiRequest.mockRejectedValue(networkError);

    await expect(submitTutoringRequest(validValues)).rejects.toBe(networkError);
  });
});
