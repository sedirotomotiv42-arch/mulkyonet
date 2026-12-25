import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_EMAIL,
  isAdminEmail,
  isValidEmail,
  normalizeEmail,
  sanitizeAccessNote,
} from './accessControl';

test('normalizeEmail trims whitespace and lowercases input', () => {
  assert.equal(normalizeEmail('  SediROtomotiv42@Gmail.com  '), ADMIN_EMAIL);
  assert.equal(normalizeEmail(null), '');
  assert.equal(normalizeEmail(undefined), '');
});

test('isAdminEmail only matches the configured owner email case-insensitively', () => {
  assert.equal(isAdminEmail('sedirotomotiv42@gmail.com'), true);
  assert.equal(isAdminEmail('  SEDIROTOMOTIV42@GMAIL.COM '), true);
  assert.equal(isAdminEmail('baska@gmail.com'), false);
  assert.equal(isAdminEmail('sedirotomotiv42@gmail.com.evil.com'), false);
  assert.equal(isAdminEmail(null), false);
});

test('isValidEmail accepts clean emails and rejects slashes, spaces, or oversized input', () => {
  assert.equal(isValidEmail('Ortak@Ornek.com'), true);
  assert.equal(isValidEmail('a.b+c@domain.co.tr'), true);
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('missing-at.com'), false);
  assert.equal(isValidEmail('bad/slash@example.com'), false);
  assert.equal(isValidEmail('two words@example.com'), false);
  assert.equal(isValidEmail('a@b'), false);
  assert.equal(isValidEmail(`${'a'.repeat(195)}@b.com`), false);
});

test('sanitizeAccessNote trims and caps note length at 120 chars', () => {
  assert.equal(sanitizeAccessNote('  Muhasebe  '), 'Muhasebe');
  assert.equal(sanitizeAccessNote('x'.repeat(200)).length, 120);
});
