import { APP_MODULES, MODULE_LABELS, roleCode, type AppModuleCode } from '@cogent/shared';
import { EmptyState } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { ModuleTile } from '../components/ModuleTile';

const TILE: Record<AppModuleCode, { icon: string; blurb: string }> = {
  tms: { icon: 'truck', blurb: 'Customers, vendors, vehicles, trips, billing and payments.' },
  hrms: { icon: 'users', blurb: 'Employees, attendance, leave, payroll, performance and documents.' },
  finance: { icon: 'rupee', blurb: 'Budgets, actuals, invoices, imprests and bank payment sheets.' },
};

export function DashboardPage() {
  const { me, hasModule, can } = useAuth();
  if (!me) return null;
  const modules = APP_MODULES.filter((m) => hasModule(m));
  const firstName = me.user.name.split(' ')[0];

  return (
    <div className="s-page">
      <div className="s-pagehead">
        <div>
          <h1>Welcome, {firstName}</h1>
          <p className="s-muted">Choose where you want to work.</p>
        </div>
      </div>

      {modules.length === 0 ? (
        <EmptyState title="No modules yet">
          Your account has no module access. Ask an administrator to grant you TMS, HRMS or Finance.
        </EmptyState>
      ) : (
        <div className="s-tiles">
          {modules.map((m) => (
            <ModuleTile
              key={m}
              to={`/${m}`}
              icon={TILE[m].icon}
              title={MODULE_LABELS[m]}
              text={TILE[m].blurb}
              footer={me.superAdmin ? 'SUPER_ADMIN' : me.user.roles.filter((r) => r.module === m).map((r) => roleCode(m, r.role)).join(' · ')}
            />
          ))}
          {can('suite.user.view') && (
            <ModuleTile to="/admin/users" icon="shield" title="Users & access" text="Create users and give them roles in each module." muted />
          )}
        </div>
      )}
    </div>
  );
}
