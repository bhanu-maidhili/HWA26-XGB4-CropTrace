import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  MapPin,
  PackageCheck,
  ScanSearch,
  Sprout,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { MarketPriceWidget } from '../../components/MarketPriceWidget';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { ActivityLog, LanguagePreference, PurchaseRequest } from '../../data/types';
import { TranslationDict } from '../../data/translations';
import { computeLineTotal, formatDateShort, formatINR, formatNumberIN } from '../../utils/format';
import { CounterOfferModal } from './CounterOfferModal';

function formatActivityTimestamp(ts: string, lang: LanguagePreference, labels: TranslationDict['dashboard']['activityLabels']): string {
  if (!ts) return '—';
  if (ts === 'Just now') return labels.justNow;
  if (ts.startsWith('Today,')) return ts.replace('Today,', `${labels.todayAt},`);
  return formatDateShort(ts, lang);
}

function localizeActivity(
  act: ActivityLog,
  lang: LanguagePreference,
  t: TranslationDict,
  helpers: { tCrop: (s: string) => string; tDisease: (s: string) => string; tPlot: (s: string) => string; tStatus: (s: string) => string }
): { title: string; subtitle: string; timestamp: string } {
  const L = t.dashboard.activityLabels;
  const timestamp = formatActivityTimestamp(act.timestamp, lang, L);
  if (lang === 'en') return { title: act.title, subtitle: act.subtitle, timestamp };

  let title = act.title;
  let subtitle = act.subtitle;

  const replaceTerms = (text: string) => {
    let out = text;
    for (const [k, v] of Object.entries(t.crops)) out = out.split(k).join(v);
    for (const [k, v] of Object.entries(t.diseases)) out = out.split(k).join(v);
    for (const [k, v] of Object.entries(t.plots)) out = out.split(k).join(v);
    for (const [k, v] of Object.entries(t.statuses)) out = out.split(k).join(v);
    for (const [k, v] of Object.entries(t.buyers)) out = out.split(k).join(v);
    return out
      .replace(/\bkg\b/g, t.units.kg)
      .replace(/\bAcres\b/g, t.units.acres)
      .replace(/\blogged\b/g, L.logged)
      .replace(/\bcreated\b/g, L.created);
  };

  if (act.title.startsWith('Purchase request received from ')) {
    const buyer = act.title.slice('Purchase request received from '.length);
    title = `${L.purchaseRequestFrom} ${t.buyers[buyer as keyof typeof t.buyers] ?? buyer}`;
  } else if (act.title.startsWith('Plant scan saved for ')) {
    const plot = act.title.slice('Plant scan saved for '.length);
    title = `${L.plantScanFor} ${helpers.tPlot(plot)}`;
  } else if (/^Harvest QR (\S+) generated & printed$/.test(act.title)) {
    const code = act.title.match(/^Harvest QR (\S+)/)?.[1] ?? '';
    title = `${L.harvestQrGenerated} ${code} ${L.generatedPrinted}`;
  } else if (/^Harvest batch (\S+) (logged|created)$/.test(act.title)) {
    const m = act.title.match(/^Harvest batch (\S+) (logged|created)$/);
    title = `${L.harvestBatch} ${m?.[1] ?? ''} ${m?.[2] === 'created' ? L.created : L.logged}`;
  } else if (act.title.startsWith('Land plot registered: ')) {
    title = `${L.landRegistered} ${helpers.tPlot(act.title.slice('Land plot registered: '.length))}`;
  } else if (act.title.startsWith('Crop registered: ')) {
    title = `${L.cropRegistered} ${helpers.tCrop(act.title.slice('Crop registered: '.length))}`;
  } else if (act.title.includes('QR') && act.title.endsWith('exported')) {
    title = `${act.title.replace(/\s*QR.*$/, '')} ${L.qrExported}`;
  } else if (act.title.includes(' offer from ')) {
    const [status, buyer] = act.title.split(' offer from ');
    title = `${helpers.tStatus(status)} ${L.offerFrom} ${buyer}`;
  } else {
    title = replaceTerms(act.title);
  }

  subtitle = replaceTerms(subtitle)
    .replace(/\bconfidence\b/g, L.confidenceSuffix)
    .replace(/Alert logged/g, L.alertLogged)
    .replace(/\bverified\b/g, L.verifiedSuffix)
    .replace(/\bfrom\b/g, L.fromPrefix)
    .replace('Downloaded or prepared for farm-gate tagging', L.exportedSub);

  return { title, subtitle, timestamp };
}

export function FarmerDashboard() {
  const {
    data,
    activeDiseaseAlertsCount,
    acceptPurchaseRequest,
    rejectPurchaseRequest,
    counterPurchaseRequest,
  } = useAppData();
  const { lang, t, tCrop, tDisease, tPlot, tStatus, tBuyer } = useLanguage();
  const navigate = useNavigate();
  const [counterTarget, setCounterTarget] = useState<PurchaseRequest | null>(null);

  const totalAcres = data.lands.reduce((sum, l) => sum + l.areaAcres, 0);
  const activeCropsCount =
    data.crops.filter((c) => c.status !== 'Harvested').length || data.crops.length;
  const harvestedCount = data.batches.length;

  const pendingRequests = data.requests.filter(
    (r) => r.status === 'Pending' || r.status === 'Countered'
  );
  const activeAlert = data.diseaseReports.find((d) => !d.resolved && d.severity !== 'Healthy');
  const localizedAlertAction = activeAlert
    ? lang === 'en'
      ? activeAlert.recommendedAction
      : t.pages.disease.remedyByDisease[activeAlert.diseaseName as keyof typeof t.pages.disease.remedyByDisease]?.action ||
        t.pages.disease.remedyBySeverity[activeAlert.severity]?.[0] ||
        ''
    : '';
  const dashboardSpeech = [
    t.voiceScripts.farmerDashboard,
    `${t.dashboard.totalLand}: ${totalAcres.toFixed(1)} ${t.dashboard.acresUnit}.`,
    `${t.dashboard.activeCrops}: ${activeCropsCount} ${t.dashboard.varietiesUnit}.`,
    `${t.dashboard.harvestedBatches}: ${harvestedCount}.`,
    `${t.dashboard.diseaseReports}: ${activeDiseaseAlertsCount}.`,
    activeAlert
      ? `${tCrop(activeAlert.cropName)}: ${tDisease(activeAlert.diseaseName)}. ${localizedAlertAction}`
      : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-5">
      {/* Compact Overview Subtitle + Action Strip (merged cleanly with TopBar greeting) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <p className="text-sm font-medium text-[#4B5563]">
          {t.dashboard.farmOverviewSub}
        </p>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PageVoiceButton text={dashboardSpeech} />
          <Link
            to="/farmer/qr"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-white/95 hover:bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
          >
            {t.dashboard.printBatchQr}
          </Link>
          <Link
            to="/farmer/procurement"
            className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
          >
            {t.dashboard.procurementBtn} ({pendingRequests.length})
          </Link>
        </div>
      </div>

      {/* Overview Statistics (2x2 on mobile, 4 cols on lg+) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
        <StatCard
          label={t.dashboard.totalLand}
          value={`${totalAcres.toFixed(1)} ${t.dashboard.acresUnit}`}
          sublabel={`${data.lands.length} ${t.dashboard.surveyPlotsSub}`}
          icon={<MapPin className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="green"
          onClick={() => navigate('/farmer/lands')}
        />
        <StatCard
          label={t.dashboard.activeCrops}
          value={`${activeCropsCount} ${t.dashboard.varietiesUnit}`}
          sublabel={t.dashboard.activeCropsSub}
          icon={<Sprout className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="green"
          onClick={() => navigate('/farmer/crops')}
        />
        <StatCard
          label={t.dashboard.harvestedBatches}
          value={`${harvestedCount} ${t.dashboard.completedUnit}`}
          sublabel={t.dashboard.harvestedSub}
          icon={<PackageCheck className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="blue"
          onClick={() => navigate('/farmer/harvests')}
        />
        <StatCard
          label={t.dashboard.diseaseReports}
          value={`${activeDiseaseAlertsCount} ${activeDiseaseAlertsCount === 1 ? t.dashboard.alertSingular : t.dashboard.alertPlural}`}
          sublabel={t.dashboard.diseaseSub}
          icon={<AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />}
          tone="amber"
          onClick={() => navigate('/farmer/disease-history')}
        />
      </div>

      {/* Live Market Reference Prices Card */}
      <MarketPriceWidget />

      {/* Middle Row: AI Disease Detection + Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <section className="lg:col-span-2 rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm card-hover-lift flex flex-col justify-between">
          <div>
            <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534]">
              <ScanSearch className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="mt-4 font-heading text-lg font-bold tracking-tight text-[#111827]">
              {t.dashboard.aiDiseaseTitle}
            </h2>
            <p className="mt-1.5 text-sm text-[#4B5563] leading-relaxed">
              {t.dashboard.aiDiseaseDesc}
            </p>
            <div className="mt-4 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#111827]">
              <strong className="text-[#92400E]">{t.dashboard.activeAlertPrefix}</strong>{' '}
              {t.dashboard.activeAlertBody}
            </div>
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <Link
              to="/farmer/disease-detect"
              className="flex-1 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-4 py-2.5 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
            >
              <ScanSearch className="h-4 w-4" aria-hidden="true" />
              {t.dashboard.scanPlantImage}
            </Link>
            <Link
              to="/farmer/disease-history"
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2.5 text-xs font-semibold text-[#111827] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              {t.dashboard.history}
            </Link>
          </div>
        </section>

        <section className="lg:col-span-3 rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm card-hover-lift">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
            <h2 className="font-heading text-lg font-bold tracking-tight text-[#111827]">
              {t.dashboard.recentActivities}
            </h2>
            <span className="text-xs font-medium text-[#4B5563]">{t.dashboard.latestLogs}</span>
          </div>

          <ul className="mt-4 space-y-3.5">
            {data.activities.slice(0, 5).map((act) => {
              const localized = localizeActivity(act, lang, t, { tCrop, tDisease, tPlot, tStatus });
              return (
                <li key={act.id} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F1] text-[#166534]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#111827] truncate">{localized.title}</p>
                      <span className="text-[11px] font-medium text-[#4B5563] shrink-0">
                        {localized.timestamp}
                      </span>
                    </div>
                    <p className="text-xs text-[#4B5563] mt-0.5">{localized.subtitle}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      {/* Pending Purchase Requests (Procurement) Card */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm card-hover-lift">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#E2E8E2]">
          <div>
            <h2 className="font-heading text-lg font-bold tracking-tight text-[#111827]">
              {t.dashboard.pendingProcurementTitle}
            </h2>
            <p className="text-xs text-[#4B5563]">
              {t.dashboard.pendingProcurementSub}
            </p>
          </div>
          <Link
            to="/farmer/procurement"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded"
          >
            {t.dashboard.openFullProcurement}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<PackageCheck className="h-6 w-6" />}
              title={t.dashboard.allRequestsProcessed}
              description={t.dashboard.allRequestsProcessedDesc}
              actionLabel={t.dashboard.viewOrdersSales}
              onAction={() => navigate('/farmer/orders')}
            />
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            {pendingRequests.map((req) => {
              const total = computeLineTotal(req.quantityKg, req.offerPricePerKg);
              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all duration-200 hover:shadow-sm"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-base font-bold text-[#111827]">
                        {tBuyer(req.buyerName)}
                      </span>
                      <StatusBadge status={req.status} />
                      <span className="rounded-md bg-white border border-[#E2E8E2] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#4B5563]">
                        {t.dashboard.batchPrefix} {req.batchId}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#166534]">{tCrop(req.cropName)}</p>
                    <p className="text-sm text-[#111827] font-medium tabular-nums">
                      {formatNumberIN(req.quantityKg)} {t.units.kg} × {formatINR(req.offerPricePerKg)}/{t.units.kg} •{' '}
                      <strong className="text-[#111827]">{t.dashboard.totalLabel}: {formatINR(total)}</strong>{' '}
                      <span className="ml-1 inline-flex items-center rounded-md bg-[#DBEAFE] px-2 py-0.5 text-xs font-semibold text-[#1D4ED8]">
                        {t.dashboard.mandiRef}: {formatINR(req.mandiRefPerKg)}/{t.units.kg}
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-1 min-[420px]:flex min-[420px]:flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => acceptPurchaseRequest(req.id)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-4 py-2 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.dashboard.accept}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCounterTarget(req)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] active:scale-[0.98] px-4 py-2 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] focus-visible:ring-offset-2"
                    >
                      {t.dashboard.counterOffer}
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectPurchaseRequest(req.id)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.98] px-4 py-2 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.dashboard.reject}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <CounterOfferModal
        request={counterTarget}
        onClose={() => setCounterTarget(null)}
        onSubmit={counterPurchaseRequest}
      />
    </div>
  );
}
