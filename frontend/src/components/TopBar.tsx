import { useEffect, useRef, useState } from 'react';
import { Bell, HelpCircle, Menu, Plus, Settings } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getRoleDashboardPath, UserRole } from '../data/types';
import { filterNotificationsForRole, getIntlLocale } from '../utils/format';
import { translateNotificationItem } from '../utils/translateData';
import { LanguageSelector } from './LanguageSelector';
import { Logo } from './Logo';
import { triggerOnboardingTour } from './OnboardingGuideModal';

interface TopBarProps {
  variant: UserRole;
  onOpenQuickRegister?: () => void;
  onOpenMobileDrawer?: () => void;
}

export function TopBar({ variant, onOpenQuickRegister, onOpenMobileDrawer }: TopBarProps) {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const {
    data,
    markNotificationRead,
    markAllNotificationsRead,
  } = useAppData();
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  useEffect(() => {
    if (!bellOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [bellOpen]);

  const isBuyer = variant === 'buyer';
  const isFarmer = variant === 'farmer';
  const displayName = (user?.name || data.farmerProfile.name || 'User').trim() || 'User';

  const visibleNotifications = filterNotificationsForRole(
    data.notifications,
    variant,
    user?.name
  );
  const unreadCount = visibleNotifications.filter((n) => !n.read).length;

  const todayLabel = new Intl.DateTimeFormat(getIntlLocale(lang), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  const greetingText = isFarmer
    ? `${t.topbar.namaste.trim()}, ${displayName}!`
    : `${t.topbar.welcome.trim()}, ${displayName}!`;

  const settingsPath = isBuyer ? '/buyer/settings' : '/farmer/settings';
  const homePath = getRoleDashboardPath(variant);
  const isDashboardHome =
    pathname === '/farmer/dashboard' ||
    pathname === '/buyer/dashboard' ||
    pathname === '/transporter/dashboard' ||
    pathname === '/admin/dashboard';

  return (
    <header className="relative z-30 bg-white border-b border-[#E2E8E2] lg:border-b-0 lg:bg-[#F6F8F6]">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2 sm:gap-3 px-4 py-3 sm:px-6">
        {/* Top-left: Mobile drawer + Logo on < lg, Greeting + Today's date ONLY on Dashboard home */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 lg:hidden min-w-0">
            {onOpenMobileDrawer && (
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={onOpenMobileDrawer}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] text-[#111827] hover:bg-[#F1F5F1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <Logo to={homePath} />
          </div>

          {isDashboardHome && (
            <div className="hidden lg:flex lg:flex-col min-w-0">
              <p className="font-heading text-2xl lg:text-[26px] font-extrabold tracking-tight text-[#111827] leading-tight truncate">
                {greetingText}
              </p>
              <p className="text-sm font-medium text-[#4B5563]">{todayLabel}</p>
            </div>
          )}
        </div>

        {/* Top-right: Primary CTA, Notification Bell, Settings Gear */}
        <div className="ml-auto flex items-center gap-2 sm:gap-3 shrink-0">
          {isBuyer ? (
            <Link
              to="/buyer/marketplace"
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{t.topbar.newRequest}</span>
            </Link>
          ) : isFarmer ? (
            onOpenQuickRegister && (
              <button
                type="button"
                onClick={onOpenQuickRegister}
                className="hidden lg:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{t.topbar.quickRegister}</span>
              </button>
            )
          ) : null}

          <div className="relative" ref={bellRef}>
            <button
              type="button"
              aria-label="Notifications"
              aria-expanded={bellOpen}
              onClick={() => setBellOpen((o) => !o)}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8E2] bg-white/95 text-[#111827] shadow-sm hover:bg-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              <Bell className="h-[18px] w-[18px]" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#D97706] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>

            {bellOpen && (
              <div className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-80 max-w-80 rounded-2xl border border-[#E2E8E2] bg-white p-3 shadow-xl z-40">
                <div className="flex items-center justify-between pb-2 border-b border-[#E2E8E2]">
                  <span className="font-heading text-sm font-bold text-[#111827]">
                    {t.topbar.notifications}
                  </span>
                  <button
                    type="button"
                    onClick={() => markAllNotificationsRead()}
                    className="text-xs font-semibold text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded"
                  >
                    {t.topbar.markAllRead}
                  </button>
                </div>
                <div className="mt-2 max-h-64 overflow-y-auto divide-y divide-[#E2E8E2]">
                  {visibleNotifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-[#4B5563]">
                      {t.topbar.noNotifications}
                    </p>
                  ) : (
                    visibleNotifications.slice(0, 5).map((n) => {
                      const localizedN = translateNotificationItem(n, lang);
                      return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          markNotificationRead(n.id);
                          setBellOpen(false);
                          const allowedPrefix = `/${variant}/`;
                          if (n.link && (n.link.startsWith(allowedPrefix) || n.link.startsWith('/trace/'))) {
                            navigate(n.link);
                          } else {
                            navigate(homePath);
                          }
                        }}
                        className={`w-full text-left py-2.5 px-2 rounded-lg transition hover:bg-[#F8FAF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                          n.read ? 'opacity-75' : 'bg-[#DCFCE7]/30'
                        }`}
                      >
                        <p className="text-xs font-semibold text-[#111827]">{localizedN.title}</p>
                        <p className="text-[11px] text-[#4B5563] mt-0.5 line-clamp-2">{localizedN.description}</p>
                        <p className="text-[10px] text-[#4B5563] mt-1">{localizedN.timestamp}</p>
                      </button>
                      );
                    })
                  )}
                </div>
                {(isFarmer || isBuyer) && (
                  <Link
                    to={settingsPath}
                    onClick={() => setBellOpen(false)}
                    className="mt-2 block text-center text-xs font-semibold text-[#166534] hover:underline pt-2 border-t border-[#E2E8E2]"
                  >
                    {t.topbar.openNotificationCentre}
                  </Link>
                )}
              </div>
            )}
          </div>

          {(isFarmer || isBuyer) && (
            <Link
              to={settingsPath}
              aria-label="Settings"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8E2] bg-white/95 text-[#111827] shadow-sm hover:bg-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
            </Link>
          )}

          <div className="hidden sm:block">
            <LanguageSelector compact />
          </div>

          <button
            type="button"
            aria-label={t.onboarding.replayBtn}
            title={t.onboarding.replayBtn}
            onClick={triggerOnboardingTour}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8E2] bg-white/95 text-[#166534] shadow-sm hover:bg-[#DCFCE7]/50 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
          >
            <HelpCircle className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>
      {isDashboardHome && (
        <div className="lg:hidden border-t border-[#E2E8E2] bg-[#F6F8F6] px-4 py-3 sm:px-6">
          <p className="font-heading text-lg sm:text-xl font-extrabold tracking-tight text-[#111827] leading-snug break-words">
            {greetingText}
          </p>
          <p className="mt-0.5 text-xs sm:text-sm font-medium text-[#4B5563]">{todayLabel}</p>
        </div>
      )}
    </header>
  );
}
