// SUITE CHANGE (phase 3): Finance no longer has its own login. This context keeps the SAME interface the Finance
// screens use ({ user: { id, email, role }, role, token, login, logout, isAuthenticated }) but reads it from the
// suite session. `id` is the old users.id and `role` the legacy Finance role (admin | employee), both computed by
// the server adapter from the user's Finance suite roles (see apps/api/src/suite/adapters).
import React, { createContext, useContext, useMemo, ReactNode } from "react";
import { useAuth as useSuiteAuth } from "@/features/auth";

export type Role = "admin" | "employee" | "Admin" | "Billing Executive" | "Operations Head" | "CEO";

interface User {
  id: number;
  email: string;
  role: Role;
}

interface AuthContextType {
  user: User | null;
  role: Role | null;
  token: string | null;
  login: (token: string, user: User) => void;
  logout: () => void;
  /** Used by the Navbar role dropdown. Never existed in the old context (changing it threw); roles now come from the server, so it is a no-op. */
  setRole: (role: Role) => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const suite = useSuiteAuth();
  const finance = suite.me?.legacy?.finance;

  const value = useMemo<AuthContextType>(() => {
    const user: User | null =
      suite.token && suite.me && finance
        ? { id: finance.id, email: suite.me.user.email ?? "", role: finance.role }
        : null;
    return {
      user,
      role: user?.role || null,
      token: suite.token,
      // Login happens on the suite /login page; kept as a no-op so the old signature still type-checks.
      login: () => undefined,
      logout: () => void suite.logout(),
      setRole: () => undefined,
      isAuthenticated: !!user,
    };
  }, [suite.token, suite.me, finance, suite.logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
