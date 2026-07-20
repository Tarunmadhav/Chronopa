import { Pool } from 'pg';
import type { PoolClient } from 'pg';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export async function withUser<T>(userId: string, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query(`SET LOCAL app.current_user_id = '${userId}'`);
    return await fn(client);
  } finally {
    client.release();
  }
}

export const db = pool;
export default pool;