import {
  ClipboardList,
  FileCheck2,
  History,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  QrCode,
  ReceiptText,
  ScanLine,
  ScanSearch,
  ScrollText,
  Settings,
  ShieldCheck,
  Sprout,
  Store,
  Tag,
  TrendingUp,
  Truck,
  User,
  X,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getRoleDashboardPath, UserRole } from '../data/types';
import { LanguageSelector } from './LanguageSelector';
import { Logo } from './Logo';

export const FARMER_NAV_ITEMS = [
  { to: '/farmer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/farmer/lands', label: 'Land Management', icon: MapPin },
  { to: '/farmer/crops', label: 'Crop Management', icon: Sprout },
  { to: '/farmer/disease-detect', label: 'AI Disease & History', icon: ScanSearch },
  { to: '/farmer/harvests', label: 'Harvest Batches', icon: Package },
  { to: '/farmer/qr', label: 'QR Management', icon: QrCode },
  { to: '/farmer/listings', label: 'Product Listings', icon: Tag },
  { to: '/farmer/market-tracker', label: 'Live Market Tracker', icon: TrendingUp },
  { to: '/farmer/procurement', label: 'Procurement', icon: ClipboardList, badgeKey: 'procurement' as const },
  { to: '/farmer/orders', label: 'Orders & Sales', icon: FileCheck2 },
  { to: '/farmer/income', label: 'Fair Income', icon: IndianRupee },
  { to: '/farmer/profile', label: 'My Profile', icon: User },
  { to: '/farmer/settings', label: 'Settings & Alerts', icon: Settings },
];

export const BUYER_NAV_ITEMS = [
  { to: '/buyer/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/buyer/marketplace', label: 'Marketplace', icon: Store },
  { to: '/buyer/verify', label: 'Buyer Verification', icon: ScanLine },
  { to: '/buyer/disease-detect', label: 'AI Disease Detect', icon: ScanSearch },
  { to: '/buyer/requests', label: 'My Requests', icon: ClipboardList, badgeKey: 'buyerRequests' as const },
  { to: '/buyer/orders', label: 'Orders & Billing', icon: ReceiptText },
  { to: '/buyer/profile', label: 'My Profile', icon: User },
  { to: '/buyer/settings', label: 'Settings & Alerts', icon: Settings },
];

export const TRANSPORTER_NAV_ITEMS = [
  { to: '/transporter/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transporter/pickups', label: 'Pickup Queue', icon: Package, badgeKey: 'transporterPickups' as const },
  { to: '/transporter/handover', label: 'Log Handover', icon: Truck },
  { to: '/transporter/history', label: 'My Handovers', icon: History },
];

export const ADMIN_NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/audit-logs', label: 'Audit Log', icon: ScrollText },
  { to: '/admin/integrity', label: 'Integrity Check', icon: ShieldCheck },
];

interface SidebarProps {
  variant?: UserRole;
  onNavigate?: () => void;
  mobileDrawer?: boolean;
}

export function Sidebar({ variant = 'farmer', onNavigate, mobileDrawer = false }: SidebarProps) {
  const { data, pendingRequestsCount, activeDiseaseAlertsCount } = useAppData();
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const buyerActiveRequests = data.requests.filter(
    (r) =>
      (r.buyerId === user?.id || r.buyerName === user?.name) &&
      (r.status === 'Pending' || r.status === 'Countered')
  ).length;
  const transporterReadyPickups = data.orders.filter(
    (o) => o.status !== 'Delivered'
  ).length;

  const farmerLabels: Record<string, string> = {
    '/farmer/dashboard': t.sidebar.farmer.dashboard,
    '/farmer/lands': t.sidebar.farmer.lands,
    '/farmer/crops': t.sidebar.farmer.crops,
    '/farmer/disease-detect': t.sidebar.farmer.diseaseDetect,
    '/farmer/harvests': t.sidebar.farmer.harvests,
    '/farmer/qr': t.sidebar.farmer.qr,
    '/farmer/listings': t.sidebar.farmer.listings,
    '/farmer/market-tracker': t.sidebar.farmer.marketTracker,
    '/farmer/procurement': t.sidebar.farmer.procurement,
    '/farmer/orders': t.sidebar.farmer.orders,
    '/farmer/income': t.sidebar.farmer.income,
    '/farmer/profile': t.sidebar.farmer.profile,
    '/farmer/settings': t.sidebar.farmer.settings,
  };
  const buyerLabels: Record<string, string> = {
    '/buyer/dashboard': t.sidebar.buyer.dashboard,
    '/buyer/marketplace': t.sidebar.buyer.marketplace,
    '/buyer/verify': t.sidebar.buyer.verify,
    '/buyer/disease-detect': t.sidebar.buyer.diseaseDetect,
    '/buyer/requests': t.sidebar.buyer.requests,
    '/buyer/orders': t.sidebar.buyer.orders,
    '/buyer/profile': t.sidebar.buyer.profile,
    '/buyer/settings': t.sidebar.buyer.settings,
  };
  const transporterLabels: Record<string, string> = {
    '/transporter/dashboard': t.sidebar.transporter.dashboard,
    '/transporter/pickups': t.sidebar.transporter.pickups,
    '/transporter/handover': t.sidebar.transporter.handover,
    '/transporter/history': t.sidebar.transporter.history,
  };
  const adminLabels: Record<string, string> = {
    '/admin/dashboard': t.sidebar.admin.dashboard,
    '/admin/audit-logs': t.sidebar.admin.auditLogs,
    '/admin/integrity': t.sidebar.admin.integrity,
  };
  const labelMap =
    variant === 'buyer'
      ? buyerLabels
      : variant === 'transporter'
      ? transporterLabels
      : variant === 'admin'
      ? adminLabels
      : farmerLabels;

  const items =
    variant === 'buyer'
      ? BUYER_NAV_ITEMS
      : variant === 'transporter'
      ? TRANSPORTER_NAV_ITEMS
      : variant === 'admin'
      ? ADMIN_NAV_ITEMS
      : FARMER_NAV_ITEMS;
  const homePath = getRoleDashboardPath(variant);

  const handleSignOut = async () => {
    onNavigate?.();
    await logout();
    navigate('/');
  };

  return (
    <aside
      aria-label={`${variant} sidebar navigation`}
      className={`flex flex-col justify-between bg-[#0F3D22]/[0.95] backdrop-blur-md text-white shrink-0 border-r border-white/10 ${
        mobileDrawer ? 'h-full w-full rounded-2xl' : 'w-64 h-screen sticky top-0'
      }`}
    >
      <div className="flex flex-col min-h-0 flex-1">
        {/* Top brand bar inside flush sidebar */}
        <div className="flex items-center justify-between gap-2 px-4 py-4 border-b border-white/10">
          <div onClick={onNavigate}>
            <Logo to={homePath} light />
          </div>
          {mobileDrawer && onNavigate && (
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={onNavigate}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCFCE7]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto overscroll-contain px-3 py-3">
          {items.map((item) => {
            const Icon = item.icon;
            let badge = 0;
            if ('badgeKey' in item) {
              if (item.badgeKey === 'procurement') badge = pendingRequestsCount;
              if (item.badgeKey === 'buyerRequests') badge = buyerActiveRequests;
              if (item.badgeKey === 'transporterPickups') badge = transporterReadyPickups;
            } else if (item.to === '/farmer/disease-detect') {
              badge = activeDiseaseAlertsCount;
            }

            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCFCE7] ${
                    isActive
                      ? 'bg-[#DCFCE7] text-[#166534] font-semibold shadow-sm'
                      : 'text-[#E5F5EA] font-medium hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? 'text-[#166534]' : 'text-[#DCFCE7]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate">{labelMap[item.to] || item.label}</span>
                    </span>
                    {badge > 0 && (
                      <span className="ml-2 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#D97706] px-1.5 text-[11px] font-bold text-white tabular-nums">
                        {badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-white/10 p-3 space-y-2.5">
        {mobileDrawer && (
          <div className="flex justify-center">
            <LanguageSelector compact />
          </div>
        )}
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full min-h-[44px] items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#E5F5EA] hover:bg-white/10 hover:text-white active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DCFCE7]"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>{t.sidebar.signOut}</span>
        </button>
      </div>
    </aside>
  );
}
