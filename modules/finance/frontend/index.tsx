// Finance module entry — loaded lazily by apps/web/src/app/router.tsx at /finance/*.
// Everything Finance (frontend) lives under modules/finance/frontend. It must not import from modules/tms or modules/hrms.
//
// Same providers as the old finance_frontend/src/main.tsx (its own QueryClient with the same defaults, AuthProvider),
// minus BrowserRouter (the suite owns the router) and with the old global CSS scoped under .mod-finance.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { AuthProvider } from '@finance/legacy/contexts/AuthContext';
import { FinanceRoutes } from './routes';
import './styles/module.css';

export default function FinanceModule() {
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <div className="mod-finance">
          <FinanceRoutes />
        </div>
      </AuthProvider>
    </QueryClientProvider>
  );
}
