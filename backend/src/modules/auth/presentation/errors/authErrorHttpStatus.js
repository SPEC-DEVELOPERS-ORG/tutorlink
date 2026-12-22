const statusByAuthErrorCode = Object.freeze({
  VALIDATION_FAILED: 400,
  PUBLIC_ROLE_NOT_ALLOWED: 400,
  INVALID_PHONE_NUMBER: 400,
  INVALID_CLIENT_TYPE: 400,
  CSRF_VALIDATION_FAILED: 403,
  INVALID_CREDENTIALS: 401,
  INVALID_CURRENT_PASSWORD: 401,
  AUTHENTICATION_REQUIRED: 401,
  INVALID_REFRESH_TOKEN: 401,
  ACCOUNT_RESTRICTED: 403,
  PASSWORD_CHANGE_REQUIRED: 403,
  FORBIDDEN: 403,
  USER_NOT_FOUND: 404,
  RESOURCE_NOT_FOUND: 404,
  PASSWORD_CHANGE_CONFLICT: 409,
  ACCOUNT_STATUS_CONFLICT: 409,
  INVALID_ACCOUNT_STATUS: 400,
  PHONE_NUMBER_ALREADY_REGISTERED: 409,
  PASSWORD_REUSE_NOT_ALLOWED: 400,
  RATE_LIMIT_EXCEEDED: 429,
});

export function getAuthErrorHttpStatus(error) {
  return statusByAuthErrorCode[error?.code] ?? 500;
}

export function toAuthHttpError(error) {
  if (error?.name !== 'AuthError') {
    return {
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    };
  }

  const statusCode = getAuthErrorHttpStatus(error);
  if (statusCode === 500) {
    return {
      statusCode: 500,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    };
  }

  const response = {
    statusCode,
    code: error.code,
    message: error.message,
  };
  if (Array.isArray(error.errors) && error.errors.length > 0) {
    response.errors = error.errors;
  }
  return response;
}
