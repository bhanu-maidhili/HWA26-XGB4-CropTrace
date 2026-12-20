import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { User, UserRole } from '../data/types';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { guardRateLimit, RateLimitError } from '../utils/rateLimiter';
import {
  authService,
  LoginPayload,
  RegisterPayload,
  RegisterResult,
  supabaseAuthService,
  VerifySignupOtpPayload,
} from '../services/authService';

interface AuthContextValue {
  user: User | null;
  authLoading: boolean;
  login: (payload: LoginPayload) => Promise<User>;
  register: (payload: RegisterPayload) => Promise<RegisterResult>;
  verifySignupOtp: (payload: VerifySignupOtpPayload) => Promise<User>;
  resendSignupOtp: (email: string) => Promise<void>;
  demoLogin: (role: UserRole) => User;
  logout: () => Promise<void>;
  updateUser: (partial: Partial<User>) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
  resetPassword: (
    identifier: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message: string }>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(() => authService.getCurrentUser());
  const [authLoading, setAuthLoading] = useState<boolean>(
    () => isSupabaseConfigured && !authService.getCurrentUser()
  );

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let mounted = true;
    supabaseAuthService
      .getSessionUser()
      .then((sessionUser) => {
        if (!mounted) return;
        if (sessionUser) {
          setUser(sessionUser);
        }
      })
      .catch(() => {
        // Ignore session hydration error and fall back to local state
      })
      .finally(() => {
        if (mounted) setAuthLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        if (!authService.getCurrentUser()) {
          setUser(null);
        }
      } else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        supabaseAuthService
          .getSessionUser()
          .then((sessionUser) => {
            if (mounted && sessionUser) setUser(sessionUser);
          })
          .catch(() => {});
      }
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      authLoading,
      login: async (payload) => {
        const limit = guardRateLimit('login', {
          userName: payload.identifier,
          userRole: payload.role,
          action: 'RATE_LIMIT_429_LOGIN',
        });
        if (!limit.allowed) {
          throw new RateLimitError(limit.error);
        }
        const loggedIn = await supabaseAuthService.login(payload);
        setUser(loggedIn);
        return loggedIn;
      },
      register: async (payload) => {
        const limit = guardRateLimit('register', {
          userName: payload.identifier,
          userRole: payload.role,
          action: 'RATE_LIMIT_429_REGISTER',
        });
        if (!limit.allowed) {
          throw new RateLimitError(limit.error);
        }
        const result = await supabaseAuthService.register(payload);
        if (result.user) setUser(result.user);
        return result;
      },
      verifySignupOtp: async (payload) => {
        const verified = await supabaseAuthService.verifySignupOtp(payload);
        setUser(verified);
        return verified;
      },
      resendSignupOtp: (email) => supabaseAuthService.resendSignupOtp(email),
      demoLogin: (role) => {
        const demoUser = authService.demoLogin(role);
        setUser(demoUser);
        return demoUser;
      },
      logout: async () => {
        await supabaseAuthService.logout();
        setUser(null);
      },
      updateUser: async (partial) => {
        if (!user) return;
        const updated = await supabaseAuthService.updateProfile(user, partial);
        setUser(updated);
      },
      changePassword: (currentPassword, newPassword) =>
        supabaseAuthService.changePassword(user, currentPassword, newPassword),
      resetPassword: (identifier, newPassword) =>
        supabaseAuthService.resetPassword(identifier, newPassword),
    }),
    [user, authLoading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
