// SUITE CHANGE (phase 3): Finance keeps its own pool with its ORIGINAL options (mysql2 defaults: no dateStrings,
// no timezone, default charset), so DATE/DECIMAL results and JSON shapes stay identical to the old app.
// Only the credentials changed: they come from the suite's validated env (config/env.ts) instead of
// Finance's fallbacks ('localhost' / 'root' / 'password' / 'finance_budget_db').
// API is unchanged: named export `db`.
import mysql from 'mysql2/promise';
import { env } from '../../../../../apps/api/src/config/env';
import { sslConfig } from '../../../../../apps/api/src/config/db';

export const db = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: env.DB_CONNECTION_LIMIT,
  queueLimit: 0,
  // Legacy: ssl { rejectUnauthorized: false } when DB_SSL=true. sslConfig() keeps that until DB_SSL_CA is set.
  ...(sslConfig() && { ssl: sslConfig() }),
});
