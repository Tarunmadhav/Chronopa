// Set environment variable for encryption key
process.env.ENCRYPTION_MASTER_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

import { describe, it, expect } from 'vitest';
import { encrypt, decrypt, encryptField, decryptField } from '../utils/encryption';

describe('Encryption Utilities', () => {
  const userId = 'test-user-id-123';

  it('should encrypt and decrypt a string correctly', () => {
    const plaintext = 'Hello, World!';
    const encrypted = encrypt(plaintext, userId);
    expect(encrypted).not.toBe(plaintext);
    expect(encrypted).not.toBeNull();
    const decrypted = decrypt(encrypted, userId);
    expect(decrypted).toBe(plaintext);
  });

  it('should produce different ciphertexts for the same plaintext with different userIds', () => {
    const plaintext = 'Same text';
    const encrypted1 = encrypt(plaintext, 'user1');
    const encrypted2 = encrypt(plaintext, 'user2');
    expect(encrypted1).not.toBe(encrypted2);
  });

  it('should return null for null input in encryptField', () => {
    const result = encryptField(null, userId);
    expect(result).toBeNull();
  });

  it('should return null for undefined input in encryptField', () => {
    // @ts-expect-error: testing
    const result = encryptField(undefined, userId);
    expect(result).toBeNull();
  });

  it('should return null for empty string in encryptField', () => {
    const result = encryptField('', userId);
    expect(result).toBeNull();
  });

  it('should encrypt and decrypt via encryptField/decryptField', () => {
    const plaintext = 'Secret notes';
    const encrypted = encryptField(plaintext, userId);
    expect(encrypted).not.toBeNull();
    expect(encrypted).not.toBe(plaintext);
    const decrypted = decryptField(encrypted, userId);
    expect(decrypted).toBe(plaintext);
  });

  it('should return null for invalid ciphertext in decrypt', () => {
    const invalidCiphertext = 'not:valid:ciphertext';
    expect(() => decrypt(invalidCiphertext, userId)).toThrow();
    // decryptField should return null on error
    const result = decryptField(invalidCiphertext, userId);
    expect(result).toBeNull();
  });

  it('should return null for null input in decryptField', () => {
    const result = decryptField(null, userId);
    expect(result).toBeNull();
  });

  it('should return null for undefined input in decryptField', () => {
    // @ts-expect-error: testing
    const result = decryptField(undefined, userId);
    expect(result).toBeNull();
  });
});