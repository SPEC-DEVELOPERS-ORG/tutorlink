jest.mock('../src/services/apiClient', () => ({
  apiRequest: jest.fn(),
}));

jest.mock('../src/services/referenceApi', () => ({
  getReferenceOptions: jest.fn(),
}));

jest.mock('../src/i18n', () => ({
  t: (key) => key,
  getErrorMessage: (code) => code || 'GENERIC',
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import { apiRequest } from '../src/services/apiClient';
import { getReferenceOptions } from '../src/services/referenceApi';
import {
  createMyParentProfile,
  getMyParentProfile,
  updateMyParentProfile,
} from '../src/features/parent/services/parentApi';
import { useParentProfile } from '../src/features/parent/hooks/useParentProfile';
import { validateParentProfile } from '../src/features/parent/utils/validateParentProfile';

const validProfile = {
  learnerGrade: 'Grade 9-10',
  subjects: ['Mathematics'],
  neighborhood: 'Jiren',
};

describe('parent profile API', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getReferenceOptions.mockResolvedValue({
      gradeLevels: ['Grade 9-10'],
      subjects: ['Mathematics'],
      neighborhoods: ['Jiren'],
    });
  });

  it('loads the signed-in parent profile without caching', async () => {
    apiRequest.mockResolvedValue({ learnerGrade: 'Grade 9-10' });

    await getMyParentProfile();

    expect(apiRequest).toHaveBeenCalledWith('/parents/me', {
      method: 'GET',
      noStore: true,
    });
  });

  it('creates a profile with POST and only parent preference fields', async () => {
    const profile = {
      learnerGrade: 'Grade 9-10',
      subjects: ['Mathematics'],
      neighborhood: 'Jiren',
      fullName: 'Ignored account field',
    };

    await createMyParentProfile(profile);

    expect(apiRequest).toHaveBeenCalledWith('/parents/me', {
      method: 'POST',
      body: {
        learnerGrade: 'Grade 9-10',
        subjects: ['Mathematics'],
        neighborhood: 'Jiren',
      },
    });
  });

  it('updates an existing profile with PATCH', async () => {
    const profile = {
      learnerGrade: 'Grade 7-8',
      subjects: ['English'],
      neighborhood: 'Merkato',
    };

    await updateMyParentProfile(profile);

    expect(apiRequest).toHaveBeenCalledWith('/parents/me', {
      method: 'PATCH',
      body: profile,
    });
  });
});

describe('validateParentProfile', () => {
  const options = {
    gradeLevels: ['Grade 9-10'],
    subjects: ['Mathematics', 'English'],
    neighborhoods: ['Jiren', 'Merkato'],
  };

  it('accepts profile values present in the reference options', () => {
    expect(
      validateParentProfile(
        {
          learnerGrade: 'Grade 9-10',
          subjects: ['Mathematics'],
          neighborhood: 'Jiren',
        },
        options,
      ),
    ).toEqual({});
  });

  it('rejects missing and out-of-list profile values', () => {
    expect(
      validateParentProfile(
        {
          learnerGrade: 'Grade 8',
          subjects: ['Unlisted subject'],
          neighborhood: 'Unknown area',
        },
        options,
      ),
    ).toEqual({
      learnerGrade: 'parent.validation.gradeInvalid',
      subjects: 'parent.validation.subjectsInvalid',
      neighborhood: 'parent.validation.neighborhoodInvalid',
    });
  });
});

describe('useParentProfile save behavior', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    getReferenceOptions.mockResolvedValue({
      gradeLevels: ['Grade 9-10'],
      subjects: ['Mathematics'],
      neighborhoods: ['Jiren', 'Merkato'],
    });
  });

  it('creates a parent profile when none exists', async () => {
    const createdProfile = { id: 'parent-1', ...validProfile };
    apiRequest.mockResolvedValueOnce(null).mockResolvedValueOnce(createdProfile);
    const { result } = renderHook(() => useParentProfile());

    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.save(validProfile);
    });

    expect(apiRequest).toHaveBeenNthCalledWith(1, '/parents/me', {
      method: 'GET',
      noStore: true,
    });
    expect(apiRequest).toHaveBeenLastCalledWith('/parents/me', {
      method: 'POST',
      body: validProfile,
    });
  });

  it('patches a parent profile that already exists', async () => {
    const existingProfile = { id: 'parent-1', ...validProfile };
    const updatedProfile = { ...existingProfile, neighborhood: 'Merkato' };
    apiRequest.mockResolvedValueOnce(existingProfile).mockResolvedValueOnce(updatedProfile);
    const { result } = renderHook(() => useParentProfile());

    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.save({ ...validProfile, neighborhood: 'Merkato' });
    });

    expect(apiRequest).toHaveBeenLastCalledWith('/parents/me', {
      method: 'PATCH',
      body: { ...validProfile, neighborhood: 'Merkato' },
    });
  });
});
