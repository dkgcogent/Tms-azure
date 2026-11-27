import { roleCode, type SuiteUser } from '@cogent/shared';
import { EmptyState, SkeletonRows } from '@/components/ui';
import { formatDate } from '@/lib/format';

interface Props {
  users: SuiteUser[] | undefined;
  loading: boolean;
  filtered: boolean;
  onOpen: (u: SuiteUser) => void;
}

const COLS = 5;

export function UsersTable({ users, loading, filtered, onOpen }: Props) {
  return (
    <div className="s-tablewrap">
      <table className="s-table">
        <thead>
          <tr>
            <th scope="col">User</th>
            <th scope="col">Username</th>
            <th scope="col">Roles</th>
            <th scope="col">Status</th>
            <th scope="col">Last sign-in</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <SkeletonRows cols={COLS} />
          ) : users?.length ? (
            users.map((u) => (
              <tr
                key={u.id}
                className="is-clickable"
                tabIndex={0}
                onClick={() => onOpen(u)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen(u);
                  }
                }}
              >
                <td>
                  <div className="s-cell-main">{u.name}</div>
                  <div className="s-cell-sub">{u.email}</div>
                </td>
                <td>{u.username ?? <span className="s-muted">—</span>}</td>
                <td>
                  <div className="s-chips">
                    {u.roles.length ? (
                      u.roles.map((r) => <span key={`${r.module}-${r.role}`} className="s-badge s-badge--role">{roleCode(r.module, r.role)}</span>)
                    ) : (
                      <span className="s-badge s-badge--warn">No roles</span>
                    )}
                  </div>
                </td>
                <td>
                  {u.isActive ? <span className="s-badge s-badge--ok">Active</span> : <span className="s-badge s-badge--off">Inactive</span>}
                  {u.mustResetPassword && <div className="s-cell-sub">Must change password</div>}
                </td>
                <td>{u.lastLoginAt ? formatDate(u.lastLoginAt) : <span className="s-muted">Never</span>}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={COLS}>
                <EmptyState bare title="No users found">
                  {filtered ? 'Try clearing the filters.' : 'Create the first user to get started.'}
                </EmptyState>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
