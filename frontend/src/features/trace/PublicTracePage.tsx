import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Loader2,
  MapPin,
  Package,
  ShieldAlert,
  ShieldCheck,
  Sprout,
  User,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Logo } from '../../components/Logo';
import { SpeakButton } from '../../components/SpeakButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { INITIAL_APP_DATA } from '../../data/mockData';
import { getRoleDashboardPath } from '../../data/types';
import { handoverService } from '../../services/handoverService';
import { PublicTraceResult, supabaseDataService } from '../../services/supabaseDataService';
import { formatDateShort, formatINR, formatNumberIN, getBatchTraceUrl, kgToQuintals } from '../../utils/format';
import { BatchHandover, HashChainVerification, verifyHashChain } from '../../utils/hashChain';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';

const HANDOVER_STAGE_LABELS: Record<string, string> = {
  harvest: '1. Farm Harvest',
  aggregator: '2. Aggregator',
  transporter: '3. Transporter',
  retailer: '4. Retailer',
};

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
  const { lang, t, tCrop, tPlot, tStatus, tDisease } = useLanguage();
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

  const localBatch =
    data.batches.find((b) => b.id.toUpperCase() === normalizedId) ??
    INITIAL_APP_DATA.batches.find((b) => b.id.toUpperCase() === normalizedId);
  const localLandFromId =
    data.lands.find((l) => l.id.toUpperCase() === normalizedId) ??
    INITIAL_APP_DATA.lands.find((l) => l.id.toUpperCase() === normalizedId);

  useEffect(() => {
    let active = true;
    if (!normalizedId) return;
    setTraceLoading(true);
    setVerification(null);

    Promise.all([
      supabaseDataService.fetchPublicTrace(normalizedId).catch(() => null),
      handoverService.fetchHandoversForBatch(normalizedId).catch(() => [] as BatchHandover[]),
    ])
      .then(async ([traceRes, chain]) => {
        if (!active) return;
        setRemoteTrace(traceRes);
        setHandovers(chain);
        if (chain.length > 0) {
          const check = await verifyHashChain(chain);
          if (active) setVerification(check);
        } else {
          setVerification({ isValid: true, brokenIndex: null, checkedCount: 0 });
        }
      })
      .finally(() => {
        if (active) setTraceLoading(false);
      });

    return () => {
      active = false;
    };
  }, [normalizedId]);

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

  const traceUrl = getBatchTraceUrl(normalizedId || 'CT-104');
  const heroPhoto = batch?.photos[0] || land?.photos[0] || '';
  const brokenStep =
    verification && !verification.isValid && verification.brokenIndex !== null
      ? handovers[verification.brokenIndex]
      : undefined;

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
              <p className="text-sm font-semibold text-[#111827]">Verifying origin record...</p>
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
            {/* R2: Prominent SHA-256 Integrity Verification Banner */}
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
                        Every farm-to-retail step is locked so old records cannot be edited silently.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <SpeakButton
                      text={`${t.extra.genuineRecord}. ${batch ? `${tCrop(batch.cropName)}, ${batch.id}, ${batch.quantityKg} ${t.units.kg}, ${tStatus(batch.grade)}` : normalizedId}, ${farmerDisplayName}.`}
                    />
                    {user?.role === 'transporter' && (
                      <Link
                        to={`/transporter/handover?batch=${encodeURIComponent(normalizedId)}`}
                        className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#166534] hover:bg-[#14532D] px-3.5 py-2 text-xs font-bold text-white transition"
                      >
                        + Log Handover
                      </Link>
                    )}
                  </div>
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
                    <SpeakButton text={`${t.extra.tamperWarning} ${normalizedId}.`} />
                  </div>
                </section>
              )
            )}

            {/* Centered Solid White Produce Passport Card */}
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
                        {t.pages.trace.verifiedPassport}
                      </span>
                      <span className="font-mono rounded-full bg-[#F1F5F1] px-3 py-1 text-xs font-bold text-[#111827]">
                        {batch ? batch.id : land?.id}
                      </span>
                      {batch && <StatusBadge status={batch.grade} />}
                    </div>

                    <h1 className="font-heading text-2xl sm:text-3xl font-extrabold text-[#111827]">
                      {batch ? tCrop(batch.cropName) : `${land ? tPlot(land.name) : ''} ${t.pages.trace.landPlotSuffix}`}
                    </h1>

                    <p className="text-sm text-[#4B5563]">
                      {batch
                        ? `${t.pages.crops.varietyLabel}: ${batch.variety} • ${formatNumberIN(batch.quantityKg)} ${t.units.kg} (${kgToQuintals(batch.quantityKg, t.units.qtl)})`
                        : `${t.pages.lands.surveyNo} ${land?.surveyNo} • ${land?.areaAcres} ${t.units.acres} • ${land?.soilType}`}
                    </p>
                    {(!verification || verification.checkedCount === 0) && (
                      <div className="pt-1">
                        <SpeakButton
                          text={
                            batch
                              ? `${tCrop(batch.cropName)}, ${batch.id}, ${batch.quantityKg} ${t.units.kg}, ${tStatus(batch.grade)}, ${farmerDisplayName}.`
                              : `${land ? tPlot(land.name) : normalizedId}, ${farmerDisplayName}.`
                          }
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Scannable QR */}
                <div className="self-center md:self-start rounded-2xl border border-[#E2E8E2] bg-white p-3 text-center shrink-0">
                  <QRCodeCanvas value={traceUrl} size={120} level="M" fgColor="#111827" />
                  <p className="mt-1.5 font-mono text-[11px] font-bold text-[#166534]">
                    {batch ? batch.id : land?.id}
                  </p>
                </div>
              </div>

              {/* Verified Farmer & Farm Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8E2]">
                <div className="flex items-start gap-2.5 rounded-xl bg-[#F8FAF8] p-3.5 border border-[#E2E8E2]">
                  <User className="h-4 w-4 text-[#166534] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563]">Verified Farmer</p>
                    <p className="text-sm font-bold text-[#111827]">{farmerDisplayName}</p>
                    <p className="text-xs text-[#4B5563]">
                      {land?.village || remoteTrace?.farmerVillage || 'Anakapalli'}, {farmerDisplayDistrict}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 rounded-xl bg-[#F8FAF8] p-3.5 border border-[#E2E8E2]">
                  <MapPin className="h-4 w-4 text-[#166534] mt-0.5 shrink-0" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563]">Farm Location</p>
                    <p className="text-sm font-bold text-[#111827]">
                      {land ? `${land.name} (Survey ${land.surveyNo})` : 'Anakapalli Registered Plot'}
                    </p>
                    <p className="text-xs text-[#4B5563]">
                      {land ? `${land.areaAcres} Acres • ${land.irrigationType}` : 'Guntur District'}
                    </p>
                  </div>
                </div>
              </div>

              {batch && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563] flex items-center gap-1">
                      <Sprout className="h-3.5 w-3.5 text-[#166534]" />
                      Sowing Date
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#111827]">
                      {formatDateShort(batch.sowingDate, lang)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563] flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-[#166534]" />
                      Harvest Date
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#111827]">
                      {formatDateShort(batch.harvestDate, lang)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563] flex items-center gap-1">
                      <Package className="h-3.5 w-3.5 text-[#166534]" />
                      Harvest Quantity
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#111827] tabular-nums">
                      {formatNumberIN(batch.quantityKg)} kg
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3">
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563]">
                      Quality &amp; Moisture
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#166534]">
                      {batch.grade} {batch.moisturePercent ? `• ${batch.moisturePercent}%` : ''}
                    </p>
                  </div>
                </div>
              )}
            </section>

            {/* Handover & Traceability Timeline + Field Health Logs */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <section className="lg:col-span-2 rounded-2xl border border-[#E2E8E2] bg-white p-6 shadow-sm">
                <h2 className="font-heading text-lg font-bold text-[#111827]">
                  Handover &amp; Traceability Timeline
                </h2>
                <p className="text-xs text-[#4B5563] mt-0.5">
                  Verified farm-to-buyer milestones logged for this produce lot
                </p>

                <ol className="mt-6 space-y-5 border-l-2 border-[#DCFCE7] pl-5 ml-2">
                  {handovers.length > 0
                    ? handovers.map((ho, idx) => {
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
                                    {HANDOVER_STAGE_LABELS[ho.stage] || `Step ${ho.sequence_no}: ${ho.stage}`}
                                  </h3>
                                  <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534] tabular-nums">
                                    {formatINR(ho.price_per_kg)}/kg
                                  </span>
                                </div>
                                <span className="text-xs font-medium text-[#4B5563]">
                                  {formatHandoverTimestamp(ho.recorded_at)}
                                </span>
                              </div>

                              <p className="text-xs text-[#4B5563]">
                                <span className="font-semibold text-[#166534]">{ho.handler_name}</span> (
                                {ho.handler_role}) • {ho.location}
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
                                  {ho.notes}
                                </p>
                              )}

                              <details className="group text-[11px] text-[#4B5563]">
                                <summary className="cursor-pointer select-none inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline">
                                  <span>Security Proof (Technical Details)</span>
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
                      })
                    : (batch?.timeline && batch.timeline.length > 0
                        ? batch.timeline
                        : [
                            {
                              id: 'FALLBACK-1',
                              stage: 'Plot & Batch Logged',
                              date: batch?.harvestDate || land?.registeredAt || '2026-11-20',
                              location: `${land?.village || 'Anakapalli'}, Andhra Pradesh`,
                              actor: farmerDisplayName,
                              notes: batch?.notes || `${land?.soilType} plot registered under CropTrace.`,
                              verified: true,
                            },
                          ]
                      ).map((ev) => (
                        <li key={ev.id} className="relative">
                          <span className="absolute -left-[29px] top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#166534] text-white">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </span>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-bold text-[#111827]">{ev.stage}</h3>
                            <span className="text-xs font-medium text-[#4B5563]">
                              {formatDateShort(ev.date, lang)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#4B5563]">
                            <span className="font-semibold text-[#166534]">{ev.actor}</span> • {ev.location}
                          </p>
                          <p className="mt-1 text-xs text-[#111827] bg-[#F8FAF8] rounded-xl p-2.5 border border-[#E2E8E2]">
                            {ev.notes}
                          </p>
                        </li>
                      ))}
                </ol>
              </section>

              <aside className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm self-start space-y-4">
                {batch && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-[#4B5563]">Lot Inspection Notes</p>
                    <p className="mt-1 text-sm text-[#111827]">{batch.notes}</p>
                  </div>
                )}

                <div className="border-t border-[#E2E8E2] pt-4">
                  <h3 className="font-heading text-sm font-bold text-[#111827]">
                    Field Crop Health Logs
                  </h3>
                  {diseaseLogs.length === 0 ? (
                    <p className="mt-2 text-xs text-[#4B5563]">
                      No unresolved plant health alerts for this plot.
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
          </main>
        )}
      </div>
    </div>
  );
}
