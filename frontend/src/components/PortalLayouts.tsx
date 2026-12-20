import { useEffect, useState } from 'react';
import { MapPin, Package, ScanSearch, Sprout, X } from 'lucide-react';
import { Outlet, useNavigate } from 'react-router-dom';
import { useAppData } from '../context/AppDataContext';
import { useLanguage } from '../context/LanguageContext';
import { UserRole } from '../data/types';
import { MobileBottomNav } from './MobileBottomNav';
import { Modal } from './Modal';
import { isOnboardingCompleted, OnboardingGuideModal } from './OnboardingGuideModal';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';

function QuickActionModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const actions = [
    {
      label: t.quickAction.addLand,
      desc: t.quickAction.addLandDesc,
      to: '/farmer/lands?action=add',
      icon: MapPin,
    },
    {
      label: t.quickAction.registerCrop,
      desc: t.quickAction.registerCropDesc,
      to: '/farmer/crops?action=add',
      icon: Sprout,
    },
    {
      label: t.quickAction.createHarvest,
      desc: t.quickAction.createHarvestDesc,
      to: '/farmer/harvests?action=add',
      icon: Package,
    },
    {
      label: t.quickAction.scanPlant,
      desc: t.quickAction.scanPlantDesc,
      to: '/farmer/disease-detect',
      icon: ScanSearch,
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.quickAction.title}
      subtitle={t.quickAction.subtitle}
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {actions.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                onClose();
                navigate(item.to);
              }}
              className="flex items-start gap-3 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 text-left hover:border-[#166534] hover:bg-[#DCFCE7]/40 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              <span className="rounded-lg bg-[#DCFCE7] p-2 text-[#166534] shrink-0">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-[#111827]">{item.label}</p>
                <p className="text-xs text-[#4B5563] mt-0.5">{item.desc}</p>
              </div>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

function SharedPortalShell({ variant }: { variant: UserRole }) {
  const { loading, error, clearError } = useAppData();
  const [quickOpen, setQuickOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(() => !isOnboardingCompleted());

  useEffect(() => {
    const onOpenTour = () => setTourOpen(true);
    window.addEventListener('croptrace:open-tour', onOpenTour);
    return () => window.removeEventListener('croptrace:open-tour', onOpenTour);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  return (
    <div className="relative min-h-screen bg-[#F6F8F6] overflow-x-hidden">
      <div className="relative z-10 flex min-h-screen md:h-screen md:overflow-hidden bg-[#F6F8F6]">
        {/* Flush Left-Edge Desktop Sidebar */}
        <div className="hidden lg:block shrink-0">
          <Sidebar variant={variant} />
        </div>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col bg-[#F6F8F6] md:h-screen md:overflow-y-auto">
          <TopBar
            variant={variant}
            onOpenQuickRegister={variant === 'farmer' ? () => setQuickOpen(true) : undefined}
            onOpenMobileDrawer={() => setDrawerOpen(true)}
          />

          <main className="mx-auto w-full max-w-[1280px] flex-1 bg-transparent p-4 pb-24 sm:p-6 lg:pb-8">
            {error && (
              <div
                role="alert"
                className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#DC2626]/30 bg-[#FEE2E2] px-4 py-2.5 text-xs font-semibold text-[#DC2626]"
              >
                <span>{error}</span>
                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={clearError}
                  className="rounded-lg p-1 hover:bg-black/5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {loading && (
              <div className="mb-4 h-1 w-full overflow-hidden rounded-full bg-[#DCFCE7]">
                <div className="h-full w-1/3 animate-pulse rounded-full bg-[#166534]" />
              </div>
            )}
            <Outlet />
          </main>
        </div>
      </div>

      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-black/45 backdrop-blur-sm flex p-3"
          onClick={() => setDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation drawer"
        >
          <div className="relative h-full w-64 max-w-[85vw]" onClick={(e) => e.stopPropagation()}>
            <Sidebar variant={variant} mobileDrawer onNavigate={() => setDrawerOpen(false)} />
          </div>
        </div>
      )}

      <MobileBottomNav
        variant={variant}
        onOpenQuickAction={variant === 'farmer' ? () => setQuickOpen(true) : undefined}
      />
      {variant === 'farmer' && (
        <QuickActionModal open={quickOpen} onClose={() => setQuickOpen(false)} />
      )}
      <OnboardingGuideModal open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}

export function FarmerLayout() {
  return <SharedPortalShell variant="farmer" />;
}

export function BuyerLayout() {
  return <SharedPortalShell variant="buyer" />;
}

export function TransporterLayout() {
  return <SharedPortalShell variant="transporter" />;
}

export function AdminLayout() {
  return <SharedPortalShell variant="admin" />;
}
