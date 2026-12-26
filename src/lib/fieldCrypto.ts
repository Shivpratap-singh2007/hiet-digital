/* -------------------------------------------------------------------------- */
/* AES-256-GCM Field-Level Encryption (Web Crypto API) & Redaction Masking    */
/* Encrypted format: enc:v1:<base64_iv>:<base64_ciphertext_and_tag>           */
/* -------------------------------------------------------------------------- */

const ENC_PREFIX = 'enc:v1:';

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

async function importAesKeyFromPassphrase(secretKey: string): Promise<CryptoKey> {
  if (!secretKey || secretKey.length < 16) {
    throw new Error('Encryption key must be at least 16 characters.');
  }
  const enc = new TextEncoder();
  const digest = await globalThis.crypto.subtle.digest('SHA-256', toArrayBuffer(enc.encode(secretKey)));
  return globalThis.crypto.subtle.importKey('raw', digest, { name: 'AES-GCM', length: 256 }, false, [
    'encrypt',
    'decrypt',
  ]);
}

export async function encryptSensitiveField(plaintext: string, secretKey: string): Promise<string> {
  const key = await importAesKeyFromPassphrase(secretKey);
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipher = await globalThis.crypto.subtle.encrypt({ name: 'AES-GCM', iv: toArrayBuffer(iv) }, key, toArrayBuffer(encoded));
  return `${ENC_PREFIX}${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipher))}`;
}

export async function decryptSensitiveField(payload: string, secretKey: string): Promise<string> {
  if (!payload.startsWith(ENC_PREFIX)) {
    throw new Error('Invalid encrypted field envelope.');
  }
  const body = payload.slice(ENC_PREFIX.length);
  const [ivB64, cipherB64] = body.split(':');
  if (!ivB64 || !cipherB64) {
    throw new Error('Malformed encrypted field payload.');
  }
  const key = await importAesKeyFromPassphrase(secretKey);
  const iv = base64ToBytes(ivB64);
  const cipher = base64ToBytes(cipherB64);
  const plainBuf = await globalThis.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(cipher)
  );
  return new TextDecoder().decode(plainBuf);
}

export function isEncryptedField(value: string): boolean {
  return value.startsWith(ENC_PREFIX);
}

export function maskSensitiveValue(value: string, visibleTail: number = 4): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= visibleTail) return '*'.repeat(trimmed.length);
  return `${'*'.repeat(Math.min(8, trimmed.length - visibleTail))}${trimmed.slice(-visibleTail)}`;
}
