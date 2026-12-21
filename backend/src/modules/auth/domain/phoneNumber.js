export const canonicalPhoneNumberPattern = /^\+251[79]\d{8}$/;

export function normalizePhoneNumber(value) {
  if (typeof value !== 'string') return value;

  const compactValue = value.trim().replace(/[\s()-]/g, '');

  if (/^0[79]\d{8}$/.test(compactValue)) {
    return `+251${compactValue.slice(1)}`;
  }

  if (/^251[79]\d{8}$/.test(compactValue)) {
    return `+${compactValue}`;
  }

  return compactValue;
}

export function isCanonicalPhoneNumber(value) {
  return typeof value === 'string' && canonicalPhoneNumberPattern.test(value);
}
