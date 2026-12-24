const MAX_NOTIFICATION_PAGE_SIZE = 50;

function positiveInteger(value, field, defaultValue, maximum = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return { value: defaultValue };
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) {
    return { error: { field, message: 'Use a positive integer.' } };
  }

  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed > maximum) {
    return {
      error: {
        field,
        message: field === 'limit'
          ? `Use a positive integer no greater than ${MAX_NOTIFICATION_PAGE_SIZE}.`
          : 'Use a positive integer.',
      },
    };
  }

  return { value: parsed };
}

export function validateNotificationListQuery(query) {
  const unsupported = Object.keys(query).find((key) => !['page', 'limit'].includes(key));
  if (unsupported) {
    return {
      errors: [{ field: unsupported, message: 'This query parameter is not supported.' }],
    };
  }

  const page = positiveInteger(query.page, 'page', 1);
  const limit = positiveInteger(query.limit, 'limit', 20, MAX_NOTIFICATION_PAGE_SIZE);
  const errors = [page.error, limit.error].filter(Boolean);
  if (!Number.isSafeInteger(((page.value ?? 1) - 1) * (limit.value ?? 20))) {
    errors.push({ field: 'page', message: 'Use a smaller page number.' });
  }
  if (errors.length > 0) return { errors };

  return { value: { page: page.value, limit: limit.value } };
}

export { MAX_NOTIFICATION_PAGE_SIZE };
