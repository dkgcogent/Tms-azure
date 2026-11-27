export interface AuditRow {
  id: number;
  created_at: string;
  actor_id: number | null;
  actor_name: string | null;
  actor_role: string | null;
  module: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  before_json: unknown;
  after_json: unknown;
  details: unknown;
  ip: string | null;
}

export interface AuditQuery {
  module?: string;
  action?: string;
  from?: string;
  to?: string;
  page: number;
  pageSize: number;
}

export const AUDIT_ACTIONS = [
  'login', 'login_failed', 'logout', 'create', 'update', 'delete',
  'status_change', 'role_change', 'password_change', 'password_reset',
] as const;
