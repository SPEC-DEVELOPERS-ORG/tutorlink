export function readCookie(request, cookieName) {
  const cookieHeader = request.headers?.cookie;
  if (typeof cookieHeader !== 'string') return null;

  for (const pair of cookieHeader.split(';')) {
    const separatorIndex = pair.indexOf('=');
    if (separatorIndex < 0) continue;

    const name = pair.slice(0, separatorIndex).trim();
    if (name === cookieName) return pair.slice(separatorIndex + 1).trim();
  }

  return null;
}

export function serializeCookie(name, value, options = {}) {
  const {
    httpOnly = false,
    secure = false,
    sameSite = 'lax',
    path = '/',
    maxAge,
  } = options;
  const normalizedSameSite = String(sameSite).toLowerCase();

  if (!['strict', 'lax', 'none'].includes(normalizedSameSite)) {
    throw new TypeError('Cookie SameSite must be strict, lax, or none.');
  }
  if (normalizedSameSite === 'none' && !secure) {
    throw new TypeError('SameSite=None cookies must be Secure.');
  }
  if (typeof name !== 'string' || !/^[A-Za-z0-9_-]+$/.test(name)) {
    throw new TypeError('Cookie name is invalid.');
  }
  if (typeof value !== 'string' || /[;\r\n]/.test(value)) {
    throw new TypeError('Cookie value is invalid.');
  }
  if (typeof path !== 'string' || !path.startsWith('/') || /[;\r\n]/.test(path)) {
    throw new TypeError('Cookie path is invalid.');
  }

  const sameSiteAttribute = `${normalizedSameSite[0].toUpperCase()}${normalizedSameSite.slice(1)}`;
  const attributes = [`${name}=${value}`, `Path=${path}`, `SameSite=${sameSiteAttribute}`];
  if (httpOnly) attributes.push('HttpOnly');
  if (secure) attributes.push('Secure');
  if (maxAge != null) {
    if (!Number.isSafeInteger(maxAge) || maxAge < 0) {
      throw new TypeError('Cookie max age must be a non-negative integer.');
    }
    attributes.push(`Max-Age=${maxAge}`);
  }

  return attributes.join('; ');
}
