"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { TOKEN_KEY } from "./api";

export type Role = "applicant" | "officer" | "admin";
interface Session {
  token: string;
  role: Role;
  userId: string;
}
interface AuthValue {
  token: string | null;
  role: Role | null;
  userId: string | null;
  ready: boolean;
  login: (token: string) => void;
  logout: () => void;
}

/** Reads role and user id from the token in the browser. It does not verify it: services do that. */
function decode(token: string): Session | null {
  try {
    const part = token.split(".")[1];
    const payload = JSON.parse(atob(part.replace(/-/g, "+").replace(/_/g, "/"))) as {
      sub?: string;
      role?: Role;
      exp?: number;
    };
    if (!payload.sub || !payload.role) return null;
    if (payload.exp && payload.exp * 1000 < Date.now()) return null;
    return { token, role: payload.role, userId: payload.sub };
  } catch {
    return null;
  }
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(TOKEN_KEY);
      if (stored) setSession(decode(stored));
    } catch {
      // storage unavailable
    }
    setReady(true);
  }, []);

  const login = useCallback((token: string) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // storage unavailable
    }
    setSession(decode(token));
  }, []);

  const logout = useCallback(() => {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // storage unavailable
    }
    setSession(null);
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      token: session?.token ?? null,
      role: session?.role ?? null,
      userId: session?.userId ?? null,
      ready,
      login,
      logout,
    }),
    [session, ready, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}