import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  QrCode,
  ShieldCheck,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { INITIAL_APP_DATA } from '../../data/mockData';
import { handoverService } from '../../services/handoverService';
import { PublicTraceResult, supabaseDataService } from '../../services/supabaseDataService';
import { formatDateShort, formatNumberIN } from '../../utils/format';
import { BatchHandover } from '../../utils/hashChain';
import { extractBatchCode } from '../buyer/BuyerVerificationPage';
import { translateDistrictText, translateRoleOrStage } from '../../utils/translateData';
import { HandoverForm } from './HandoverForm';

export function LogHandoverPage() {
  const { data } = useAppData();
  const { lang, t, tCrop, tVariety } = useLanguage();
  const [searchParams] = useSearchParams();

  const [manualInput, setManualInput] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const [remoteTrace, setRemoteTrace] = useState<PublicTraceResult | null>(null);
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [loadingBatch, setLoadingBatch] = useState(false);

  // QR Scanner state
  const [qrCameraActive, setQrCameraActive] = useState(false);
  const [qrError, setQrError] = useState('');
  const qrVideoRef = useRef<HTMLVideoElement>(null);
  const qrStreamRef = useRef<MediaStream | null>(null);
  const qrRafRef = useRef<number | null>(null);

  const [toastSuccess, setToastSuccess] = useState<{
    batchId: string;
    sequenceNo: number;
    eventHash: string;
    savedRemotely: boolean;
  } | null>(null);

  const stopQrCamera = useCallback(() => {
    if (qrRafRef.current !== null) {
      cancelAnimationFrame(qrRafRef.current);
      qrRafRef.current = null;
    }
    if (qrStreamRef.current) {
      qrStreamRef.current.getTracks().forEach((tr) => tr.stop());
      qrStreamRef.current = null;
    }
    if (qrVideoRef.current) qrVideoRef.current.srcObject = null;
    setQrCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopQrCamera();
    };
  }, [stopQrCamera]);

  const loadBatchDetails = useCallback(async (code: string) => {
    setLoadingBatch(true);
    try {
      const [traceRes, chain] = await Promise.all([
        supabaseDataService.fetchPublicTrace(code).catch(() => null),
        handoverService.fetchHandoversForBatch(code),
      ]);
      setRemoteTrace(traceRes);
      setHandovers(chain);
    } finally {
      setLoadingBatch(false);
    }
  }, []);

  const selectBatch = useCallback(
    (raw: string) => {
      const code = extractBatchCode(raw);
      if (!code) return;
      stopQrCamera();
      setQrError('');
      setToastSuccess(null);
      setSelectedBatchId(code);
      setManualInput(code);
      void loadBatchDetails(code);
    },
    [loadBatchDetails, stopQrCamera]
  );

  useEffect(() => {
    const prefill = searchParams.get('batchId') || searchParams.get('batch');
    if (prefill) {
      selectBatch(prefill);
    }
  }, [searchParams, selectBatch]);

  useEffect(() => {
    if (!qrCameraActive || !qrVideoRef.current || !qrStreamRef.current) return;
    const video = qrVideoRef.current;
    video.srcObject = qrStreamRef.current;

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    const scanFrame = () => {
      if (!qrStreamRef.current) return;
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
            selectBatch(qr.data);
            return;
          }
        }
      }
      qrRafRef.current = requestAnimationFrame(scanFrame);
    };

    qrRafRef.current = requestAnimationFrame(scanFrame);
    return () => {
      if (qrRafRef.current !== null) cancelAnimationFrame(qrRafRef.current);
    };
  }, [qrCameraActive, selectBatch]);

  const startQrCamera = async () => {
    setQrError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrError(t.transporter.qrUnsupported);
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      qrStreamRef.current = stream;
      setQrCameraActive(true);
    } catch {
      setQrError(t.transporter.qrDenied);
    }
  };

  const handleQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setQrError('');
    stopQrCamera();
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setQrError('Could not decode QR image.');
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const qr = jsQR(imageData.data, imageData.width, imageData.height);
        if (qr?.data) selectBatch(qr.data);
        else setQrError(t.transporter.qrDecodeErr);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setQrError('Could not read the selected image.');
    };
    img.src = objectUrl;
  };

  const localBatch = selectedBatchId
    ? data.batches.find((b) => b.id.toUpperCase() === selectedBatchId) ??
      INITIAL_APP_DATA.batches.find((b) => b.id.toUpperCase() === selectedBatchId)
    : undefined;
  const batch = remoteTrace?.batch ?? localBatch;
  const latestHandover = handovers[handovers.length - 1];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-2">
        <BackToDashboard />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <Truck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#111827]">
                {t.transporter.logHandoverTitle}
              </h1>
              <p className="mt-1 text-sm text-[#4B5563]">
                {t.transporter.logHandoverSub}
              </p>
            </div>
          </div>
          <PageVoiceButton text={t.voiceScripts.logHandover} />
        </div>
      </div>

      {/* Step 1: QR Scanner / Batch Lookup */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:flex sm:flex-wrap gap-2.5">
          {qrCameraActive ? (
            <button
              type="button"
              onClick={stopQrCamera}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2.5 text-xs font-bold text-white transition"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t.transporter.stopQrCamera}
            </button>
          ) : (
            <button
              type="button"
              onClick={startQrCamera}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              {t.transporter.scanBatchQr}
            </button>
          )}

          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2.5 text-xs font-bold text-[#111827] transition">
            <Upload className="h-4 w-4 text-[#166534]" aria-hidden="true" />
            <span>{t.transporter.uploadQrImage}</span>
            <input type="file" accept="image/*" onChange={handleQrImageUpload} className="hidden" />
          </label>
        </div>

        {qrCameraActive && (
          <div className="overflow-hidden rounded-2xl border-2 border-[#166534] bg-black p-2 space-y-2">
            <video
              ref={qrVideoRef}
              autoPlay
              playsInline
              muted
              className="h-60 w-full rounded-xl object-cover"
            />
            <p className="text-center text-xs font-medium text-[#DCFCE7] pb-1">
              {t.transporter.qrScanningHint}
            </p>
          </div>
        )}

        {qrError && (
          <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
            {qrError}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            selectBatch(manualInput);
          }}
          className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#E2E8E2]"
        >
          <div className="flex-1">
            <label htmlFor="handover-batch-input" className="block text-xs font-semibold text-[#111827] mb-1">
              {t.transporter.orEnterBatchId}
            </label>
            <input
              id="handover-batch-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder={t.pages.buyerVerification.manualPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="sm:self-end min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white transition"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            {t.transporter.loadBatchBtn}
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#4B5563]">{t.transporter.quickSelectLabel}:</span>
          {['CT-104', 'CT-103', 'CT-102'].map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => selectBatch(code)}
              className={`min-h-[36px] rounded-lg border px-3 py-1 font-mono text-xs font-bold transition ${
                selectedBatchId === code
                  ? 'border-[#166534] bg-[#DCFCE7] text-[#166534]'
                  : 'border-[#E2E8E2] bg-[#F8FAF8] text-[#166534] hover:border-[#166534] hover:bg-[#DCFCE7]'
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </section>

      {/* Confirmation Toast */}
      {toastSuccess && (
        <section
          role="status"
          className="rounded-2xl border border-[#166534]/30 bg-[#DCFCE7] p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-sm font-bold text-[#166534]">
                {t.transporter.handoverSealedPrefix} #{toastSuccess.sequenceNo} {t.transporter.handoverSealedMid} ({toastSuccess.batchId})
              </p>
              <p className="text-xs text-[#14532D] font-mono mt-0.5">
                {t.transporter.lockCodeLabel}: {toastSuccess.eventHash.slice(0, 20)}... ({toastSuccess.savedRemotely ? t.transporter.syncedSupabase : t.transporter.savedLocally})
              </p>
            </div>
          </div>
          <Link
            to={`/trace/${toastSuccess.batchId}`}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white shrink-0 transition"
          >
            <span>{t.transporter.viewConsumerJourney}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Step 2: Current Batch Summary + Handover Form */}
      {selectedBatchId && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Batch Summary & Last Recorded Stage */}
          <section className="lg:col-span-2 rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4 self-start">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
                {selectedBatchId}
              </span>
              {batch && <StatusBadge status={batch.grade} />}
            </div>

            {loadingBatch ? (
              <div className="flex items-center gap-2 text-xs text-[#4B5563] py-4">
                <Loader2 className="h-4 w-4 animate-spin text-[#166534]" />
                <span>{t.transporter.loadingBatchHistory}</span>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="font-heading text-lg font-extrabold text-[#111827]">
                    {batch ? tCrop(batch.cropName) : `${t.pages.buyerOrders.batch} ${selectedBatchId}`}
                  </h2>
                  <p className="text-xs text-[#4B5563] mt-0.5">
                    {batch
                      ? `${tVariety(batch.variety)} • ${formatNumberIN(batch.quantityKg)} ${t.units.kg} • ${t.pages.harvests.harvestedOn} ${formatDateShort(batch.harvestDate, lang)}`
                      : t.transporter.customBatchReady}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase text-[#4B5563]">{t.transporter.lastRecordedStage}</p>
                  {latestHandover ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#166534]">
                          {t.transporter.stepLabel} {latestHandover.sequence_no}: {translateRoleOrStage(latestHandover.stage, lang)}
                        </span>
                        <span className="text-xs font-bold text-[#111827] tabular-nums">
                          ₹{latestHandover.price_per_kg}/{t.units.kg}
                        </span>
                      </div>
                      <p className="text-xs text-[#111827] font-medium">
                        {latestHandover.handler_name} • {translateDistrictText(latestHandover.location, lang)}
                      </p>
                      <p className="font-mono text-[11px] text-[#4B5563] truncate">
                        {latestHandover.event_hash}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#4B5563]">
                      {t.transporter.noHandoversBatch}
                    </p>
                  )}
                </div>

                <Link
                  to={`/trace/${selectedBatchId}`}
                  className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#DCFCE7]/50 hover:border-[#166534] px-4 py-2 text-xs font-bold text-[#166534] transition"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{t.transporter.openPublicPassport}</span>
                </Link>
              </>
            )}
          </section>

          <HandoverForm
            batchId={selectedBatchId}
            handovers={handovers}
            onRecorded={loadBatchDetails}
            onSuccess={setToastSuccess}
            showSuccessBanner={false}
            className="lg:col-span-3"
          />
        </div>
      )}
    </div>
  );
}
