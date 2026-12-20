import React, { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, Lock, ScanSearch, ShieldAlert, Sprout, Upload, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { StatusBadge } from '../../components/StatusBadge';
import { useLanguage } from '../../context/LanguageContext';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { DiseasePrediction } from '../../services/farmService';
import { supabaseDataService } from '../../services/supabaseDataService';
import { compressCanvasToMaxKB, compressImageToMaxKB } from '../../utils/imageCompress';

const GUEST_TRIALS_KEY = 'ct_ai_guest_trials';
const MAX_GUEST_TRIALS = 2;

function readTrialsUsed(): number {
  try {
    const raw = localStorage.getItem(GUEST_TRIALS_KEY);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, MAX_GUEST_TRIALS) : 0;
  } catch {
    return 0;
  }
}

interface GuestAIDetectModalProps {
  open: boolean;
  onClose: () => void;
  onAuthNavigate: (mode: 'login' | 'register') => void;
}

export function GuestAIDetectModal({ open, onClose, onAuthNavigate }: GuestAIDetectModalProps) {
  const { t, tCrop, tDisease } = useLanguage();
  const [trialsUsed, setTrialsUsed] = useState<number>(readTrialsUsed);
  const [previewUrl, setPreviewUrl] = useState<string>('/images/chilli-leaf.jpg');
  const [fileName, setFileName] = useState<string>('chilli-leaf.jpg');
  const [analyzing, setAnalyzing] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [analyzeError, setAnalyzeError] = useState('');
  const [result, setResult] = useState<DiseasePrediction | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const resultSectionRef = useRef<HTMLDivElement>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setCameraError('');
    }
    return () => stopCamera();
  }, [open]);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOpen]);

  useEffect(() => {
    if (analyzing || result || analyzeError) {
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [analyzing, result, analyzeError]);

  const remaining = Math.max(0, MAX_GUEST_TRIALS - trialsUsed);
  const limitReached = trialsUsed >= MAX_GUEST_TRIALS;

  const handleOpenCamera = async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.aiGuest.cameraUnsupported);
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ video: true });
      }
      streamRef.current = stream;
      setCameraOpen(true);
    } catch {
      setCameraError(t.aiGuest.cameraDenied);
    }
  };

  const runAnalyze = async (imageSource: string) => {
    if (limitReached) return;
    setAnalyzing(true);
    setResult(null);
    setCheckedSteps({});
    setAnalyzeError('');
    try {
      if (!isSupabaseConfigured) {
        throw new Error('AI disease detection requires Supabase configuration.');
      }
      const { prediction } = await supabaseDataService.analyzeDiseaseEdge({
        imageSource,
        saveReport: false,
      });
      const nextUsed = Math.min(MAX_GUEST_TRIALS, trialsUsed + 1);
      setTrialsUsed(nextUsed);
      try {
        localStorage.setItem(GUEST_TRIALS_KEY, String(nextUsed));
      } catch {
        // ignore storage errors
      }
      setResult(prediction);
    } catch (err) {
      setAnalyzeError(err instanceof Error ? err.message : 'Unable to analyze leaf image right now.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    let capturedDataUrl = '';
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      capturedDataUrl = compressCanvasToMaxKB(canvas, 280);
      setPreviewUrl(capturedDataUrl);
      setFileName('camera-capture.jpg');
      setResult(null);
      setAnalyzeError('');
    }
    stopCamera();
    if (capturedDataUrl && !limitReached) {
      await runAnalyze(capturedDataUrl);
    }
  };

  const handleNativeCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    setCameraError('');
    setAnalyzeError('');
    setFileName(file.name || 'rear-camera-capture.jpg');
    setResult(null);
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPreviewUrl(compressed);
      if (!limitReached) {
        await runAnalyze(compressed);
      }
    } catch {
      setAnalyzeError('Could not process the captured camera photo. Please try another photo.');
    }
  };

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    setCameraError('');
    setAnalyzeError('');
    setFileName(file.name);
    setResult(null);
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPreviewUrl(compressed);
    } catch {
      setAnalyzeError('Could not process the selected image file. Please try another photo.');
    }
  };

  const handleAnalyze = async () => {
    await runAnalyze(previewUrl);
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        stopCamera();
        onClose();
      }}
      title={t.aiGuest.title}
      subtitle={t.aiGuest.subtitle}
    >
      <div className="space-y-4">
        {/* Guest trial counter badge */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5">
          <span className="text-xs font-semibold text-[#111827]">{t.aiGuest.trialsRemaining}</span>
          <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
              limitReached ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#DCFCE7] text-[#166534]'
            }`}
          >
            {remaining} {t.aiGuest.ofTotal}
          </span>
        </div>

        {limitReached && !result ? (
          <div className="rounded-2xl border border-[#FDE68A] bg-[#FEF3C7]/70 p-5 text-center space-y-3">
            <span className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D97706] text-white">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <h4 className="font-heading text-base font-extrabold text-[#111827]">
              {t.aiGuest.limitTitle}
            </h4>
            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
              {t.aiGuest.limitDesc}
            </p>
            <div className="pt-1 flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                  onAuthNavigate('login');
                }}
                className="min-h-[44px] rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                {t.aiGuest.signInBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  onClose();
                  onAuthNavigate('register');
                }}
                className="min-h-[44px] rounded-xl border-2 border-[#166534] bg-white hover:bg-[#DCFCE7] px-5 py-2.5 text-xs font-bold text-[#166534] transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                {t.aiGuest.registerBtn}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-[#DCFCE7] bg-[#F8FAF8] px-3 py-2 flex items-center gap-2 text-xs font-semibold text-[#166534]">
              <Sprout className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>AI automatically detects both the crop and disease from your photo.</span>
            </div>

            {cameraOpen ? (
              <div className="overflow-hidden rounded-2xl border border-[#166534] bg-black space-y-2 p-2">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-52 w-full rounded-xl object-cover"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCapturePhoto}
                    className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition-all duration-200"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>{t.aiGuest.capturePhoto}</span>
                  </button>
                  <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-[#111827] hover:bg-white">
                    <Camera className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    <span>{t.pages.disease.useDeviceCamera}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleNativeCameraCapture}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={stopCamera}
                    aria-label="Close camera"
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-white/90 px-3 py-2 text-xs font-bold text-[#111827] hover:bg-white"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8]">
                <img
                  src={previewUrl}
                  alt={fileName}
                  className="h-44 w-full object-cover"
                />
                <p className="px-3 py-1.5 text-[11px] font-medium text-[#4B5563]">
                  {t.aiGuest.sampleHint}
                </p>
              </div>
            )}

            {cameraError && (
              <div role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2.5 text-xs font-semibold text-[#DC2626] space-y-2">
                <p>{cameraError}</p>
                <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-lg border border-[#DC2626]/30 bg-white px-3 py-1.5 text-xs font-bold text-[#111827] hover:bg-[#F8FAF8]">
                  <Camera className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                  <span>{t.pages.disease.useDeviceCamera}</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleNativeCameraCapture}
                    className="hidden"
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleOpenCamera}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-white px-3 py-2 text-xs font-bold text-[#111827] hover:bg-[#F1F5F1] transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                <Camera className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                <span>{t.aiGuest.takePhoto}</span>
              </button>
              <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-white px-3 py-2 text-xs font-bold text-[#111827] hover:bg-[#F1F5F1] transition-all duration-200">
                <Upload className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                <span>{t.aiGuest.uploadLeaf}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            </div>

            {limitReached ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/70 p-3.5 text-center space-y-2.5">
                <p className="text-xs font-bold text-[#111827]">{t.aiGuest.limitTitle}</p>
                <p className="text-xs text-[#4B5563]">{t.aiGuest.limitDesc}</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      onClose();
                      onAuthNavigate('login');
                    }}
                    className="min-h-[40px] rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
                  >
                    {t.aiGuest.signInBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopCamera();
                      onClose();
                      onAuthNavigate('register');
                    }}
                    className="min-h-[40px] rounded-xl border border-[#166534] bg-white px-4 py-2 text-xs font-bold text-[#166534]"
                  >
                    {t.aiGuest.registerBtn}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={analyzing}
                onClick={handleAnalyze}
                className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] disabled:opacity-60 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{t.aiGuest.analyzing}</span>
                  </>
                ) : (
                  <>
                    <ScanSearch className="h-4 w-4" aria-hidden="true" />
                    <span>{t.aiGuest.analyzeBtn}</span>
                  </>
                )}
              </button>
            )}

            <div ref={resultSectionRef} className="space-y-3">
              {analyzeError && (
                <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                  {analyzeError}
                </p>
              )}

              {analyzing && (
                <div className="rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4 text-center">
                  <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#166534]" aria-hidden="true" />
                  <p className="mt-2 text-xs font-semibold text-[#111827]">{t.aiGuest.analyzing}</p>
                </div>
              )}

              {result && !analyzing && (
                <div className="rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StatusBadge status={result.severity} />
                    <span className="shrink-0 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-xs font-bold text-[#166534] tabular-nums">
                      {result.confidence}% {t.aiGuest.confidence}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldAlert className="h-5 w-5 text-[#D97706] shrink-0" aria-hidden="true" />
                    <div>
                      <p className="text-[11px] font-bold text-[#166534]">
                        Detected Crop: {tCrop(result.detectedCrop)}
                      </p>
                      <h4 className="font-heading text-sm sm:text-base font-extrabold text-[#111827]">
                        {tDisease(result.diseaseName)}
                      </h4>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white border border-[#E2E8E2] p-3 space-y-2">
                    <p className="text-xs font-bold text-[#166534]">{t.aiGuest.remedyTitle}</p>
                    {result.preventionSteps.length > 0 ? (
                      <ul className="space-y-1.5">
                        {result.preventionSteps.map((step, idx) => {
                          const checked = Boolean(checkedSteps[idx]);
                          return (
                            <li key={idx}>
                              <label className="flex items-start gap-2 text-xs text-[#111827] cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                  }
                                  className="mt-0.5 h-3.5 w-3.5 rounded border-[#166534] text-[#166534]"
                                />
                                <span className={checked ? 'line-through opacity-75' : ''}>{step}</span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-xs leading-relaxed text-[#111827]">{result.recommendedAction}</p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
