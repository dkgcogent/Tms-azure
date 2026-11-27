import jwt from 'jsonwebtoken';
import { env } from '../../config/env';
import type { SuiteTokenPayload } from '../../shared';
import type { SuiteAccess } from '../types';

export function signToken(access: SuiteAccess): string {
  const payload: SuiteTokenPayload = {
    userId: access.id,
    name: access.name,
    modules: access.modules,
    roles: access.roleCodes,
  };
  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_TTL as jwt.SignOptions['expiresIn'],
    issuer: 'cogent-suite',
  });
}

export function verifyToken(token: string): SuiteTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'cogent-suite' });
  if (typeof decoded !== 'object' || typeof (decoded as SuiteTokenPayload).userId !== 'number') {
    throw new Error('Malformed token');
  }
  return decoded as SuiteTokenPayload;
}
