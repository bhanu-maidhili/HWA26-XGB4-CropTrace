import React, { useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, ShieldCheck, Upload, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import { BatchHandover, HandoverStage } from '../../utils/hashChain';
import { compressCanvasToMaxKB, compressImageToMaxKB } from '../../utils/imageCompress';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { RateLimitError } from '../../utils/rateLimiter';

const STAGE_OPTIONS: { value: HandoverStage; label: string }[] = [
  { value: 'aggregator', label: 'Aggregator' },
  { value: 'transporter', label: 'Transporter' },
  { value: 'retailer', label: 'Retailer' },
];

export function nextStageSuggestion(handovers: BatchHandover[]): HandoverStage {
  const last = handovers[handovers.length - 1]?.stage;
  if (last === 'harvest' || !last) return 'aggregator';
  if (last === 'aggregator') return 'transporter';
  return 'retailer';
}

interface HandoverFormProps {
  batchId: string;
  handovers: BatchHandover[];
  onRecorded: (batchId: string) => Promise<void> | void;
  onSuccess?: (info: {
    batchId: string;
    sequenceNo: number;
    eventHash: string;
    savedRemotely: boolean;
  }) => void;
  showSuccessBanner?: boolean;
  className?: string;
}

export function HandoverForm({
  batchId,
  handovers,
  onRecorded,
  onSuccess,
  showSuccessBanner = true,
  className = '',
}: HandoverFormProps) {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [photoCameraActive, setPhotoCameraActive] = useState(false);
  const photoVideoRef = useRef<HTMLVideoElement>(null);
  const photoStreamRef = useRef<MediaStream | null>(null);

  const [stage, setStage] = useState<HandoverStage>(() => nextStageSuggestion(handovers));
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

  const stopPhotoCamera = () => {
    if (photoStreamRef.current) {
      photoStreamRef.current.getTracks().forEach((tr) => tr.stop());
      photoStreamRef.current = null;
    }
    if (photoVideoRef.current) photoVideoRef.current.srcObject = null;
    setPhotoCameraActive(false);
  };

  useEffect(() => () => stopPhotoCamera(), []);

  useEffect(() => {
    if (user?.name && !handlerName) setHandlerName(user.name);
  }, [user?.name, handlerName]);

  useEffect(() => {
    setStage(nextStageSuggestion(handovers));
  }, [handovers, batchId]);

  useEffect(() => {
    setToastSuccess(null);
    setSubmitError('');
  }, [batchId]);

  useEffect(() => {
    if (photoCameraActive && photoVideoRef.current && photoStreamRef.current) {
      photoVideoRef.current.srcObject = photoStreamRef.current;
    }
  }, [photoCameraActive]);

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
    setPhotoDataUrl(compressCanvasToMaxKB(canvas, 280));
    stopPhotoCamera();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchId) return;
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
          batchId,
          stage,
          handlerName: handlerName.trim(),
          location: location.trim(),
          pricePerKg: parsedPrice,
          photoDataUrl: photoDataUrl || undefined,
          notes: notes.trim() || undefined,
        },
        user
      );
      const successInfo = {
        batchId: result.record.batch_id,
        sequenceNo: result.record.sequence_no,
        eventHash: result.record.event_hash,
        savedRemotely: result.savedRemotely,
      };
      setToastSuccess(successInfo);
      onSuccess?.(successInfo);
      setLocation('');
      setPricePerKg('');
      setPhotoDataUrl('');
      setNotes('');
      await onRecorded(batchId);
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

  return (
    <form
      onSubmit={handleSubmit}
      className={`rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4 ${className}`}
    >
      <h2 className="font-heading text-lg font-extrabold text-[#111827]">
        {t.transporter.recordNextHandover}
      </h2>

      {showSuccessBanner && toastSuccess && (
        <div
          role="status"
          className="rounded-xl border border-[#166534]/30 bg-[#DCFCE7] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 text-[#166534] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="text-xs font-bold text-[#166534]">
                {t.transporter.handoverSealedPrefix} #{toastSuccess.sequenceNo} {t.transporter.handoverSealedMid} ({toastSuccess.batchId})
              </p>
              <p className="text-[11px] text-[#14532D] font-mono">
                {t.transporter.lockCodeLabel}: {toastSuccess.eventHash.slice(0, 20)}... ({toastSuccess.savedRemotely ? t.transporter.syncedSupabase : t.transporter.savedLocally})
              </p>
            </div>
          </div>
          <Link
            to={`/trace/${toastSuccess.batchId}`}
            className="text-xs font-bold text-[#166534] underline shrink-0"
          >
            {t.transporter.viewConsumerJourney}
          </Link>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-[#111827] mb-1.5">
          {t.transporter.handoverStage}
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
              {opt.value === 'aggregator'
                ? t.transporter.aggregatorLabel
                : opt.value === 'transporter'
                ? t.transporter.transporterLabel
                : t.transporter.retailerLabel}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="ho-handler" className="block text-xs font-semibold text-[#111827] mb-1">
            {t.transporter.handlerNameLabel}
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
            {t.transporter.priceStepLabel}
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
          {t.transporter.locationLabel}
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

      <div className="space-y-2">
        <label className="block text-xs font-semibold text-[#111827]">
          {t.transporter.photoProofLabel}
        </label>
        <div className="flex flex-wrap gap-2">
          <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-bold text-[#111827]">
            <Upload className="h-4 w-4 text-[#166534]" aria-hidden="true" />
            <span>{t.transporter.uploadPhoto}</span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
          </label>

          {photoCameraActive ? (
            <button
              type="button"
              onClick={stopPhotoCamera}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 py-2 text-xs font-bold text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              {t.transporter.closeCamera}
            </button>
          ) : (
            <button
              type="button"
              onClick={startPhotoCamera}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-bold text-[#111827]"
            >
              <Camera className="h-4 w-4 text-[#166534]" aria-hidden="true" />
              <span>{t.transporter.captureCamera}</span>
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
              {t.transporter.captureNow}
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
          {t.transporter.notesOptionalLabel}
        </label>
        <textarea
          id="ho-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t.transporter.notesPlaceholder}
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
            <span>{t.transporter.lockingSaving}</span>
          </>
        ) : (
          <>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{t.transporter.saveLockHandover}</span>
          </>
        )}
      </button>
    </form>
  );
}
