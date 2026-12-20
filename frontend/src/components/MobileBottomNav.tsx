import { ClipboardList, History, Home, MapPin, Package, Plus, ReceiptText, ScrollText, ShieldCheck, Store, Truck, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { UserRole } from '../data/types';

interface MobileBottomNavProps {
  variant?: UserRole;
  onOpenQuickAction?: () => void;
}

export function MobileBottomNav({ variant = 'farmer', onOpenQuickAction }: MobileBottomNavProps) {
  const { data, pendingRequestsCount } = useAppData();
  const { user } = useAuth();
  const { t } = useLanguage();

  if (variant === 'transporter' || variant === 'admin') {
    const transporterReadyPickups = data.orders.filter(
      (o) => o.status === 'Confirmed' || o.status === 'Packed'
    ).length;
    const tabs =
      variant === 'transporter'
        ? [
            { to: '/transporter/dashboard', label: t.sidebar.transporter.dashboard, icon: Home, badge: 0 },
            { to: '/transporter/pickups', label: t.sidebar.transporter.pickups, icon: Package, badge: transporterReadyPickups },
            { to: '/transporter/handover', label: t.sidebar.transporter.handover, icon: Truck, badge: 0 },
            { to: '/transporter/history', label: t.sidebar.transporter.history, icon: History, badge: 0 },
          ]
        : [
            { to: '/admin/dashboard', label: t.sidebar.admin.dashboard, icon: Home, badge: 0 },
            { to: '/admin/audit-logs', label: t.sidebar.admin.auditLogs, icon: ScrollText, badge: 0 },
            { to: '/admin/integrity', label: t.sidebar.admin.integrity, icon: ShieldCheck, badge: 0 },
          ];

    return (
      <nav
        aria-label={`${variant} mobile navigation`}
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-[#E2E8E2] bg-white shadow-[0_-4px_20px_rgba(17,24,39,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className={`grid ${variant === 'transporter' ? 'grid-cols-4' : 'grid-cols-3'} items-center h-16 px-2`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                    isActive ? 'text-[#166534]' : 'text-[#4B5563]'
                  }`
                }
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D97706] px-1 text-[10px] font-bold text-white">
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className="truncate max-w-full px-1">{tab.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    );
  }

  if (variant === 'buyer') {
    const buyerActiveRequests = data.requests.filter(
      (r) =>
        (r.buyerId === user?.id || r.buyerName === user?.name) &&
        (r.status === 'Pending' || r.status === 'Countered')
    ).length;

    const tabs = [
      { to: '/buyer/dashboard', label: t.mobileNav.home, icon: Home },
      { to: '/buyer/marketplace', label: t.mobileNav.market, icon: Store },
      { to: '/buyer/requests', label: t.mobileNav.requests, icon: ClipboardList, badge: buyerActiveRequests },
      { to: '/buyer/orders', label: t.mobileNav.orders, icon: ReceiptText },
      { to: '/buyer/profile', label: t.mobileNav.profile, icon: User },
    ];

    return (
      <nav
        aria-label="Buyer mobile navigation"
        className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-[#E2E8E2] bg-white shadow-[0_-4px_20px_rgba(17,24,39,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 items-center h-16 px-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
                    isActive ? 'text-[#166534]' : 'text-[#4B5563]'
                  }`
                }
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.badge && tab.badge > 0 ? (
                    <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D97706] px-1 text-[10px] font-bold text-white">
                      {tab.badge}
                    </span>
                  ) : null}
                </div>
                <span>{tab.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    );
  }

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-30 lg:hidden border-t border-[#E2E8E2] bg-white shadow-[0_-4px_20px_rgba(17,24,39,0.06)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="relative grid grid-cols-5 items-center h-16 px-2">
        <NavLink
          to="/farmer/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              isActive ? 'text-[#166534]' : 'text-[#4B5563]'
            }`
          }
        >
          <Home className="h-5 w-5" />
          <span>{t.mobileNav.home}</span>
        </NavLink>

        <NavLink
          to="/farmer/lands"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              isActive ? 'text-[#166534]' : 'text-[#4B5563]'
            }`
          }
        >
          <MapPin className="h-5 w-5" />
          <span>{t.mobileNav.landCrops}</span>
        </NavLink>

        <div className="flex items-center justify-center">
          <button
            type="button"
            aria-label="Quick Register Action"
            onClick={onOpenQuickAction}
            className="-mt-6 flex h-14 w-14 items-center justify-center rounded-full bg-[#166534] text-white shadow-lg ring-4 ring-[#F8FAF8] hover:bg-[#14532D] active:scale-95 transition"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        <NavLink
          to="/farmer/procurement"
          className={({ isActive }) =>
            `relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              isActive ? 'text-[#166534]' : 'text-[#4B5563]'
            }`
          }
        >
          <div className="relative">
            <ClipboardList className="h-5 w-5" />
            {pendingRequestsCount > 0 && (
              <span className="absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D97706] px-1 text-[10px] font-bold text-white">
                {pendingRequestsCount}
              </span>
            )}
          </div>
          <span>{t.mobileNav.procurement}</span>
        </NavLink>

        <NavLink
          to="/farmer/profile"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${
              isActive ? 'text-[#166534]' : 'text-[#4B5563]'
            }`
          }
        >
          <User className="h-5 w-5" />
          <span>{t.mobileNav.profile}</span>
        </NavLink>
      </div>
    </nav>
  );
}
