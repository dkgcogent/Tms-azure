import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { EmptyState, Pagination } from '@/components/ui';
import { useSearchParamFilters } from '@/hooks/useSearchParamFilters';
import { ApiError } from '@/lib/http';
import { AuditFilters } from '../components/AuditFilters';
import { AuditTable } from '../components/AuditTable';
import { auditKeys, auditService } from '../services/auditService';
import type { AuditQuery } from '../types';

const PAGE_SIZE = 50;
const FILTER_KEYS = ['module', 'action', 'from', 'to'] as const;

export default function AuditPage() {
  const { values, page, setFilter, setPage } = useSearchParamFilters(FILTER_KEYS);
  const query: AuditQuery = {
    module: values.module || undefined,
    action: values.action || undefined,
    from: values.from || undefined,
    to: values.to || undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const audit = useQuery({
    queryKey: auditKeys.list(query),
    queryFn: () => auditService.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="s-page">
      <div className="s-pagehead">
        <div>
          <h1>Audit log</h1>
          <p className="s-muted">Every sign-in and every create, update and delete across the suite.</p>
        </div>
      </div>

      <AuditFilters {...values} onChange={setFilter} />

      {audit.error ? (
        <EmptyState
          tone="error"
          title="Could not load the audit log"
          action={<button type="button" className="s-btn s-btn--primary" onClick={() => void audit.refetch()}>Retry</button>}
        >
          {audit.error instanceof ApiError ? audit.error.message : 'Please try again.'}
        </EmptyState>
      ) : (
        <>
          <AuditTable rows={audit.data?.data} loading={audit.isLoading} />
          <Pagination page={page} pageSize={PAGE_SIZE} total={audit.data?.meta?.total ?? 0} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
