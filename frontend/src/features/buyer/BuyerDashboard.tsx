import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ClipboardList,
  Clock,
  IndianRupee,
  MapPin,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Store,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { SOURCING_REGIONS } from '../../data/mockData';
import { formatINR, formatNumberIN } from '../../utils/format';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { translateDistrictText } from '../../utils/translateData';

export function BuyerDashboard() {
  const { data } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop } = useLanguage();
  const navigate = useNavigate();
  const [regionFilter, setRegionFilter] = useState<string>('All AP Regions');

  const myRequests = data.requests.filter(
    (r) => r.buyerId === user?.id || r.buyerName === user?.name
  );
  const activeRequests = myRequests.filter(
    (r) => r.status === 'Pending' || r.status === 'Countered'
  );
  const myOrders = data.orders.filter(
    (o) => o.buyerId === user?.id || o.buyerName === user?.name
  );
  const totalSpend = myOrders.reduce((sum, o) => sum + o.totalAmount, 0);

  const activeListings = useMemo(
    () =>
      data.listings.filter((l) => {
        if (l.status !== 'Active' || l.availableKg <= 0) return false;
        if (regionFilter === 'All AP Regions' || regionFilter === 'All Regions') return true;
        const itemRegion = (l.region || l.district.replace(/\s*District.*$/i, '')).trim();
        return itemRegion.toLowerCase().includes(regionFilter.toLowerCase());
      }),
    [data.listings, regionFilter]
  );

  return (
    <div className="space-y-6">
      {/* Header Banner (clean, no location/org eyebrow) */}
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-4 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-extrabold tracking-tight text-[#111827]">
            {t.buyerDashboard.overview} — {user?.name}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563]">
            {t.buyerDashboard.overviewSub}
          </p>
        </div>
        <div className="flex flex-row flex-wrap items-center gap-2.5 shrink-0">
          <PageVoiceButton text={t.voiceScripts.buyerDashboard} />
          <Link
            to="/buyer/requests"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2 text-xs font-semibold text-[#111827] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
          >
            {t.buyerDashboard.myRequests} ({activeRequests.length})
          </Link>
          <Link
            to="/buyer/marketplace"
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-4 py-2 text-xs font-semibold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
          >
            {t.buyerDashboard.browseMarketplace}
          </Link>
        </div>
      </div>

      {/* 4 Overview Stat Cards (2x2 on mobile, 4 cols on lg+) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        <StatCard
          label={t.buyerDashboard.activeRequests}
          value={`${activeRequests.length} ${t.buyerDashboard.openUnit}`}
          sublabel={t.buyerDashboard.activeRequestsSub}
          icon={<ClipboardList className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="amber"
          onClick={() => navigate('/buyer/requests')}
        />
        <StatCard
          label={t.buyerDashboard.confirmedOrders}
          value={`${myOrders.length} ${myOrders.length === 1 ? t.buyerDashboard.orderSingular : t.buyerDashboard.ordersUnit}`}
          sublabel={t.buyerDashboard.confirmedOrdersSub}
          icon={<ReceiptText className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="green"
          onClick={() => navigate('/buyer/orders')}
        />
        <StatCard
          label={t.buyerDashboard.totalSpend}
          value={formatINR(totalSpend)}
          sublabel={t.buyerDashboard.totalSpendSub}
          icon={<IndianRupee className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="blue"
          onClick={() => navigate('/buyer/orders')}
        />
        <StatCard
          label={t.buyerDashboard.verifiedLots}
          value={`${data.batches.length} ${t.buyerDashboard.lotsUnit}`}
          sublabel={`${activeListings.length} ${t.buyerDashboard.matchingRegion}`}
          icon={<ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="green"
          onClick={() => navigate('/buyer/marketplace')}
        />
      </div>

      {/* Marketplace Preview with Sourcing Region Selector + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm card-hover-lift">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8E2]">
            <div>
              <h2 className="font-heading text-lg font-bold tracking-tight text-[#111827]">
                {t.buyerDashboard.verifiedHarvestLots}
              </h2>
              <p className="text-xs text-[#4B5563]">{t.buyerDashboard.filterByRegion}</p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="relative flex-1 sm:flex-initial min-w-[160px]">
                <MapPin className="pointer-events-none absolute left-2.5 top-3 h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                <select
                  aria-label="Sourcing Region"
                  value={regionFilter}
                  onChange={(e) => setRegionFilter(e.target.value)}
                  className="w-full sm:w-auto min-h-[38px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] pl-8 pr-3 py-1.5 text-xs font-semibold text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                >
                  {SOURCING_REGIONS.map((region) => (
                    <option key={region} value={region}>
                      {region === 'All AP Regions' ? t.buyerDashboard.allRegions : translateDistrictText(region, lang)}
                    </option>
                  ))}
                </select>
              </div>
              <Link
                to={`/buyer/marketplace${regionFilter !== 'All AP Regions' ? `?region=${encodeURIComponent(regionFilter)}` : ''}`}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline shrink-0"
              >
                {t.buyerDashboard.viewAll}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {activeListings.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<Store className="h-6 w-6" />}
                title={`${t.buyerDashboard.noLotsTitle} ${regionFilter}`}
                description={t.buyerDashboard.noLotsDesc}
                actionLabel={t.buyerDashboard.showAllRegions}
                onAction={() => setRegionFilter('All AP Regions')}
              />
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {activeListings.slice(0, 2).map((item) => (
                <article
                  key={item.id}
                  className="rounded-2xl border border-[#E2E8E2] bg-white p-4 shadow-sm flex flex-col justify-between gap-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className="flex-1 flex flex-col">
                    <img
                      src={resolvePhotoSrc(item.imageUrl)}
                      onError={onPhotoError}
                      alt={item.cropName}
                      loading="lazy"
                      className="w-full h-40 object-cover rounded-xl border border-[#E2E8E2] bg-[#EEF2EE]"
                    />
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-[#166534] bg-[#DCFCE7] px-2 py-0.5 rounded-md">
                        {item.batchId}
                      </span>
                      <StatusBadge status={item.grade} />
                    </div>
                    <h3 className="mt-2 font-heading text-base font-bold text-[#111827]">
                      {tCrop(item.cropName)}
                    </h3>
                    <p className="text-xs text-[#4B5563]">
                      {item.farmerName} • {translateDistrictText(item.village, lang)}, {translateDistrictText(item.region || item.district, lang)}
                    </p>
                    <div className="mt-auto pt-3 flex items-baseline justify-between text-xs tabular-nums">
                      <span className="font-heading text-base font-extrabold text-[#166534]">
                        {formatINR(item.pricePerKg)}/{t.units.kg}
                      </span>
                      <span className="text-[#1D4ED8] font-semibold">
                        {t.dashboard.mandiRef}: {formatINR(item.mandiRefPerKg)}/{t.units.kg}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#4B5563] tabular-nums">
                      {formatNumberIN(item.availableKg)} {t.buyerDashboard.availableKg}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-[#E2E8E2]">
                    <Link
                      to={`/buyer/marketplace${regionFilter !== 'All AP Regions' ? `?region=${encodeURIComponent(regionFilter)}` : ''}`}
                      className="flex-1 min-h-[38px] inline-flex items-center justify-center rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] py-2 text-center text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                    >
                      {t.buyerDashboard.placeBid}
                    </Link>
                    <Link
                      to={`/trace/${item.batchId}`}
                      aria-label={`Inspect QR for ${item.batchId}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-2 text-xs font-semibold text-[#111827] transition-all duration-200"
                    >
                      <QrCode className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                      QR
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm card-hover-lift">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
            <h2 className="font-heading text-lg font-bold tracking-tight text-[#111827]">
              {t.buyerDashboard.recentActivity}
            </h2>
            <span className="text-xs text-[#4B5563]">{t.buyerDashboard.bidsAndOrders}</span>
          </div>

          <ul className="mt-4 space-y-3.5">
            {myRequests.slice(0, 3).map((req) => (
              <li key={req.id} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FEF3C7] text-[#92400E]">
                  <Clock className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-xs font-bold text-[#111827] truncate">{tCrop(req.cropName)}</p>
                    <StatusBadge
                      status={req.status === 'Countered' ? 'Countered by Farmer' : req.status}
                    />
                  </div>
                  <p className="text-xs text-[#4B5563] mt-0.5 tabular-nums">
                    {formatNumberIN(req.quantityKg)} {t.units.kg} × {formatINR(req.offerPricePerKg)}/{t.units.kg}
                  </p>
                </div>
              </li>
            ))}

            {myOrders.slice(0, 2).map((ord) => (
              <li key={ord.id} className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <p className="text-xs font-bold text-[#111827] truncate">
                      {t.pages.buyerOrders.orderPrefix} {ord.id} ({tCrop(ord.cropName)})
                    </p>
                    <StatusBadge status={ord.status} />
                  </div>
                  <p className="text-xs text-[#4B5563] mt-0.5 tabular-nums">
                    {formatINR(ord.totalAmount)} • {t.pages.buyerOrders.batch} {ord.batchId}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
