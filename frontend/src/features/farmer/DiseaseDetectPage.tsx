import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Eye, Loader2, ScanSearch, Sprout, Upload, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { DiseaseReport } from '../../data/types';
import { DiseasePrediction } from '../../services/farmService';
import { formatDateShort } from '../../utils/format';
import { compressCanvasToMaxKB, compressImageToMaxKB } from '../../utils/imageCompress';

export function DiseaseDetectPage() {
  const { data, analyzePlantImage, saveDiseaseReport, toggleDiseaseResolved } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop, tDisease } = useLanguage();
  const location = useLocation();
  const isBuyer = user?.role === 'buyer';

  const [previewUrl, setPreviewUrl] = useState('/images/chilli-leaf.jpg');
  const [fileName, setFileName] = useState('chilli-leaf.jpg');
  const [analyzing, setAnalyzing] = useState(false);
  const [prediction, setPrediction] = useState<DiseasePrediction | null>(null);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [savedReport, setSavedReport] = useState(false);
  const [analysisError, setAnalysisError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [selectedReport, setSelectedReport] = useState<DiseaseReport | null>(null);
  const resultSectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  useEffect(() => {
    if (cameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraOpen]);

  useEffect(() => {
    if (location.hash === '#history') {
      document.getElementById('history')?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [location.hash]);

  useEffect(() => {
    if (analyzing || prediction) {
      resultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [analyzing, prediction]);

  const runAnalysis = async (imageSource: string, imgName: string) => {
    setAnalyzing(true);
    setPrediction(null);
    setCheckedSteps({});
    setSavedReport(false);
    setAnalysisError('');
    try {
      const result = await analyzePlantImage(undefined, imgName, {
        imageSource,
        saveReport: !isBuyer,
      });
      setPrediction(result);
      if (result.savedReportId) {
        setSavedReport(true);
      }
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : t.extra.analyzeError);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFileName(file.name);
    setPrediction(null);
    setSavedReport(false);
    setAnalysisError('');
    setCameraError('');
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPreviewUrl(compressed);
    } catch {
      setAnalysisError(t.extra.imageProcessError);
    }
  };

  const handleNativeCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    setCameraError('');
    const nextName = file.name || 'rear-camera-capture.jpg';
    setFileName(nextName);
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPreviewUrl(compressed);
      await runAnalysis(compressed, nextName);
    } catch {
      setAnalysisError(t.extra.cameraProcessError);
    }
  };

  const handleOpenRearCamera = async () => {
    setCameraError('');
    setAnalysisError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.pages.disease.cameraUnsupported);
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
      setCameraError(t.pages.disease.cameraDenied);
    }
  };

  const handleCapturePhoto = async () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      stopCamera();
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const compressed = compressCanvasToMaxKB(canvas, 280);
    const captureName = 'rear-camera-capture.jpg';
    setPreviewUrl(compressed);
    setFileName(captureName);
    stopCamera();
    await runAnalysis(compressed, captureName);
  };

  const handleAnalyse = async () => {
    await runAnalysis(previewUrl, fileName);
  };

  const handleSaveReport = () => {
    if (!prediction) return;
    const matchedCrop = data.crops.find((c) =>
      c.name.toLowerCase().includes(prediction.detectedCrop.toLowerCase())
    );
    const matchedLand = matchedCrop
      ? data.lands.find((l) => l.id === matchedCrop.landId)
      : data.lands[0];
    saveDiseaseReport({
      cropId: matchedCrop?.id || '',
      landId: matchedLand?.id || '',
      cropName: prediction.detectedCrop,
      landName: matchedLand ? `${matchedLand.name} (${matchedLand.surveyNo})` : 'Auto-Detected Scan',
      imageUrl: previewUrl,
      diseaseName: prediction.diseaseName,
      confidence: prediction.confidence,
      severity: prediction.severity,
      recommendedAction: prediction.recommendedAction,
      preventionSteps: prediction.preventionSteps,
      resolved: prediction.severity === 'Healthy',
    });
    setSavedReport(true);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: AI Disease Detection */}
      <div className="space-y-6 max-w-5xl">
        <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <BackToDashboard />
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
                {t.pages.disease.title}
              </h1>
              <p className="text-sm text-[#4B5563]">
                {t.pages.disease.subtitle}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <PageVoiceButton text={t.voiceScripts.diseaseDetect} />
            {!isBuyer && (
              <a
                href="#history"
                className="inline-flex min-h-[42px] items-center rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2 text-xs font-bold text-[#111827] transition"
              >
                {t.pages.disease.viewHistory} ({data.diseaseReports.length})
              </a>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Upload & Controls Card */}
          <section className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card space-y-4">
            <div className="rounded-xl border border-[#DCFCE7] bg-[#F8FAF8] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#166534]">
              <Sprout className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.pages.disease.autoIdentifyHint}</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-[#111827]">{t.pages.disease.leafImage}</label>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewUrl('/images/chilli-leaf.jpg');
                    setFileName('chilli-leaf.jpg');
                    setPrediction(null);
                    setSavedReport(false);
                  }}
                  className="text-xs font-semibold text-[#166534] hover:underline"
                >
                  {t.pages.disease.useSample}
                </button>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8]">
                <img
                  src={previewUrl}
                  alt={t.extra.leafPreviewAlt}
                  className="h-56 w-full object-cover"
                />
              </div>

              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="flex min-h-[44px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#166534] bg-[#F8FAF8] px-3 py-2.5 text-xs font-bold text-[#166534] hover:bg-[#DCFCE7]/50 transition text-center">
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{t.pages.disease.uploadImage}</span>
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={handleOpenRearCamera}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#166534] bg-[#DCFCE7]/40 px-3 py-2.5 text-xs font-bold text-[#166534] hover:bg-[#DCFCE7] transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                >
                  <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.pages.disease.scanRearCamera}</span>
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-[#4B5563] truncate">{fileName}</p>
            </div>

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

            {analysisError && (
              <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                {analysisError}
              </p>
            )}

            <button
              type="button"
              disabled={analyzing}
              onClick={handleAnalyse}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 py-3 text-sm font-bold text-white transition"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t.pages.disease.analysing}
                </>
              ) : (
                <>
                  <ScanSearch className="h-4 w-4" />
                  {t.pages.disease.analyseBtn}
                </>
              )}
            </button>
          </section>

          {/* Prediction Result Card */}
          <section ref={resultSectionRef} className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card flex flex-col justify-between">
            <div>
              <h2 className="font-heading text-lg font-bold text-[#111827]">{t.pages.disease.resultTitle}</h2>
              <p className="text-xs text-[#4B5563]">{t.pages.disease.resultSub}</p>

              {!prediction && !analyzing && (
                <div className="mt-8 rounded-2xl border border-dashed border-[#E2E8E2] bg-[#F8FAF8] p-8 text-center">
                  <ScanSearch className="mx-auto h-9 w-9 text-[#166534]/60" />
                  <p className="mt-3 text-sm font-semibold text-[#111827]">{t.pages.disease.readyTitle}</p>
                  <p className="mt-1 text-xs text-[#4B5563]">{t.pages.disease.readyDesc}</p>
                </div>
              )}

              {analyzing && (
                <div className="mt-8 rounded-2xl bg-[#F8FAF8] p-8 text-center">
                  <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#166534]" />
                  <p className="mt-3 text-sm font-semibold text-[#111827]">{t.pages.disease.inspecting}</p>
                </div>
              )}

              {prediction && !analyzing && (() => {
                const remedyMap = t.pages.disease.remedyByDisease as Record<
                  string,
                  { action: string; steps: string[] }
                >;
                const presetRemedy = remedyMap[prediction.diseaseName];
                const displaySteps =
                  lang === 'en'
                    ? prediction.preventionSteps
                    : presetRemedy?.steps ?? t.pages.disease.remedyBySeverity[prediction.severity];
                const displayAction =
                  lang === 'en'
                    ? prediction.recommendedAction
                    : presetRemedy?.action ?? displaySteps.join(' ');
                return (
                <div className="mt-5 space-y-4">
                  <div className="rounded-2xl border border-[#E2E8E2] bg-[#F8FAF8] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={prediction.severity} />
                      <div className="flex flex-wrap items-center gap-2">
                        <PageVoiceButton
                          text={[
                            `${tCrop(prediction.detectedCrop)}.`,
                            `${tDisease(prediction.diseaseName)}.`,
                            `${prediction.confidence}% ${t.pages.disease.confidence}.`,
                            ...displaySteps,
                          ].join(' ')}
                        />
                        <span className="rounded-full bg-[#DCFCE7] px-3 py-0.5 text-xs font-bold text-[#166534] tabular-nums">
                          {prediction.confidence}% {t.pages.disease.confidence}
                        </span>
                      </div>
                    </div>
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#E2E8E2] px-2.5 py-1 text-xs font-bold text-[#166534]">
                      <Sprout className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.pages.disease.detectedCropLabel}: {tCrop(prediction.detectedCrop)}
                    </p>
                    <h3 className="mt-2 font-heading text-xl font-extrabold text-[#111827]">
                      {tDisease(prediction.diseaseName)}
                    </h3>
                  </div>

                  <div className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-4 space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#166534]">
                      {t.pages.disease.treatmentPlanTitle}
                    </p>
                    {displaySteps.length > 0 ? (
                      <ul className="space-y-2">
                        {displaySteps.map((step, idx) => {
                          const checked = Boolean(checkedSteps[idx]);
                          return (
                            <li key={idx}>
                              <label
                                className={`flex items-start gap-2.5 rounded-xl border p-2.5 text-xs sm:text-sm cursor-pointer transition ${
                                  checked
                                    ? 'border-[#166534]/40 bg-[#DCFCE7]/50 text-[#14532D]'
                                    : 'border-[#E2E8E2] bg-[#F8FAF8] text-[#111827] hover:border-[#166534]/40'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }))
                                  }
                                  className="mt-0.5 h-4 w-4 rounded border-[#166534] text-[#166534] focus:ring-[#166534]"
                                />
                                <span className={checked ? 'line-through opacity-80' : ''}>{step}</span>
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    ) : (
                      <p className="text-sm leading-relaxed text-[#111827]">
                        {displayAction}
                      </p>
                    )}
                  </div>
                </div>
                );
              })()}
            </div>

            {!isBuyer && prediction && !analyzing && (
              <div className="mt-5 pt-4 border-t border-[#E2E8E2] flex items-center justify-between gap-3">
                {savedReport ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#059669]">
                    <CheckCircle2 className="h-4 w-4" />
                    {t.pages.disease.savedMsg}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={handleSaveReport}
                    className="w-full rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
                  >
                    {t.pages.disease.saveBtn}
                  </button>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Section 2: Merged Disease History */}
      {!isBuyer && (
      <section id="history" className="space-y-4 pt-2">
        <div className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card">
          <h2 className="font-heading text-xl font-extrabold text-[#111827]">
            {t.pages.diseaseHistory.title}
          </h2>
          <p className="text-sm text-[#4B5563]">{t.pages.diseaseHistory.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.diseaseReports.map((rep) => (
            <article
              key={rep.id}
              className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] overflow-hidden shadow-card flex flex-col justify-between"
            >
              <div>
                <div className="relative h-40 bg-[#F1F5F1]">
                  <img
                    src={rep.imageUrl}
                    alt={tDisease(rep.diseaseName)}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <StatusBadge status={rep.resolved ? 'Resolved' : rep.severity} />
                  </div>
                  <span className="absolute right-3 top-3 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-[#166534] shadow-sm tabular-nums">
                    {rep.confidence}% {t.pages.diseaseHistory.match}
                  </span>
                </div>

                <div className="p-4">
                  <h3 className="font-heading text-base font-bold text-[#111827]">
                    {tDisease(rep.diseaseName)}
                  </h3>
                  <p className="text-xs text-[#4B5563] mt-0.5">
                    {tCrop(rep.cropName)} • {Object.entries(t.plots).reduce((s, [k, v]) => s.split(k).join(v), rep.landName)}
                  </p>
                  <p className="mt-2 text-xs text-[#111827] line-clamp-2">
                    {lang === 'en'
                      ? rep.recommendedAction
                      : (t.pages.disease.remedyByDisease as Record<string, { action: string }>)[rep.diseaseName]?.action ??
                        t.pages.disease.remedyBySeverity[rep.severity]?.[0] ??
                        rep.recommendedAction}
                  </p>
                  <p className="mt-2 text-[11px] text-[#4B5563]">
                    {t.pages.diseaseHistory.detected}: {formatDateShort(rep.detectedAt, lang)}
                  </p>
                </div>
              </div>

              <div className="border-t border-[#E2E8E2] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedReport(rep)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-1.5 text-xs font-semibold text-[#111827]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  {t.pages.diseaseHistory.viewReport}
                </button>
                <button
                  type="button"
                  onClick={() => toggleDiseaseResolved(rep.id)}
                  className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    rep.resolved
                      ? 'bg-[#F1F5F1] text-[#4B5563] hover:bg-[#E2E8E2]'
                      : 'bg-[#DCFCE7] text-[#166534] hover:bg-[#DCFCE7]/80'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {rep.resolved ? t.pages.diseaseHistory.resolved : t.pages.diseaseHistory.markResolved}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
      )}

      <Modal
        open={cameraOpen}
        onClose={stopCamera}
        title={t.pages.disease.rearCameraTitle}
        subtitle={t.pages.disease.rearCameraSub}
      >
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-[#166534] bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="h-64 sm:h-72 w-full object-cover"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleCapturePhoto}
              className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition active:scale-[0.98]"
            >
              <Camera className="h-4 w-4" aria-hidden="true" />
              <span>{t.pages.disease.capturePhoto}</span>
            </button>
            <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2.5 text-xs font-bold text-[#111827] transition">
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
          </div>
        </div>
      </Modal>

      {selectedReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setSelectedReport(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
              <h2 className="font-heading text-lg font-bold text-[#111827]">
                {t.pages.diseaseHistory.reportTitle} ({selectedReport.id})
              </h2>
              <button
                type="button"
                aria-label="Close detection report"
                onClick={() => setSelectedReport(null)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={selectedReport.imageUrl}
              alt={tDisease(selectedReport.diseaseName)}
              className="mt-4 h-44 w-full rounded-xl object-cover border border-[#E2E8E2]"
            />
            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between">
                <StatusBadge status={selectedReport.resolved ? 'Resolved' : selectedReport.severity} />
                <span className="text-xs font-bold text-[#166534] tabular-nums">
                  {selectedReport.confidence}% {t.pages.diseaseHistory.match}
                </span>
              </div>
              <p className="font-heading text-base font-bold text-[#111827]">
                {tDisease(selectedReport.diseaseName)}
              </p>
              <p className="text-xs text-[#4B5563]">
                {tCrop(selectedReport.cropName)} • {Object.entries(t.plots).reduce((s, [k, v]) => s.split(k).join(v), selectedReport.landName)}
              </p>
              <p className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3 text-xs text-[#111827]">
                {lang === 'en'
                  ? selectedReport.recommendedAction
                  : (t.pages.disease.remedyByDisease as Record<string, { action: string }>)[selectedReport.diseaseName]?.action ??
                    t.pages.disease.remedyBySeverity[selectedReport.severity]?.[0] ??
                    selectedReport.recommendedAction}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
