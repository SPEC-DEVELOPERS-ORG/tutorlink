import {
  GRADE_LEVELS,
  JIMMA_NEIGHBORHOODS,
  SUBJECTS,
} from '../config/constants';
import { isMockModeEnabled } from '../mocks/mockClient';
import { getMockReferenceOptions } from '../mocks/services/parentMockService';

/**
 * NOTE: A dedicated backend reference-data API endpoint for neighborhoods,
 * subjects, and grade levels has not been published in docs/shared-backend-contracts/ yet.
 * - In mock mode: returns editable JSON options from src/mocks/data/parentProfiles.json.
 * - In real API mode: reuses the existing constants already defined in src/config/constants.js
 *   until the backend exposes an agreed reference-data endpoint.
 */
export async function getReferenceOptions() {
  if (isMockModeEnabled()) {
    return getMockReferenceOptions();
  }

  return {
    gradeLevels: [...GRADE_LEVELS],
    subjects: [...SUBJECTS],
    neighborhoods: [...JIMMA_NEIGHBORHOODS],
  };
}
