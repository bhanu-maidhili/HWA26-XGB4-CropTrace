import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, History, Package, QrCode, ShieldCheck, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatCard } from '../../components/StatCard';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import { buildPickupQueueItems } from '../../services/supabaseDataService';
import { formatINR, formatNumberIN } from '../../utils/format';
import { BatchHandover, verifyHashChain } from '../../utils/hashChain';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { translateDistrictText, translateRoleOrStage } from '../../utils/translateData';

export function TransporterDashboard() {
  const { data } = useAppData();
  const { lang, t, tCrop } = useLanguage();
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [verifiedBatches, setVerifiedBatches] = useState(0);

  useEffect(() => {
    let active = true;
    handoverService.fetchAllHandovers().then(async (rows) => {
      if (!active) return;
      setHandovers(rows);
      const byBatch = new Map<string, BatchHandover[]>();
      for (const r of rows) {
        const list = byBatch.get(r.batch_id) ?? [];
        list.push(r);
        byBatch.set(r.batch_id, list);
      }
      let okCount = 0;
      for (const chain of byBatch.values()) {
        const res = await verifyHashChain(chain);
        if (res.isValid && res.checkedCount > 0) okCount += 1;
      }
      if (active) setVerifiedBatches(okCount);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep Latest Ready Pickups in exact sync with Sidebar Pickup Queue badge (data.orders not Delivered)
  const readyPickups = useMemo(() => {
    const activeOrders = data.orders.filter((o) => o.status !== 'Delivered');
    return buildPickupQueueItems(activeOrders, data.listings, data.lands, handovers).slice(0, 2);
  }, [data.orders, data.listings, data.lands, handovers]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const loggedToday = handovers.filter((h) => h.recorded_at.slice(0, 10) === todayStr).length;
  const activeBatchCount = new Set(handovers.map((h) => h.batch_id)).size;
  const recent = [...handovers].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at)).slice(0, 5);
  const dashboardSpeech = [
    t.voiceScripts.transporterDashboard,
    `${t.transporter.loggedToday}: ${loggedToday}.`,
    `${t.transporter.activeBatches}: ${activeBatchCount}.`,
    `${t.transporter.verifiedScans}: ${verifiedBatches}.`,
  ].join(' ');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-[#4B5563]">{t.transporter.scanSub}</p>
        <PageVoiceButton text={dashboardSpeech} />
      </div>
      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          label={t.transporter.loggedToday}
          value={String(loggedToday)}
          sublabel={t.transporter.lockedRecords}
          icon={<Truck className="h-5 w-5" aria-hidden="true" />}
          tone="green"
        />
        <StatCard
          label={t.transporter.activeBatches}
          value={String(activeBatchCount)}
          sublabel={`${handovers.length} ${t.transporter.totalSteps}`}
          icon={<Package className="h-5 w-5" aria-hidden="true" />}
          tone="amber"
        />
        <StatCard
          label={t.transporter.verifiedScans}
          value={String(verifiedBatches)}
          sublabel={t.transporter.genuineChains}
          icon={<ShieldCheck className="h-5 w-5" aria-hidden="true" />}
          tone="green"
        />
      </div>

      {/* Primary Quick Action Card */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#DCFCE7] text-[#166534]">
            <QrCode className="h-6 w-6" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-extrabold text-[#111827]">
              {t.transporter.scanTitle}
            </h2>
            <p className="mt-1 text-sm text-[#4B5563]">
              {t.transporter.scanSub}
            </p>
          </div>
        </div>
        <Link
          to="/transporter/handover"
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] px-5 py-2.5 text-sm font-bold text-white shadow-sm transition"
        >
          <span>{t.transporter.scanCta}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      {/* Latest Ready Pickups Preview */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-[#111827]">{t.transporter.readyPickups}</h2>
          <Link
            to="/transporter/pickups"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline"
          >
            <span>{t.transporter.openQueue}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {readyPickups.length === 0 ? (
          <p className="text-sm text-[#4B5563]">{t.transporter.noReadyPickups}</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {readyPickups.map((item) => (
              <div
                key={item.orderId}
                className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 flex flex-col justify-between gap-2.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[#166534]">
                    {item.batchId} • {item.orderId}
                  </span>
                  <StatusBadge status={item.status} />
                </div>
                <div>
                  <p className="font-bold text-[#111827]">
                    {formatNumberIN(item.quantityKg)} {t.units.kg} {tCrop(item.cropName)}
                  </p>
                  <p className="text-[#4B5563] mt-0.5 truncate">
                    {item.farmerName} ({translateDistrictText(item.farmerLocation, lang)}) → {item.buyerName}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="font-bold text-[#166534] tabular-nums">
                    {formatINR(item.pricePerKg)}/{t.units.kg}
                  </span>
                  <Link
                    to={`/transporter/handover?batchId=${encodeURIComponent(item.batchId)}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#166534] hover:bg-[#14532D] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <span>{t.transporter.scanAndLog}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Handovers Preview */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-heading text-base font-bold text-[#111827]">{t.transporter.recentActivity}</h2>
          <Link
            to="/transporter/history"
            className="inline-flex items-center gap-1 text-xs font-bold text-[#166534] hover:underline"
          >
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.transporter.viewAll}</span>
          </Link>
        </div>

        {recent.length === 0 ? (
          <p className="text-sm text-[#4B5563]">{t.transporter.noHandoversYet}</p>
        ) : (
          <div className="divide-y divide-[#E2E8E2]">
            {recent.map((ho) => (
              <div
                key={ho.id || `${ho.batch_id}-${ho.sequence_no}`}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={resolvePhotoSrc(ho.photo_url)}
                    onError={onPhotoError}
                    alt={ho.stage}
                    loading="lazy"
                    className="h-11 w-11 rounded-lg object-cover border border-[#E2E8E2] bg-[#EEF2EE] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-bold text-[#111827] truncate">
                      <span className="font-mono text-[#166534]">{ho.batch_id}</span> • {t.transporter.stepLabel}{' '}
                      {ho.sequence_no} ({translateRoleOrStage(ho.stage, lang)})
                    </p>
                    <p className="text-[#4B5563] truncate">
                      {ho.handler_name} • {translateDistrictText(ho.location, lang)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-bold text-[#111827] tabular-nums">
                    {formatINR(ho.price_per_kg)}/{t.units.kg}
                  </span>
                  <Link
                    to={`/trace/${ho.batch_id}`}
                    className="rounded-lg border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#DCFCE7] px-2.5 py-1 font-semibold text-[#166534]"
                  >
                    {t.transporter.traceBtn}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
