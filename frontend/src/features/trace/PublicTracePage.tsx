import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flag,
  IndianRupee,
  Loader2,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  Star,
  Truck,
  User,
  X,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { INITIAL_APP_DATA } from '../../data/mockData';
import { getRoleDashboardPath } from '../../data/types';
import { handoverService } from '../../services/handoverService';
import { PublicTraceResult, supabaseDataService } from '../../services/supabaseDataService';
import {
  BuyerIssueType,
  loadBatchRatings,
  saveBatchRating,
  saveBuyerIssueReport,
  summarizeBatchRatings,
} from '../../utils/buyerFeedback';
import { formatDateShort, formatINR, formatNumberIN, getBatchTraceUrl, kgToQuintals } from '../../utils/format';
import { BatchHandover, HashChainVerification, verifyHashChain } from '../../utils/hashChain';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import {
  translateDistrictText,
  translateIrrigation,
  translateKnownText,
  translateRoleOrStage,
  translateSoil,
} from '../../utils/translateData';
import { HandoverForm } from './HandoverForm';

const POST_HARVEST_STAGES = new Set(['aggregator', 'transporter', 'retailer']);

const ISSUE_TYPES: BuyerIssueType[] = [
  'Quality Mismatch',
  'Damaged / Spoiled Produce',
  'Wrong Weight',
  'Suspected Tampering',
  'Other',
];

function formatHandoverTimestamp(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PublicTracePage() {
  const { batchId = '' } = useParams<{ batchId: string }>();
  const { data } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop, tPlot, tStatus, tDisease, tVariety } = useLanguage();
  const navigate = useNavigate();

  const fallbackRoute = user
    ? user.role === 'buyer'
      ? '/buyer/orders'
      : getRoleDashboardPath(user.role)
    : '/';
  const handleBack = () => {
    if (!user) {
      navigate('/');
      return;
    }
    const historyIdx = (window.history.state as { idx?: number } | null)?.idx;
    if (typeof historyIdx === 'number' && historyIdx > 0) {
      navigate(-1);
    } else {
      navigate(fallbackRoute);
    }
  };

  const normalizedId = batchId.toUpperCase();
  const [remoteTrace, setRemoteTrace] = useState<PublicTraceResult | null>(null);
  const [traceLoading, setTraceLoading] = useState(false);
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [verification, setVerification] = useState<HashChainVerification | null>(null);

  // Consumer post-delivery rating & issue report state
  const [ratings, setRatings] = useState(loadBatchRatings);
  const [rateStars, setRateStars] = useState(5);
  const [rateNote, setRateNote] = useState('');
  const [ratingSavedMsg, setRatingSavedMsg] = useState('');
  const [ratingErr, setRatingErr] = useState('');
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueType, setIssueType] = useState<BuyerIssueType>('Quality Mismatch');
  const [issueDesc, setIssueDesc] = useState('');
  const [issueError, setIssueError] = useState('');
  const [issueToast, setIssueToast] = useState('');

  const loadTrace = useCallback(async (id: string, isCancelled?: () => boolean) => {
    if (!id) return;
    setTraceLoading(true);
    setVerification(null);
    try {
      const [traceRes, chain] = await Promise.all([
        supabaseDataService.fetchPublicTrace(id).catch(() => null),
        handoverService.fetchHandoversForBatch(id).catch(() => [] as BatchHandover[]),
      ]);
      if (isCancelled?.()) return;
      setRemoteTrace(traceRes);
      setHandovers(chain);
      if (chain.length > 0) {
        const check = await verifyHashChain(chain);
        if (!isCancelled?.()) setVerification(check);
      } else {
        setVerification({ isValid: true, brokenIndex: null, checkedCount: 0 });
      }
    } finally {
      if (!isCancelled?.()) setTraceLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadTrace(normalizedId, () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [normalizedId, loadTrace]);

  const localBatch =
    data.batches.find((b) => b.id.toUpperCase() === normalizedId) ??
    INITIAL_APP_DATA.batches.find((b) => b.id.toUpperCase() === normalizedId);
  const localLandFromId =
    data.lands.find((l) => l.id.toUpperCase() === normalizedId) ??
    INITIAL_APP_DATA.lands.find((l) => l.id.toUpperCase() === normalizedId);

  const batch = remoteTrace?.batch ?? localBatch;
  const landFromId = remoteTrace ? undefined : localLandFromId;
  const land =
    remoteTrace?.land ??
    (batch
      ? data.lands.find((l) => l.id === batch.landId) ??
        INITIAL_APP_DATA.lands.find((l) => l.id === batch.landId)
      : landFromId);
  const diseaseLogs = remoteTrace
    ? remoteTrace.diseaseReports
    : data.diseaseReports.filter(
        (d) => (!land || d.landId === land.id) && (!batch || d.cropId === batch.cropId)
      );
  const farmerDisplayName = remoteTrace?.farmerName || data.farmerProfile.name || INITIAL_APP_DATA.farmerProfile.name;
  const farmerDisplayDistrict =
    remoteTrace?.farmerDistrict || data.farmerProfile.district || INITIAL_APP_DATA.farmerProfile.district;

  const linkedOrder = batch
    ? data.orders.find((o) => o.batchId.toUpperCase() === batch.id.toUpperCase()) ??
      INITIAL_APP_DATA.orders.find((o) => o.batchId.toUpperCase() === batch.id.toUpperCase())
    : undefined;
  const listing = batch
    ? data.listings.find((l) => l.batchId.toUpperCase() === batch.id.toUpperCase()) ??
      INITIAL_APP_DATA.listings.find((l) => l.batchId.toUpperCase() === batch.id.toUpperCase())
    : undefined;

  const isFarmer = user?.role === 'farmer';
  const isTransporter = user?.role === 'transporter';
  const isBuyerOrPublic = !isFarmer && !isTransporter;

  const completedPostHarvestCount = Math.min(
    3,
    new Set(handovers.filter((h) => POST_HARVEST_STAGES.has(h.stage)).map((h) => h.stage)).size
  );
  const isDelivered =
    handovers.some((h) => h.stage === 'retailer') || linkedOrder?.status === 'Delivered';
  const isInTransit =
    !isDelivered && (completedPostHarvestCount > 0 || linkedOrder?.status === 'In Transit');

  const journeyStatusText = isDelivered
    ? t.pages.trace.statusDelivered
    : isInTransit
      ? `${t.pages.trace.statusInTransit} — ${completedPostHarvestCount} ${t.pages.trace.statusHandoversOf}`
      : t.pages.trace.statusAtFarm;
  const journeyStatusClass = isDelivered
    ? 'bg-[#DCFCE7] text-[#166534]'
    : isInTransit
      ? 'bg-[#FEF3C7] text-[#92400E]'
      : 'bg-[#F1F5F1] text-[#374151]';

  const stageLabel = (stage: string, seqNo: number) => {
    if (stage === 'harvest') return `1. ${t.fairIncome.stageFarmGate}`;
    if (stage === 'aggregator') return `2. ${t.fairIncome.stageAggregator}`;
    if (stage === 'transporter') return `3. ${t.fairIncome.stageTransporter}`;
    if (stage === 'retailer') return `4. ${t.fairIncome.stageRetailer}`;
    return `${seqNo}. ${stage}`;
  };

  const traceUrl = getBatchTraceUrl(normalizedId || 'CT-104');
  const heroPhoto = batch?.photos[0] || land?.photos[0] || '';
  const brokenStep =
    verification && !verification.isValid && verification.brokenIndex !== null
      ? handovers[verification.brokenIndex]
      : undefined;

  const harvestStepPrice =
    handovers.find((h) => h.stage === 'harvest')?.price_per_kg ?? handovers[0]?.price_per_kg;
  const farmerPricePerKg =
    (harvestStepPrice && harvestStepPrice > 0 ? harvestStepPrice : undefined) ??
    remoteTrace?.listingPricePerKg ??
    listing?.pricePerKg ??
    linkedOrder?.pricePerKg ??
    null;
  const latestStepPrice = handovers.length > 0 ? handovers[handovers.length - 1].price_per_kg : 0;
  const traceFairSharePct =
    farmerPricePerKg && latestStepPrice >= farmerPricePerKg && handovers.length > 1
      ? Math.min(100, Math.round((farmerPricePerKg / latestStepPrice) * 100))
      : null;

  const realFallbackTimeline = (batch?.timeline ?? []).filter(
    (ev) => isDelivered || !/delivered/i.test(ev.stage)
  );
  const traceStepCount = handovers.length > 0 ? handovers.length : realFallbackTimeline.length;
  const latestHandover = handovers[handovers.length - 1];

  const traceSpeech = [
    batch ? `${tCrop(batch.cropName)}, ${batch.id}.` : `${land ? tPlot(land.name) : normalizedId}.`,
    `${t.pages.trace.journeyStatusLabel}: ${journeyStatusText}.`,
    verification && !verification.isValid
      ? t.voiceScripts.verifyTampered
      : t.voiceScripts.verifyGenuine,
    traceStepCount > 0 ? `${traceStepCount} ${t.voiceScripts.verifySteps}` : '',
    traceFairSharePct !== null ? `${t.voiceScripts.verifyFairShare} ${traceFairSharePct}%.` : '',
    isBuyerOrPublic && isDelivered ? t.voiceScripts.verifyFeedbackPrompt : '',
  ]
    .filter(Boolean)
    .join(' ');

  const ratingSummary = batch ? summarizeBatchRatings(ratings, batch.id) : { avg: 0, count: 0, items: [] };

  const handleRateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batch) return;
    if (!Number.isInteger(rateStars) || rateStars < 1 || rateStars > 5) {
      setRatingErr(t.pages.trace.ratingStarsErr);
      return;
    }
    setRatingErr('');
    const next = saveBatchRating({
      batchId: batch.id,
      buyerName: user?.name || t.auth.buyer,
      stars: rateStars,
      comment: rateNote.trim() || `${rateStars}/5 — ${batch.cropName}`,
    });
    setRatings(next);
    setRateNote('');
    setRatingSavedMsg(`${t.pages.trace.ratingSavedPrefix} ${batch.id} (${rateStars}/5).`);
  };

  return (
    <div className="relative min-h-screen bg-[#F6F8F6]">
      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="border-b border-[#E2E8E2] bg-white">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
            <Logo to={fallbackRoute} />
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-semibold text-[#111827] transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {t.pages.trace.back}
            </button>
          </div>
        </header>

        {traceLoading && !batch && !landFromId ? (
          <main className="mx-auto max-w-lg px-4 py-16">
            <div className="rounded-2xl border border-[#E2E8E2] bg-white p-8 text-center shadow-sm flex flex-col items-center gap-3">
              <Loader2 className="h-7 w-7 animate-spin text-[#166534]" />
              <p className="text-sm font-semibold text-[#111827]">{t.pages.buyerOrders.syncingHandovers}</p>
            </div>
          </main>
        ) : !batch && !landFromId ? (
          <main className="mx-auto max-w-lg px-4 py-16">
            <div className="rounded-2xl border border-[#E2E8E2] bg-white p-8 text-center shadow-sm">
              <h1 className="font-heading text-2xl font-bold text-[#111827]">
                {t.pages.trace.notFoundTitle}
              </h1>
              <p className="mt-2 text-sm text-[#4B5563]">
                {t.pages.trace.notFoundDesc} <span className="font-mono font-semibold">{batchId}</span>.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  to="/trace/CT-104"
                  className="rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  {t.pages.trace.inspectSample}
                </Link>
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-white px-4 py-2.5 text-sm font-semibold text-[#111827]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t.pages.trace.back}
                </button>
              </div>
            </div>
          </main>
        ) : (
          <main className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 space-y-6">
            {/* SHA-256 Integrity Verification Banner */}
            {verification && verification.checkedCount > 0 && (
              verification.isValid ? (
                <section
                  aria-label="Hash chain verification status"
                  className="rounded-2xl border border-[#166534]/30 bg-[#DCFCE7] px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#166534] text-white">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#166534]">
                        {t.extra.genuineRecord} ({verification.checkedCount})
                      </p>
                      <p className="text-xs text-[#14532D]">
                        {t.pages.trace.journeyStatusLabel}: <strong>{journeyStatusText}</strong>
                      </p>
                    </div>
                  </div>
                  <PageVoiceButton text={traceSpeech} />
                </section>
              ) : (
                <section
                  role="alert"
                  aria-label="Hash chain tamper alert"
                  className="rounded-2xl border-2 border-[#DC2626]/40 bg-[#FEF2F2] px-5 py-4 shadow-sm space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
                        <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-extrabold text-[#991B1B]">
                          {t.extra.tamperWarning} (Step {(verification.brokenIndex ?? 0) + 1}:{' '}
                          {brokenStep?.stage || 'unknown'})
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-[#7F1D1D]">
                          <span>
                            Expected: <strong>{verification.expectedHash?.slice(0, 18) || '—'}...</strong>
                          </span>
                          <span>
                            Stored: <strong>{verification.actualHash?.slice(0, 18) || '—'}...</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                    <PageVoiceButton text={traceSpeech} />
                  </div>
                </section>
              )
            )}

            {/* TRANSPORTER VIEW: Concise Batch Summary + Log Handover Form */}
            {isTransporter ? (
              <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <section className="lg:col-span-2 rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4 self-start">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.pages.trace.transporterViewBadge}
                    </span>
                    <span className="font-mono rounded-full bg-[#F1F5F1] px-2.5 py-0.5 text-xs font-bold text-[#111827]">
                      {batch ? batch.id : land?.id}
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <img
                      src={resolvePhotoSrc(heroPhoto)}
                      onError={onPhotoError}
                      alt={batch ? batch.cropName : land?.name}
                      className="h-20 w-20 rounded-xl object-cover border border-[#E2E8E2] bg-[#EEF2EE] shrink-0"
                    />
                    <div className="min-w-0 space-y-1">
                      <h1 className="font-heading text-lg font-extrabold text-[#111827]">
                        {batch ? tCrop(batch.cropName) : land ? tPlot(land.name) : normalizedId}
                      </h1>
                      {batch && (
                        <>
                          <p className="text-xs text-[#4B5563]">
                            {batch.variety} • {formatNumberIN(batch.quantityKg)} {t.units.kg}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            <StatusBadge status={batch.grade} />
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${journeyStatusClass}`}>
                              {journeyStatusText}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {(!verification || verification.checkedCount === 0) && (
                    <PageVoiceButton text={traceSpeech} />
                  )}

                  <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 space-y-1 text-xs">
                    <p className="text-[11px] font-bold uppercase text-[#4B5563]">
                      {t.pages.trace.lastRecordedStage}
                    </p>
                    {latestHandover ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#166534]">
                            {stageLabel(latestHandover.stage, latestHandover.sequence_no)}
                          </span>
                          <span className="font-bold text-[#111827] tabular-nums">
                            {formatINR(latestHandover.price_per_kg)}/{t.units.kg}
                          </span>
                        </div>
                        <p className="text-[#111827] font-medium">
                          {latestHandover.handler_name} • {latestHandover.location}
                        </p>
                        <p className="text-[#4B5563]">
                          {formatHandoverTimestamp(latestHandover.recorded_at)}
                        </p>
                      </>
                    ) : (
                      <p className="text-[#4B5563]">{t.pages.trace.noHandoversYet}</p>
                    )}
                  </div>
                </section>

                <HandoverForm
                  batchId={normalizedId}
                  handovers={handovers}
                  onRecorded={(id) => loadTrace(id)}
                  className="lg:col-span-3"
                />
              </div>
            ) : (
              <>
                {/* FARMER & BUYER/PUBLIC PRODUCE PASSPORT CARD */}
                <section className="rounded-2xl border border-[#E2E8E2] bg-white p-6 shadow-sm space-y-6">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
                    <div className="flex flex-col sm:flex-row gap-5 flex-1">
                      <img
                        src={resolvePhotoSrc(heroPhoto)}
                        onError={onPhotoError}
                        alt={batch ? batch.cropName : land?.name}
                        className="w-full sm:w-44 h-40 object-cover rounded-xl border border-[#E2E8E2] bg-[#EEF2EE] shrink-0"
                      />

                      <div className="space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {isFarmer ? t.pages.trace.farmerViewBadge : t.pages.trace.verifiedPassport}
                          </span>
                          <span className="font-mono rounded-full bg-[#F1F5F1] px-3 py-1 text-xs font-bold text-[#111827]">
                            {batch ? batch.id : land?.id}
                          </span>
                          {batch && <StatusBadge status={tStatus(batch.grade)} />}
                          <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${journeyStatusClass}`}>
                            {journeyStatusText}
                          </span>
                        </div>

                        <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#111827]">
                          {batch ? tCrop(batch.cropName) : `${land ? tPlot(land.name) : ''} ${t.pages.trace.landPlotSuffix}`}
                        </h1>

                        <p className="text-sm text-[#4B5563]">
                          {batch
                            ? `${t.pages.crops.varietyLabel}: ${tVariety(batch.variety)} • ${formatNumberIN(batch.quantityKg)} ${t.units.kg} (${kgToQuintals(batch.quantityKg, t.units.qtl)})`
                            : `${t.pages.lands.surveyNo} ${land?.surveyNo} • ${land?.areaAcres} ${t.units.acres} • ${translateSoil(land?.soilType || '', lang)}`}
                        </p>

                        {isBuyerOrPublic && isDelivered && traceFairSharePct !== null && (
                          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#166534]/25 bg-[#DCFCE7]/60 px-3 py-1.5 text-xs font-bold text-[#166534]">
                            <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {t.pages.trace.farmerShareLabel}: {traceFairSharePct}%
                            </span>
                          </div>
                        )}

                        {(!verification || verification.checkedCount === 0) && (
                          <div className="pt-1">
                            <PageVoiceButton text={traceSpeech} />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="self-center md:self-start rounded-2xl border border-[#E2E8E2] bg-white p-3 text-center shrink-0">
                      <QRCodeCanvas value={traceUrl} size={120} level="M" fgColor="#111827" />
                      <p className="mt-1.5 font-mono text-[11px] font-bold text-[#166534]">
                        {batch ? batch.id : land?.id}
                      </p>
                    </div>
                  </div>

                  {/* Farmer & Farm Location */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8E2]">
                    <div className="flex items-start gap-2.5 rounded-xl bg-[#F8FAF8] p-3.5 border border-[#E2E8E2]">
                      <User className="h-4 w-4 text-[#166534] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563]">{t.pages.buyerVerification.farmerLabel}</p>
                        <p className="text-sm font-bold text-[#111827]">{farmerDisplayName}</p>
                        <p className="text-xs text-[#4B5563]">
                          {translateDistrictText(land?.village || remoteTrace?.farmerVillage || 'Anakapalli', lang)}, {translateDistrictText(farmerDisplayDistrict, lang)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 rounded-xl bg-[#F8FAF8] p-3.5 border border-[#E2E8E2]">
                      <MapPin className="h-4 w-4 text-[#166534] mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563]">{t.pages.trace.farmOrigin}</p>
                        <p className="text-sm font-bold text-[#111827]">
                          {land ? `${tPlot(land.name)} (${t.pages.lands.surveyNo} ${land.surveyNo})` : translateDistrictText('Anakapalli', lang)}
                        </p>
                        <p className="text-xs text-[#4B5563]">
                          {land ? `${land.areaAcres} ${t.units.acres} • ${translateIrrigation(land.irrigationType, lang)}` : translateDistrictText('Andhra Pradesh', lang)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {batch && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563] flex items-center gap-1">
                          {isFarmer ? (
                            <IndianRupee className="h-3.5 w-3.5 text-[#166534]" />
                          ) : (
                            <Sprout className="h-3.5 w-3.5 text-[#166534]" />
                          )}
                          {isFarmer ? t.pages.trace.farmerPriceLabel : t.pages.buyerVerification.sowingDate}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#111827] tabular-nums">
                          {isFarmer
                            ? farmerPricePerKg
                              ? `${formatINR(farmerPricePerKg)}/${t.units.kg}`
                              : '—'
                            : formatDateShort(batch.sowingDate, lang)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563] flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-[#166534]" />
                          {t.pages.buyerVerification.harvestDate}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#111827]">
                          {formatDateShort(batch.harvestDate, lang)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563] flex items-center gap-1">
                          <Package className="h-3.5 w-3.5 text-[#166534]" />
                          {t.pages.buyerVerification.quantityLabel}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#111827] tabular-nums">
                          {formatNumberIN(batch.quantityKg)} {t.units.kg}
                        </p>
                      </div>
                      <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563]">
                          {isFarmer ? t.pages.trace.farmerShareLabel : t.pages.trace.qualityGrade}
                        </p>
                        <p className="mt-1 text-sm font-bold text-[#166534] tabular-nums">
                          {isFarmer
                            ? traceFairSharePct !== null
                              ? `${traceFairSharePct}%`
                              : t.pages.trace.pendingRetail
                            : `${tStatus(batch.grade)}${batch.moisturePercent ? ` • ${batch.moisturePercent}%` : ''}`}
                        </p>
                      </div>
                    </div>
                  )}
                </section>

                {/* Handover & Traceability Timeline + Field Health Logs */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <section className="lg:col-span-2 rounded-2xl border border-[#E2E8E2] bg-white p-6 shadow-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-heading text-lg font-bold text-[#111827]">
                        {t.pages.trace.timelineTitle}
                      </h2>
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${journeyStatusClass}`}>
                        {journeyStatusText}
                      </span>
                    </div>

                    {handovers.length > 0 ? (
                      <ol className="mt-6 space-y-5 border-l-2 border-[#DCFCE7] pl-5 ml-2">
                        {handovers.map((ho, idx) => {
                          const isTamperedStep =
                            verification &&
                            !verification.isValid &&
                            verification.brokenIndex !== null &&
                            idx >= verification.brokenIndex;
                          const isExactBreak =
                            verification && !verification.isValid && verification.brokenIndex === idx;
                          return (
                            <li key={ho.id || `${ho.batch_id}-${ho.sequence_no}`} className="relative">
                              <span
                                className={`absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full text-white ${
                                  isExactBreak
                                    ? 'bg-[#DC2626]'
                                    : isTamperedStep
                                      ? 'bg-[#D97706]'
                                      : 'bg-[#166534]'
                                }`}
                              >
                                {isTamperedStep ? (
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                ) : (
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                )}
                              </span>

                              <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-sm font-bold text-[#111827]">
                                      {stageLabel(ho.stage, ho.sequence_no)}
                                    </h3>
                                    <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534] tabular-nums">
                                      {formatINR(ho.price_per_kg)}/{t.units.kg}
                                    </span>
                                  </div>
                                  <span className="text-xs font-medium text-[#4B5563]">
                                    {formatHandoverTimestamp(ho.recorded_at)}
                                  </span>
                                </div>

                                <p className="text-xs text-[#4B5563]">
                                  <span className="font-semibold text-[#166534]">{ho.handler_name}</span> (
                                  {translateRoleOrStage(ho.handler_role, lang)}) • {translateDistrictText(ho.location, lang)}
                                </p>

                                <img
                                  src={resolvePhotoSrc(ho.photo_url)}
                                  onError={onPhotoError}
                                  alt={`${ho.stage} handover proof`}
                                  loading="lazy"
                                  className="h-36 w-full sm:w-64 rounded-lg object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
                                />

                                {ho.notes && (
                                  <p className="text-xs text-[#111827] bg-white rounded-lg p-2.5 border border-[#E2E8E2]">
                                    {translateKnownText(ho.notes, lang)}
                                  </p>
                                )}

                                <details className="group text-[11px] text-[#4B5563]">
                                  <summary className="cursor-pointer select-none inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline">
                                    <span>{t.pages.buyerVerification.securityProof}</span>
                                    <ChevronDown className="h-3 w-3 transition-transform group-open:rotate-180" />
                                  </summary>
                                  <div className="mt-2 rounded-lg border border-[#E2E8E2] bg-white p-2.5 font-mono text-[10px] space-y-1 break-all">
                                    <p>
                                      <span className="font-bold text-[#4B5563]">prev_hash:</span> {ho.prev_hash}
                                    </p>
                                    <p>
                                      <span className="font-bold text-[#166534]">event_hash:</span> {ho.event_hash}
                                    </p>
                                  </div>
                                </details>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    ) : realFallbackTimeline.length > 0 ? (
                      <ol className="mt-6 space-y-5 border-l-2 border-[#DCFCE7] pl-5 ml-2">
                        {realFallbackTimeline.map((ev) => (
                          <li key={ev.id} className="relative">
                            <span className="absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#166534] text-white">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </span>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-[#111827]">{translateKnownText(ev.stage, lang)}</h3>
                              <span className="text-xs font-medium text-[#4B5563]">
                                {formatDateShort(ev.date, lang)}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#4B5563]">
                              <span className="font-semibold text-[#166534]">{ev.actor}</span> • {translateDistrictText(ev.location, lang)}
                            </p>
                            <p className="mt-1 text-xs text-[#111827] bg-[#F8FAF8] rounded-xl p-2.5 border border-[#E2E8E2]">
                              {translateKnownText(ev.notes, lang)}
                            </p>
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="mt-4 text-xs text-[#4B5563]">{t.pages.trace.noHandoversYet}</p>
                    )}
                  </section>

                  <aside className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm self-start space-y-4">
                    {batch && (
                      <div>
                        <p className="text-xs font-semibold uppercase text-[#4B5563]">{t.pages.buyerVerification.lotInspectionNotes}</p>
                        <p className="mt-1 text-sm text-[#111827]">{translateKnownText(batch.notes, lang)}</p>
                      </div>
                    )}

                    <div className="border-t border-[#E2E8E2] pt-4">
                      <h3 className="font-heading text-sm font-bold text-[#111827]">
                        {t.pages.trace.diseaseTitle}
                      </h3>
                      {diseaseLogs.length === 0 ? (
                        <p className="mt-2 text-xs text-[#4B5563]">
                          {t.pages.buyerVerification.healthyPlot}
                        </p>
                      ) : (
                        <div className="mt-3 space-y-2.5">
                          {diseaseLogs.map((rep) => (
                            <div
                              key={rep.id}
                              className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 text-xs"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#111827]">{tDisease(rep.diseaseName)}</span>
                                <StatusBadge status={rep.resolved ? 'Resolved' : rep.severity} />
                              </div>
                              <p className="mt-1 text-[#4B5563]">
                                {rep.confidence}% {t.pages.disease.confidence} • {formatDateShort(rep.detectedAt, lang)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </aside>
                </div>

                {/* BUYER / PUBLIC CONSUMER POST-DELIVERY FEEDBACK OR PENDING NOTE */}
                {isBuyerOrPublic && batch && (
                  !isDelivered ? (
                    <section className="rounded-2xl border border-[#E2E8E2] bg-white px-5 py-4 shadow-sm flex items-center gap-3">
                      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F1F5F1] text-[#166534]">
                        <Clock className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <p className="text-xs font-semibold text-[#4B5563]">
                        {t.pages.trace.ratingOpensAfterDelivery}
                      </p>
                    </section>
                  ) : (
                    <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm space-y-4">
                      {issueToast && (
                        <div
                          role="status"
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#D97706]/30 bg-[#FEF3C7] px-4 py-2.5 text-xs font-semibold text-[#92400E]"
                        >
                          <span>{issueToast}</span>
                          <button type="button" aria-label={t.extra.dismiss} onClick={() => setIssueToast('')}>
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}

                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <form
                          onSubmit={handleRateSubmit}
                          className="flex-1 rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <h3 className="font-heading text-sm font-extrabold text-[#111827]">
                                {t.pages.trace.rateProductTitle}
                              </h3>
                              <p className="text-[11px] text-[#4B5563]">
                                {t.pages.trace.rateProductSub} {batch.id}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-1 text-xs font-bold text-[#92400E] tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" aria-hidden="true" />
                              {ratingSummary.count > 0
                                ? `${ratingSummary.avg} / 5 (${ratingSummary.count})`
                                : t.pages.trace.rateNoRatings}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                aria-label={`${star} / 5`}
                                onClick={() => setRateStars(star)}
                                className="p-1 rounded-lg hover:bg-white transition"
                              >
                                <Star
                                  className={`h-5 w-5 ${
                                    star <= rateStars ? 'fill-[#D97706] text-[#D97706]' : 'text-[#D1D5DB]'
                                  }`}
                                />
                              </button>
                            ))}
                            <span className="ml-2 text-xs font-semibold text-[#4B5563]">{rateStars} / 5</span>
                          </div>

                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={rateNote}
                              onChange={(e) => setRateNote(e.target.value)}
                              placeholder={t.pages.trace.rateNotePlaceholder}
                              className="flex-1 min-h-[40px] rounded-xl border border-[#E2E8E2] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#166534] focus:outline-none"
                            />
                            <button
                              type="submit"
                              className="min-h-[40px] rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition shrink-0"
                            >
                              {t.pages.trace.submitRating}
                            </button>
                          </div>

                          {ratingErr && (
                            <p role="alert" className="text-xs font-semibold text-[#DC2626]">{ratingErr}</p>
                          )}
                          {ratingSavedMsg && (
                            <p role="status" className="text-xs font-semibold text-[#047857]">{ratingSavedMsg}</p>
                          )}
                        </form>

                        <div className="rounded-2xl border border-[#FDE68A] bg-[#FEF3C7]/40 p-4 flex flex-col justify-between gap-3 lg:w-64 shrink-0">
                          <div>
                            <p className="font-heading text-sm font-extrabold text-[#111827]">
                              {t.pages.trace.reportIssueTitle}
                            </p>
                            <p className="mt-1 text-xs text-[#4B5563]">
                              {t.pages.trace.reportIssueSub}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setIssueError('');
                              setIssueDesc('');
                              setIssueType('Quality Mismatch');
                              setIssueModalOpen(true);
                            }}
                            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#D97706] bg-white hover:bg-[#FEF3C7] px-4 py-2 text-xs font-bold text-[#B45309] transition"
                          >
                            <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                            {t.pages.trace.reportIssueBtn}
                          </button>
                        </div>
                      </div>
                    </section>
                  )
                )}
              </>
            )}
          </main>
        )}
      </div>

      {/* Report Issue Modal */}
      <Modal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title={batch ? `${t.pages.trace.reportIssueBtn} — ${batch.id}` : t.pages.trace.reportIssueBtn}
      >
        {batch && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!issueDesc.trim()) {
                setIssueError(t.pages.trace.reportIssueErr);
                return;
              }
              setIssueError('');
              const { report } = saveBuyerIssueReport({
                batchId: batch.id,
                buyerName: user?.name || t.auth.buyer,
                issueType,
                description: issueDesc.trim(),
              });
              void handoverService.logAuditEvent({
                actor: user,
                action: 'BUYER_QUALITY_REPORT',
                batchId: batch.id,
                details: {
                  report_id: report.id,
                  issue_type: report.issueType,
                  description: report.description,
                },
              });
              setIssueModalOpen(false);
              setIssueToast(`${t.pages.trace.reportIssueToastPrefix} ${report.id} (${report.issueType}).`);
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="trace-issue-type" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.trace.reportIssueTypeLabel}
              </label>
              <select
                id="trace-issue-type"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as BuyerIssueType)}
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              >
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="trace-issue-desc" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.trace.reportIssueDescLabel}
              </label>
              <textarea
                id="trace-issue-desc"
                rows={3}
                required
                value={issueDesc}
                onChange={(e) => {
                  setIssueDesc(e.target.value);
                  setIssueError('');
                }}
                placeholder={t.pages.trace.reportIssueDescPlaceholder}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>

            {issueError && (
              <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                {issueError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIssueModalOpen(false)}
                className="min-h-[40px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-4 py-2 text-xs font-semibold text-[#111827]"
              >
                {t.extra.cancel}
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] px-4 py-2 text-xs font-bold text-white transition"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                {t.pages.trace.reportIssueSubmit}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
