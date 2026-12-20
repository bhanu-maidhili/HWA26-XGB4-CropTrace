import React, { useEffect, useState } from 'react';
import { Edit2, Eye, FileText, MapPin, Plus, QrCode, Upload, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { QRModal } from '../../components/QRModal';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { Land, LandDocument } from '../../data/types';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { isDemoUser } from '../../services/authService';
import { uploadMediaToStorage } from '../../services/supabaseDataService';
import { createId, formatDateShort } from '../../utils/format';
import { compressImageToMaxKB } from '../../utils/imageCompress';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { translateDistrictText, translateIrrigation, translateKnownText, translateSoil } from '../../utils/translateData';

const COMMON_PLOT_NAMES = [
  'East Canal Plot',
  'North Borewell Plot',
  'South Black Soil Plot',
  'Kakinada North Bund',
  'Riverbank Alluvial Plot',
];
const COMMON_SOIL_TYPES = [
  'Black Cotton & Clay Loam',
  'Alluvial Paddy Loam',
  'Red Sandy Loam',
  'Delta Clay Loam',
];
const COMMON_IRRIGATION_TYPES = [
  'Drip + Canal',
  'Canal Gravity Irrigation',
  'Borewell Drip',
  'Rainfed + Micro-Sprinkler',
];

export function LandsPage() {
  const { data, addLand, updateLand, logQrEvent } = useAppData();
  const { user } = useAuth();
  const { lang, t, tPlot } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();

  const [formOpen, setFormOpen] = useState(false);
  const [editingLand, setEditingLand] = useState<Land | null>(null);
  const [viewingLand, setViewingLand] = useState<Land | null>(null);
  const [qrLand, setQrLand] = useState<Land | null>(null);

  const [name, setName] = useState('');
  const [surveyNo, setSurveyNo] = useState('');
  const [areaAcres, setAreaAcres] = useState('1.5');
  const [village, setVillage] = useState('Anakapalli');
  const [district, setDistrict] = useState('Anakapalli District, Andhra Pradesh');
  const [soilType, setSoilType] = useState('Black Cotton & Clay Loam');
  const [irrigationType, setIrrigationType] = useState('Drip + Canal');
  const [photos, setPhotos] = useState<string[]>([]);
  const [documents, setDocuments] = useState<LandDocument[]>([]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      openAdd();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openAdd = () => {
    setEditingLand(null);
    setName('');
    setSurveyNo('');
    setAreaAcres('1.5');
    setVillage('Anakapalli');
    setDistrict('Anakapalli District, Andhra Pradesh');
    setSoilType('Black Cotton & Clay Loam');
    setIrrigationType('Drip + Canal');
    setPhotos([]);
    setDocuments([]);
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (land: Land) => {
    setEditingLand(land);
    setName(land.name);
    setSurveyNo(land.surveyNo);
    setAreaAcres(String(land.areaAcres));
    setVillage(land.village);
    setDistrict(land.district);
    setSoilType(land.soilType);
    setIrrigationType(land.irrigationType);
    setPhotos(land.photos);
    setDocuments(land.documents);
    setFormError('');
    setFormOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToMaxKB(file, 280);
      setPhotos((prev) => [compressed, ...prev]);
    } catch {
      // ignore invalid image
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    let url: string | undefined;
    if (user && !isDemoUser(user) && isSupabaseConfigured) {
      try {
        url = await uploadMediaToStorage(user.id, 'documents', file);
      } catch {
        // Keep local metadata if storage upload fails
      }
    }
    setDocuments((prev) => [
      ...prev,
      {
        id: createId('DOC'),
        name: file.name,
        type: 'Uploaded Land Record',
        uploadedAt: new Date().toISOString().slice(0, 10),
        ...(url ? { url } : {}),
      },
    ]);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedArea = Number(areaAcres);
    if (!name.trim() || !surveyNo.trim() || !village.trim() || !soilType.trim() || !irrigationType.trim()) {
      setFormError(t.pages.lands.fillRequiredErr);
      return;
    }
    if (!Number.isFinite(parsedArea) || parsedArea <= 0) {
      setFormError(t.pages.lands.areaPositiveErr);
      return;
    }
    setFormError('');
    const payload = {
      name: name.trim(),
      surveyNo: surveyNo.trim(),
      areaAcres: parsedArea,
      village: village.trim(),
      district: district.trim() || 'Anakapalli District, Andhra Pradesh',
      soilType: soilType.trim(),
      irrigationType: irrigationType.trim(),
      photos,
      documents,
    };
    if (editingLand) {
      updateLand(editingLand.id, payload);
    } else {
      const firstDocUrl = documents.find((d) => d.url)?.url || '';
      addLand(payload, firstDocUrl);
    }
    setFormOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">{t.pages.lands.title}</h1>
            <p className="text-sm text-[#4B5563]">{t.pages.lands.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.lands} />
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2.5 text-xs font-bold text-white transition"
          >
            <Plus className="h-4 w-4" />
            {t.pages.lands.addBtn}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {data.lands.map((land) => (
          <article
            key={land.id}
            className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] overflow-hidden shadow-card flex flex-col justify-between"
          >
            <div>
              <div className="relative h-44 bg-[#EEF2EE]">
                <img
                  src={resolvePhotoSrc(land.photos[0])}
                  onError={onPhotoError}
                  alt={land.name}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#166534] shadow-sm">
                  {land.id} • {t.pages.lands.surveyNo} {land.surveyNo}
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-[#166534] px-2.5 py-0.5 text-xs font-bold text-white">
                  {land.areaAcres} {t.units.acres}
                </span>
              </div>

              <div className="p-5">
                <h2 className="font-heading text-lg font-bold text-[#111827]">{tPlot(land.name)}</h2>
                <p className="mt-0.5 flex items-center gap-1 text-xs text-[#4B5563]">
                  <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                  {translateDistrictText(land.village, lang)}, {translateDistrictText(land.district, lang)}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-2.5">
                    <span className="text-[#4B5563] block">{t.pages.lands.soilType}</span>
                    <strong className="text-[#111827]">{translateSoil(land.soilType, lang)}</strong>
                  </div>
                  <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-2.5">
                    <span className="text-[#4B5563] block">{t.pages.lands.irrigation}</span>
                    <strong className="text-[#111827]">{translateIrrigation(land.irrigationType, lang)}</strong>
                  </div>
                </div>

                <div className="mt-3">
                  <p className="text-[11px] font-semibold uppercase text-[#4B5563] mb-1.5">
                    {t.pages.lands.documents} ({land.documents.length})
                  </p>
                  {land.documents.length === 0 ? (
                    <p className="text-xs text-[#4B5563]">{t.pages.lands.noDocsYet}</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {land.documents.map((doc) => (
                        <span
                          key={doc.id}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#F1F5F1] px-2.5 py-1 text-[11px] font-medium text-[#111827]"
                          title={translateKnownText(doc.type, lang)}
                        >
                          <FileText className="h-3 w-3 text-[#166534]" />
                          {doc.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-[#E2E8E2] px-5 py-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setViewingLand(land)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-1.5 text-xs font-semibold text-[#111827]"
              >
                <Eye className="h-3.5 w-3.5" />
                {t.pages.lands.viewDetails}
              </button>
              <button
                type="button"
                onClick={() => openEdit(land)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-1.5 text-xs font-semibold text-[#111827]"
              >
                <Edit2 className="h-3.5 w-3.5" />
                {t.pages.lands.editBtn}
              </button>
              <button
                type="button"
                onClick={() => setQrLand(land)}
                className="ml-auto inline-flex items-center gap-1 rounded-xl bg-[#DCFCE7] hover:bg-[#DCFCE7]/80 px-3 py-1.5 text-xs font-bold text-[#166534]"
              >
                <QrCode className="h-3.5 w-3.5" />
                {t.pages.lands.qrBtn}
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Add / Edit Land Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setFormOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
              <h2 className="font-heading text-lg font-bold text-[#111827]">
                {editingLand ? `${t.pages.lands.editBtn} ${tPlot(editingLand.name)}` : t.pages.lands.addBtn}
              </h2>
              <button
                type="button"
                aria-label="Close land form modal"
                onClick={() => setFormOpen(false)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">
                    {t.pages.lands.plotNameCustom}
                  </label>
                  <input
                    type="text"
                    list="land-plot-name-options"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t.pages.lands.selectOrTypePlot}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                  <datalist id="land-plot-name-options">
                    {Array.from(new Set([...COMMON_PLOT_NAMES, ...data.lands.map((l) => l.name)])).map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.lands.surveyNo}</label>
                  <input
                    type="text"
                    required
                    value={surveyNo}
                    onChange={(e) => setSurveyNo(e.target.value)}
                    placeholder="e.g. 151/B"
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.lands.areaAcres}</label>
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
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.lands.village}</label>
                  <input
                    type="text"
                    required
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.lands.soilType}</label>
                  <input
                    type="text"
                    list="soil-type-options"
                    required
                    value={soilType}
                    onChange={(e) => setSoilType(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                  <datalist id="soil-type-options">
                    {COMMON_SOIL_TYPES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.lands.irrigation}</label>
                  <input
                    type="text"
                    list="irrigation-type-options"
                    required
                    value={irrigationType}
                    onChange={(e) => setIrrigationType(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
                  />
                  <datalist id="irrigation-type-options">
                    {COMMON_IRRIGATION_TYPES.map((i) => (
                      <option key={i} value={i} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#166534] bg-[#F8FAF8] px-3 py-2.5 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7]/40">
                  <Upload className="h-3.5 w-3.5" />
                  {t.pages.lands.landPhoto}
                  <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D97706] bg-[#F8FAF8] px-3 py-2.5 text-xs font-semibold text-[#D97706] hover:bg-[#FEF3C7]/40">
                  <FileText className="h-3.5 w-3.5" />
                  {t.pages.lands.attach1b}
                  <input type="file" onChange={handleDocumentUpload} className="hidden" />
                </label>
              </div>

              {photos.length > 0 && (
                <div className="flex gap-2 overflow-x-auto py-1">
                  {photos.map((p, idx) => (
                    <img
                      key={idx}
                      src={resolvePhotoSrc(p)}
                      onError={onPhotoError}
                      alt="Land preview"
                      className="h-14 w-20 rounded-lg object-cover border border-[#E2E8E2]"
                    />
                  ))}
                </div>
              )}

              {documents.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {documents.map((doc) => (
                    <span
                      key={doc.id}
                      className="rounded-lg bg-[#F1F5F1] px-2 py-1 text-[11px] font-medium text-[#111827]"
                    >
                      {doc.name}
                    </span>
                  ))}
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
                {editingLand ? t.pages.lands.saveUpdates : t.pages.lands.registerPlot}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* View Land Details Modal */}
      {viewingLand && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => setViewingLand(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E2E8E2]">
              <h2 className="font-heading text-lg font-bold text-[#111827]">{tPlot(viewingLand.name)}</h2>
              <button
                type="button"
                aria-label="Close land details modal"
                onClick={() => setViewingLand(null)}
                className="rounded-full bg-[#F1F5F1] p-1.5 text-[#4B5563]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={resolvePhotoSrc(viewingLand.photos[0])}
              onError={onPhotoError}
              alt={tPlot(viewingLand.name)}
              className="mt-4 h-40 w-full rounded-xl object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
            />
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between"><dt className="text-[#4B5563]">{t.pages.lands.plotId}</dt><dd className="font-mono font-bold">{viewingLand.id}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4B5563]">{t.pages.lands.surveyNumber}</dt><dd className="font-semibold">{viewingLand.surveyNo}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4B5563]">{t.pages.lands.area}</dt><dd className="font-semibold">{viewingLand.areaAcres} {t.units.acres}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4B5563]">{t.pages.lands.location}</dt><dd className="font-semibold">{translateDistrictText(viewingLand.village, lang)}, {translateDistrictText(viewingLand.district, lang)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4B5563]">{t.pages.lands.soilIrrigation}</dt><dd className="font-semibold">{translateSoil(viewingLand.soilType, lang)} • {translateIrrigation(viewingLand.irrigationType, lang)}</dd></div>
              <div className="flex justify-between"><dt className="text-[#4B5563]">{t.pages.lands.registeredDate}</dt><dd className="font-semibold">{formatDateShort(viewingLand.registeredAt, lang)}</dd></div>
            </dl>
          </div>
        </div>
      )}

      <QRModal
        open={Boolean(qrLand)}
        onClose={() => setQrLand(null)}
        code={qrLand?.id || 'LND-101'}
        title={qrLand ? tPlot(qrLand.name) : t.pages.lands.plotName}
        subtitle={qrLand ? `${t.pages.lands.surveyNo} ${qrLand.surveyNo} • ${qrLand.areaAcres} ${t.units.acres} • ${translateDistrictText(qrLand.village, lang)}` : ''}
        kind="Land"
        onExport={logQrEvent}
      />
    </div>
  );
}
