import { useState } from 'react';
import { CheckCircle2, Eye, ScanSearch, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { DiseaseReport } from '../../data/types';
import { formatDateShort } from '../../utils/format';

export function DiseaseHistoryPage() {
  const { data, toggleDiseaseResolved } = useAppData();
  const { lang, t, tCrop, tDisease, tPlot } = useLanguage();
  const [selectedReport, setSelectedReport] = useState<DiseaseReport | null>(null);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">{t.pages.diseaseHistory.title}</h1>
            <p className="text-sm text-[#4B5563]">{t.pages.diseaseHistory.subtitle}</p>
          </div>
        </div>
        <Link
          to="/farmer/disease-detect"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition self-start"
        >
          <ScanSearch className="h-4 w-4" />
          {t.pages.diseaseHistory.newScan}
        </Link>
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
                  alt={rep.diseaseName}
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
                <h2 className="font-heading text-base font-bold text-[#111827]">
                  {tDisease(rep.diseaseName)}
                </h2>
                <p className="text-xs text-[#4B5563] mt-0.5">
                  {tCrop(rep.cropName)} • {tPlot(rep.landName)}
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

            <div className="border-t border-[#E2E8E2] px-4 py-3 flex items-center justify-between gap-2">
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

      {/* Previous Report Modal */}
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
                onClick={() => setSelectedReport(null)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={selectedReport.imageUrl}
              alt={selectedReport.diseaseName}
              className="mt-4 h-44 w-full rounded-xl object-cover border border-[#E2E8E2]"
            />
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <StatusBadge status={selectedReport.resolved ? 'Resolved' : selectedReport.severity} />
                <span className="text-xs font-bold text-[#166534]">
                  {selectedReport.confidence}% {t.extra.confidenceLabel}
                </span>
              </div>
              <h3 className="font-heading text-lg font-bold text-[#111827]">
                {tDisease(selectedReport.diseaseName)}
              </h3>
              <p className="text-xs text-[#4B5563]">
                {tCrop(selectedReport.cropName)} • {tPlot(selectedReport.landName)} •{' '}
                {formatDateShort(selectedReport.detectedAt, lang)}
              </p>
              <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3 text-xs text-[#111827]">
                <strong className="block text-[#166534] mb-1">{t.extra.recommendedAction}</strong>
                {lang === 'en'
                  ? selectedReport.recommendedAction
                  : (t.pages.disease.remedyByDisease as Record<string, { action: string }>)[selectedReport.diseaseName]?.action ??
                    t.pages.disease.remedyBySeverity[selectedReport.severity]?.[0] ??
                    selectedReport.recommendedAction}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
