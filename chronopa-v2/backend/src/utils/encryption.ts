import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32; // 256 bits
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

// Master key from env — used to derive per-user keys
const MASTER_KEY = Buffer.from(process.env.ENCRYPTION_MASTER_KEY!, 'hex');

export function deriveUserKey(userId: string): Buffer {
  // PBKDF2 with userId as salt — deterministic per user
  return crypto.pbkdf2Sync(MASTER_KEY, userId, 100_000, KEY_LENGTH, 'sha256');
}

export function encrypt(plaintext: string, userId: string): string {
  const key = deriveUserKey(userId);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  // Format: iv:tag:ciphertext (all base64)
  return [iv.toString('base64'), tag.toString('base64'), encrypted.toString('base64')].join(':');
}

export function decrypt(ciphertext: string, userId: string): string {
  const key = deriveUserKey(userId);
  const [ivB64, tagB64, dataB64] = ciphertext.split(':');
  if (!ivB64 || !tagB64 || !dataB64) throw new Error('Invalid ciphertext format');
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const data = Buffer.from(dataB64, 'base64');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

// Encrypt nullable string field
export function encryptField(value: string | null | undefined, userId: string): string | null {
  if (!value) return null;
  return encrypt(value, userId);
}

export function decryptField(value: string | null | undefined, userId: string): string | null {
  if (!value) return null;
  try { return decrypt(value, userId); } catch { return null; }
}