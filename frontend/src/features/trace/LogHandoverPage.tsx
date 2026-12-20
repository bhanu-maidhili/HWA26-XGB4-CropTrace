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
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { INITIAL_APP_DATA } from '../../data/mockData';
import { handoverService } from '../../services/handoverService';
import { PublicTraceResult, supabaseDataService } from '../../services/supabaseDataService';
import { formatDateShort, formatNumberIN } from '../../utils/format';
import { BatchHandover, HandoverStage } from '../../utils/hashChain';
import { compressCanvasToMaxKB, compressImageToMaxKB } from '../../utils/imageCompress';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { RateLimitError } from '../../utils/rateLimiter';
import { extractBatchCode } from '../buyer/BuyerVerificationPage';

const STAGE_OPTIONS: { value: HandoverStage; label: string }[] = [
  { value: 'aggregator', label: 'Aggregator' },
  { value: 'transporter', label: 'Transporter' },
  { value: 'retailer', label: 'Retailer' },
];

const STAGE_DISPLAY: Record<string, string> = {
  harvest: '1. Farm Harvest',
  aggregator: '2. Aggregator',
  transporter: '3. Transporter',
  retailer: '4. Retailer',
};

function nextStageSuggestion(handovers: BatchHandover[]): HandoverStage {
  const last = handovers[handovers.length - 1]?.stage;
  if (last === 'harvest') return 'aggregator';
  if (last === 'aggregator') return 'transporter';
  return 'retailer';
}

export function LogHandoverPage() {
  const { data } = useAppData();
  const { user } = useAuth();
  const { t } = useLanguage();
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

  // Photo Camera state
  const [photoCameraActive, setPhotoCameraActive] = useState(false);
  const photoVideoRef = useRef<HTMLVideoElement>(null);
  const photoStreamRef = useRef<MediaStream | null>(null);

  // Handover form state
  const [stage, setStage] = useState<HandoverStage>('aggregator');
  const [handlerName, setHandlerName] = useState(user?.name || '');
  const [location, setLocation] = useState('');
  const [pricePerKg, setPricePerKg] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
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

  const stopPhotoCamera = useCallback(() => {
    if (photoStreamRef.current) {
      photoStreamRef.current.getTracks().forEach((tr) => tr.stop());
      photoStreamRef.current = null;
    }
    if (photoVideoRef.current) photoVideoRef.current.srcObject = null;
    setPhotoCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopQrCamera();
      stopPhotoCamera();
    };
  }, [stopQrCamera, stopPhotoCamera]);

  useEffect(() => {
    if (user?.name && !handlerName) {
      setHandlerName(user.name);
    }
  }, [user?.name, handlerName]);

  const loadBatchDetails = useCallback(async (code: string) => {
    setLoadingBatch(true);
    setSubmitError('');
    try {
      const [traceRes, chain] = await Promise.all([
        supabaseDataService.fetchPublicTrace(code).catch(() => null),
        handoverService.fetchHandoversForBatch(code),
      ]);
      setRemoteTrace(traceRes);
      setHandovers(chain);
      setStage(nextStageSuggestion(chain));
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

  useEffect(() => {
    if (photoCameraActive && photoVideoRef.current && photoStreamRef.current) {
      photoVideoRef.current.srcObject = photoStreamRef.current;
    }
  }, [photoCameraActive]);

  const startQrCamera = async () => {
    setQrError('');
    stopPhotoCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrError('Live camera is not supported here. Upload a QR image or type a Batch ID.');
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
      setQrError('Camera access was denied or unavailable.');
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
        else setQrError('No valid CropTrace QR code found in that image.');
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSubmitError('');
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPhotoDataUrl(compressed);
    } catch {
      setSubmitError('Unable to compress handover photo. Please choose another image.');
    }
  };

  const startPhotoCamera = async () => {
    setSubmitError('');
    stopQrCamera();
    if (!navigator.mediaDevices?.getUserMedia) {
      setSubmitError('Live camera is unavailable. Please upload a handover photo.');
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      photoStreamRef.current = stream;
      setPhotoCameraActive(true);
    } catch {
      setSubmitError('Camera permission was denied.');
    }
  };

  const captureHandoverPhoto = () => {
    const video = photoVideoRef.current;
    if (!video || video.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const compressed = compressCanvasToMaxKB(canvas, 280);
    setPhotoDataUrl(compressed);
    stopPhotoCamera();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatchId) return;
    if (!handlerName.trim() || !location.trim()) {
      setSubmitError('Handler name and location are required.');
      return;
    }
    const parsedPrice = Number(pricePerKg);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setSubmitError('Enter a valid positive price (₹/kg) greater than 0.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const result = await handoverService.recordHandover(
        {
          batchId: selectedBatchId,
          stage,
          handlerName: handlerName.trim(),
          location: location.trim(),
          pricePerKg: parsedPrice,
          photoDataUrl: photoDataUrl || undefined,
          notes: notes.trim() || undefined,
        },
        user
      );
      setToastSuccess({
        batchId: result.record.batch_id,
        sequenceNo: result.record.sequence_no,
        eventHash: result.record.event_hash,
        savedRemotely: result.savedRemotely,
      });
      setLocation('');
      setPricePerKg('');
      setPhotoDataUrl('');
      setNotes('');
      await loadBatchDetails(selectedBatchId);
    } catch (err) {
      if (err instanceof RateLimitError || (err as { status?: number })?.status === 429) {
        setSubmitError(`429: ${err instanceof Error ? err.message : 'Too Many Requests — please wait a few seconds.'}`);
      } else {
        setSubmitError(err instanceof Error ? err.message : 'Failed to record handover.');
      }
    } finally {
      setSubmitting(false);
    }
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
              Stop QR Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startQrCamera}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              Scan Batch QR
            </button>
          )}

          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2.5 text-xs font-bold text-[#111827] transition">
            <Upload className="h-4 w-4 text-[#166534]" aria-hidden="true" />
            <span>Upload QR Image</span>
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
              Point camera at a CropTrace QR passport — decoding runs automatically.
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
              Or Enter Batch ID
            </label>
            <input
              id="handover-batch-input"
              type="text"
              value={manualInput}
              onChange={(e) => setManualInput(e.target.value)}
              placeholder="e.g. CT-104"
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="sm:self-end min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white transition"
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Load Batch
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#4B5563]">Quick-Select:</span>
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
                Handover Step #{toastSuccess.sequenceNo} Sealed &amp; Audited ({toastSuccess.batchId})
              </p>
              <p className="text-xs text-[#14532D] font-mono mt-0.5">
                Lock Code: {toastSuccess.eventHash.slice(0, 20)}... ({toastSuccess.savedRemotely ? 'Synced to Supabase' : 'Saved locally'})
              </p>
            </div>
          </div>
          <Link
            to={`/trace/${toastSuccess.batchId}`}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white shrink-0 transition"
          >
            <span>View Consumer Journey</span>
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
                <span>Loading batch &amp; handover history...</span>
              </div>
            ) : (
              <>
                <div>
                  <h2 className="font-heading text-lg font-extrabold text-[#111827]">
                    {batch ? batch.cropName : `Batch ${selectedBatchId}`}
                  </h2>
                  <p className="text-xs text-[#4B5563] mt-0.5">
                    {batch
                      ? `${batch.variety} • ${formatNumberIN(batch.quantityKg)} kg • Harvested ${formatDateShort(batch.harvestDate)}`
                      : 'Custom / external batch ID ready for handover chain'}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 space-y-1.5">
                  <p className="text-[11px] font-bold uppercase text-[#4B5563]">Last Recorded Stage</p>
                  {latestHandover ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#166534]">
                          Step {latestHandover.sequence_no}: {STAGE_DISPLAY[latestHandover.stage] || latestHandover.stage}
                        </span>
                        <span className="text-xs font-bold text-[#111827] tabular-nums">
                          ₹{latestHandover.price_per_kg}/kg
                        </span>
                      </div>
                      <p className="text-xs text-[#111827] font-medium">
                        {latestHandover.handler_name} • {latestHandover.location}
                      </p>
                      <p className="font-mono text-[11px] text-[#4B5563] truncate">
                        Hash: {latestHandover.event_hash}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs text-[#4B5563]">
                      No handovers logged yet. Next record will start from <span className="font-mono font-bold">GENESIS</span>.
                    </p>
                  )}
                </div>

                <Link
                  to={`/trace/${selectedBatchId}`}
                  className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#DCFCE7]/50 hover:border-[#166534] px-4 py-2 text-xs font-bold text-[#166534] transition"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Open Public Trace Passport</span>
                </Link>
              </>
            )}
          </section>

          {/* Handover Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-3 rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4"
          >
            <h2 className="font-heading text-lg font-extrabold text-[#111827]">
              Record Next Handover
            </h2>

            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1.5">
                Handover Stage
              </label>
              <div className="grid grid-cols-3 gap-2">
                {STAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStage(opt.value)}
                    className={`min-h-[42px] rounded-xl border px-3 py-2 text-xs font-bold transition ${
                      stage === opt.value
                        ? 'border-[#166534] bg-[#166534] text-white shadow-sm'
                        : 'border-[#E2E8E2] bg-[#F8FAF8] text-[#111827] hover:border-[#166534]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="ho-handler" className="block text-xs font-semibold text-[#111827] mb-1">
                  Handler Name *
                </label>
                <input
                  id="ho-handler"
                  type="text"
                  required
                  value={handlerName}
                  onChange={(e) => setHandlerName(e.target.value)}
                  placeholder="e.g. Guntur FPO Logistics"
                  className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="ho-price" className="block text-xs font-semibold text-[#111827] mb-1">
                  Price at This Step (₹/kg) *
                </label>
                <input
                  id="ho-price"
                  type="number"
                  min="0"
                  step="0.01"
                  required
                  value={pricePerKg}
                  onChange={(e) => setPricePerKg(e.target.value)}
                  placeholder="e.g. 195"
                  className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="ho-location" className="block text-xs font-semibold text-[#111827] mb-1">
                Location *
              </label>
              <input
                id="ho-location"
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Guntur Cold Storage Yard, AP"
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Photo Upload or Camera Capture (< 300 KB compressed) */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#111827]">
                Handover Photo Proof (Compressed &lt; 300 KB)
              </label>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-bold text-[#111827]">
                  <Upload className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                  <span>Upload Photo</span>
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>

                {photoCameraActive ? (
                  <button
                    type="button"
                    onClick={stopPhotoCamera}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    Close Camera
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startPhotoCamera}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-bold text-[#111827]"
                  >
                    <Camera className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    <span>Capture with Camera</span>
                  </button>
                )}
              </div>

              {photoCameraActive && (
                <div className="overflow-hidden rounded-xl border border-[#166534] bg-black p-2 space-y-2">
                  <video ref={photoVideoRef} autoPlay playsInline muted className="h-48 w-full rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={captureHandoverPhoto}
                    className="w-full min-h-[40px] rounded-lg bg-[#166534] text-xs font-bold text-white"
                  >
                    Capture Photo Now
                  </button>
                </div>
              )}

              {photoDataUrl ? (
                <div className="relative inline-block">
                  <img
                    src={resolvePhotoSrc(photoDataUrl)}
                    onError={onPhotoError}
                    alt="Handover preview"
                    className="h-28 w-40 rounded-xl object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
                  />
                  <button
                    type="button"
                    aria-label="Remove photo"
                    onClick={() => setPhotoDataUrl('')}
                    className="absolute -right-2 -top-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#DC2626] text-white shadow"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <img
                  src={resolvePhotoSrc(null)}
                  onError={onPhotoError}
                  alt="No handover photo uploaded"
                  className="h-24 w-36 rounded-xl object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
                />
              )}
            </div>

            <div>
              <label htmlFor="ho-notes" className="block text-xs font-semibold text-[#111827] mb-1">
                Notes (Optional)
              </label>
              <textarea
                id="ho-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Moisture 10.1%, crate seal intact."
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>

            {submitError && (
              <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]">
                {submitError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Locking &amp; Saving Handover...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>Save &amp; Lock Handover</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
