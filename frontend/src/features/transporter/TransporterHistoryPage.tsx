import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, History, Package } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import { formatINR } from '../../utils/format';
import { BatchHandover } from '../../utils/hashChain';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { translateDistrictText, translateRoleOrStage } from '../../utils/translateData';

export function TransporterHistoryPage() {
  const { user } = useAuth();
  const { lang, t } = useLanguage();
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'mine' | 'all'>('mine');

  useEffect(() => {
    let active = true;
    handoverService
      .fetchAllHandovers()
      .then((rows) => {
        if (active) {
          setHandovers([...rows].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at)));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const myHandovers = useMemo(() => {
    const activeName = (user?.name || '').trim().toLowerCase();
    return handovers.filter(
      (ho) =>
        (user?.id && ho.created_by === user.id) ||
        (activeName && ho.handler_name.trim().toLowerCase() === activeName)
    );
  }, [handovers, user?.id, user?.name]);

  const displayedHandovers = viewMode === 'mine' ? myHandovers : handovers;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <History className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">{t.transporter.myHandoversTitle}</h1>
              <p className="text-sm text-[#4B5563]">
                {t.transporter.myHandoversSubPrefix} {user?.name || t.transporter.activeTransporterFallback} {t.transporter.myHandoversSubSuffix}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.myHandovers} />
          <div className="inline-flex rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-1">
            <button
              type="button"
              onClick={() => setViewMode('mine')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                viewMode === 'mine' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              {t.transporter.myHandoversTab} ({myHandovers.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                viewMode === 'all' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563] hover:text-[#111827]'
              }`}
            >
              {t.transporter.allStepsTab} ({handovers.length})
            </button>
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-[#E2E8E2] bg-white shadow-sm overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-[#4B5563]">{t.transporter.loadingHandovers}</p>
        ) : displayedHandovers.length === 0 ? (
          <div className="p-8 text-center space-y-3">
            <Package className="mx-auto h-8 w-8 text-[#166534]" />
            <p className="text-sm font-semibold text-[#111827]">
              {viewMode === 'mine'
                ? t.transporter.noMineYet
                : t.transporter.noAnyYet}
            </p>
            <Link
              to="/transporter/handover"
              className="inline-flex rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
            >
              {t.transporter.logFirstBtn}
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F8FAF8] border-b border-[#E2E8E2] text-[11px] uppercase text-[#4B5563]">
                <tr>
                  <th className="px-4 py-3 font-bold">{t.transporter.colPhoto}</th>
                  <th className="px-4 py-3 font-bold">{t.transporter.colBatchId}</th>
                  <th className="px-4 py-3 font-bold">{t.transporter.colStage}</th>
                  <th className="px-4 py-3 font-bold">{t.transporter.colHandlerLoc}</th>
                  <th className="px-4 py-3 font-bold">{t.transporter.colPrice}</th>
                  <th className="px-4 py-3 font-bold">{t.transporter.colTimestamp}</th>
                  <th className="px-4 py-3 font-bold text-right">{t.transporter.colJourney}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8E2]">
                {displayedHandovers.map((ho) => (
                  <tr key={ho.id || `${ho.batch_id}-${ho.sequence_no}`} className="hover:bg-[#F8FAF8]">
                    <td className="px-4 py-3">
                      <img
                        src={resolvePhotoSrc(ho.photo_url)}
                        onError={onPhotoError}
                        alt={ho.stage}
                        loading="lazy"
                        className="h-11 w-14 rounded-lg object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#166534]">
                      {ho.batch_id} <span className="text-[#4B5563]">#{ho.sequence_no}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                        {translateRoleOrStage(ho.stage, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111827]">{ho.handler_name}</p>
                      <p className="text-[#4B5563]">{translateDistrictText(ho.location, lang)}</p>
                    </td>
                    <td className="px-4 py-3 font-bold text-[#111827] tabular-nums">
                      {formatINR(ho.price_per_kg)}/{t.units.kg}
                    </td>
                    <td className="px-4 py-3 text-[#4B5563] tabular-nums whitespace-nowrap">
                      {new Date(ho.recorded_at).toLocaleString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/trace/${ho.batch_id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8E2] bg-white hover:bg-[#DCFCE7] px-2.5 py-1.5 font-semibold text-[#166534]"
                      >
                        <span>{t.transporter.viewBtn}</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
