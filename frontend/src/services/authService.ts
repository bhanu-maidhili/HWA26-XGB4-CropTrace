import { DEMO_ADMIN, DEMO_BUYER, DEMO_FARMER, DEMO_TRANSPORTER } from '../data/mockData';
import { getRoleLabel, LanguagePreference, User, UserRole } from '../data/types';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { createId } from '../utils/format';
import { uploadMediaToStorage } from './supabaseDataService';

const AUTH_STORAGE_KEY = 'croptrace_auth_user_v1';
const USERS_STORAGE_KEY = 'croptrace_users_v1';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_EMAIL_DOMAIN = '@phone.croptrace.app';

export type ParsedIdentifier =
  | { kind: 'email'; email: string; authEmail: string }
  | { kind: 'phone'; digits: string; displayPhone: string; authEmail: string }
  | { kind: 'invalid' };

/**
 * Parses either an email address or a 10-digit mobile number (with optional +91 / spaces).
 */
export function parseAuthIdentifier(raw: string): ParsedIdentifier {
  const trimmed = raw.trim();
  if (!trimmed) return { kind: 'invalid' };
  if (EMAIL_REGEX.test(trimmed)) {
    const email = trimmed.toLowerCase();
    return { kind: 'email', email, authEmail: email };
  }
  const stripped = trimmed.replace(/[\s\-()]/g, '');
  const match = stripped.match(/^(?:\+91|91)?(\d{10})$/);
  if (match) {
    const digits = match[1];
    return {
      kind: 'phone',
      digits,
      displayPhone: trimmed.startsWith('+') ? trimmed.replace(/\s+/g, ' ') : digits,
      authEmail: `${digits}${PHONE_EMAIL_DOMAIN}`,
    };
  }
  return { kind: 'invalid' };
}

export interface LoginPayload {
  role: UserRole;
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  role: UserRole;
  name: string;
  district: string;
  identifier: string;
  phone?: string;
  password: string;
  businessOrVillage?: string;
}

export interface RegisterResult {
  user: User | null;
  needsEmailOtp: boolean;
  email: string;
}

export interface VerifySignupOtpPayload {
  email: string;
  token: string;
  role: UserRole;
  name: string;
  district: string;
  phone?: string;
  businessOrVillage?: string;
}

export interface AuthService {
  getCurrentUser(): User | null;
  login(payload: LoginPayload): User;
  register(payload: RegisterPayload): User;
  demoLogin(role: UserRole): User;
  logout(): void;
  updateProfile(partial: Partial<User>): User | null;
  changePassword(currentPassword: string, newPassword: string): { ok: boolean; message: string };
  resetPassword(identifier: string, newPassword: string): { ok: boolean; message: string };
}

function getDemoUserForRole(role: UserRole): User {
  switch (role) {
    case 'buyer':
      return DEMO_BUYER;
    case 'transporter':
      return DEMO_TRANSPORTER;
    case 'admin':
      return DEMO_ADMIN;
    default:
      return DEMO_FARMER;
  }
}

function readStoredUsers(): Array<User & { password: string }> {
  const defaults = [
    { ...DEMO_FARMER, password: 'password123' },
    { ...DEMO_BUYER, password: 'password123' },
    { ...DEMO_TRANSPORTER, password: 'password123' },
    { ...DEMO_ADMIN, password: 'password123' },
  ];
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return defaults;
    return JSON.parse(raw);
  } catch {
    return defaults;
  }
}

function saveStoredUsers(users: Array<User & { password: string }>): void {
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
}

export const authService: AuthService = {
  getCurrentUser(): User | null {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  },

  login({ role, identifier, password }: LoginPayload): User {
    const parsed = parseAuthIdentifier(identifier);
    if (parsed.kind === 'invalid') {
      throw new Error('Please enter a valid email address or 10-digit mobile number.');
    }
    if (password.trim().length < 4) {
      throw new Error('Password must be at least 4 characters.');
    }

    const users = readStoredUsers();
    const match = users.find((u) => {
      if (u.role !== role) return false;
      if (parsed.kind === 'email') {
        return u.email.toLowerCase() === parsed.email;
      }
      const userDigits = u.phone.replace(/\D/g, '').slice(-10);
      return userDigits === parsed.digits;
    });

    if (match) {
      if (match.password !== password) {
        throw new Error('Incorrect password. Please try again or use Demo Sign In.');
      }
      const { password: _pwd, ...safeUser } = match;
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(safeUser));
      return safeUser;
    }

    // shortcut: accepts any non-empty demo-style credentials for unregistered test logins, replace with real backend verification
    const base = getDemoUserForRole(role);
    const sessionUser: User = {
      ...base,
      email: parsed.kind === 'email' ? parsed.email : base.email,
      phone: parsed.kind === 'phone' ? parsed.displayPhone : base.phone,
    };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(sessionUser));
    return sessionUser;
  },

  register({ role, name, district, identifier, phone, password, businessOrVillage }: RegisterPayload): User {
    const cleanName = name.trim();
    const cleanDistrict = district.trim();
    const parsed = parseAuthIdentifier(identifier);
    const cleanPhone = (phone || '').trim();
    if (!cleanName) throw new Error('Full name or business name is required.');
    if (!cleanDistrict) throw new Error('District is required.');
    if (parsed.kind === 'invalid') {
      throw new Error('Please enter a valid email address or 10-digit mobile number.');
    }
    if (password.trim().length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }

    const idPrefix =
      role === 'farmer' ? 'USR-F' : role === 'buyer' ? 'USR-B' : role === 'transporter' ? 'USR-T' : 'USR-A';
    const newUser: User = {
      id: createId(idPrefix),
      role,
      name: cleanName,
      businessOrVillage:
        businessOrVillage?.trim() ||
        (role === 'farmer'
          ? 'Anakapalli'
          : role === 'transporter'
          ? 'Logistics Hub'
          : role === 'admin'
          ? 'Audit Desk'
          : 'APMC Market Yard'),
      district: cleanDistrict,
      email: parsed.kind === 'email' ? parsed.email : '',
      phone: cleanPhone || (parsed.kind === 'phone' ? parsed.displayPhone : '+91 98480 42156'),
      language: 'en',
    };

    const users = readStoredUsers();
    users.push({ ...newUser, password });
    saveStoredUsers(users);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(newUser));
    return newUser;
  },

  demoLogin(role: UserRole): User {
    const user = getDemoUserForRole(role);
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
    return user;
  },

  logout(): void {
    localStorage.removeItem(AUTH_STORAGE_KEY);
  },

  updateProfile(partial: Partial<User>): User | null {
    const current = this.getCurrentUser();
    if (!current) return null;
    const updated = { ...current, ...partial };
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  },

  changePassword(currentPassword: string, newPassword: string) {
    if (!currentPassword.trim()) {
      return { ok: false, message: 'Enter your current password.' };
    }
    if (newPassword.trim().length < 6) {
      return { ok: false, message: 'New password must be at least 6 characters.' };
    }
    const current = this.getCurrentUser();
    if (!current) return { ok: false, message: 'No active session.' };
    const users = readStoredUsers();
    const idx = users.findIndex((u) => u.id === current.id);
    if (idx >= 0) {
      users[idx].password = newPassword;
      saveStoredUsers(users);
    }
    return { ok: true, message: 'Password updated successfully.' };
  },

  resetPassword(identifier: string, newPassword: string) {
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId) {
      return { ok: false, message: 'Enter your registered email or mobile number.' };
    }
    if (newPassword.trim().length < 6) {
      return { ok: false, message: 'New password must be at least 6 characters.' };
    }
    const users = readStoredUsers();
    const idx = users.findIndex(
      (u) =>
        u.email.toLowerCase() === cleanId ||
        u.phone.replace(/\s+/g, '').toLowerCase() === cleanId.replace(/\s+/g, '')
    );
    if (idx >= 0) {
      users[idx].password = newPassword;
      saveStoredUsers(users);
    }
    return {
      ok: true,
      message: 'Password reset successfully. You can now sign in with your new password.',
    };
  },
};

export function isDemoUser(user: User | null): boolean {
  return Boolean(user && user.id.startsWith('USR-'));
}

function normalizeRole(val: unknown): UserRole {
  if (val === 'buyer' || val === 'transporter' || val === 'admin') return val;
  return 'farmer';
}

function mapProfileToUser(
  authId: string,
  authEmail: string,
  row: Record<string, unknown> | null,
  fallbackMeta?: Record<string, unknown>
): User {
  const roleVal = normalizeRole(row?.role ?? fallbackMeta?.role);
  const langVal = (row?.language ?? fallbackMeta?.language ?? 'en') as LanguagePreference;
  const visibleAuthEmail = authEmail.endsWith(PHONE_EMAIL_DOMAIN) ? '' : authEmail;
  const fallbackName = visibleAuthEmail ? visibleAuthEmail.split('@')[0] : String(row?.phone || fallbackMeta?.phone || 'User');
  return {
    id: authId,
    role: roleVal,
    name: String(row?.full_name || fallbackMeta?.full_name || fallbackName || 'User'),
    businessOrVillage: String(
      row?.village || fallbackMeta?.village || (roleVal === 'buyer' ? 'APMC Market Yard' : 'Anakapalli')
    ),
    district: String(row?.district || fallbackMeta?.district || 'Guntur District, Andhra Pradesh'),
    phone: String(row?.phone || fallbackMeta?.phone || ''),
    email: row?.email ? String(row.email) : visibleAuthEmail,
    avatarUrl: row?.avatar_url ? String(row.avatar_url) : undefined,
    language: langVal === 'te' || langVal === 'hi' ? langVal : 'en',
  };
}

export const supabaseAuthService = {
  async getSessionUser(): Promise<User | null> {
    if (!isSupabaseConfigured) return null;
    const { data: sessionData } = await supabase.auth.getSession();
    const authUser = sessionData.session?.user;
    if (!authUser) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    return mapProfileToUser(
      authUser.id,
      authUser.email || '',
      (profile as Record<string, unknown> | null) ?? null,
      authUser.user_metadata as Record<string, unknown> | undefined
    );
  },

  async login({ role, identifier, password }: LoginPayload): Promise<User> {
    const parsed = parseAuthIdentifier(identifier);
    if (parsed.kind === 'invalid') {
      throw new Error('Please enter a valid email address or 10-digit mobile number.');
    }
    if (password.trim().length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    if (!isSupabaseConfigured) {
      return authService.login({ role, identifier, password });
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.authEmail,
      password,
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid credentials. Please check and try again.');
    }

    localStorage.removeItem(AUTH_STORAGE_KEY);
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    const mapped = mapProfileToUser(
      data.user.id,
      data.user.email || '',
      (profile as Record<string, unknown> | null) ?? null,
      data.user.user_metadata as Record<string, unknown> | undefined
    );

    if (mapped.role !== role) {
      await supabase.auth.signOut();
      const targetLabel = getRoleLabel(mapped.role);
      throw new Error(`This account is registered as a ${targetLabel}. Switch to the ${targetLabel} tab to sign in.`);
    }

    return mapped;
  },

  async register({
    role,
    name,
    district,
    identifier,
    phone,
    password,
    businessOrVillage,
  }: RegisterPayload): Promise<RegisterResult> {
    const cleanName = name.trim();
    const cleanDistrict = district.trim();
    const parsed = parseAuthIdentifier(identifier);
    if (!cleanName) throw new Error('Full name or business name is required.');
    if (!cleanDistrict) throw new Error('District is required.');
    if (parsed.kind === 'invalid') {
      throw new Error('Please enter a valid email address or 10-digit mobile number.');
    }
    if (password.trim().length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    if (!isSupabaseConfigured) {
      const localUser = authService.register({
        role,
        name,
        district,
        identifier,
        phone,
        password,
        businessOrVillage,
      });
      return { user: localUser, needsEmailOtp: false, email: localUser.email };
    }

    const village =
      businessOrVillage?.trim() || (role === 'farmer' ? 'Anakapalli' : 'APMC Market Yard');
    const profileEmail = parsed.kind === 'email' ? parsed.email : null;
    const profilePhone = parsed.kind === 'phone' ? parsed.displayPhone : (phone || '').trim();

    const { data, error } = await supabase.auth.signUp({
      email: parsed.authEmail,
      password,
      options: {
        data: {
          full_name: cleanName,
          role,
          village,
          district: cleanDistrict,
          state: 'Andhra Pradesh',
          phone: profilePhone,
          email: profileEmail,
          language: 'en',
        },
      },
    });

    if (error) throw new Error(error.message);
    if (!data.user) throw new Error('Account registration failed.');
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(
        parsed.kind === 'phone'
          ? 'An account with this mobile number already exists. Please sign in instead.'
          : 'An account with this email already exists. Please sign in instead.'
      );
    }

    let activeSession = data.session;
    let activeUser = data.user;
    if (!activeSession && parsed.kind === 'phone') {
      const signInRes = await supabase.auth.signInWithPassword({
        email: parsed.authEmail,
        password,
      });
      if (signInRes.data.session && signInRes.data.user) {
        activeSession = signInRes.data.session;
        activeUser = signInRes.data.user;
      } else {
        throw new Error(
          'Mobile sign-up requires email confirmation to be disabled in Supabase Auth settings, or register with an email address.'
        );
      }
    }

    if (!activeSession) {
      return { user: null, needsEmailOtp: true, email: parsed.authEmail };
    }

    localStorage.removeItem(AUTH_STORAGE_KEY);
    const { error: upsertErr } = await supabase.from('profiles').upsert({
      id: activeUser.id,
      full_name: cleanName,
      role,
      village,
      district: cleanDistrict,
      state: 'Andhra Pradesh',
      phone: profilePhone,
      email: profileEmail,
      language: 'en',
    });
    if (upsertErr) throw new Error(upsertErr.message);

    return {
      user: mapProfileToUser(activeUser.id, parsed.authEmail, {
        full_name: cleanName,
        role,
        village,
        district: cleanDistrict,
        phone: profilePhone,
        email: profileEmail,
        language: 'en',
      }),
      needsEmailOtp: false,
      email: profileEmail || '',
    };
  },

  async verifySignupOtp({
    email,
    token,
    role,
    name,
    district,
    phone,
    businessOrVillage,
  }: VerifySignupOtpPayload): Promise<User> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanToken = token.trim();
    if (!/^\d{6}$/.test(cleanToken)) {
      throw new Error('Please enter the 6-digit verification code from your email.');
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type: 'signup',
    });
    if (error || !data.user) {
      throw new Error(error?.message || 'Invalid or expired verification code.');
    }

    const cleanName = name.trim();
    const cleanDistrict = district.trim();
    const cleanPhone = (phone || '').trim();
    const village =
      businessOrVillage?.trim() || (role === 'farmer' ? 'Anakapalli' : 'APMC Market Yard');

    localStorage.removeItem(AUTH_STORAGE_KEY);
    const { error: upsertErr } = await supabase.from('profiles').upsert({
      id: data.user.id,
      full_name: cleanName,
      role,
      village,
      district: cleanDistrict,
      state: 'Andhra Pradesh',
      phone: cleanPhone,
      email: cleanEmail,
      language: 'en',
    });
    if (upsertErr) throw new Error(upsertErr.message);

    return mapProfileToUser(data.user.id, cleanEmail, {
      full_name: cleanName,
      role,
      village,
      district: cleanDistrict,
      phone: cleanPhone,
      email: cleanEmail,
      language: 'en',
    });
  },

  async resendSignupOtp(email: string): Promise<void> {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
    });
    if (error) throw new Error(error.message);
  },

  async logout(): Promise<void> {
    authService.logout();
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
  },

  async updateProfile(user: User, partial: Partial<User>): Promise<User> {
    if (isDemoUser(user) || !isSupabaseConfigured) {
      return authService.updateProfile(partial) || { ...user, ...partial };
    }

    let avatarUrl = partial.avatarUrl;
    if (avatarUrl && avatarUrl.startsWith('data:')) {
      avatarUrl = await uploadMediaToStorage(user.id, 'avatars', avatarUrl);
    }

    const dbPatch: Record<string, unknown> = {};
    if (partial.name !== undefined) dbPatch.full_name = partial.name;
    if (partial.businessOrVillage !== undefined) dbPatch.village = partial.businessOrVillage;
    if (partial.district !== undefined) dbPatch.district = partial.district;
    if (partial.phone !== undefined) dbPatch.phone = partial.phone;
    if (partial.email !== undefined) dbPatch.email = partial.email;
    if (avatarUrl !== undefined) dbPatch.avatar_url = avatarUrl;
    if (partial.language !== undefined) dbPatch.language = partial.language;

    const { error } = await supabase.from('profiles').update(dbPatch).eq('id', user.id);
    if (error) throw new Error(error.message);

    return { ...user, ...partial, ...(avatarUrl !== undefined ? { avatarUrl } : {}) };
  },

  async changePassword(
    user: User | null,
    currentPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> {
    if (!currentPassword.trim()) {
      return { ok: false, message: 'Enter your current password.' };
    }
    if (newPassword.trim().length < 6) {
      return { ok: false, message: 'New password must be at least 6 characters.' };
    }
    if (!user || isDemoUser(user) || !isSupabaseConfigured) {
      return authService.changePassword(currentPassword, newPassword);
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, message: error.message };
    return { ok: true, message: 'Password updated successfully.' };
  },

  async resetPassword(
    identifier: string,
    newPassword: string
  ): Promise<{ ok: boolean; message: string }> {
    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId) {
      return { ok: false, message: 'Enter your registered email or mobile number.' };
    }
    if (!isSupabaseConfigured || !cleanId.includes('@')) {
      return authService.resetPassword(identifier, newPassword);
    }

    const { error } = await supabase.auth.resetPasswordForEmail(cleanId, {
      redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
    });
    if (error) return { ok: false, message: error.message };
    return {
      ok: true,
      message: 'Password reset link sent to your email. Check your inbox to complete the reset.',
    };
  },
};
