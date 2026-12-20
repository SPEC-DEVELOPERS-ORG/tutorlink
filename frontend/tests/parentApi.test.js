import { parentStrings } from '../src/features/parent/constants/parentStrings';
import {
  createParentProfile,
  getParentProfile,
  updateParentProfile,
} from '../src/features/parent/services/parentApi';
import { normalizeParentApiError } from '../src/features/parent/services/parentApiError';
import {
  mockReferenceData,
  mockParentRequest,
  resetParentApiMock,
} from '../src/features/parent/services/parentApi.mock';
import { getReferenceData } from '../src/features/parent/services/parentReferenceApi';

describe('parentApi service functions', () => {
  it('unwraps the parent profile envelope', async () => {
    const request = jest.fn().mockResolvedValue({
      success: true,
      message: 'ok',
      data: {
        id: 'profile-1',
        learnerGrade: 'Grade 9-10',
        subjects: ['Mathematics'],
        neighborhood: 'Bossa',
      },
    });

    const result = await getParentProfile(request);

    expect(request).toHaveBeenCalledWith({ method: 'GET', url: '/parents/me' });
    expect(result).toMatchObject({
      id: 'profile-1',
      learnerGrade: 'Grade 9-10',
      subjects: ['Mathematics'],
      neighborhood: 'Bossa',
    });
  });

  it('returns null when GET /parents/me has no profile data or returns 404', async () => {
    const emptyRequest = jest.fn().mockResolvedValue({
      success: true,
      message: 'ok',
      data: null,
    });
    const notFoundError = Object.assign(new Error('Not found'), { status: 404 });
    const notFoundRequest = jest.fn().mockRejectedValue(notFoundError);

    await expect(getParentProfile(emptyRequest)).resolves.toBeNull();
    await expect(getParentProfile(notFoundRequest)).resolves.toBeNull();
  });

  it('creates and updates the parent profile with only form fields', async () => {
    const payload = {
      learnerGrade: 'Grade 9-10',
      subjects: ['Mathematics', 'English'],
      neighborhood: 'Jiren',
    };
    const request = jest.fn().mockResolvedValue({
      success: true,
      message: 'ok',
      data: { id: 'profile-1', ...payload },
    });

    await createParentProfile(payload, request);
    await updateParentProfile(payload, request);

    expect(request).toHaveBeenNthCalledWith(1, {
      method: 'POST',
      url: '/parents/me',
      data: payload,
    });
    expect(request).toHaveBeenNthCalledWith(2, {
      method: 'PATCH',
      url: '/parents/me',
      data: payload,
    });
  });

  it('throws an envelope error when success is false', async () => {
    const request = jest.fn().mockResolvedValue({
      success: false,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      errors: [{ field: 'learnerGrade', message: 'Required' }],
    });

    await expect(createParentProfile({}, request)).rejects.toMatchObject({
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'learnerGrade', message: 'Required' }],
    });
  });

  it('loads reference data from GET /reference', async () => {
    const request = jest.fn().mockResolvedValue({
      success: true,
      message: 'ok',
      data: mockReferenceData,
    });

    await expect(getReferenceData(request)).resolves.toEqual(mockReferenceData);
    expect(request).toHaveBeenCalledWith({ method: 'GET', url: '/reference' });
  });
});

describe('mockParentRequest', () => {
  beforeEach(() => {
    resetParentApiMock();
  });

  it('supports the parent profile create, read, and update flow', async () => {
    await expect(
      mockParentRequest({ method: 'GET', url: '/parents/me' }),
    ).resolves.toMatchObject({ success: true, data: null });

    const payload = {
      learnerGrade: 'Grade 7-8',
      subjects: ['English'],
      neighborhood: 'Hermata',
    };
    const created = await mockParentRequest({ method: 'POST', url: '/parents/me', data: payload });
    expect(created.data).toMatchObject(payload);

    await expect(
      mockParentRequest({ method: 'POST', url: '/parents/me', data: payload }),
    ).rejects.toMatchObject({ status: 409, code: 'CONFLICT' });

    const updated = await mockParentRequest({
      method: 'PATCH',
      url: '/parents/me',
      data: { ...payload, neighborhood: 'Bossa' },
    });
    expect(updated.data.neighborhood).toBe('Bossa');
  });

  it('returns the mock reference data', async () => {
    const response = await mockParentRequest({ method: 'GET', url: '/reference' });
    expect(response.data).toEqual(mockReferenceData);
  });
});

describe('normalizeParentApiError', () => {
  it('maps statuses and codes to localized messages', () => {
    expect(normalizeParentApiError({ status: 409 }).message).toBe(
      parentStrings.errors.conflict,
    );
    expect(
      normalizeParentApiError({ envelope: { code: 'VALIDATION_FAILED', message: 'x' } }).message,
    ).toBe(parentStrings.errors.validation);
    expect(normalizeParentApiError({ status: 500 }).message).toBe(
      parentStrings.errors.server,
    );
  });

  it('collects field errors from the error envelope', () => {
    const normalized = normalizeParentApiError({
      response: {
        status: 422,
        data: {
          success: false,
          code: 'VALIDATION_FAILED',
          message: 'Validation failed',
          errors: [
            { field: 'subjects', message: 'Choose a subject' },
            { field: 'subjects', message: 'Duplicate message' },
            { field: 'neighborhood', message: 'Choose a neighborhood' },
          ],
        },
      },
    });

    expect(normalized.status).toBe(422);
    expect(normalized.code).toBe('VALIDATION_FAILED');
    expect(normalized.fieldErrors).toEqual({
      subjects: 'Choose a subject',
      neighborhood: 'Choose a neighborhood',
    });
  });

  it('maps a network failure to the network message', () => {
    const normalized = normalizeParentApiError({ name: 'TypeError', message: 'Network request failed' });
    expect(normalized.message).toBe(parentStrings.errors.network);
    expect(normalizeParentApiError({ code: 'ERR_NETWORK' }).message).toBe(
      parentStrings.errors.network,
    );
  });

  it('maps unknown errors to the generic message instead of a network error', () => {
    expect(normalizeParentApiError(new Error('boom')).message).toBe(
      parentStrings.errors.generic,
    );
    expect(
      normalizeParentApiError(new TypeError('Cannot read properties of undefined')).message,
    ).toBe(parentStrings.errors.generic);
  });
});
