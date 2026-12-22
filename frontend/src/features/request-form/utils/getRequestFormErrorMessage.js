import * as i18n from '../../../i18n';

const FALLBACK_ERROR_MESSAGE = 'Unable to complete your request. Please try again.';

export function getRequestFormErrorMessage(error) {
  const code = typeof error?.code === 'string' ? error.code : '';
  if (code && typeof i18n.getErrorMessage === 'function') {
    const message = i18n.getErrorMessage(code);
    if (message) return message;
  }

  return i18n.t('common.error', FALLBACK_ERROR_MESSAGE);
}
