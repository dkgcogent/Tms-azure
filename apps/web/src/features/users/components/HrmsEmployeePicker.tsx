import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { usersKeys, usersService } from '../services/usersService';

interface Props {
  value: number | null;
  onChange: (id: number | null) => void;
  optional?: boolean;
}

/** Links an HRMS login to an hrms_employees record (needed for self-service screens). */
export function HrmsEmployeePicker({ value, onChange, optional }: Props) {
  const [q, setQ] = useState('');
  const debounced = useDebouncedValue(q, 300);
  const { data, isFetching } = useQuery({
    queryKey: usersKeys.hrmsEmployees(debounced),
    queryFn: () => usersService.hrmsEmployees(debounced),
  });

  return (
    <div className="s-rolemod__extra">
      <label className="s-field s-field--tight">
        <span className="s-field__label">Link to HRMS employee {optional ? '(optional)' : '(recommended)'}</span>
        <input className="s-input" placeholder="Search name, code or email" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="s-field__hint">Self-service screens (attendance, leave, payslips) need the employee link.</span>
      </label>
      <select
        className="s-select"
        aria-label="HRMS employee"
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
      >
        <option value="">{isFetching ? 'Searching…' : 'Not linked'}</option>
        {(data ?? []).map((e) => (
          <option key={e.id} value={e.id} disabled={e.hasLogin && e.id !== value}>
            {e.name} · {e.code}{e.hasLogin ? ' (has login)' : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
