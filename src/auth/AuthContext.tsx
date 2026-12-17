import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { setAccessToken } from '../api/client';
import * as authApi from '../api/auth';
import type { User } from '../api/auth';

const ACCESS_KEY = 'finzera_access';
const REFRESH_KEY = 'finzera_refresh';

type AuthState = {
  user: User | null;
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
  const [bootstrapping, setBootstrapping] = useState(true);

  const refreshUser = useCallback(async () => {
    const { user: me } = await authApi.me();
    setUser(me);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const access = await SecureStore.getItemAsync(ACCESS_KEY);
        const refresh = await SecureStore.getItemAsync(REFRESH_KEY);
        if (!access) return;
        setAccessToken(access);
        try {
          const { user: me } = await authApi.me();
          if (!cancelled) setUser(me);
        } catch {
          if (refresh) {
            const tokens = await authApi.refresh(refresh);
            await persistTokens(tokens.accessToken, tokens.refreshToken);
            const { user: me } = await authApi.me();
            if (!cancelled) setUser(me);
          } else {
            await clearTokens();
          }
        }
      } catch {
        await clearTokens();
      } finally {
        if (!cancelled) setBootstrapping(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await authApi.login({ email: email.trim().toLowerCase(), password });
    await persistTokens(result.tokens.accessToken, result.tokens.refreshToken);
    setUser(result.user);
  }, []);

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
    },
    []
  );

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore network errors on logout
    }
    await clearTokens();
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, bootstrapping, signIn, signUp, signOut, refreshUser }),
    [user, bootstrapping, signIn, signUp, signOut, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
