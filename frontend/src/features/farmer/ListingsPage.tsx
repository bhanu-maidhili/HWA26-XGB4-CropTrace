import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Edit2, PauseCircle, PlayCircle, Plus, Trash2, TrendingUp, X } from 'lucide-react';
import { BackToDashboard } from '../../components/BackToDashboard';
import { DeleteConfirmModal } from '../../components/DeleteConfirmModal';
import { Modal } from '../../components/Modal';
import { QualityFairPriceBadge } from '../../components/QualityFairPriceBadge';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { MARKET_REFERENCE_PRICES } from '../../data/mockData';
import { ProductListing } from '../../data/types';
import { formatINR, formatNumberIN, perKgToPerQuintal } from '../../utils/format';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';

export function ListingsPage() {
  const { data, createListing, updateListing, toggleListingStatus, deleteListing } = useAppData();
  const { t, tCrop, tVariety, tMandi } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductListing | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductListing | null>(null);
  const [toastMsg, setToastMsg] = useState('');

  const [batchId, setBatchId] = useState(data.batches[0]?.id || 'CT-104');
  const [availableKg, setAvailableKg] = useState('1000');
  const [pricePerKg, setPricePerKg] = useState('190');
  const [mandiRefPerKg, setMandiRefPerKg] = useState('170');
  const [formError, setFormError] = useState('');

  const myListings = data.listings.filter(
    (l) => l.farmerId === data.farmerProfile.id || l.farmerName === data.farmerProfile.name
  );

  const openCreate = () => {
    setEditing(null);
    setFormError('');
    const firstBatch = data.batches[0];
    setBatchId(firstBatch?.id || 'CT-104');
    setAvailableKg(String(firstBatch?.quantityKg || 1000));
    setPricePerKg('190');
    setMandiRefPerKg('170');
    setModalOpen(true);
  };

  const openEdit = (listing: ProductListing) => {
    setEditing(listing);
    setFormError('');
    setBatchId(listing.batchId);
    setAvailableKg(String(listing.availableKg));
    setPricePerKg(String(listing.pricePerKg));
    setMandiRefPerKg(String(listing.mandiRefPerKg));
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(availableKg);
    const price = Number(pricePerKg);
    const mandi = Number(mandiRefPerKg);
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isFinite(price) || price <= 0 || !Number.isFinite(mandi) || mandi <= 0) {
      setFormError(t.pages.listings.positiveNumbersError);
      return;
    }
    if (editing) {
      updateListing(editing.id, {
        availableKg: qty,
        pricePerKg: price,
        mandiRefPerKg: mandi,
      });
    } else {
      createListing({
        batchId,
        availableKg: qty,
        pricePerKg: price,
        mandiRefPerKg: mandi,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#111827]">
              {t.pages.listings.title}
            </h1>
            <p className="mt-1 text-sm text-[#4B5563]">
              {t.pages.listings.subtitle}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-4 py-2.5 text-xs font-bold text-white transition-all duration-200 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          {t.pages.listings.createBtn}
        </button>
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

      {/* Compact Live Mandi Reference Strip */}
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-4 shadow-sm flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] mr-1">
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
          {t.dashboard.marketTitle}:
        </span>
        {MARKET_REFERENCE_PRICES.slice(0, 4).map((m) => {
          const isPositive = m.weeklyDeltaPerKg >= 0;
          return (
            <span
              key={m.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F8FAF8] border border-[#E2E8E2] px-3 py-1 text-xs tabular-nums"
            >
              <strong className="text-[#111827]">{tCrop(m.cropName)}:</strong>
              <span className="font-bold text-[#1D4ED8]">{formatINR(m.pricePerKg)}/{t.units.kg}</span>
              <span
                className={`inline-flex items-center text-[11px] font-semibold ${
                  isPositive ? 'text-[#047857]' : 'text-[#DC2626]'
                }`}
              >
                {isPositive ? (
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
                )}
                {isPositive ? `+₹${m.weeklyDeltaPerKg}` : `-₹${Math.abs(m.weeklyDeltaPerKg)}`}
              </span>
            </span>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {myListings.map((item) => {
          const premium = item.pricePerKg - item.mandiRefPerKg;
          const bench = MARKET_REFERENCE_PRICES.find((m) =>
            item.cropName.toLowerCase().includes(m.cropName.toLowerCase().split(' ')[0])
          );
          return (
            <article
              key={item.id}
              className="rounded-2xl border border-[#E2E8E2] bg-white p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3.5">
                    <img
                      src={resolvePhotoSrc(item.imageUrl)}
                      onError={onPhotoError}
                      alt={item.cropName}
                      loading="lazy"
                      className="w-16 h-16 rounded-xl object-cover border border-[#E2E8E2] bg-[#EEF2EE] shrink-0"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#166534]">
                          {item.batchId}
                        </span>
                        <StatusBadge status={item.status} />
                        <StatusBadge status={item.grade} />
                      </div>
                      <h2 className="mt-1 font-heading text-base font-bold text-[#111827]">
                        {tCrop(item.cropName)}
                      </h2>
                      <p className="text-xs text-[#4B5563] tabular-nums">
                        {tVariety(item.variety)} • {t.pages.listings.available}: {formatNumberIN(item.availableKg)} {t.units.kg}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#F8FAF8] border border-[#E2E8E2] p-3.5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#4B5563]">
                      {t.pages.listings.askingPrice}
                    </p>
                    <p className="mt-0.5 font-heading text-lg font-extrabold text-[#166534] tabular-nums">
                      {formatINR(item.pricePerKg)}/{t.units.kg}
                    </p>
                    <p className="text-[11px] text-[#4B5563] tabular-nums">
                      {formatINR(perKgToPerQuintal(item.pricePerKg))}/{t.units.qtl}
                    </p>
                  </div>
                  <div className="border-l border-[#E2E8E2] pl-3">
                    <p className="text-[11px] font-semibold uppercase text-[#1D4ED8] flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" aria-hidden="true" />
                      {t.pages.listings.mandiRef}
                    </p>
                    <p className="mt-0.5 font-heading text-lg font-bold text-[#1D4ED8] tabular-nums">
                      {formatINR(item.mandiRefPerKg)}/{t.units.kg}
                    </p>
                    <p className="text-[11px] font-semibold text-[#047857] tabular-nums">
                      {premium >= 0
                        ? `+${formatINR(premium)}/${t.units.kg} ${t.pages.listings.vsMandi}`
                        : `${formatINR(premium)}/${t.units.kg} ${t.pages.listings.vsMandi}`}
                      {bench ? ` (${tMandi(bench.mandiName)})` : ''}
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  <QualityFairPriceBadge mandiRefPerKg={item.mandiRefPerKg} grade={item.grade} />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8E2] pt-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3.5 py-2 text-xs font-semibold text-[#111827] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                  >
                    <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.pages.listings.editBtn}
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete listing ${item.cropName} (${item.batchId})`}
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2] transition"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => toggleListingStatus(item.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                    item.status === 'Active'
                      ? 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                      : 'bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
                  }`}
                >
                  {item.status === 'Active' ? (
                    <>
                      <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.pages.listings.pauseBtn}
                    </>
                  ) : (
                    <>
                      <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      {t.pages.listings.activateBtn}
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${t.pages.listings.modalEdit} — ${tCrop(editing.cropName)} (${editing.batchId})` : t.pages.listings.modalCreate}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          {!editing && (
            <div>
              <label htmlFor="listing-batch" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.listings.selectBatch}
              </label>
              <select
                id="listing-batch"
                value={batchId}
                onChange={(e) => {
                  setBatchId(e.target.value);
                  const chosen = data.batches.find((b) => b.id === e.target.value);
                  if (chosen) setAvailableKg(String(chosen.quantityKg));
                }}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2.5 text-sm focus:border-[#166534] focus:bg-white focus:outline-none"
              >
                {data.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.id} — {tCrop(b.cropName)} ({formatNumberIN(b.quantityKg)} {t.units.kg})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="listing-qty" className="block text-xs font-semibold text-[#111827] mb-1">
              {t.pages.listings.qtyLabel}
            </label>
            <input
              id="listing-qty"
              type="number"
              min={1}
              required
              value={availableKg}
              onChange={(e) => setAvailableKg(e.target.value)}
              className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2.5 text-sm font-semibold tabular-nums focus:border-[#166534] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="listing-price" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.listings.priceLabel}
              </label>
              <input
                id="listing-price"
                type="number"
                min={1}
                required
                value={pricePerKg}
                onChange={(e) => setPricePerKg(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2.5 text-sm font-semibold tabular-nums focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="listing-mandi" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.listings.mandiLabel}
              </label>
              <input
                id="listing-mandi"
                type="number"
                min={1}
                required
                value={mandiRefPerKg}
                onChange={(e) => setMandiRefPerKg(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2.5 text-sm font-semibold tabular-nums focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
              {formError}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] py-2.5 text-sm font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
          >
            {editing ? t.pages.listings.saveBtn : t.pages.listings.publishBtn}
          </button>
        </form>
      </Modal>

      <DeleteConfirmModal
        open={Boolean(deleteTarget)}
        itemLabel={deleteTarget ? `${tCrop(deleteTarget.cropName)} (${deleteTarget.batchId})` : ''}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteListing(deleteTarget.id);
          setDeleteTarget(null);
          setToastMsg(t.pages.listings.deletedToast);
        }}
      />
    </div>
  );
}
