import { apiRequest } from '../src/services/apiClient';

describe('mobile API client', () => {
  test('exports authenticated API request helper', () => {
    expect(apiRequest).toBeDefined();
  });
});