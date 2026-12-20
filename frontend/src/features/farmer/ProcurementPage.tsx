import { useState } from 'react';
import { Check, MessageSquare, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { PurchaseRequest } from '../../data/types';
import { computeLineTotal, formatINR, formatNumberIN } from '../../utils/format';
import { formatCropWithVariety, translateDistrictText, translateKnownText } from '../../utils/translateData';
import { CounterOfferModal } from './CounterOfferModal';

export function ProcurementPage() {
  const { data, acceptPurchaseRequest, rejectPurchaseRequest, counterPurchaseRequest } =
    useAppData();
  const { lang, t, tCrop, tVariety, tBuyer } = useLanguage();
  const [filter, setFilter] = useState<'All' | 'Open' | 'Closed'>('All');
  const [counterTarget, setCounterTarget] = useState<PurchaseRequest | null>(null);

  const visibleRequests = data.requests.filter((r) => {
    if (filter === 'Open') return r.status === 'Pending' || r.status === 'Countered';
    if (filter === 'Closed') return r.status === 'Accepted' || r.status === 'Rejected';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.pages.procurement.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.pages.procurement.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.procurement} />
          <div className="inline-flex rounded-xl bg-[#F1F5F1] p-1">
            {(['All', 'Open', 'Closed'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                  filter === tab ? 'bg-[#166534] text-white shadow-sm' : 'text-[#4B5563]'
                }`}
              >
                {tab === 'All' ? t.pages.procurement.all : tab === 'Open' ? t.pages.procurement.open : t.pages.procurement.closed}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {visibleRequests.map((req) => {
          const total = computeLineTotal(req.quantityKg, req.offerPricePerKg);
          const mandiTotal = computeLineTotal(req.quantityKg, req.mandiRefPerKg);
          const diff = total - mandiTotal;
          const isOpen = req.status === 'Pending' || req.status === 'Countered';

          return (
            <section
              key={req.id}
              className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card space-y-4"
            >
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#4B5563]">{req.id}</span>
                    <StatusBadge status={req.status} />
                    <Link
                      to={`/trace/${req.batchId}`}
                      className="rounded-md bg-[#DCFCE7] px-2 py-0.5 font-mono text-xs font-bold text-[#166534] hover:underline"
                    >
                      {t.pages.procurement.lot} {req.batchId}
                    </Link>
                  </div>

                  <h2 className="mt-2 font-heading text-lg font-bold text-[#111827]">
                    {tBuyer(req.buyerName)} — {formatCropWithVariety(req.cropName, req.variety, tCrop, tVariety)}
                  </h2>
                  <p className="text-xs text-[#4B5563]">
                    {translateDistrictText(req.buyerLocation, lang)} • {t.pages.procurement.variety}: {tVariety(req.variety)}
                  </p>
                </div>

                {isOpen && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => acceptPurchaseRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {t.pages.procurement.acceptOffer}
                    </button>
                    <button
                      type="button"
                      onClick={() => setCounterTarget(req)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] px-4 py-2 text-xs font-bold text-white transition"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      {t.pages.procurement.counterOffer}
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectPurchaseRequest(req.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] px-4 py-2 text-xs font-bold text-white transition"
                    >
                      <X className="h-3.5 w-3.5" />
                      {t.pages.procurement.reject}
                    </button>
                  </div>
                )}
              </div>

              {/* Itemized Billing Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3.5 text-xs">
                <div>
                  <span className="text-[#4B5563] block">{t.pages.procurement.itemized}</span>
                  <strong className="mt-0.5 block text-sm text-[#111827] tabular-nums">
                    {formatNumberIN(req.quantityKg)} {t.units.kg} × {formatINR(req.offerPricePerKg)}/{t.units.kg}
                  </strong>
                </div>
                <div>
                  <span className="text-[#4B5563] block">{t.pages.procurement.settlement}</span>
                  <strong className="mt-0.5 block text-base font-extrabold text-[#166534] tabular-nums">
                    {formatINR(total)}
                  </strong>
                </div>
                <div>
                  <span className="text-[#2563EB] font-semibold block">{t.pages.procurement.mandiBenchmark}</span>
                  <strong className="mt-0.5 block text-sm text-[#2563EB] tabular-nums">
                    {formatINR(req.mandiRefPerKg)}/{t.units.kg} ({diff >= 0 ? `+${formatINR(diff)}` : formatINR(diff)})
                  </strong>
                </div>
              </div>

              {/* Full Negotiation History Timeline */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563] mb-2">
                  {t.pages.procurement.history} ({req.history.length})
                </p>
                <div className="space-y-2 border-l-2 border-[#E2E8E2] pl-3.5">
                  {req.history.map((entry) => {
                    const actorLabel =
                      entry.actor === 'Farmer' ? t.pages.procurement.actorFarmer : t.pages.procurement.actorBuyer;
                    const localizedTs =
                      entry.timestamp === 'Just now'
                        ? t.dashboard.activityLabels.justNow
                        : entry.timestamp.startsWith('Today,')
                        ? entry.timestamp.replace('Today,', `${t.dashboard.activityLabels.todayAt},`)
                        : entry.timestamp;
                    return (
                    <div
                      key={entry.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-xl bg-[#F8FAF8] px-3 py-2 text-xs"
                    >
                      <div>
                        <span
                          className={`font-bold ${
                            entry.actor === 'Farmer' ? 'text-[#166534]' : 'text-[#D97706]'
                          }`}
                        >
                          {actorLabel} ({tBuyer(entry.actorName)}):
                        </span>{' '}
                        <span className="text-[#111827]">{translateKnownText(entry.note, lang)}</span>
                      </div>
                      <span className="font-semibold text-[#111827] tabular-nums shrink-0">
                        {formatINR(entry.pricePerKg)}/{t.units.kg} • {localizedTs}
                      </span>
                    </div>
                    );
                  })}
                </div>
              </div>
            </section>
          );
        })}
      </div>

      <CounterOfferModal
        request={counterTarget}
        onClose={() => setCounterTarget(null)}
        onSubmit={counterPurchaseRequest}
      />
    </div>
  );
}
