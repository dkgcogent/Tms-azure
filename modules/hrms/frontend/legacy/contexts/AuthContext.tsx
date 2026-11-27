// SUITE CHANGE (phase 2): HRMS no longer has its own login. This context keeps the SAME interface the HRMS
// screens use ({ user: { name, role, token, employeeId }, login, logout, isAuthenticated }) but reads it from
// the suite session. `role` is the legacy HRMS role (admin | hr | manager | employee) computed by the server
// from the user's HRMS suite role, and employeeId comes from the linked hrms_users row.
import React, { createContext, useContext, useMemo } from 'react';
import { useAuth as useSuiteAuth } from '@/features/auth';

interface User {
  name: string;
  role: string;
  token: string;
  employeeId?: number | string;
}

interface AuthContextType {
  user: User | null;
  login: (token: string, role: string, name: string, employeeId?: number | string) => void;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const suite = useSuiteAuth();
  const hrms = suite.me?.legacy?.hrms;

  const value = useMemo<AuthContextType>(() => {
    const user: User | null =
      suite.token && suite.me && hrms
        ? {
            token: suite.token,
            role: hrms.role,
            name: suite.me.user.name,
            employeeId: hrms.employeeId ?? undefined,
          }
        : null;
    return {
      user,
      // Login happens on the suite /login page; kept as a no-op so the old signature still type-checks.
      login: () => undefined,
      logout: () => void suite.logout(),
      isAuthenticated: !!user,
    };
  }, [suite.token, suite.me, hrms, suite.logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
