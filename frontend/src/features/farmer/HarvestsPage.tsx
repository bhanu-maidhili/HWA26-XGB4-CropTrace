import React, { useEffect, useState } from 'react';
import { CheckCircle2, Package, Plus, QrCode, Trash2, Upload, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { DeleteConfirmModal } from '../../components/DeleteConfirmModal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { QRModal } from '../../components/QRModal';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { HarvestBatch, QualityGrade } from '../../data/types';
import { formatDateShort, formatNumberIN, kgToQuintals } from '../../utils/format';
import { compressImageToMaxKB } from '../../utils/imageCompress';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { translateKnownText } from '../../utils/translateData';

const CUSTOM_CROP_OPTION = '__custom__';
const COMMON_HARVEST_CROPS = [
  'Guntur Sannam Chilli',
  'BPT-5204 Sona Masoori Paddy',
  'Cotton',
  'Turmeric',
  'Tomato',
];

export function HarvestsPage() {
  const { data, createHarvestBatch, deleteHarvestBatch, logQrEvent } = useAppData();
  const { lang, t, tCrop, tVariety, tPlot, tStatus } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [createOpen, setCreateOpen] = useState(false);
  const [qrBatch, setQrBatch] = useState<HarvestBatch | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HarvestBatch | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  const [cropId, setCropId] = useState(data.crops[0]?.id || CUSTOM_CROP_OPTION);
  const [customCropName, setCustomCropName] = useState('');
  const [customVariety, setCustomVariety] = useState('');
  const [quantityKg, setQuantityKg] = useState('800');
  const [grade, setGrade] = useState<QualityGrade>('Grade A');
  const [harvestDate, setHarvestDate] = useState(new Date().toISOString().slice(0, 10));
  const [moisturePercent, setMoisturePercent] = useState('10.5');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (cropId !== CUSTOM_CROP_OPTION && data.crops.length > 0 && !data.crops.some((c) => c.id === cropId)) {
      setCropId(data.crops[0].id);
    }
  }, [data.crops, cropId]);

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPhotos([compressed]);
    } catch {
      // ignore invalid image
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const isCustom = cropId === CUSTOM_CROP_OPTION;
    if (isCustom && !customCropName.trim()) {
      setFormError(t.pages.harvests.customCropError);
      return;
    }
    const qty = Number(quantityKg);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormError(t.pages.harvests.qtyError);
      return;
    }
    const moisture = moisturePercent.trim() ? Number(moisturePercent) : undefined;
    if (moisture !== undefined && (!Number.isFinite(moisture) || moisture < 0 || moisture > 100)) {
      setFormError(t.pages.harvests.moistureError);
      return;
    }
    setFormError('');
    createHarvestBatch({
      cropId: isCustom ? '' : cropId,
      customCropName: isCustom ? customCropName.trim() : undefined,
      customVariety: isCustom ? customVariety.trim() || 'Standard' : undefined,
      quantityKg: qty,
      grade,
      harvestDate,
      photos,
      notes,
      moisturePercent: moisture,
    });
    setCreateOpen(false);
    setNotes('');
    setCustomCropName('');
    setCustomVariety('');
    setPhotos([]);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.pages.harvests.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.pages.harvests.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.harvests} />
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition"
          >
            <Plus className="h-4 w-4" />
            {t.pages.harvests.createBtn}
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

      {/* Batch History */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {data.batches.map((batch) => {
          const land = data.lands.find((l) => l.id === batch.landId);
          return (
            <article
              key={batch.id}
              className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] overflow-hidden shadow-card flex flex-col justify-between"
            >
              <div className="flex flex-col sm:flex-row">
                <img
                  src={resolvePhotoSrc(batch.photos[0])}
                  onError={onPhotoError}
                  alt={batch.cropName}
                  loading="lazy"
                  className="h-40 sm:h-auto sm:w-40 shrink-0 object-cover bg-[#EEF2EE]"
                />
                <div className="p-4 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#166534] bg-[#DCFCE7] px-2.5 py-0.5 rounded-md">
                      {batch.id}
                    </span>
                    <StatusBadge status={batch.grade} />
                  </div>
                  <h2 className="mt-2 font-heading text-base font-bold text-[#111827]">
                    {tCrop(batch.cropName)}
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    {tVariety(batch.variety)} • {land ? `${tPlot(land.name)} (${land.surveyNo})` : batch.landId}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#111827] tabular-nums">
                    <span className="inline-flex items-center gap-1 font-bold">
                      <Package className="h-3.5 w-3.5 text-[#166534]" />
                      {formatNumberIN(batch.quantityKg)} {t.units.kg} ({kgToQuintals(batch.quantityKg, t.units.qtl)})
                    </span>
                    <span className="text-[#4B5563]">
                      {t.pages.harvests.harvestedOn}: {formatDateShort(batch.harvestDate, lang)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs text-[#4B5563] line-clamp-2">{translateKnownText(batch.notes, lang)}</p>
                </div>
              </div>

              <div className="border-t border-[#E2E8E2] px-4 py-2.5 flex items-center justify-between gap-2 bg-[#F8FAF8]">
                <Link
                  to={`/trace/${batch.id}`}
                  className="text-xs font-semibold text-[#166534] hover:underline"
                >
                  {t.pages.harvests.viewPublicTrace}
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={`Delete batch ${batch.id}`}
                    onClick={() => setDeleteTarget(batch)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrBatch(batch)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white transition"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    {t.pages.harvests.printQr}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Harvest Batch Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
              <h2 className="font-heading text-lg font-bold text-[#111827]">{t.pages.harvests.modalTitle}</h2>
              <button
                type="button"
                aria-label="Close create harvest batch modal"
                onClick={() => setCreateOpen(false)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.pages.harvests.selectCrop}
                </label>
                <select
                  value={cropId}
                  onChange={(e) => {
                    setCropId(e.target.value);
                    setFormError('');
                  }}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                >
                  {data.crops.map((c) => (
                    <option key={c.id} value={c.id}>
                      {tCrop(c.name)} ({tVariety(c.variety)})
                    </option>
                  ))}
                  <option value={CUSTOM_CROP_OPTION}>{t.pages.harvests.otherCustomCrop}</option>
                </select>
              </div>
              {cropId === CUSTOM_CROP_OPTION && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-[#DCFCE7] bg-[#F8FAF8] p-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      {t.pages.harvests.customCropName}
                    </label>
                    <input
                      type="text"
                      list="harvest-custom-crops"
                      required
                      value={customCropName}
                      onChange={(e) => setCustomCropName(e.target.value)}
                      placeholder="e.g. Turmeric"
                      className="w-full rounded-xl border border-[#E2E8E2] bg-white px-3 py-2 text-sm"
                    />
                    <datalist id="harvest-custom-crops">
                      {COMMON_HARVEST_CROPS.map((opt) => (
                        <option key={opt} value={opt} />
                      ))}
                    </datalist>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#111827] mb-1">
                      {t.pages.harvests.customVariety}
                    </label>
                    <input
                      type="text"
                      value={customVariety}
                      onChange={(e) => setCustomVariety(e.target.value)}
                      placeholder="e.g. Duggirala Finger"
                      className="w-full rounded-xl border border-[#E2E8E2] bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.harvests.quantityKg}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quantityKg}
                    onChange={(e) => setQuantityKg(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.harvests.grade}
                  </label>
                  <select
                    value={grade}
                    onChange={(e) => setGrade(e.target.value as QualityGrade)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  >
                    <option value="Grade A">{tStatus('Grade A')}</option>
                    <option value="Grade B">{tStatus('Grade B')}</option>
                    <option value="Grade C">{tStatus('Grade C')}</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.harvests.harvestDate}
                  </label>
                  <input
                    type="date"
                    required
                    value={harvestDate}
                    onChange={(e) => setHarvestDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.harvests.moisture}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={moisturePercent}
                    onChange={(e) => setMoisturePercent(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.pages.harvests.notes}
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t.pages.harvests.notesPlaceholder}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#166534] bg-[#F8FAF8] py-2.5 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7]/40">
                <Upload className="h-3.5 w-3.5" />
                {photos.length > 0 ? t.pages.harvests.changePhoto : t.pages.harvests.uploadPhoto}
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {photos[0] && (
                <div className="flex items-center justify-between rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2">
                  <img src={photos[0]} alt="Harvest preview" className="h-12 w-16 rounded-lg object-cover" />
                  <button
                    type="button"
                    onClick={() => setPhotos([])}
                    className="text-xs font-semibold text-[#DC2626] hover:underline px-2"
                  >
                    {t.pages.harvests.removePhoto}
                  </button>
                </div>
              )}
              {formError && (
                <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                  {formError}
                </p>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
              >
                {t.pages.harvests.saveBatch}
              </button>
            </form>
          </div>
        </div>
      )}

      <QRModal
        open={Boolean(qrBatch)}
        onClose={() => setQrBatch(null)}
        code={qrBatch?.id || 'CT-104'}
        title={qrBatch ? tCrop(qrBatch.cropName) : ''}
        subtitle={
          qrBatch
            ? `${tVariety(qrBatch.variety)} • ${formatNumberIN(qrBatch.quantityKg)} ${t.units.kg} • ${tStatus(qrBatch.grade)}`
            : ''
        }
        kind="Harvest"
        onExport={logQrEvent}
      />

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        itemLabel={deleteTarget ? `${deleteTarget.id} — ${tCrop(deleteTarget.cropName)}` : ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteHarvestBatch(deleteTarget.id);
          setDeleteTarget(null);
          setToastMsg(t.pages.harvests.deletedToast);
        }}
      />
    </div>
  );
}
