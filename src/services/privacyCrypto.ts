import type { AppLanguage } from '../types/journal';

function sha256FallbackHex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);
  const H = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ]);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);

  const W = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      W[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0;
    H[1] = (H[1] + b) >>> 0;
    H[2] = (H[2] + c) >>> 0;
    H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0;
    H[5] = (H[5] + f) >>> 0;
    H[6] = (H[6] + g) >>> 0;
    H[7] = (H[7] + h) >>> 0;
  }
  return Array.from(H)
    .map((v) => v.toString(16).padStart(8, '0'))
    .join('');
}

export function sha256HexSync(input: string): string {
  return sha256FallbackHex(input);
}

export async function hashPin(pin: string): Promise<string> {
  const payload = `bloomnote-vault-v1:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof crypto.subtle.digest === 'function') {
    const encoder = new TextEncoder();
    const data = encoder.encode(payload);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256FallbackHex(payload);
}

function assertSubtleCrypto(language: AppLanguage = 'th'): SubtleCrypto {
  const isEn = language === 'en';
  if (
    typeof crypto === 'undefined' ||
    !crypto.subtle ||
    typeof crypto.getRandomValues !== 'function'
  ) {
    throw new Error(
      isEn
        ? 'This browser or connection mode does not support file encryption (requires a secure HTTPS connection).'
        : 'เบราว์เซอร์หรือโหมดการเชื่อมต่อนี้ไม่รองรับการเข้ารหัสไฟล์ (ต้องใช้งานผ่านการเชื่อมต่อที่ปลอดภัย)'
    );
  }
  return crypto.subtle;
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  language: AppLanguage = 'th'
): Promise<CryptoKey> {
  const subtle = assertSubtleCrypto(language);
  const enc = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as unknown as BufferSource,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackupPayload(
  jsonString: string,
  passphrase: string,
  language: AppLanguage = 'th'
): Promise<string> {
  const subtle = assertSubtleCrypto(language);
  const enc = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, language);
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(jsonString)
  );
  const bytesToBase64 = (bytes: Uint8Array): string => {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  };
  const payload = {
    backupMetadata: {
      appName: 'Cattery Journal',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
    },
    v: 1,
    alg: 'AES-GCM',
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    data: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
  return JSON.stringify(payload, null, 2);
}

export function isEncryptedBackupPayload(text: string): boolean {
  try {
    const raw = JSON.parse(text);
    return Boolean(
      raw &&
        typeof raw === 'object' &&
        !Array.isArray(raw) &&
        raw.v === 1 &&
        raw.alg === 'AES-GCM' &&
        typeof raw.salt === 'string' &&
        typeof raw.iv === 'string' &&
        typeof raw.data === 'string'
    );
  } catch {
    return false;
  }
}

export async function decryptBackupPayload(
  encryptedJson: string,
  passphrase: string,
  language: AppLanguage = 'th'
): Promise<string> {
  const isEn = language === 'en';
  const subtle = assertSubtleCrypto(language);
  let parsed: Record<string, unknown> | null = null;
  try {
    const raw = JSON.parse(encryptedJson);
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      parsed = raw as Record<string, unknown>;
    }
  } catch {
    throw new Error(
      isEn
        ? 'Backup file is corrupted or not valid JSON.'
        : 'ไฟล์สำรองข้อมูลเสียหายหรือไม่ใช่รูปแบบ JSON ที่ถูกต้อง'
    );
  }
  if (
    !parsed ||
    parsed.v !== 1 ||
    parsed.alg !== 'AES-GCM' ||
    typeof parsed.salt !== 'string' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.data !== 'string'
  ) {
    throw new Error(
      isEn ? 'Invalid backup file format.' : 'รูปแบบไฟล์สำรองข้อมูลไม่ถูกต้อง'
    );
  }
  const fromBase64 = (b64: string) => {
    try {
      return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    } catch {
      throw new Error(
        isEn
          ? 'Encrypted data in the backup file is incomplete.'
          : 'ข้อมูลเข้ารหัสในไฟล์สำรองไม่สมบูรณ์'
      );
    }
  };

  const salt = fromBase64(parsed.salt);
  const iv = fromBase64(parsed.iv);
  const cipherBytes = fromBase64(parsed.data);
  if (salt.length < 16 || iv.length !== 12 || cipherBytes.length < 16) {
    throw new Error(
      isEn
        ? 'Invalid AES-GCM encryption parameters in the backup file.'
        : 'พารามิเตอร์เข้ารหัส AES-GCM ในไฟล์สำรองไม่ถูกต้อง'
    );
  }
  const key = await deriveAesKey(passphrase, salt, language);
  try {
    const plainBuffer = await subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
    return new TextDecoder().decode(plainBuffer);
  } catch {
    throw new Error(
      isEn
        ? 'Incorrect decryption passphrase or corrupted backup file.'
        : 'รหัสผ่านถอดรหัสไม่ถูกต้อง หรือไฟล์สำรองได้รับความเสียหาย'
    );
  }
}
