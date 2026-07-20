import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import bcrypt from 'bcryptjs';

// Use the same DATABASE_URL as in .env for testing
const testDb = new Pool({
  connectionString: process.env.DATABASE_URL
});

/**
 * Creates a test user with a random email and password.
 * Returns the userId and the password used.
 */
export async function createTestUser() {
  const email = `test_${uuidv4()}@example.com`;
  const password = 'TestPassword123!';
  const passwordHash = await bcrypt.hash(password, 12);

  const result = await testDb.query(
    'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id',
    [email, passwordHash]
  );

  return { userId: result.rows[0].id, email, password };
}

/**
 * Deletes a user by id.
 */
export async function deleteUser(userId: string) {
  await testDb.query('DELETE FROM users WHERE id = $1', [userId]);
}

/**
 * Gets the OTP code for a given email and purpose from the otp_codes table.
 * Returns the code or null if not found.
 */
export async function getOtpCode(email: string, purpose: string) {
  const result = await testDb.query(
    'SELECT code FROM otp_codes WHERE email = $1 AND purpose = $2 ORDER BY created_at DESC LIMIT 1',
    [email, purpose]
  );
  return result.rows.length ? result.rows[0].code : null;
}

/**
 * Deletes OTP codes for a given email and purpose.
 */
export async function clearOtpCodes(email: string, purpose: string) {
  await testDb.query(
    'DELETE FROM otp_codes WHERE email = $1 AND purpose = $2',
    [email, purpose]
  );
}

/**
 * Closes the database connection pool.
 */
export async function cleanup() {
  await testDb.end();
}

export { testDb };