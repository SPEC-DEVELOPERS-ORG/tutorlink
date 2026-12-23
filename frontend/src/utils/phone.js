const ETHIOPIAN_PHONE_REGEX = /^(\+251|0)?9\d{8}$|^(\+251|0)?7\d{8}$/;

export function isValidEthiopianPhone(phone) {
  const cleaned = (phone || '').trim().replace(/\s+/g, '');
  return ETHIOPIAN_PHONE_REGEX.test(cleaned);
}

export function normalizePhoneInput(phone) {
  return (phone || '').trim().replace(/\s+/g, '');
}
