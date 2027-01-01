import { fireEvent, render } from '@testing-library/react-native';
import { EmptyState } from '../src/components/EmptyState';
import { ErrorState } from '../src/components/ErrorState';
import { StarRating } from '../src/components/StarRating';
import { ConfirmModal } from '../src/components/ConfirmModal';
import { StatusBadge } from '../src/components/StatusBadge';
import { CredentialBadge } from '../src/components/CredentialBadge';
import {
  formatCurrency,
  formatDate,
  formatList,
  formatRate,
  formatRating,
} from '../src/utils/formatters';
import { getErrorMessage, t } from '../src/i18n';
import {
  getMockCollection,
  resetMockState,
  setMockCollection,
} from '../src/mocks/mockStore';
import {
  clearMockHandlers,
  handleMockRequest,
  registerMockHandler,
} from '../src/mocks/mockClient';
import { ApiError } from '../src/services/apiClient';

describe('AY1 shared UI components', () => {
  test('EmptyState renders title, message, and calls action', () => {
    const onAction = jest.fn();
    const { getByText } = render(
      <EmptyState
        title="No items"
        message="Nothing to show yet."
        actionLabel="Refresh"
        onAction={onAction}
      />,
    );

    expect(getByText('No items')).toBeTruthy();
    expect(getByText('Nothing to show yet.')).toBeTruthy();
    fireEvent.press(getByText('Refresh'));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  test('ErrorState renders alert message and retries', () => {
    const onRetry = jest.fn();
    const { getByText } = render(
      <ErrorState
        title="Load failed"
        message="Please try again."
        onRetry={onRetry}
      />,
    );

    expect(getByText('Load failed')).toBeTruthy();
    expect(getByText('Please try again.')).toBeTruthy();
    fireEvent.press(getByText('Retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  test('StarRating exposes checked radio state, keyboard handling, and read-only accessibility', () => {
    const onChange = jest.fn();
    const { getByLabelText, rerender } = render(<StarRating value={4} onChange={onChange} />);

    expect(getByLabelText('Rate 4 out of 5 stars').props.accessibilityState).toEqual({
      checked: true,
    });
    expect(getByLabelText('Rate 3 out of 5 stars').props.accessibilityState).toEqual({
      checked: false,
    });

    fireEvent.press(getByLabelText('Rate 4 out of 5 stars'));
    expect(onChange).toHaveBeenCalledWith(4);

    const preventDefault = jest.fn();
    fireEvent(getByLabelText('Rate 2 out of 5 stars'), 'keyDown', {
      nativeEvent: { key: ' ' },
      preventDefault,
    });
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(2);

    fireEvent(getByLabelText('Rate 2 out of 5 stars'), 'keyDown', {
      nativeEvent: { key: 'ArrowRight' },
      preventDefault,
    });
    expect(onChange).toHaveBeenCalledWith(3);

    rerender(<StarRating value={0} onChange={onChange} />);
    expect(getByLabelText('Rate 1 out of 5 stars').props.accessibilityState).toEqual({
      checked: false,
    });

    rerender(<StarRating value={4} />);
    expect(getByLabelText('Rated 4 out of 5 stars').props.accessible).toBe(true);
  });

  test('ConfirmModal exposes accessible name and triggers confirm/cancel handlers', () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const { getByText, getByLabelText } = render(
      <ConfirmModal
        visible
        title="Cancel arrangement?"
        message="This cannot be undone."
        confirmLabel="Yes, cancel"
        cancelLabel="Keep"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(getByLabelText('Cancel arrangement?')).toBeTruthy();
    fireEvent.press(getByText('Keep'));
    fireEvent.press(getByText('Yes, cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  test('StatusBadge formats request and profile statuses', () => {
    const { getByText, rerender } = render(<StatusBadge status="Completion Pending" />);
    expect(getByText('Completion Pending')).toBeTruthy();

    rerender(<StatusBadge type="profile" status="ChangesRequested" />);
    expect(getByText('Changes Requested')).toBeTruthy();
  });

  test('CredentialBadge uses exact documented labels and shows qualification by default when verified', () => {
    const { getByText, queryByText, rerender } = render(<CredentialBadge status="Verified" />);
    expect(getByText('Credentials reviewed')).toBeTruthy();
    expect(getByText(/TutorLink administrators/i)).toBeTruthy();
    expect(getByText(/not a background check/i)).toBeTruthy();

    rerender(<CredentialBadge status="Pending" />);
    expect(getByText('Not yet verified')).toBeTruthy();
    expect(queryByText(/not a background check/i)).toBeNull();
  });
});

describe('AY1 formatters and i18n helpers', () => {
  test('formatters handle valid and empty values cleanly', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate('2026-12-24')).toBe(new Date(2026, 11, 24).toLocaleDateString());
    expect(formatCurrency(null)).toBe('—');
    expect(formatCurrency('')).toBe('—');
    expect(formatCurrency(0)).toBe('0 ETB');
    expect(formatCurrency(250)).toBe('250 ETB');
    expect(formatRate(null, 'per_hour')).toBe('—');
    expect(formatRate(300, 'per_hour')).toBe('300 ETB / hour');
    expect(formatRating(0, 0)).toBe('New');
    expect(formatRating(4.65, 12)).toBe('4.7 (12)');
    expect(formatList(['Math', 'Physics'])).toBe('Math, Physics');
    expect(formatList([])).toBe('—');
  });

  test('i18n supports nested lookup, interpolation, and error mapping', () => {
    expect(t('notifications.title')).toBe('Notifications');
    expect(t('notifications.unreadCount', { count: 3 })).toBe('3 unread');
    expect(t('missing.key', 'Fallback text')).toBe('Fallback text');
    expect(getErrorMessage('DUPLICATE_RESOURCE')).toBe('This item already exists.');
    expect(getErrorMessage('UNKNOWN_CODE')).toBe('Something went wrong. Please try again.');
  });
});

describe('AY1 shared mock foundation', () => {
  beforeEach(() => {
    resetMockState();
    clearMockHandlers();
  });

  test('mockStore supports collection updates and reset', () => {
    setMockCollection('sample', [{ id: '1' }]);
    expect(getMockCollection('sample')).toEqual([{ id: '1' }]);
    resetMockState();
    expect(getMockCollection('sample', [])).toEqual([]);
  });

  test('mockClient dispatches handlers and returns contract-compatible errors', async () => {
    registerMockHandler('GET', '/health-mock', () => ({
      success: true,
      data: { ok: true },
    }));
    await expect(handleMockRequest('/health-mock', { method: 'GET' })).resolves.toEqual({
      ok: true,
    });

    await expect(handleMockRequest('/missing-mock', { method: 'GET' })).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});
