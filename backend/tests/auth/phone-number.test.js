import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isCanonicalPhoneNumber,
  normalizePhoneNumber,
} from '../../src/modules/auth/domain/phoneNumber.js';

test('phone normalization accepts the canonical Safaricom and Ethio Telecom formats', () => {
  assert.equal(normalizePhoneNumber('+251711111111'), '+251711111111');
  assert.equal(normalizePhoneNumber('+251911111111'), '+251911111111');
  assert.equal(isCanonicalPhoneNumber('+251711111111'), true);
  assert.equal(isCanonicalPhoneNumber('+251911111111'), true);
});

test('phone normalization converts local 07 and 09 numbers to canonical formats', () => {
  assert.equal(normalizePhoneNumber('0711111111'), '+251711111111');
  assert.equal(normalizePhoneNumber('0911111111'), '+251911111111');
  assert.equal(normalizePhoneNumber(' +251 (91) 111 1111 '), '+251911111111');
});

test('invalid phone numbers are not treated as canonical', () => {
  assert.equal(isCanonicalPhoneNumber('091234567'), false);
  assert.equal(isCanonicalPhoneNumber('+251811111111'), false);
  assert.equal(isCanonicalPhoneNumber(undefined), false);
});
