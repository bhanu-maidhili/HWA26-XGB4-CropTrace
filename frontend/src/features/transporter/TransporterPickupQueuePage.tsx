import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, MapPin, Package, QrCode, Sprout } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { EmptyState } from '../../components/EmptyState';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import { buildPickupQueueItems, PickupQueueItem } from '../../services/supabaseDataService';
import { formatINR, formatNumberIN } from '../../utils/format';
import { BatchHandover } from '../../utils/hashChain';
import { translateDistrictText } from '../../utils/translateData';

function HandoverProgressDots({ stages }: { stages: PickupQueueItem['stagesDone'] }) {
  const { t } = useLanguage();
  const steps = [
    { label: t.transporter.aggregatorLabel, done: stages.aggregator },
    { label: t.transporter.transporterLabel, done: stages.transporter },
    { label: t.transporter.retailerLabel, done: stages.retailer },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#4B5563]">
      {steps.map((step, idx) => (
        <span key={step.label} className="inline-flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1">
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                step.done ? 'bg-[#166534]' : 'bg-[#D1D5DB]'
              }`}
            />
            <span className={step.done ? 'font-semibold text-[#166534]' : 'text-[#6B7280]'}>
              {step.label}
            </span>
          </span>
          {idx < steps.length - 1 && (
            <span className="text-[#9CA3AF]" aria-hidden="true">
              →
            </span>
          )}
        </span>
      ))}
    </div>
  );
}

export function TransporterPickupQueuePage() {
  const { data } = useAppData();
  const { lang, t, tCrop } = useLanguage();
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'active' | 'completed'>('active');

  useEffect(() => {
    let active = true;
    handoverService
      .fetchAllHandovers()
      .then((rows) => {
        if (active) setHandovers(rows);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const items = useMemo(() => {
    const orderRank = { 'Ready for Pickup': 0, 'In Transit': 1, Delivered: 2 };
    return buildPickupQueueItems(data.orders, data.listings, data.lands, handovers).sort(
      (a, b) => orderRank[a.status] - orderRank[b.status]
    );
  }, [data.orders, data.listings, data.lands, handovers]);

  const activeItems = items.filter((i) => i.status !== 'Delivered');
  const completedItems = items.filter((i) => i.status === 'Delivered');
  const visibleItems = tab === 'active' ? activeItems : completedItems;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-3">
        <BackToDashboard />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
                {t.transporter.pickupQueueTitle}
              </h1>
              <p className="text-sm text-[#4B5563]">
                {t.transporter.pickupQueueSub}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start">
            <PageVoiceButton text={t.voiceScripts.pickupQueue} />
            <div className="inline-flex rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-1">
              <button
                type="button"
                onClick={() => setTab('active')}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  tab === 'active' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {t.transporter.activeTab} ({activeItems.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('completed')}
                className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                  tab === 'completed' ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563] hover:text-[#111827]'
                }`}
              >
                {t.transporter.completedTab} ({completedItems.length})
              </button>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8E2] bg-white p-6 text-sm text-[#4B5563] shadow-sm">
          {t.transporter.loadingQueue}
        </div>
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" aria-hidden="true" />}
          title={tab === 'active' ? t.transporter.noReadyPickups : t.transporter.noCompletedDeliveries}
          description={
            tab === 'active'
              ? t.transporter.noReadyDesc
              : t.transporter.noCompletedDesc
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleItems.map((item) => (
            <article
              key={item.orderId}
              className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-md bg-[#F8FAF8] border border-[#E2E8E2] px-2 py-0.5 font-mono font-bold text-[#166534]">
                      {item.batchId}
                    </span>
                    <span className="font-mono font-semibold text-[#4B5563]">{item.orderId}</span>
                  </div>
                  <StatusBadge status={item.status} />
                </div>

                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="font-heading text-base font-extrabold text-[#111827] flex items-center gap-1.5">
                      <Sprout className="h-4 w-4 text-[#166534] shrink-0" aria-hidden="true" />
                      <span>
                        {formatNumberIN(item.quantityKg)} {t.units.kg} {tCrop(item.cropName)}
                      </span>
                    </h2>
                    <span className="text-xs font-bold text-[#166534] tabular-nums">
                      {formatINR(item.pricePerKg)}/{t.units.kg}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3 space-y-2 text-xs">
                  <div className="flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#166534] mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-[#111827]">
                      <span className="font-bold">{t.transporter.fromLabel}:</span> {item.farmerName} •{' '}
                      <span className="text-[#4B5563]">{translateDistrictText(item.farmerLocation, lang)}</span>
                    </p>
                  </div>
                  <div className="flex items-start gap-2">
                    <MapPin className="h-3.5 w-3.5 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-[#111827]">
                      <span className="font-bold">{t.transporter.toLabel}:</span> {item.buyerName} •{' '}
                      <span className="text-[#4B5563]">{translateDistrictText(item.deliveryHub, lang)}</span>
                    </p>
                  </div>
                </div>

                <div className="pt-0.5">
                  <HandoverProgressDots stages={item.stagesDone} />
                </div>
              </div>

              <Link
                to={`/transporter/handover?batchId=${encodeURIComponent(item.batchId)}`}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.99] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                <span>{t.transporter.scanAndLog}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
