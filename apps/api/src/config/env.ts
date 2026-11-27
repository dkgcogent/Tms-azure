import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// ONE env file for the whole suite: <repo>/.env (API, all modules, and the web app via Vite envDir).
// Works no matter which folder the process starts in (npm -w runs from apps/api). On Vercel there is no file;
// variables come from the project settings. Values in .env WIN over machine-wide variables (override: true), so a
// stale Windows system variable (e.g. an old AZURE_STORAGE_CONNECTION_STRING) cannot break local runs.
dotenv.config({ path: path.resolve(__dirname, '../../../../.env'), override: true });

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(5000),
  VERCEL: z.string().optional(),
  TZ: z.string().default('Asia/Kolkata'),

  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().default(3306),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().min(1),
  DB_SSL: bool,
  DB_SSL_CA: z.string().optional(),
  DB_CONNECTION_LIMIT: z.coerce.number().int().positive().default(5),

  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_TTL: z.string().default('12h'),
  PERMISSION_CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(60),

  FRONTEND_URL: z.string().optional(),
  CORS_ALLOWED_ORIGINS: z.string().default(''),
  LEGACY_HOST_TMS: z.string().optional(),
  LEGACY_HOST_HRMS: z.string().optional(),
  LEGACY_HOST_FINANCE: z.string().optional(),

  CRON_SECRET: z.string().min(16).optional(),
});

// Legacy variable-name aliases are resolved ONLY here (BACKEND_RULES §2).
const raw = { ...process.env };
raw.DB_NAME ??= process.env.DB_DATABASE;

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  // Names only, never values.
  const problems = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${problems}`);
}

export const env = parsed.data;

export const corsOrigins = [env.FRONTEND_URL, ...env.CORS_ALLOWED_ORIGINS.split(',')]
  .map((s) => s?.trim())
  .filter((s): s is string => !!s);

export const isProd = env.NODE_ENV === 'production';
