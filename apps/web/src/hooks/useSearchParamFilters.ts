import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * Filters + page kept in the URL (FRONTEND_RULES §2), so a filtered list can be shared or bookmarked.
 * Changing any filter resets the page to 1.
 */
export function useSearchParamFilters<K extends string>(keys: readonly K[]) {
  const [params, setParams] = useSearchParams();

  const values = useMemo(
    () => Object.fromEntries(keys.map((k) => [k, params.get(k) ?? ''])) as Record<K, string>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [params, keys.join('|')],
  );
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1);

  const setFilter = useCallback(
    (key: K | 'page', value: string) => {
      const next = new URLSearchParams(params);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== 'page') next.delete('page');
      setParams(next, { replace: true });
    },
    [params, setParams],
  );

  const setPage = useCallback((p: number) => setFilter('page', p > 1 ? String(p) : ''), [setFilter]);

  return { values, page, setFilter, setPage };
}
