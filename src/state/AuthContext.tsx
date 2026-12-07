import React, { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import { apiFetch, setOnAuthLost } from "../lib/api";
import { loadTokens, saveTokens, clearStoredTokens, StoredTokens } from "../lib/storage";
import type { User } from "../types";

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (username: string, password: string, stayLoggedIn: boolean) => Promise<void>;
  register: (username: string, password: string) => Promise<{ recoveryKey: string }>;
  completeRegistration: (tokens: StoredTokens, user: User) => Promise<void>;
  pendingRegistration: { tokens: StoredTokens; user: User; recoveryKey: string } | null;
  setPendingRegistration: (v: { tokens: StoredTokens; user: User; recoveryKey: string } | null) => void;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingRegistration, setPendingRegistration] = useState<{ tokens: StoredTokens; user: User; recoveryKey: string } | null>(null);

  const refreshMe = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: User }>("/api/auth/me");
      setUser(data.user);
    } catch {
      setUser(null);
      await clearStoredTokens();
    }
  }, []);

  useEffect(() => {
    setOnAuthLost(() => { setUser(null); });
    (async () => {
      const tokens = await loadTokens();
      if (tokens) {
        try {
          const data = await apiFetch<{ user: User }>("/api/auth/me");
          setUser(data.user);
        } catch {
          await clearStoredTokens();
          setUser(null);
        }
      }
      setLoading(false);
    })();
    return () => setOnAuthLost(null);
  }, []);

  const login = async (username: string, password: string, stayLoggedIn: boolean) => {
    const data = await apiFetch<any>("/api/auth/login", {
      method: "POST", auth: false,
      body: JSON.stringify({ username, password, stayLoggedIn }),
    });
    const tokens: StoredTokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
    await saveTokens(tokens, stayLoggedIn);
    setUser(data.user);
  };

  const register = async (username: string, password: string) => {
    const data = await apiFetch<any>("/api/auth/register", {
      method: "POST", auth: false,
      body: JSON.stringify({ username, password }),
    });
    const tokens: StoredTokens = { accessToken: data.accessToken, refreshToken: data.refreshToken };
    // Don't set user yet - show recovery key first
    setPendingRegistration({ tokens, user: data.user, recoveryKey: data.recoveryKey });
    return { recoveryKey: data.recoveryKey };
  };

  const completeRegistration = async (tokens: StoredTokens, u: User) => {
    await saveTokens(tokens, true);
    setPendingRegistration(null);
    setUser(u);
  };

  const logout = async () => {
    try {
      const tokens = await loadTokens();
      await apiFetch("/api/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken: tokens?.refreshToken }) });
    } catch { /* ignore */ }
    await clearStoredTokens();
    setUser(null);
  };

  const value = useMemo(() => ({ user, loading, login, register, completeRegistration, pendingRegistration, setPendingRegistration, logout, refreshMe }), [user, loading, pendingRegistration]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
