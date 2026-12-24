import { formatCurrency, formatExperience, joinList } from '../src/utils/formatters';

describe('H4 tutor display formatters', () => {
  test('formats a tutor rate', () => {
    expect(formatCurrency(250, 'ETB')).toBe('250 ETB');
  });

  test('formats experience safely', () => {
    expect(formatExperience(1)).toBe('1 year experience');
    expect(formatExperience(3)).toBe('3 years experience');
    expect(formatExperience(0)).toBe('New tutor');
  });

  test('handles missing lists', () => {
    expect(joinList([])).toBe('Not specified');
    expect(joinList(['Mathematics', 'Physics'])).toBe('Mathematics, Physics');
  });
});
