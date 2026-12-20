import React, { useEffect, useState } from 'react';
import { Modal } from '../../components/Modal';
import { useLanguage } from '../../context/LanguageContext';
import { PurchaseRequest } from '../../data/types';
import { computeLineTotal, formatINR, formatNumberIN } from '../../utils/format';

interface CounterOfferModalProps {
  request: PurchaseRequest | null;
  onClose: () => void;
  onSubmit: (requestId: string, pricePerKg: number, note: string) => void;
}

export function CounterOfferModal({ request, onClose, onSubmit }: CounterOfferModalProps) {
  const { t, tCrop, tBuyer } = useLanguage();
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (request) {
      setPrice(String(request.offerPricePerKg + 5));
      setNote('');
      setError('');
    }
  }, [request]);

  const numPrice = Number(price) || 0;
  const total = request ? computeLineTotal(request.quantityKg, numPrice) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!request) return;
    if (!Number.isFinite(numPrice) || numPrice <= 0) {
      setError(t.pages.procurement.counterPriceError);
      return;
    }
    onSubmit(request.id, numPrice, note);
    onClose();
  };

  return (
    <Modal
      open={Boolean(request)}
      onClose={onClose}
      title={t.pages.procurement.counterTitle}
      subtitle={
        request
          ? `${tBuyer(request.buyerName)} • ${tCrop(request.cropName)} (${formatNumberIN(request.quantityKg)} ${t.units.kg})`
          : undefined
      }
    >
      {request && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between rounded-xl bg-[#F8FAF8] px-3.5 py-2.5 text-xs border border-[#E2E8E2]">
            <span className="text-[#4B5563]">
              {t.pages.procurement.buyerBid}: <strong className="text-[#111827]">{formatINR(request.offerPricePerKg)}/{t.units.kg}</strong>
            </span>
            <span className="text-[#1D4ED8] font-semibold">
              {t.pages.procurement.mandiRef}: {formatINR(request.mandiRefPerKg)}/{t.units.kg}
            </span>
          </div>

          <div>
            <label htmlFor="counter-price" className="block text-xs font-semibold text-[#111827] mb-1">
              {t.pages.procurement.yourCounter}
            </label>
            <input
              id="counter-price"
              type="number"
              min={1}
              required
              value={price}
              onChange={(e) => {
                setPrice(e.target.value);
                setError('');
              }}
              className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2.5 text-sm font-bold text-[#111827] tabular-nums focus:border-[#D97706] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            />
          </div>

          <div>
            <label htmlFor="counter-note" className="block text-xs font-semibold text-[#111827] mb-1">
              {t.pages.procurement.noteToBuyer}
            </label>
            <textarea
              id="counter-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.pages.procurement.notePlaceholder}
              className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3.5 py-2 text-sm text-[#111827] focus:border-[#D97706] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="rounded-xl bg-[#FEF3C7] px-3.5 py-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#92400E]">
              {formatNumberIN(request.quantityKg)} {t.units.kg} × {formatINR(numPrice)}/{t.units.kg}
            </span>
            <span className="font-heading text-base font-extrabold text-[#111827] tabular-nums">
              {t.dashboard.totalLabel}: {formatINR(total)}
            </span>
          </div>

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#D97706] hover:bg-[#B45309] active:scale-[0.98] py-2.5 text-sm font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706] focus-visible:ring-offset-2"
          >
            {t.pages.procurement.sendCounterBtn}
          </button>
        </form>
      )}
    </Modal>
  );
}
