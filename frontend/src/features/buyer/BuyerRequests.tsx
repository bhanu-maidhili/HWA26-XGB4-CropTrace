import React, { useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { PurchaseRequest } from '../../data/types';
import { computeLineTotal, formatINR, formatNumberIN } from '../../utils/format';
import { guardRateLimit } from '../../utils/rateLimiter';
import {
  formatCropWithVariety,
  translateKnownText,
  translateRelativeTimestamp,
  translateRoleOrStage,
} from '../../utils/translateData';

export function BuyerRequests() {
  const { data, buyerAcceptCounterOffer, buyerReviseRequest } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop, tVariety, tBuyer } = useLanguage();
  const [reviseTarget, setReviseTarget] = useState<PurchaseRequest | null>(null);
  const [revisePrice, setRevisePrice] = useState('');
  const [reviseQty, setReviseQty] = useState('');
  const [reviseNote, setReviseNote] = useState('');
  const [reviseError, setReviseError] = useState('');

  const myRequests = data.requests.filter(
    (r) => r.buyerId === user?.id || r.buyerName === user?.name
  );

  const openRevise = (req: PurchaseRequest) => {
    setReviseTarget(req);
    setRevisePrice(String(req.offerPricePerKg));
    setReviseQty(String(req.quantityKg));
    setReviseNote('');
    setReviseError('');
  };

  const handleReviseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviseTarget) return;
    const limit = guardRateLimit('bid', {
      userId: user?.id ?? null,
      userName: user?.name ?? reviseTarget.buyerName,
      userRole: user?.role ?? 'buyer',
      batchId: reviseTarget.batchId,
      action: 'RATE_LIMIT_429_BID',
    });
    if (!limit.allowed) {
      setReviseError(`429: ${limit.error}`);
      return;
    }
    buyerReviseRequest(
      reviseTarget.id,
      Number(revisePrice),
      Number(reviseQty),
      reviseNote
    );
    setReviseTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
              {t.pages.buyerRequests.title}
            </h1>
            <p className="text-sm text-[#4B5563]">
              {t.pages.buyerRequests.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.buyerRequests} />
          <Link
            to="/buyer/marketplace"
            className="inline-flex min-h-[42px] items-center rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
          >
            {t.pages.buyerRequests.browseMore}
          </Link>
        </div>
      </div>

      {myRequests.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-10 text-center">
          <p className="text-sm text-[#4B5563]">{t.pages.buyerRequests.empty}</p>
          <Link
            to="/buyer/marketplace"
            className="mt-4 inline-flex rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
          >
            {t.pages.buyerRequests.goMarketplace}
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {myRequests.map((req) => {
            const total = computeLineTotal(req.quantityKg, req.offerPricePerKg);
            return (
              <div
                key={req.id}
                className="rounded-2xl border border-[#E2E8E2] bg-[#FFFFFF] p-5 shadow-card"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#4B5563]">{req.id}</span>
                      <StatusBadge
                        status={req.status === 'Countered' ? 'Countered by Farmer' : req.status}
                      />
                      <Link
                        to={`/trace/${req.batchId}`}
                        className="font-mono text-xs font-semibold text-[#166534] hover:underline"
                      >
                        {t.pages.buyerRequests.lot} {req.batchId}
                      </Link>
                    </div>
                    <h2 className="mt-1.5 font-heading text-lg font-bold text-[#111827]">
                      {formatCropWithVariety(req.cropName, req.variety, tCrop, tVariety)}
                    </h2>
                    <p className="text-xs text-[#4B5563]">
                      {t.pages.buyerRequests.farmerLabel}: <span className="font-semibold text-[#111827]">{req.farmerName}</span> • {t.pages.buyerRequests.mandiRefLabel}:{' '}
                      <span className="font-semibold text-[#2563EB]">{formatINR(req.mandiRefPerKg)}/{t.units.kg}</span>
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[#111827] tabular-nums">
                      {formatNumberIN(req.quantityKg)} {t.units.kg} × {formatINR(req.offerPricePerKg)}/{t.units.kg} •{' '}
                      <span className="text-[#166534]">{t.pages.buyerRequests.totalLabel}: {formatINR(total)}</span>
                    </p>
                  </div>

                  {req.status === 'Countered' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => buyerAcceptCounterOffer(req.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {t.pages.buyerRequests.acceptCounterPrefix} ({formatINR(req.offerPricePerKg)}/{t.units.kg})
                      </button>
                      <button
                        type="button"
                        onClick={() => openRevise(req)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#D97706] text-[#D97706] hover:bg-[#FEF3C7] px-4 py-2 text-xs font-bold transition"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        {t.pages.buyerRequests.reviseOfferBtn}
                      </button>
                    </div>
                  )}
                </div>

                {/* Negotiation timeline */}
                <div className="mt-4 border-t border-[#E2E8E2] pt-3 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#4B5563]">
                    {t.pages.buyerRequests.negotiationTimeline}
                  </p>
                  {req.history.map((h) => (
                    <div
                      key={h.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 rounded-xl bg-[#F8FAF8] px-3 py-2 text-xs"
                    >
                      <div>
                        <span
                          className={`font-bold ${
                            h.actor === 'Farmer' ? 'text-[#166534]' : 'text-[#D97706]'
                          }`}
                        >
                          {translateRoleOrStage(h.actor, lang)} ({tBuyer(h.actorName)}):
                        </span>{' '}
                        <span className="text-[#111827]">{translateKnownText(h.note, lang)}</span>
                      </div>
                      <span className="text-[#4B5563] shrink-0 tabular-nums">
                        {formatINR(h.pricePerKg)}/{t.units.kg} • {translateRelativeTimestamp(h.timestamp, lang)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(reviseTarget)}
        onClose={() => setReviseTarget(null)}
        title={t.pages.buyerRequests.reviseModalTitle}
      >
        <form onSubmit={handleReviseSubmit} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.buyerRequests.qtyLabel}
              </label>
              <input
                type="number"
                min={1}
                required
                value={reviseQty}
                onChange={(e) => setReviseQty(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.buyerRequests.revisedRateLabel}
              </label>
              <input
                type="number"
                min={1}
                required
                value={revisePrice}
                onChange={(e) => setRevisePrice(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm font-semibold tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111827] mb-1">{t.pages.buyerRequests.noteLabel}</label>
            <textarea
              rows={2}
              value={reviseNote}
              onChange={(e) => setReviseNote(e.target.value)}
              placeholder={t.pages.buyerRequests.notePlaceholder}
              className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm"
            />
          </div>
          {reviseError && (
            <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
              {reviseError}
            </p>
          )}
          <button
            type="submit"
            className="w-full rounded-xl bg-[#D97706] hover:bg-[#B45309] py-2.5 text-sm font-bold text-white transition"
          >
            {t.pages.buyerRequests.sendRevisedBtn}
          </button>
        </form>
      </Modal>
    </div>
  );
}
