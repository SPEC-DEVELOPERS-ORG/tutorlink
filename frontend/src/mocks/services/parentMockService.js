import parentSeed from '../data/parentProfiles.json';
import { getMockCollection, setMockCollection } from '../mockStore';
import { registerMockHandler } from '../mockClient';

const COLLECTION_NAME = 'parentProfiles';
const ALLOWED_FIELDS = new Set(['learnerGrade', 'subjects', 'neighborhood']);

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function ensureInitialized() {
  const existing = getMockCollection(COLLECTION_NAME, null);
  if (existing && Array.isArray(existing.profiles)) {
    return existing;
  }
  const seeded = clone({
    activeParentId: parentSeed.activeParentId,
    profiles: parentSeed.profiles,
    referenceOptions: parentSeed.referenceOptions,
  });
  return setMockCollection(COLLECTION_NAME, seeded);
}

export function resetParentMockData() {
  const seeded = clone({
    activeParentId: parentSeed.activeParentId,
    profiles: parentSeed.profiles,
    referenceOptions: parentSeed.referenceOptions,
  });
  return setMockCollection(COLLECTION_NAME, seeded);
}

export function getMockReferenceOptions() {
  const store = ensureInitialized();
  return clone(store.referenceOptions);
}

function validateBody(body, requireAtLeastOne = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      ok: false,
      status: 400,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed.',
      errors: [{ field: 'body', message: 'A JSON object is required.' }],
    };
  }

  const keys = Object.keys(body);
  if (requireAtLeastOne && keys.length === 0) {
    return {
      ok: false,
      status: 400,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed.',
      errors: [{ field: 'body', message: 'At least one field is required.' }],
    };
  }

  const errors = [];
  for (const field of keys) {
    if (!ALLOWED_FIELDS.has(field)) {
      errors.push({ field, message: 'This field is not accepted.' });
      continue;
    }
    if (body[field] === null) {
      errors.push({ field, message: 'Null values are not accepted.' });
      continue;
    }
    if (field === 'subjects') {
      if (
        !Array.isArray(body[field]) ||
        body[field].some((item) => typeof item !== 'string')
      ) {
        errors.push({ field, message: 'Subjects must be an array of strings.' });
      }
    } else if (typeof body[field] !== 'string') {
      errors.push({ field, message: 'This field must be a string.' });
    }
  }

  if (errors.length > 0) {
    return {
      ok: false,
      status: 400,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed.',
      errors,
    };
  }
  return { ok: true };
}

export function handleGetMyParentProfile() {
  const store = ensureInitialized();
  const profile = store.profiles.find((entry) => entry.userId === store.activeParentId);
  if (!profile) {
    return {
      success: false,
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
      message: 'Parent profile not found.',
    };
  }
  return {
    success: true,
    data: clone(profile),
  };
}

export function handleCreateMyParentProfile({ body } = {}) {
  const validation = validateBody(body, false);
  if (!validation.ok) {
    return {
      success: false,
      status: validation.status,
      code: validation.code,
      message: validation.message,
      errors: validation.errors,
    };
  }

  const store = ensureInitialized();
  const existing = store.profiles.find((entry) => entry.userId === store.activeParentId);
  if (existing) {
    return {
      success: false,
      status: 409,
      code: 'DUPLICATE_RESOURCE',
      message: 'Parent profile already exists.',
    };
  }

  const now = new Date().toISOString();
  const created = {
    userId: store.activeParentId,
    learnerGrade: body.learnerGrade || '',
    subjects: Array.isArray(body.subjects) ? [...body.subjects] : [],
    neighborhood: body.neighborhood || '',
    createdAt: now,
    updatedAt: now,
  };
  store.profiles.push(created);

  return {
    success: true,
    data: clone(created),
  };
}

export function handleUpdateMyParentProfile({ body } = {}) {
  const validation = validateBody(body, true);
  if (!validation.ok) {
    return {
      success: false,
      status: validation.status,
      code: validation.code,
      message: validation.message,
      errors: validation.errors,
    };
  }

  const store = ensureInitialized();
  const index = store.profiles.findIndex((entry) => entry.userId === store.activeParentId);
  if (index === -1) {
    return {
      success: false,
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
      message: 'Parent profile not found.',
    };
  }

  const current = store.profiles[index];
  const updated = {
    ...current,
    ...(body.learnerGrade !== undefined ? { learnerGrade: body.learnerGrade } : {}),
    ...(body.subjects !== undefined ? { subjects: [...body.subjects] } : {}),
    ...(body.neighborhood !== undefined ? { neighborhood: body.neighborhood } : {}),
    updatedAt: new Date().toISOString(),
  };
  store.profiles[index] = updated;

  return {
    success: true,
    data: clone(updated),
  };
}

export function setActiveMockParentId(userId) {
  const store = ensureInitialized();
  store.activeParentId = userId;
}

export function registerParentMockHandlers() {
  registerMockHandler('GET', '/parents/me', handleGetMyParentProfile);
  registerMockHandler('POST', '/parents/me', handleCreateMyParentProfile);
  registerMockHandler('PATCH', '/parents/me', handleUpdateMyParentProfile);
}
