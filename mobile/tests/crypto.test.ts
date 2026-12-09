import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { test } from 'node:test';
import { deriveKey, encode, openText, sealText } from '../src/crypto';

test('Pythia mobile and Web Crypto read each other’s saved chats', async () => {
  const subtle = webcrypto.subtle;
  const password = 'étoile ♆';
  const salt = Uint8Array.from({ length: 32 }, (_, index) => index);
  const nonce = new Uint8Array(12).fill(3);
  const text = 'Transits à Paris 🌙';
  const browserPassword = await subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const browserKey = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', iterations: 100_000, salt },
    browserPassword, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  const mobileKey = await deriveKey(password, encode(salt));
  const browserCipher = await subtle.encrypt({ name: 'AES-GCM', iv: nonce }, browserKey, new TextEncoder().encode(text));
  assert.equal(openText(encode(new Uint8Array(browserCipher)), encode(nonce), mobileKey), text);
  const mobile = sealText(text, mobileKey, nonce);
  assert.equal(mobile.ciphertext, encode(new Uint8Array(browserCipher)));
  assert.throws(() => openText(mobile.ciphertext, mobile.iv, new Uint8Array(32)));
});
