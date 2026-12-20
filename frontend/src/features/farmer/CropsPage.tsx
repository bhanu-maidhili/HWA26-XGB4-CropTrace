import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Plus, Sprout, Trash2, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { DeleteConfirmModal } from '../../components/DeleteConfirmModal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { Crop } from '../../data/types';
import { formatDateShort } from '../../utils/format';
import { translateKnownText } from '../../utils/translateData';

const COMMON_CROP_NAMES = [
  'Guntur Sannam Chilli',
  'BPT-5204 Sona Masoori Paddy',
  'Cotton',
  'Turmeric',
  'Tomato',
  'Bengal Gram',
  'Groundnut',
];
const COMMON_VARIETIES = [
  'Sannam S4',
  'Teja S17',
  'BPT-5204',
  'Narasimha Bt',
  'Duggirala Finger',
  'Desi Hybrid',
];

export function CropsPage() {
  const { data, addCrop, deleteCrop, addCultivationRecord } = useAppData();
  const { lang, t, tCrop, tVariety, tPlot } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [addOpen, setAddOpen] = useState(false);
  const [recordTarget, setRecordTarget] = useState<Crop | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Crop | null>(null);
  const [toastMsg, setToastMsg] = useState('');
  const [cropError, setCropError] = useState('');

  const [name, setName] = useState('Guntur Sannam Chilli');
  const [variety, setVariety] = useState('Sannam S4');
  const [landId, setLandId] = useState(data.lands[0]?.id || 'LND-101');
  const [areaAcres, setAreaAcres] = useState('1.0');
  const [sowingDate, setSowingDate] = useState('2026-11-01');
  const [expectedHarvestDate, setExpectedHarvestDate] = useState('2027-03-10');

  const [activity, setActivity] = useState('');
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10));
  const [recNotes, setRecNotes] = useState('');

  useEffect(() => {
    if (data.lands.length > 0 && !data.lands.some((l) => l.id === landId)) {
      setLandId(data.lands[0].id);
    }
  }, [data.lands, landId]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setAddOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleRegisterCrop = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAcres = Number(areaAcres);
    if (!name.trim() || !variety.trim() || !landId) {
      setCropError(t.pages.crops.requiredErr);
      return;
    }
    if (!Number.isFinite(parsedAcres) || parsedAcres <= 0) {
      setCropError(t.pages.crops.acresPositiveErr);
      return;
    }
    if (expectedHarvestDate && sowingDate && expectedHarvestDate < sowingDate) {
      setCropError(t.pages.crops.dateOrderErr);
      return;
    }
    setCropError('');
    addCrop({
      name: name.trim(),
      variety: variety.trim(),
      landId,
      areaAcres: parsedAcres,
      sowingDate,
      expectedHarvestDate,
      status: 'Growing',
    });
    setAddOpen(false);
  };

  const handleAddRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recordTarget || !activity.trim()) return;
    addCultivationRecord(recordTarget.id, {
      date: recDate,
      activity: activity.trim(),
      notes: recNotes.trim() || 'Field log updated.',
    });
    setActivity('');
    setRecNotes('');
    setRecordTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">{t.pages.crops.title}</h1>
            <p className="text-sm text-[#4B5563]">{t.pages.crops.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.crops} />
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition"
          >
            <Plus className="h-4 w-4" />
            {t.pages.crops.addBtn}
          </button>
        </div>
      </div>

      {toastMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-2xl border border-[#047857]/30 bg-[#D1FAE5] px-4 py-3 text-xs sm:text-sm font-semibold text-[#047857]"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            {toastMsg}
          </span>
          <button type="button" aria-label="Dismiss" onClick={() => setToastMsg('')} className="p-1">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="space-y-4">
        {data.crops.map((crop) => {
          const land = data.lands.find((l) => l.id === crop.landId);
          return (
            <section
              key={crop.id}
              className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card"
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E2E8E2] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
                      <Sprout className="h-4 w-4" />
                    </span>
                    <h2 className="font-heading text-lg font-bold text-[#111827]">{tCrop(crop.name)}</h2>
                    <StatusBadge status={crop.status} />
                  </div>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    {t.pages.crops.varietyLabel}: <strong className="text-[#111827]">{tVariety(crop.variety)}</strong> • {t.pages.crops.plotLabel}:{' '}
                    <strong className="text-[#111827]">
                      {land ? `${tPlot(land.name)} (${land.surveyNo})` : crop.landId}
                    </strong>{' '}
                    • {crop.areaAcres} {t.units.acres}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] px-3 py-2">
                    <span className="text-[#4B5563] block">{t.pages.crops.sowingDate}</span>
                    <strong className="text-[#111827]">{formatDateShort(crop.sowingDate, lang)}</strong>
                  </div>
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] px-3 py-2">
                    <span className="text-[#4B5563] block">{t.pages.crops.harvestSchedule}</span>
                    <strong className="text-[#166534]">
                      {formatDateShort(crop.expectedHarvestDate, lang)}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRecordTarget(crop)}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#166534] px-3 py-2 text-xs font-bold text-[#166534] hover:bg-[#DCFCE7]/50 transition"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {t.pages.crops.addLog}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${crop.name}`}
                    onClick={() => setDeleteTarget(crop)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] transition"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563] mb-2.5">
                  {t.pages.crops.timelineTitle} ({crop.records.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {crop.records.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[#111827]">{translateKnownText(rec.activity, lang)}</strong>
                        <span className="inline-flex items-center gap-1 text-[#4B5563]">
                          <Calendar className="h-3 w-3" />
                          {formatDateShort(rec.date, lang)}
                        </span>
                      </div>
                      <p className="mt-1 text-[#4B5563]">{translateKnownText(rec.notes, lang)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      {/* Register Crop Modal */}
      {addOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setAddOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
              <h2 className="font-heading text-lg font-bold text-[#111827]">{t.pages.crops.registerCropTitle}</h2>
              <button
                type="button"
                aria-label="Close register crop modal"
                onClick={() => setAddOpen(false)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleRegisterCrop} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.pages.crops.cropNameCustom}
                </label>
                <input
                  type="text"
                  list="crop-name-suggestions"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.pages.crops.selectOrTypeCrop}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                />
                <datalist id="crop-name-suggestions">
                  {Array.from(new Set([...COMMON_CROP_NAMES, ...data.crops.map((c) => c.name)])).map((opt) => (
                    <option key={opt} value={opt} />
                  ))}
                </datalist>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.crops.varietyCustom}
                  </label>
                  <input
                    type="text"
                    list="crop-variety-suggestions"
                    required
                    value={variety}
                    onChange={(e) => setVariety(e.target.value)}
                    placeholder={t.pages.crops.selectOrTypeVariety}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                  <datalist id="crop-variety-suggestions">
                    {Array.from(new Set([...COMMON_VARIETIES, ...data.crops.map((c) => c.variety)])).map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.crops.acresLabel}</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={areaAcres}
                    onChange={(e) => setAreaAcres(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.crops.selectLand}</label>
                <select
                  value={landId}
                  onChange={(e) => setLandId(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                >
                  {data.lands.map((l) => (
                    <option key={l.id} value={l.id}>
                      {tPlot(l.name)} ({t.pages.lands.surveyNo} {l.surveyNo} — {l.areaAcres} {t.units.acres})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.crops.sowingDate}</label>
                  <input
                    type="date"
                    required
                    value={sowingDate}
                    onChange={(e) => setSowingDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.crops.harvestSchedule}
                  </label>
                  <input
                    type="date"
                    required
                    value={expectedHarvestDate}
                    onChange={(e) => setExpectedHarvestDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              {cropError && (
                <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                  {cropError}
                </p>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
              >
                {t.pages.crops.saveCropReg}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Add Cultivation Record Modal */}
      {recordTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setRecordTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
              <h2 className="font-heading text-lg font-bold text-[#111827]">
                {t.pages.crops.logRecordTitle} — {tCrop(recordTarget.name)}
              </h2>
              <button
                type="button"
                aria-label="Close cultivation record modal"
                onClick={() => setRecordTarget(null)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddRecord} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.crops.dateLabel}</label>
                <input
                  type="date"
                  required
                  value={recDate}
                  onChange={(e) => setRecDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.crops.activityLabel}</label>
                <input
                  type="text"
                  required
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  placeholder={t.pages.crops.activityPlaceholder}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.crops.notesLabel}</label>
                <textarea
                  rows={2}
                  value={recNotes}
                  onChange={(e) => setRecNotes(e.target.value)}
                  placeholder={t.pages.crops.notesPlaceholder}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
              >
                {t.pages.crops.saveRecordBtn}
              </button>
            </form>
          </div>
        </div>
      )}

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        itemLabel={deleteTarget ? `${tCrop(deleteTarget.name)} (${tVariety(deleteTarget.variety)})` : ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          const label = tCrop(deleteTarget.name);
          deleteCrop(deleteTarget.id);
          setDeleteTarget(null);
          setToastMsg(`${t.pages.crops.deletedToastPrefix} "${label}" ${t.pages.crops.deletedToastSuffix}`);
        }}
      />
    </div>
  );
}
