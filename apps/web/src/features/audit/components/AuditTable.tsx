import { Fragment, useState } from 'react';
import { EmptyState, SkeletonRows } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import type { AuditRow } from '../types';

const COLS = 5;
const json = (v: unknown) => JSON.stringify(v, null, 2) ?? '—';

export function AuditTable({ rows, loading }: { rows: AuditRow[] | undefined; loading: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  const toggle = (id: number) => setOpen((o) => (o === id ? null : id));

  return (
    <div className="s-tablewrap">
      <table className="s-table">
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">Who</th>
            <th scope="col">Module</th>
            <th scope="col">Action</th>
            <th scope="col">Entity</th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <SkeletonRows cols={COLS} />
          ) : rows?.length ? (
            rows.map((a) => (
              <Fragment key={a.id}>
                <tr
                  className="is-clickable"
                  tabIndex={0}
                  aria-expanded={open === a.id}
                  onClick={() => toggle(a.id)}
                  onKeyDown={(e) => e.key === 'Enter' && toggle(a.id)}
                >
                  <td className="s-nowrap">{formatDateTime(a.created_at)}</td>
                  <td>
                    <div className="s-cell-main">{a.actor_name ?? (a.actor_id ? `#${a.actor_id}` : 'Anonymous')}</div>
                    <div className="s-cell-sub">{a.ip ?? ''}</div>
                  </td>
                  <td>{a.module ?? '—'}</td>
                  <td>
                    <span className={`s-badge${a.action === 'login_failed' || a.action === 'delete' ? ' s-badge--off' : ''}`}>{a.action}</span>
                  </td>
                  <td>{a.entity}{a.entity_id ? ` #${a.entity_id}` : ''}</td>
                </tr>
                {open === a.id && (
                  <tr>
                    <td colSpan={COLS}>
                      <div className="s-grid-2">
                        <div><div className="s-field__label">Before</div><pre className="s-json">{json(a.before_json)}</pre></div>
                        <div><div className="s-field__label">After</div><pre className="s-json">{json(a.after_json)}</pre></div>
                      </div>
                      {a.details != null && (
                        <>
                          <div className="s-field__label s-mt2">Details</div>
                          <pre className="s-json">{json(a.details)}</pre>
                        </>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            ))
          ) : (
            <tr>
              <td colSpan={COLS}>
                <EmptyState bare title="No entries">Nothing matches these filters.</EmptyState>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
