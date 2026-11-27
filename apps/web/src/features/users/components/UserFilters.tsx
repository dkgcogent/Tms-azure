import { MODULE_LABELS, type ModuleCode } from '@cogent/shared';

const MODULE_ORDER: ModuleCode[] = ['tms', 'hrms', 'finance', 'suite'];

interface Props {
  search: string;
  onSearch: (v: string) => void;
  module: string;
  onModule: (v: string) => void;
  active: string;
  onActive: (v: string) => void;
}

export function UserFilters({ search, onSearch, module, onModule, active, onActive }: Props) {
  return (
    <div className="s-toolbar">
      <input
        className="s-input"
        type="search"
        placeholder="Search name, email, username, mobile"
        aria-label="Search users"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
      />
      <select className="s-select" aria-label="Filter by module" value={module} onChange={(e) => onModule(e.target.value)}>
        <option value="">All modules</option>
        {MODULE_ORDER.map((m) => <option key={m} value={m}>{MODULE_LABELS[m]}</option>)}
      </select>
      <select className="s-select" aria-label="Filter by status" value={active} onChange={(e) => onActive(e.target.value)}>
        <option value="">Any status</option>
        <option value="true">Active</option>
        <option value="false">Inactive</option>
      </select>
    </div>
  );
}
