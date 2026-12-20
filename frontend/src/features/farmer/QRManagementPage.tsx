import { useEffect, useState } from 'react';
import { QrCode } from 'lucide-react';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { QRCard } from '../../components/QRModal';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import { formatDateShort, formatNumberIN } from '../../utils/format';
import { verifyHashChain } from '../../utils/hashChain';
import { translateDistrictText } from '../../utils/translateData';

export function QRManagementPage() {
  const { data, logQrEvent } = useAppData();
  const { lang, t, tCrop, tVariety, tPlot, tStatus } = useLanguage();
  const [tab, setTab] = useState<'harvest' | 'land'>('harvest');
  const [integrityMap, setIntegrityMap] = useState<Record<string, 'genuine' | 'tampered' | 'none'>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      data.batches.map(async (b) => {
        const chain = await handoverService.fetchHandoversForBatch(b.id);
        if (chain.length === 0) {
          return [b.id, b.timeline.length > 0 || Boolean(b.harvestDate) ? 'genuine' : 'none'] as const;
        }
        const check = await verifyHashChain(chain);
        return [b.id, check.isValid ? 'genuine' : 'tampered'] as const;
      })
    )
      .then((entries) => {
        if (active) setIntegrityMap(Object.fromEntries(entries));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [data.batches]);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.pages.qr.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.pages.qr.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.qrManagement} />
          <div className="inline-flex rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-1">
            <button
              type="button"
              onClick={() => setTab('harvest')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                tab === 'harvest' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              {t.pages.qr.harvestTab} ({data.batches.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('land')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition ${
                tab === 'land' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              {t.pages.qr.landTab} ({data.lands.length})
            </button>
          </div>
        </div>
      </div>

      {tab === 'harvest' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {data.batches.map((batch) => (
            <QRCard
              key={batch.id}
              code={batch.id}
              title={tCrop(batch.cropName)}
              subtitle={`${tVariety(batch.variety)} • ${formatNumberIN(batch.quantityKg)} ${t.units.kg} • ${tStatus(batch.grade)} • ${formatDateShort(batch.harvestDate, lang)}`}
              kind="Harvest"
              integrityStatus={integrityMap[batch.id] ?? 'none'}
              onExport={logQrEvent}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {data.lands.map((land) => (
            <QRCard
              key={land.id}
              code={land.id}
              title={tPlot(land.name)}
              subtitle={`${t.pages.lands.surveyNo} ${land.surveyNo} • ${land.areaAcres} ${t.units.acres} • ${translateDistrictText(land.village, lang)}`}
              kind="Land"
              onExport={logQrEvent}
            />
          ))}
        </div>
      )}
    </div>
  );
}
