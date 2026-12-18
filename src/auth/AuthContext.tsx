import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { setAccessToken, setRefreshHandler } from '../api/client';
import * as authApi from '../api/auth';
import type { User } from '../api/auth';

const ACCESS_KEY = 'finzera_access';
const REFRESH_KEY = 'finzera_refresh';

type AuthState = {
  user: User | null;
  /** Workspace the backend scoped this session to (from the access token). */
  activeWorkspaceId: string | null;
  bootstrapping: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function persistTokens(access: string, refresh: string) {
  setAccessToken(access);
  await SecureStore.setItemAsync(ACCESS_KEY, access);
  await SecureStore.setItemAsync(REFRESH_KEY, refresh);
}

async function clearTokens() {
  setAccessToken(null);
  await SecureStore.deleteItemAsync(ACCESS_KEY);
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState<string | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);

  const loadMe = useCallback(async () => {
    const res = await authApi.me();
    setUser(res.user);
    setActiveWorkspaceId(res.tokenPayload?.workspaceId ?? null);
    return res;
  }, []);

  // Let the API client renew an expired access token in the middle of a session.
  useEffect(() => {
    setRefreshHandler(async () => {
      const refresh = await SecureStore.getItemAsync(REFRESH_KEY);
      if (!refresh) return null;
      try {
        const tokens = await authApi.refresh(refresh);
        await persistTokens(tokens.accessToken, tokens.refreshToken);
        return tokens.accessToken;
      } catch {
        // Refresh token expired or account disabled: end the session.
        await clearTokens();
        setUser(null);
        setActiveWorkspaceId(null);
        return null;
      }
    });
    return () => setRefreshHandler(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const access = await SecureStore.getItemAsync(ACCESS_KEY);
        if (!access) return;
        setAccessToken(access);
        // An expired access token is renewed by the client's refresh handler.
        await loadMe();
      } catch {
        if (!cancelled) {
          await clearTokens();
          setUser(null);
        }
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadMe]);

  const refreshUser = useCallback(async () => {
    await loadMe();
  }, [loadMe]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const result = await authApi.login({ email: email.trim().toLowerCase(), password });
      await persistTokens(result.tokens.accessToken, result.tokens.refreshToken);
      setUser(result.user);
      loadMe().catch(() => undefined);
    },
    [loadMe]
  );

  const signUp = useCallback(
    async (input: { email: string; password: string; firstName: string; lastName: string }) => {
      const result = await authApi.register({
        ...input,
        email: input.email.trim().toLowerCase(),
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
      });
      await persistTokens(result.tokens.accessToken, result.tokens.refreshToken);
      setUser(result.user);
      loadMe().catch(() => undefined);
    },
    [loadMe]
  );

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network errors on logout
    }
    await clearTokens();
    setUser(null);
    setActiveWorkspaceId(null);
  }, []);

  const value = useMemo(
    () => ({ user, activeWorkspaceId, bootstrapping, signIn, signUp, signOut, refreshUser }),
    [user, activeWorkspaceId, bootstrapping, signIn, signUp, signOut, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
