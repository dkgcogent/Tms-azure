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

/** Temporary password shown once to the admin; the user must change it at first login. */
export function generateTempPassword(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const bytes = crypto.randomBytes(12);
  let out = '';
  for (const b of bytes) out += alphabet[b % alphabet.length];
  // guarantee policy: at least one digit and one letter
  return `${out.slice(0, 10)}${crypto.randomInt(2, 10)}k`;
}
