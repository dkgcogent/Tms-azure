// SUITE CHANGE (phase 2): HRMS keeps its own pool because its results depend on these exact options:
//   dateStrings: true  -> DATE/DATETIME come back as strings (no UTC shift in JSON)
//   timezone: '+05:30' -> IST for all datetime operations
// Credentials come from the suite's validated env (config/env.ts) instead of HRMS defaults/fallbacks.
// API is unchanged: default export `pool`, named export `testConnection`.
import mysql from 'mysql2/promise';
import { env } from '../../../../apps/api/src/config/env';
import { sslConfig } from '../../../../apps/api/src/config/db';

const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  // CRITICAL (unchanged from HRMS): return dates as strings to prevent timezone conversion issues
  dateStrings: true,
  // Unchanged from HRMS: IST for all datetime operations
  timezone: '+05:30',
  ssl: sslConfig() ?? { rejectUnauthorized: false },
});

export const testConnection = async () => {
  const connection = await pool.getConnection();
  connection.release();
};

export default pool;
