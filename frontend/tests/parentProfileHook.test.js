import { act, renderHook, waitFor } from '@testing-library/react-native';
import { parentStrings } from '../src/features/parent/constants/parentStrings';
import { useParentProfile } from '../src/features/parent/hooks/useParentProfile';
import {
  createParentProfile,
  getParentProfile,
  updateParentProfile,
} from '../src/features/parent/services/parentApi';
import { getReferenceData } from '../src/features/parent/services/parentReferenceApi';

jest.mock('../src/features/parent/services/parentApi', () => ({
  getParentProfile: jest.fn(),
  createParentProfile: jest.fn(),
  updateParentProfile: jest.fn(),
}));

jest.mock('../src/features/parent/services/parentReferenceApi', () => ({
  getReferenceData: jest.fn(),
}));

const reference = {
  gradeLevels: ['Grade 7-8', 'Grade 9-10'],
  subjects: ['Mathematics', 'English'],
  neighborhoods: ['Bossa', 'Jiren'],
};

const validValues = {
  learnerGrade: 'Grade 9-10',
  subjects: ['Mathematics'],
  neighborhood: 'Bossa',
};

const existingProfile = {
  id: 'profile-1',
  ...validValues,
};

describe('useParentProfile', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    getReferenceData.mockResolvedValue(reference);
  });

  it('loads an existing profile and updates it with PATCH', async () => {
    getParentProfile.mockResolvedValue(existingProfile);
    updateParentProfile.mockResolvedValue({ ...existingProfile, neighborhood: 'Jiren' });

    const { result } = renderHook(() => useParentProfile());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile).toEqual(existingProfile);
    expect(result.current.isCreateMode).toBe(false);

    let saveResult;
    await act(async () => {
      saveResult = await result.current.save({ ...validValues, neighborhood: 'Jiren' });
    });

    expect(updateParentProfile).toHaveBeenCalledWith({
      learnerGrade: 'Grade 9-10',
      subjects: ['Mathematics'],
      neighborhood: 'Jiren',
    });
    expect(createParentProfile).not.toHaveBeenCalled();
    expect(saveResult).toMatchObject({ ok: true, isCreate: false });
    expect(result.current.successMessage).toBe(parentStrings.profile.updatedMessage);
  });

  it('creates a profile with POST when no profile exists', async () => {
    getParentProfile.mockResolvedValue(null);
    createParentProfile.mockResolvedValue(existingProfile);

    const { result } = renderHook(() => useParentProfile());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.isCreateMode).toBe(true);

    let saveResult;
    await act(async () => {
      saveResult = await result.current.save(validValues);
    });

    expect(createParentProfile).toHaveBeenCalledWith(validValues);
    expect(updateParentProfile).not.toHaveBeenCalled();
    expect(saveResult).toMatchObject({ ok: true, isCreate: true });
    expect(result.current.profile).toEqual(existingProfile);
    expect(result.current.successMessage).toBe(parentStrings.profile.createdMessage);
  });

  it('returns validation errors without calling the API', async () => {
    getParentProfile.mockResolvedValue(null);

    const { result } = renderHook(() => useParentProfile());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let saveResult;
    await act(async () => {
      saveResult = await result.current.save({ learnerGrade: null, subjects: [], neighborhood: null });
    });

    expect(saveResult).toEqual({ ok: false, reason: 'validation' });
    expect(result.current.fieldErrors).toEqual({
      learnerGrade: parentStrings.validation.gradeRequired,
      subjects: parentStrings.validation.subjectsRequired,
      neighborhood: parentStrings.validation.neighborhoodRequired,
    });
    expect(createParentProfile).not.toHaveBeenCalled();
  });

  it('normalizes API errors and exposes field errors', async () => {
    getParentProfile.mockResolvedValue(null);
    createParentProfile.mockRejectedValue({
      status: 422,
      envelope: {
        success: false,
        code: 'VALIDATION_FAILED',
        message: 'Validation failed',
        errors: [{ field: 'neighborhood', message: 'Neighborhood is not in the list' }],
      },
    });

    const { result } = renderHook(() => useParentProfile());
    await waitFor(() => expect(result.current.loading).toBe(false));

    let saveResult;
    await act(async () => {
      saveResult = await result.current.save(validValues);
    });

    expect(saveResult).toMatchObject({ ok: false, reason: 'api' });
    expect(result.current.saveError).toMatchObject({
      status: 422,
      code: 'VALIDATION_FAILED',
      message: parentStrings.errors.validation,
    });
    expect(result.current.fieldErrors).toEqual({
      neighborhood: 'Neighborhood is not in the list',
    });
  });

  it('maps load failures to a normalized error', async () => {
    getParentProfile.mockRejectedValue({ status: 500 });

    const { result } = renderHook(() => useParentProfile());
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.loadError).toMatchObject({
      status: 500,
      message: parentStrings.errors.server,
    });
  });

  it('skips API requests when disabled', async () => {
    const { result } = renderHook(() => useParentProfile({ enabled: false }));

    expect(result.current.loading).toBe(false);
    expect(getParentProfile).not.toHaveBeenCalled();
    expect(getReferenceData).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.reload();
    });

    expect(getParentProfile).not.toHaveBeenCalled();
    expect(getReferenceData).not.toHaveBeenCalled();
  });

  it('deduplicates concurrent reload calls while a request is in flight', async () => {
    let resolveProfile;
    getParentProfile.mockImplementation(
      () => new Promise((resolve) => { resolveProfile = resolve; }),
    );

    const { result } = renderHook(() => useParentProfile());
    expect(getParentProfile).toHaveBeenCalledTimes(1);
    expect(getReferenceData).toHaveBeenCalledTimes(1);

    let firstCall;
    let secondCall;
    await act(async () => {
      firstCall = result.current.reload();
      secondCall = result.current.reload({ type: 'focus' });
      expect(secondCall).toBe(firstCall);
      resolveProfile(existingProfile);
      await firstCall;
    });

    expect(getParentProfile).toHaveBeenCalledTimes(1);
    expect(getReferenceData).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.profile).toEqual(existingProfile);
  });

  it('ignores stale in-flight responses when reloadKey forces a newer load', async () => {
    let resolveFirst;
    let resolveSecond;
    const updatedProfile = { ...existingProfile, neighborhood: 'Jiren' };

    getParentProfile
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveSecond = resolve; }));

    const { result, rerender } = renderHook(
      ({ reloadKey }) => useParentProfile({ reloadKey }),
      { initialProps: { reloadKey: 1 } },
    );

    rerender({ reloadKey: 2 });
    expect(getParentProfile).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveSecond(updatedProfile);
    });
    await waitFor(() => expect(result.current.profile).toEqual(updatedProfile));

    await act(async () => {
      resolveFirst(existingProfile);
    });

    expect(result.current.profile).toEqual(updatedProfile);
    expect(result.current.loading).toBe(false);
  });

  it('invalidates in-flight requests and clears state when disabled', async () => {
    let resolveFirst;
    const freshProfile = { ...existingProfile, neighborhood: 'Jiren' };

    getParentProfile
      .mockImplementationOnce(() => new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce(freshProfile);

    const { result, rerender } = renderHook(
      ({ enabled }) => useParentProfile({ enabled }),
      { initialProps: { enabled: true } },
    );

    rerender({ enabled: false });
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toBeNull();

    rerender({ enabled: true });
    await waitFor(() => expect(result.current.profile).toEqual(freshProfile));

    await act(async () => {
      resolveFirst(existingProfile);
    });

    expect(result.current.profile).toEqual(freshProfile);
    expect(getParentProfile).toHaveBeenCalledTimes(2);
  });
});
