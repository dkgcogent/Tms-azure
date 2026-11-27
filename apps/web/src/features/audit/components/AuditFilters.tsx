import { AUDIT_ACTIONS } from '../types';

interface Props {
  module: string;
  action: string;
  from: string;
  to: string;
  onChange: (key: 'module' | 'action' | 'from' | 'to', value: string) => void;
}

export function AuditFilters({ module, action, from, to, onChange }: Props) {
  return (
    <div className="s-toolbar">
      <select className="s-select" aria-label="Module" value={module} onChange={(e) => onChange('module', e.target.value)}>
        <option value="">All modules</option>
        <option value="suite">Suite</option>
        <option value="tms">TMS</option>
        <option value="hrms">HRMS</option>
        <option value="finance">Finance</option>
      </select>
      <select className="s-select" aria-label="Action" value={action} onChange={(e) => onChange('action', e.target.value)}>
        <option value="">All actions</option>
        {AUDIT_ACTIONS.map((a) => <option key={a} value={a}>{a.replace('_', ' ')}</option>)}
      </select>
      <input className="s-input s-input--date" type="date" aria-label="From date" value={from} onChange={(e) => onChange('from', e.target.value)} />
      <input className="s-input s-input--date" type="date" aria-label="To date" value={to} onChange={(e) => onChange('to', e.target.value)} />
    </div>
  );
}
