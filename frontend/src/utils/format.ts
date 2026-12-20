import { LanguagePreference, NotificationItem, UserRole } from '../data/types';

export function getIntlLocale(lang: LanguagePreference = 'en'): string {
  if (lang === 'te') return 'te-IN';
  if (lang === 'hi') return 'hi-IN';
  return 'en-IN';
}

export function filterNotificationsForRole(
  notifications: NotificationItem[],
  roleOrIsBuyer: UserRole | boolean,
  userName?: string
): NotificationItem[] {
  const role: UserRole =
    typeof roleOrIsBuyer === 'boolean' ? (roleOrIsBuyer ? 'buyer' : 'farmer') : roleOrIsBuyer;
  return notifications.filter((n) => {
    if (n.targetRole !== role) return false;
    if (role === 'buyer' && userName) {
      return n.title.includes(userName) || n.description.includes(userName);
    }
    return true;
  });
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function formatNumberIN(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('en-IN');
}

export function computeLineTotal(quantityKg: number, pricePerKg: number): number {
  if (!Number.isFinite(quantityKg) || !Number.isFinite(pricePerKg)) return 0;
  return Math.max(0, Math.round(quantityKg * pricePerKg));
}

export function kgToQuintals(kg: number, unitLabel = 'qtl'): string {
  if (!Number.isFinite(kg) || kg <= 0) return `0 ${unitLabel}`;
  return `${(kg / 100).toFixed(1)} ${unitLabel}`;
}

export function perKgToPerQuintal(pricePerKg: number): number {
  return Math.round(pricePerKg * 100);
}

export function formatDateShort(dateStr: string, lang: LanguagePreference = 'en'): string {
  if (!dateStr) return '—';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat(getIntlLocale(lang), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function getBatchTraceUrl(batchId: string): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/trace/${batchId}`;
  }
  return `https://croptrace.in/trace/${batchId}`;
}

export function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now().toString().slice(-3)}`;
}
