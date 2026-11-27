import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { z } from 'zod';

export const BCRYPT_COST = 10; // same cost as all three legacy apps

export const hashPassword = (plain: string) => bcrypt.hash(plain, BCRYPT_COST);
export const verifyPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

// A real bcrypt hash used to keep timing similar when the login does not exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_COST);
export const burnTime = (plain: string) => bcrypt.compare(plain, DUMMY_HASH);

export const passwordPolicy = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/[0-9]/, 'Include at least one number');

/**
 * Temporary password an admin hands out when creating a user or resetting a password. The user must change it
 * at first sign-in. Owner's choice (2026-11-27): a fixed value from env SUITE_TEMP_PASSWORD; when unset, a random
 * one-off password. The value lives only in .env / Vercel settings, never in code.
 * Risk accepted by the owner: anyone who knows the fixed value can sign in to a freshly created/reset account
 * until that user changes it.
 */
export function issueTempPassword(): string {
  const fixed = process.env.SUITE_TEMP_PASSWORD?.trim();
  return fixed ? fixed : generateTempPassword();
}

/**
 * Whether a temporary / migrated password must be changed before the user can work (env SUITE_FORCE_PASSWORD_CHANGE).
 * Owner's choice (2026-11-27): "false" = no forced change; users change it whenever they want from the user menu.
 * Default (unset) = forced, the safer behaviour. The must_reset_password column is still kept up to date, so turning
 * this back on later re-applies to everyone still on a temporary password.
 */
export function forcePasswordChange(): boolean {
  return process.env.SUITE_FORCE_PASSWORD_CHANGE?.trim().toLowerCase() !== 'false';
}

/** Random temporary password (also used where an unusable placeholder hash is needed). */
export function generateTempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(12);
  let out = '';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  // guarantee policy: at least one digit and one letter
  return `${out.slice(0, 10)}${crypto.randomInt(2, 10)}k`;
}
