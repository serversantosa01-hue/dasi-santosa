import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decryptPasswordFromVault,
  encryptPasswordForVault,
  signSessionToken,
  verifySessionToken,
} from './store.ts';

test('encryptPasswordForVault & decryptPasswordFromVault round-trip correctly', () => {
  const secret = 'test-vault-secret-32-chars-minimum-length';
  const encrypted = encryptPasswordForVault('bpbk-2026!@#', secret);

  assert.ok(encrypted.iv);
  assert.ok(encrypted.tag);
  assert.ok(encrypted.ciphertext);
  assert.notEqual(encrypted.ciphertext, 'bpbk-2026!@#');

  const decrypted = decryptPasswordFromVault(encrypted, secret);
  assert.equal(decrypted, 'bpbk-2026!@#');
});

test('decryptPasswordFromVault fails safely on tampered ciphertext or wrong secret', () => {
  const secret = 'correct-secret-key';
  const encrypted = encryptPasswordForVault('rahasia123', secret);

  assert.equal(decryptPasswordFromVault(encrypted, 'wrong-secret-key'), undefined);

  const tampered = {
    ...encrypted,
    ciphertext: encrypted.ciphertext.slice(0, -2) + (encrypted.ciphertext.endsWith('ff') ? '00' : 'ff'),
  };
  assert.equal(decryptPasswordFromVault(tampered, secret), undefined);
  assert.equal(decryptPasswordFromVault(undefined, secret), undefined);
});

test('signSessionToken & verifySessionToken preserve role switch identity', () => {
  const bpbkToken = signSessionToken('BP/BK', 'bpbk');
  const verified = verifySessionToken(bpbkToken);
  assert.ok(verified);
  assert.equal(verified?.role, 'BP/BK');
  assert.equal(verified?.username, 'bpbk');

  assert.equal(verifySessionToken(`${bpbkToken}tamper`), null);
});
