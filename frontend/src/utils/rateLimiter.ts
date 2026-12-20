import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

export const RATE_LIMIT_ERROR_MESSAGE =
  'Too Many Requests — please wait a few seconds.';

const LOCAL_AUDIT_KEY = 'croptrace_audit_logs_v1';
const buckets = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  status?: 429;
  error?: string;
  retryAfterMs?: number;
}

export interface RateLimitAuditContext {
  userId?: string | null;
  userName?: string | null;
  userRole?: string | null;
  batchId?: string | null;
  action?: string;
}

export class RateLimitError extends Error {
  readonly status = 429 as const;

  constructor(message = RATE_LIMIT_ERROR_MESSAGE) {
    super(message);
    this.name = 'RateLimitError';
  }
}

export function resetRateLimit(key?: string): void {
  if (key) {
    buckets.delete(key);
  } else {
    buckets.clear();
  }
}

export function checkRateLimit(
  key: string,
  maxRequests = 5,
  windowMs = 10_000,
  now = Date.now()
): RateLimitResult {
  const cutoff = now - windowMs;
  const active = (buckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (active.length >= maxRequests) {
    const oldest = active[0] ?? now;
    buckets.set(key, active);
    return {
      allowed: false,
      status: 429,
      error: RATE_LIMIT_ERROR_MESSAGE,
      retryAfterMs: Math.max(0, windowMs - (now - oldest)),
    };
  }

  active.push(now);
  buckets.set(key, active);
  return { allowed: true };
}

export async function logRateLimitAudit(
  key: string,
  ctx?: RateLimitAuditContext
): Promise<void> {
  const createdAt = new Date().toISOString();
  const entry = {
    user_id: ctx?.userId ?? null,
    user_name: ctx?.userName ?? 'Anonymous / Client',
    user_role: ctx?.userRole ?? 'guest',
    action: ctx?.action ?? `RATE_LIMIT_429_${key.toUpperCase()}`,
    batch_id: ctx?.batchId ?? null,
    details: {
      status: 429,
      limiter_key: key,
      error: RATE_LIMIT_ERROR_MESSAGE,
    },
    created_at: createdAt,
  };

  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
      const list = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
      list.unshift({ ...entry, id: `AUD-429-${Date.now()}` });
      localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(list.slice(0, 100)));
    }
  } catch {
    // Ignore localStorage quota/availability errors
  }

  if (!isSupabaseConfigured) return;

  try {
    const sessionUser = (await supabase.auth.getSession()).data.session?.user ?? null;
    if (!sessionUser) return;
    await supabase.from('audit_logs').insert({
      ...entry,
      user_id: sessionUser.id,
    });
  } catch {
    // Graceful audit logging: never crash caller if audit_logs insert fails
  }
}

export function guardRateLimit(
  key: string,
  ctx?: RateLimitAuditContext,
  maxRequests = 5,
  windowMs = 10_000
): RateLimitResult {
  const res = checkRateLimit(key, maxRequests, windowMs);
  if (!res.allowed) {
    void logRateLimitAudit(key, ctx);
  }
  return res;
}
