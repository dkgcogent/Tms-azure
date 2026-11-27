import fs from 'fs';
import mysql from 'mysql2/promise';
import { env } from './env';

export function sslConfig(): mysql.SslOptions | undefined {
  if (!env.DB_SSL) return undefined;
  if (env.DB_SSL_CA) {
    const ca = env.DB_SSL_CA.includes('BEGIN CERTIFICATE') ? env.DB_SSL_CA : fs.readFileSync(env.DB_SSL_CA, 'utf8');
    return { ca, rejectUnauthorized: true };
  }
  // Same behaviour as the three legacy apps until DB_SSL_CA is configured (see BACKEND_RULES §8).
  return { rejectUnauthorized: false };
}

/** The ONE pool for the whole suite. Legacy db modules re-export this in phases 2-4. */
export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  ssl: sslConfig(),
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: false,
});

export type Conn = mysql.PoolConnection;

/** Run fn inside a transaction; always releases the connection. */
export async function withTransaction<T>(fn: (conn: Conn) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => undefined);
    throw err;
  } finally {
    conn.release();
  }
}
