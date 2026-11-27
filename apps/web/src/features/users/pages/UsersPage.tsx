import type { ModuleCode, SuiteUser } from '@cogent/shared';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { EmptyState, Icon, Pagination } from '@/components/ui';
import { useAuth } from '@/features/auth';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { useSearchParamFilters } from '@/hooks/useSearchParamFilters';
import { errorMessage } from '../hooks/useUserMutations';
import { usersKeys, usersService } from '../services/usersService';
import { UserDialog } from '../components/UserDialog';
import { UserFilters } from '../components/UserFilters';
import { UsersTable } from '../components/UsersTable';

const PAGE_SIZE = 50;
const FILTER_KEYS = ['q', 'module', 'active'] as const;

export default function UsersPage() {
  const { can } = useAuth();
  const { values, page, setFilter, setPage } = useSearchParamFilters(FILTER_KEYS);
  const [search, setSearch] = useState(values.q);
  const debouncedSearch = useDebouncedValue(search.trim(), 350);
  const [editing, setEditing] = useState<SuiteUser | null | 'new'>(null);

  useEffect(() => {
    if (debouncedSearch !== values.q) setFilter('q', debouncedSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const query = {
    q: values.q,
    module: values.module as ModuleCode | '',
    active: values.active as 'true' | 'false' | '',
    page,
    pageSize: PAGE_SIZE,
  };
  const users = useQuery({
    queryKey: usersKeys.list(query),
    queryFn: () => usersService.list(query),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="s-page">
      <div className="s-pagehead">
        <div>
          <h1>Users &amp; access</h1>
          <p className="s-muted">One account per person. Give each person roles in TMS, HRMS and Finance.</p>
        </div>
        {can('suite.user.create') && (
          <button type="button" className="s-btn s-btn--primary" onClick={() => setEditing('new')}>
            <Icon name="plus" size={16} /> New user
          </button>
        )}
      </div>

      <UserFilters
        search={search}
        onSearch={setSearch}
        module={values.module}
        onModule={(v) => setFilter('module', v)}
        active={values.active}
        onActive={(v) => setFilter('active', v)}
      />

      {users.error ? (
        <EmptyState
          tone="error"
          title="Could not load users"
          action={<button type="button" className="s-btn s-btn--primary" onClick={() => void users.refetch()}>Retry</button>}
        >
          {errorMessage(users.error)}
        </EmptyState>
      ) : (
        <>
          <UsersTable
            users={users.data?.data}
            loading={users.isLoading}
            filtered={!!(values.q || values.module || values.active)}
            onOpen={setEditing}
          />
          <Pagination page={page} pageSize={PAGE_SIZE} total={users.data?.meta?.total ?? 0} onPageChange={setPage} />
        </>
      )}

      {editing && <UserDialog user={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
