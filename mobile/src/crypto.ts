import { gcm } from '@noble/ciphers/aes';
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';
import { fromByteArray, toByteArray } from 'base64-js';

export const encode = fromByteArray;
export const decode = toByteArray;

function utf8ToBytes(text: string) {
  const encoded = encodeURIComponent(text);
  const bytes: number[] = [];
  for (let index = 0; index < encoded.length; index += 1) {
    if (encoded[index] === '%') {
      bytes.push(Number.parseInt(encoded.slice(index + 1, index + 3), 16));
      index += 2;
    } else {
      bytes.push(encoded.charCodeAt(index));
    }
  }
  return Uint8Array.from(bytes);
}

export function deriveKey(passphrase: string, salt: string) {
  return pbkdf2Async(sha256, utf8ToBytes(passphrase), decode(salt), { c: 100_000, dkLen: 32, asyncTick: 10 });
}

export function seal(plain: Uint8Array, key: Uint8Array, nonce: Uint8Array) {
  return { ciphertext: encode(gcm(key, nonce).encrypt(plain)), iv: encode(nonce) };
}

export function open(ciphertext: string, iv: string, key: Uint8Array) {
  return gcm(key, decode(iv)).decrypt(decode(ciphertext));
}

export function sealText(text: string, key: Uint8Array, nonce: Uint8Array) {
  return seal(utf8ToBytes(text), key, nonce);
}

export function openText(ciphertext: string, iv: string, key: Uint8Array) {
  const bytes = open(ciphertext, iv, key);
  // Hermes versions without TextDecoder still support decoding UTF-8 percent escapes.
  return decodeURIComponent(Array.from(bytes, (byte) => '%' + byte.toString(16).padStart(2, '0')).join(''));
}
