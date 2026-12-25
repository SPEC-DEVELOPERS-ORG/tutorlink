import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canReadAccountPhoneNumber,
  canReadRequestContactDetails,
} from '../../src/modules/tutoring-requests/domain/requestAccessRules.js';

test('request contact details are available only while Accepted or Completion Pending', () => {
  for (const status of ['Accepted', 'Completion Pending']) {
    assert.equal(canReadRequestContactDetails(status), true);
  }
  for (const status of ['Pending', 'Declined', 'Withdrawn', 'Cancelled', 'Completed']) {
    assert.equal(canReadRequestContactDetails(status), false);
  }
});

test('phone numbers are withheld for deactivated accounts', () => {
  assert.equal(canReadAccountPhoneNumber('active'), true);
  assert.equal(canReadAccountPhoneNumber('suspended'), true);
  assert.equal(canReadAccountPhoneNumber('deactivated'), false);
});
