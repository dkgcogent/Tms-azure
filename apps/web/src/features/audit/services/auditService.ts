import type { ApiOk } from '@cogent/shared';
import { http } from '@/lib/http';
import type { AuditQuery, AuditRow } from '../types';

export const auditService = {
  list: (q: AuditQuery) => http<ApiOk<AuditRow[]>>('/api/suite/audit', { query: { ...q } }),
};

export const auditKeys = {
  list: (q: AuditQuery) => ['suite', 'audit', q] as const,
};
