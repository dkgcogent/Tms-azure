import type { AppModuleCode } from '@cogent/shared';
import { http, httpData, type RequestOptions } from '@/lib/http';

/**
 * Per-module API client. Every call from a module goes to /api/<module>/... with the module header,
 * so a module can never call another module's API by accident.
 *   const tmsApi = createModuleClient('tms');  tmsApi.get('/vehicles')  ->  GET /api/tms/vehicles
 */
export function createModuleClient(module: AppModuleCode) {
  const base = `/api/${module}`;
  const withModule = (opts: RequestOptions = {}): RequestOptions => ({ ...opts, module });
  return {
    base,
    raw: <T>(path: string, opts?: RequestOptions) => http<T>(`${base}${path}`, withModule(opts)),
    get: <T>(path: string, query?: RequestOptions['query']) => httpData<T>(`${base}${path}`, withModule({ query })),
    post: <T>(path: string, body?: unknown) => httpData<T>(`${base}${path}`, withModule({ method: 'POST', body })),
    put: <T>(path: string, body?: unknown) => httpData<T>(`${base}${path}`, withModule({ method: 'PUT', body })),
    patch: <T>(path: string, body?: unknown) => httpData<T>(`${base}${path}`, withModule({ method: 'PATCH', body })),
    delete: <T>(path: string) => httpData<T>(`${base}${path}`, withModule({ method: 'DELETE' })),
  };
}
