import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  Flag,
  Lock,
  MapPin,
  Phone,
  QrCode,
  RotateCcw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Star,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { QualityFairPriceBadge } from '../../components/QualityFairPriceBadge';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { INITIAL_APP_DATA, MARKET_REFERENCE_PRICES } from '../../data/mockData';
import { handoverService } from '../../services/handoverService';
import { PublicTraceResult, supabaseDataService } from '../../services/supabaseDataService';
import {
  BuyerIssueType,
  loadBatchRatings,
  saveBatchRating,
  saveBuyerIssueReport,
  summarizeBatchRatings,
} from '../../utils/buyerFeedback';
import { formatDateShort, formatINR, formatNumberIN, kgToQuintals } from '../../utils/format';
import { BatchHandover, HashChainVerification, verifyHashChain } from '../../utils/hashChain';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import {
  translateDistrictText,
  translateIrrigation,
  translateKnownText,
  translateRoleOrStage,
} from '../../utils/translateData';

const ISSUE_TYPES: BuyerIssueType[] = [
  'Quality Mismatch',
  'Damaged / Spoiled Produce',
  'Wrong Weight',
  'Suspected Tampering',
  'Other',
];

function computeDaysSinceHarvest(harvestDateStr?: string): number | null {
  if (!harvestDateStr) return null;
  const parsed = new Date(harvestDateStr);
  if (Number.isNaN(parsed.getTime())) return null;
  const diffDays = Math.max(0, Math.floor((Date.now() - parsed.getTime()) / (1000 * 60 * 60 * 24)));
  return diffDays;
}

export function extractBatchCode(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';
  const traceMatch = trimmed.match(/\/trace\/([A-Za-z0-9_-]+)/i);
  if (traceMatch?.[1]) return traceMatch[1].toUpperCase();
  try {
    const parsedUrl = new URL(trimmed);
    const segments = parsedUrl.pathname.split('/').filter(Boolean);
    if (segments.length > 0) return segments[segments.length - 1].toUpperCase();
  } catch {
    // plain code string
  }
  return trimmed.toUpperCase();
}

export function BuyerVerificationPage() {
  const { data } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop, tVariety, tPlot, tStatus } = useLanguage();
  const [searchParams] = useSearchParams();

  const [manualInput, setManualInput] = useState('');
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [scannedAt, setScannedAt] = useState<string>('');
  const [cameraActive, setCameraActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [remoteTrace, setRemoteTrace] = useState<PublicTraceResult | null>(null);
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [verification, setVerification] = useState<HashChainVerification | null>(null);
  const [verifying, setVerifying] = useState(false);

  // Batch rating & issue report state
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

  useEffect(() => {
    const queryBatch = searchParams.get('batch') || searchParams.get('batchId');
    if (queryBatch) {
      const code = extractBatchCode(queryBatch);
      if (code && code !== scannedCode) {
        setScannedCode(code);
        setManualInput(code);
        setScannedAt(
          new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      }
    }
  }, [searchParams, scannedCode]);

  useEffect(() => {
    let active = true;
    if (!scannedCode) {
      setRemoteTrace(null);
      setHandovers([]);
      setVerification(null);
      setVerifying(false);
      return;
    }
    setVerifying(true);
    Promise.all([
      supabaseDataService.fetchPublicTrace(scannedCode).catch(() => null),
      handoverService.fetchHandoversForBatch(scannedCode).catch(() => [] as BatchHandover[]),
    ])
      .then(async ([res, chain]) => {
        if (!active) return;
        setRemoteTrace(res);
        setHandovers(chain);
        if (chain.length > 0) {
          const check = await verifyHashChain(chain);
          if (active) setVerification(check);
        } else {
          setVerification({ isValid: true, brokenIndex: null, checkedCount: 0 });
        }
      })
      .finally(() => {
        if (active) setVerifying(false);
      });
    return () => {
      active = false;
    };
  }, [scannedCode]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const handleResolvedCode = (raw: string) => {
    const code = extractBatchCode(raw);
    if (!code) return;
    stopCamera();
    setErrorMsg('');
    setScannedCode(code);
    setManualInput(code);
    setRatingSavedMsg('');
    setRatingErr('');
    setIssueToast('');
    setScannedAt(
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  };

  useEffect(() => {
    if (!cameraActive || !videoRef.current || !streamRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const scanFrame = () => {
      if (!streamRef.current) return;
      if (video.readyState === video.HAVE_ENOUGH_DATA && ctx) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        if (canvas.width > 0 && canvas.height > 0) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });
          if (qr?.data) {
            handleResolvedCode(qr.data);
            return;
          }
        }
      }
      rafRef.current = requestAnimationFrame(scanFrame);
    };

    rafRef.current = requestAnimationFrame(scanFrame);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [cameraActive]);

  const startCamera = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(t.pages.buyerVerification.cameraUnsupported);
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setErrorMsg(t.pages.buyerVerification.cameraDenied);
    }
  };

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    stopCamera();

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setErrorMsg(t.pages.buyerVerification.qrDecodeError);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imageData.data, imageData.width, imageData.height);
        if (qr?.data) {
          handleResolvedCode(qr.data);
        } else {
          setErrorMsg(t.pages.buyerVerification.qrDecodeError);
        }
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg(t.pages.buyerVerification.qrDecodeError);
    };
    img.src = objectUrl;
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleResolvedCode(manualInput);
  };

  const handleReset = () => {
    stopCamera();
    setScannedCode(null);
    setManualInput('');
    setErrorMsg('');
  };

  const localBatch = scannedCode
    ? data.batches.find((b) => b.id.toUpperCase() === scannedCode) ??
      INITIAL_APP_DATA.batches.find((b) => b.id.toUpperCase() === scannedCode)
    : undefined;
  const batch = remoteTrace?.batch ?? localBatch;
  const land =
    remoteTrace?.land ??
    (batch
      ? data.lands.find((l) => l.id === batch.landId) ??
        INITIAL_APP_DATA.lands.find((l) => l.id === batch.landId)
      : undefined);
  const listing = batch
    ? data.listings.find((l) => l.batchId.toUpperCase() === batch.id.toUpperCase())
    : undefined;
  const linkedOrder = batch
    ? data.orders.find((o) => o.batchId.toUpperCase() === batch.id.toUpperCase())
    : undefined;
  const mandiRefPrice =
    remoteTrace?.mandiRefPerKg ??
    listing?.mandiRefPerKg ??
    linkedOrder?.mandiRefPerKg ??
    MARKET_REFERENCE_PRICES.find((m) =>
      batch?.cropName.toLowerCase().includes(m.cropName.toLowerCase().split(' ')[0])
    )?.pricePerKg;
  const farmerDisplayName =
    remoteTrace?.farmerName || data.farmerProfile.name || INITIAL_APP_DATA.farmerProfile.name;
  const farmerDisplayPhone =
    remoteTrace ? 'Verified CropTrace Producer' : data.farmerProfile.phone || INITIAL_APP_DATA.farmerProfile.phone;
  const farmerAskPrice = verifying
    ? undefined
    : remoteTrace?.listingPricePerKg ?? handovers[0]?.price_per_kg ?? listing?.pricePerKg;

  const verifySpeech = (() => {
    if (!batch) return t.voiceScripts.buyerVerifyIntro;
    const stepCount = handovers.length > 0 ? handovers.length : batch.timeline.length;
    const firstPrice = handovers[0]?.price_per_kg ?? farmerAskPrice ?? 0;
    const lastPrice = handovers[handovers.length - 1]?.price_per_kg ?? 0;
    const fairSharePct =
      firstPrice > 0 && lastPrice >= firstPrice
        ? Math.min(100, Math.round((firstPrice / lastPrice) * 100))
        : null;
    const statusSpeech =
      verification && !verification.isValid
        ? t.voiceScripts.verifyTampered
        : t.voiceScripts.verifyGenuine;
    return [
      `${tCrop(batch.cropName)}, ${batch.id}.`,
      statusSpeech,
      `${stepCount} ${t.voiceScripts.verifySteps}`,
      fairSharePct !== null ? `${t.voiceScripts.verifyFairShare} ${fairSharePct}%.` : '',
      t.voiceScripts.verifyFeedbackPrompt,
    ]
      .filter(Boolean)
      .join(' ');
  })();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-2">
        <BackToDashboard />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#111827]">
                {t.pages.buyerVerification.title}
              </h1>
              <p className="mt-1 text-sm text-[#4B5563]">{t.pages.buyerVerification.subtitle}</p>
            </div>
          </div>
          <PageVoiceButton text={verifySpeech} />
        </div>
      </div>

      {/* Scanner & Lookup Controls */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5">
          {cameraActive ? (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2.5 text-xs font-bold text-white transition-all duration-200 active:scale-[0.98]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t.pages.buyerVerification.stopCamera}
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {t.pages.buyerVerification.openCamera}
            </button>
          )}

          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2.5 text-xs font-bold text-[#111827] transition-all duration-200">
            <Upload className="h-4 w-4 text-[#166534]" aria-hidden="true" />
            <span>{t.pages.buyerVerification.uploadQr}</span>
            <input type="file" accept="image/*" onChange={handleQrFileUpload} className="hidden" />
          </label>
        </div>

        {cameraActive && (
          <div className="overflow-hidden rounded-2xl border-2 border-[#166534] bg-black p-2 space-y-2">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-64 w-full rounded-xl object-cover"
            />
            <p className="text-center text-xs font-medium text-[#DCFCE7] pb-1">
              {t.pages.buyerVerification.scanningHint}
            </p>
          </div>
        )}

        {errorMsg && (
          <p
            role="alert"
            className="rounded-xl bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]"
          >
            {errorMsg}
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E2E8E2]">
          <div className="flex-1">
            <label htmlFor="buyer-batch-input" className="block text-xs font-semibold text-[#111827] mb-1">
              {t.pages.buyerVerification.manualLabel}
            </label>
            <input
              id="buyer-batch-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder={t.pages.buyerVerification.manualPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            />
          </div>
          <button
            type="submit"
            className="sm:self-end min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white transition-all duration-200 active:scale-[0.98]"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {t.pages.buyerVerification.verifyBtn}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#4B5563]">{t.pages.buyerVerification.quickTest}:</span>
          {['CT-104', 'CT-103', 'CT-102'].map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => handleResolvedCode(code)}
              className="min-h-[36px] rounded-lg border border-[#E2E8E2] bg-[#F8FAF8] hover:border-[#166534] hover:bg-[#DCFCE7] px-3 py-1 font-mono text-xs font-bold text-[#166534] transition"
            >
              {code}
            </button>
          ))}
        </div>
      </section>

      {/* Result: Unverified / Batch Not Found */}
      {scannedCode && !verifying && !batch && (
        <section
          role="alert"
          className="rounded-2xl border-2 border-[#DC2626]/30 bg-white p-6 shadow-sm text-center space-y-3"
        >
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEE2E2] text-[#DC2626]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="font-heading text-xl font-extrabold text-[#DC2626]">
            {t.pages.buyerVerification.notFoundTitle}
          </h2>
          <p className="text-sm text-[#4B5563]">
            {t.pages.buyerVerification.notFoundDesc}{' '}
            <span className="font-mono font-bold text-[#111827]">{scannedCode}</span>.
          </p>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white transition"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            {t.pages.buyerVerification.scanAnother}
          </button>
        </section>
      )}

      {/* Result: Cohesive Single-Card Produce Verification */}
      {scannedCode && verifying && (
        <section className="rounded-2xl border border-[#E2E8E2] bg-white p-8 text-center shadow-sm flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#166534] border-t-transparent" />
          <p className="text-xs font-semibold text-[#4B5563]">{t.pages.buyerOrders.syncingHandovers}</p>
        </section>
      )}
      {batch && !verifying && (
        <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm space-y-6">
          {/* 1. Top Integrity Banner + Collapsible Security Proof */}
          {verification && verification.checkedCount > 0 && (
            verification.isValid ? (
              <div className="rounded-2xl border border-[#166534]/30 bg-[#DCFCE7] p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#166534] text-white">
                      <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#166534]">
                        {t.extra.genuineRecord} ({verification.checkedCount})
                      </p>
                      <p className="text-xs text-[#14532D]">
                        {t.pages.buyerVerification.chainLockedNote}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PageVoiceButton text={verifySpeech} />
                    {scannedAt && (
                      <span className="text-xs font-medium text-[#14532D] tabular-nums">
                        {t.pages.buyerVerification.scannedAt}: {scannedAt}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#166534]/25 bg-white px-3 py-1.5 text-xs font-bold text-[#166534] hover:bg-[#F8FAF8] transition"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.pages.buyerVerification.scanAnother}
                    </button>
                  </div>
                </div>
                <details className="group text-xs text-[#14532D]">
                  <summary className="cursor-pointer select-none inline-flex items-center gap-1 font-bold hover:underline">
                    <span>{t.pages.buyerVerification.securityProof}</span>
                    <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-2 space-y-1.5 rounded-xl border border-[#166534]/20 bg-white p-3 font-mono text-[10px] text-[#111827] break-all">
                    {handovers.map((ho) => (
                      <p key={ho.id || ho.sequence_no}>
                        <strong className="text-[#166534]">
                          {t.transporter.stepLabel} {ho.sequence_no} ({translateRoleOrStage(ho.stage, lang)}):
                        </strong>{' '}
                        prev={ho.prev_hash.slice(0, 14)}… → hash={ho.event_hash}
                      </p>
                    ))}
                  </div>
                </details>
              </div>
            ) : (
              <div role="alert" className="rounded-2xl border-2 border-[#DC2626]/40 bg-[#FEF2F2] p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D97706] text-white">
                      <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-extrabold text-[#991B1B]">
                        {t.extra.tamperWarning} ({t.transporter.stepLabel} {(verification.brokenIndex ?? 0) + 1}:{' '}
                        {translateRoleOrStage(handovers[verification.brokenIndex ?? 0]?.stage || '', lang) || '—'})
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#7F1D1D]">
                        {t.pages.buyerVerification.expectedLabel}: {verification.expectedHash?.slice(0, 18) || '—'}... |{' '}
                        {t.pages.buyerVerification.storedLabel}: {verification.actualHash?.slice(0, 18) || '—'}...
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <PageVoiceButton text={verifySpeech} />
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#DC2626]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#DC2626]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.pages.buyerVerification.scanAnother}
                    </button>
                  </div>
                </div>
              </div>
            )
          )}

          {/* 2. Compact Origin Summary (No Repeated Fields) */}
          <div className="flex flex-col md:flex-row gap-5 pb-5 border-b border-[#E2E8E2]">
            <img
              src={resolvePhotoSrc(batch.photos[0])}
              onError={onPhotoError}
              alt={tCrop(batch.cropName)}
              className="h-44 w-full md:w-56 shrink-0 rounded-2xl object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
            />
            <div className="flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-mono rounded-full bg-[#F1F5F1] px-3 py-0.5 text-xs font-bold text-[#111827]">
                      {batch.id}
                    </span>
                    <StatusBadge status={batch.grade} />
                    {(!verification || verification.checkedCount === 0) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        {t.pages.buyerVerification.verifiedBadge}
                      </span>
                    )}
                  </div>
                  <h2 className="font-heading text-2xl font-extrabold text-[#111827]">
                    {tCrop(batch.cropName)}
                  </h2>
                  <p className="text-sm font-semibold text-[#166534]">{tVariety(batch.variety)}</p>
                </div>
                {(!verification || verification.checkedCount === 0) && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-1.5 text-xs font-bold text-[#111827] transition"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.pages.buyerVerification.scanAnother}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.buyerVerification.quantityLabel}</span>
                  <strong className="mt-0.5 block text-sm font-bold text-[#111827] tabular-nums">
                    {formatNumberIN(batch.quantityKg)} {t.units.kg} ({kgToQuintals(batch.quantityKg, t.units.qtl)})
                  </strong>
                </div>
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.buyerVerification.moistureLabel}</span>
                  <strong className="mt-0.5 block text-sm font-bold text-[#111827] tabular-nums">
                    {batch.moisturePercent ? `${batch.moisturePercent}%` : '—'}
                  </strong>
                </div>
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.buyerVerification.farmerAsk}</span>
                  <strong className="mt-0.5 block text-sm font-extrabold text-[#166534] tabular-nums">
                    {farmerAskPrice ? `${formatINR(farmerAskPrice)}/${t.units.kg}` : '—'}
                  </strong>
                </div>
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.buyerVerification.mandiRef}</span>
                  <strong className="mt-0.5 block text-sm font-extrabold text-[#1D4ED8] tabular-nums">
                    {mandiRefPrice ? `${formatINR(mandiRefPrice)}/${t.units.kg}` : '—'}
                  </strong>
                </div>
              </div>

              {mandiRefPrice && (
                <QualityFairPriceBadge mandiRefPerKg={mandiRefPrice} grade={batch.grade} />
              )}

              <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#4B5563] pt-1">
                <span className="inline-flex items-center gap-1.5 text-[#111827]">
                  <User className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                  <strong>{farmerDisplayName}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                  {farmerDisplayPhone}
                </span>
                {land && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                    {tPlot(land.name)} ({t.pages.lands.surveyNo} {land.surveyNo}) • {translateDistrictText(land.village, lang)}, {translateDistrictText(land.district, lang)} • {translateIrrigation(land.irrigationType, lang)}
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                  {formatDateShort(batch.sowingDate, lang)} → {formatDateShort(batch.harvestDate, lang)}
                </span>
                {linkedOrder && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="font-mono font-bold text-[#111827]">{linkedOrder.id}</span>
                    <StatusBadge status={linkedOrder.status} />
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 3. Full Supply Chain Journey Timeline */}
          <div>
            <h3 className="font-heading text-base font-bold text-[#111827] mb-3">
              {t.pages.buyerVerification.supplyChainJourney} ({handovers.length > 0 ? handovers.length : batch.timeline.length} {t.pages.buyerVerification.stepsLabel})
            </h3>
            <ol className="space-y-4 border-l-2 border-[#DCFCE7] pl-5 ml-1.5">
              {handovers.length > 0
                ? handovers.map((ho, idx) => {
                    const isTampered =
                      verification &&
                      !verification.isValid &&
                      verification.brokenIndex !== null &&
                      idx >= verification.brokenIndex;
                    return (
                      <li key={ho.id || `${ho.batch_id}-${ho.sequence_no}`} className="relative">
                        <span
                          className={`absolute -left-[29px] top-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-white ${
                            isTampered ? 'bg-[#DC2626]' : 'bg-[#166534]'
                          }`}
                        >
                          {isTampered ? (
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 flex flex-col sm:flex-row gap-3.5">
                          <img
                            src={resolvePhotoSrc(ho.photo_url)}
                            onError={onPhotoError}
                            alt={`${ho.stage} step`}
                            loading="lazy"
                            className="h-24 w-full sm:w-32 shrink-0 rounded-lg object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
                          />
                          <div className="flex-1 text-xs space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <strong className="text-sm text-[#111827]">
                                  {ho.sequence_no}. {translateRoleOrStage(ho.stage, lang)}
                                </strong>
                                <span className="rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[11px] font-bold text-[#166534] tabular-nums">
                                  {formatINR(ho.price_per_kg)}/{t.units.kg}
                                </span>
                              </div>
                              <span className="text-[#4B5563] tabular-nums">
                                {new Date(ho.recorded_at).toLocaleString('en-IN', {
                                  day: '2-digit',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <p className="font-semibold text-[#166534]">
                              {ho.handler_name} ({translateRoleOrStage(ho.handler_role, lang)}) • {translateDistrictText(ho.location, lang)}
                            </p>
                            {ho.notes && <p className="text-[#4B5563]">{translateKnownText(ho.notes, lang)}</p>}
                          </div>
                        </div>
                      </li>
                    );
                  })
                : batch.timeline.map((ev) => (
                    <li key={ev.id} className="relative">
                      <span className="absolute -left-[29px] top-1 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#166534] text-white">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <strong className="text-sm text-[#111827]">{translateKnownText(ev.stage, lang)}</strong>
                          <span className="text-[#4B5563] tabular-nums">{formatDateShort(ev.date, lang)}</span>
                        </div>
                        <p className="mt-0.5 font-medium text-[#166534]">
                          {ev.actor} • {translateDistrictText(ev.location, lang)}
                        </p>
                        <p className="mt-1 text-[#4B5563]">{translateKnownText(ev.notes, lang)}</p>
                      </div>
                    </li>
                  ))}
            </ol>
          </div>

          {/* 4. High-Trust Signals: Why You Can Trust This Batch */}
          {(() => {
            const ratingSummary = summarizeBatchRatings(ratings, batch.id);
            const tracedCount = data.batches.length;
            const daysSinceHarvest = computeDaysSinceHarvest(batch.harvestDate);
            const chainLocked = Boolean(verification && verification.isValid && verification.checkedCount > 0);
            const avgText =
              ratingSummary.count > 0
                ? `${ratingSummary.avg}★ ${t.pages.buyerVerification.trustAvgSuffix}`
                : t.pages.buyerVerification.trustFirstScan;
            return (
              <div className="rounded-2xl border border-[#166534]/20 bg-[#F8FAF8] p-4 space-y-3">
                <p className="text-xs font-extrabold uppercase tracking-wider text-[#166534]">
                  {t.pages.buyerVerification.whyTrustTitle}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[#E2E8E2] bg-white p-3 flex items-start gap-2">
                    <Award className="h-4 w-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-[#111827]">{t.pages.buyerVerification.trustTrackRecord}</p>
                      <p className="text-[#4B5563] mt-0.5">
                        {t.pages.buyerVerification.trustVerifiedFarmer} · {tracedCount} {t.pages.buyerVerification.trustBatchesTraced} · {avgText}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E2E8E2] bg-white p-3 flex items-start gap-2">
                    <Clock className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-[#111827]">{t.pages.buyerVerification.trustFreshness}</p>
                      <p className="text-[#4B5563] mt-0.5 tabular-nums">
                        {daysSinceHarvest !== null
                          ? `${daysSinceHarvest} ${daysSinceHarvest === 1 ? t.pages.buyerVerification.trustDaySingular : t.pages.buyerVerification.trustDayPlural} ${t.pages.buyerVerification.trustDaysSinceHarvest}`
                          : `${t.pages.harvests.harvestedOn}: ${formatDateShort(batch.harvestDate, lang)}`}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E2E8E2] bg-white p-3 flex items-start gap-2">
                    <Droplets className="h-4 w-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-bold text-[#111827]">{t.pages.buyerVerification.trustMoistureGrade}</p>
                      <p className="text-[#4B5563] mt-0.5 tabular-nums">
                        {tStatus(batch.grade)} · {batch.moisturePercent ? `${batch.moisturePercent}% ${t.pages.buyerVerification.trustMoistureSuffix}` : t.pages.buyerVerification.trustMoistureClean}
                      </p>
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E2E8E2] bg-white p-3 flex items-start gap-2">
                    <Lock
                      className={`h-4 w-4 shrink-0 mt-0.5 ${
                        verification && !verification.isValid ? 'text-[#DC2626]' : 'text-[#166534]'
                      }`}
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-bold text-[#111827]">{t.pages.buyerVerification.trustChainLocked}</p>
                      <p className="text-[#4B5563] mt-0.5">
                        {verification && !verification.isValid
                          ? `${t.pages.buyerVerification.trustTamperAtStep} ${(verification.brokenIndex ?? 0) + 1}`
                          : chainLocked
                          ? `${t.pages.buyerVerification.trustShaVerified} (${verification?.checkedCount} ${t.pages.buyerVerification.trustStepsSuffix})`
                          : t.pages.buyerVerification.trustOriginQrVerified}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* 5. Rate This Batch (Verified Scan) + Report an Issue */}
          {(() => {
            const ratingSummary = summarizeBatchRatings(ratings, batch.id);
            const handleRateSubmit = (e: React.FormEvent) => {
              e.preventDefault();
              if (!Number.isInteger(rateStars) || rateStars < 1 || rateStars > 5) {
                setRatingErr(t.pages.buyerVerification.ratingErr);
                return;
              }
              setRatingErr('');
              const next = saveBatchRating({
                batchId: batch.id,
                buyerName: user?.name || t.auth.buyer,
                stars: rateStars,
                comment: rateNote.trim() || `${rateStars}/5 — ${tCrop(batch.cropName)}.`,
              });
              setRatings(next);
              setRateNote('');
              setRatingSavedMsg(`${t.pages.buyerVerification.ratingSavedPrefix} ${batch.id} (${rateStars}/5).`);
            };

            return (
              <div className="pt-4 border-t border-[#E2E8E2] space-y-4">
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
                          {t.pages.buyerVerification.rateBatchTitle}
                        </h3>
                        <p className="text-[11px] text-[#4B5563]">
                          {t.pages.buyerVerification.rateBatchSub} {batch.id}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-1 text-xs font-bold text-[#92400E] tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" aria-hidden="true" />
                        {ratingSummary.count > 0
                          ? `${ratingSummary.avg} / 5 (${ratingSummary.count})`
                          : t.pages.buyerVerification.rateNoRatings}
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
                        placeholder={t.pages.buyerVerification.rateNotePlaceholder}
                        className="flex-1 min-h-[40px] rounded-xl border border-[#E2E8E2] bg-white px-3 py-2 text-xs text-[#111827] focus:border-[#166534] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition shrink-0"
                      >
                        {t.pages.buyerVerification.submitRating}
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
                        {t.pages.buyerVerification.spotDiscrepancy}
                      </p>
                      <p className="mt-1 text-xs text-[#4B5563]">
                        {t.pages.buyerVerification.spotDiscrepancyDesc}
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
                      {t.pages.buyerVerification.reportIssueBtn}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>
      )}

      {/* Report Issue Modal */}
      <Modal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title={batch ? `${t.pages.buyerVerification.reportModalTitle} — ${batch.id}` : t.pages.buyerVerification.reportModalTitle}
        subtitle={t.pages.buyerVerification.reportModalSub}
      >
        {batch && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!issueDesc.trim()) {
                setIssueError(t.pages.buyerVerification.issueDescErr);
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
              setIssueToast(
                `${t.pages.buyerVerification.issueToastPrefix} ${report.id} (${translateKnownText(report.issueType, lang)}).`
              );
            }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="issue-type-select" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.buyerVerification.issueTypeLabel}
              </label>
              <select
                id="issue-type-select"
                value={issueType}
                onChange={(e) => setIssueType(e.target.value as BuyerIssueType)}
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              >
                {ISSUE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {translateKnownText(type, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="issue-desc-input" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.buyerVerification.issueDescLabel}
              </label>
              <textarea
                id="issue-desc-input"
                rows={3}
                required
                value={issueDesc}
                onChange={(e) => {
                  setIssueDesc(e.target.value);
                  setIssueError('');
                }}
                placeholder={t.pages.buyerVerification.issueDescPlaceholder}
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
                {t.pages.buyerVerification.cancelBtn}
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] px-4 py-2 text-xs font-bold text-white transition"
              >
                <Flag className="h-3.5 w-3.5" aria-hidden="true" />
                {t.pages.buyerVerification.submitReportBtn}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
