import React, { useMemo, useState } from 'react';
import { Droplets, Loader2, MapPin, Navigation, QrCode, Search, Send, Star, Store, TrendingUp, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { QualityFairPriceBadge } from '../../components/QualityFairPriceBadge';
import { StatusBadge } from '../../components/StatusBadge';
import { useAppData } from '../../context/AppDataContext';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { SOURCING_REGIONS } from '../../data/mockData';
import { ProductListing } from '../../data/types';
import {
  GeoPoint,
  haversineKm,
  QUICK_AP_DISTRICTS,
  resolveListingCoords,
  resolveManualApLocation,
} from '../../utils/apLocation';
import {
  computeLineTotal,
  formatINR,
  formatNumberIN,
  perKgToPerQuintal,
} from '../../utils/format';
import { loadBatchRatings, summarizeBatchRatings } from '../../utils/buyerFeedback';
import { guardRateLimit } from '../../utils/rateLimiter';
import { onPhotoError, resolvePhotoSrc } from '../../utils/imageFallback';
import { translateDistrictText } from '../../utils/translateData';

export function Marketplace() {
  const { data, sendPurchaseRequest } = useAppData();
  const { user } = useAuth();
  const { lang, t, tCrop, tVariety } = useLanguage();
  const [searchParams] = useSearchParams();

  const [query, setQuery] = useState('');
  const [cropFilter, setCropFilter] = useState('All');
  const initialRegion = searchParams.get('region');
  const [regionFilter, setRegionFilter] = useState<string>(
    initialRegion && initialRegion !== 'All Regions' ? initialRegion : 'All AP Regions'
  );

  const [detailListing, setDetailListing] = useState<ProductListing | null>(null);
  const [selectedListing, setSelectedListing] = useState<ProductListing | null>(null);
  const [qtyKg, setQtyKg] = useState('500');
  const [offerPrice, setOfferPrice] = useState('');
  const [deliveryHub, setDeliveryHub] = useState('');
  const [note, setNote] = useState('');
  const [bidError, setBidError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const verifiedRatings = useMemo(() => loadBatchRatings(), [detailListing?.id]);

  const [nearbyModalOpen, setNearbyModalOpen] = useState(false);
  const [nearbyStep, setNearbyStep] = useState<'consent' | 'manual'>('consent');
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyNotice, setNearbyNotice] = useState('');
  const [manualLocInput, setManualLocInput] = useState('');
  const [manualLocError, setManualLocError] = useState('');
  const [nearbyOrigin, setNearbyOrigin] = useState<GeoPoint | null>(null);
  const [maxDistanceKm, setMaxDistanceKm] = useState<number>(300);

  const activeListings = useMemo(() => {
    const seenBatch = new Set<string>();
    return data.listings.filter((l) => {
      if (l.status !== 'Active' || l.availableKg <= 0) return false;
      const key = l.batchId.toUpperCase();
      if (seenBatch.has(key)) return false;
      seenBatch.add(key);
      return true;
    });
  }, [data.listings]);

  const cropNames = useMemo(
    () => ['All', ...Array.from(new Set(activeListings.map((l) => l.cropName)))],
    [activeListings]
  );

  const filtered = useMemo(() => {
    const base = activeListings.filter((l) => {
      const matchesQuery =
        !query.trim() ||
        l.cropName.toLowerCase().includes(query.toLowerCase()) ||
        l.variety.toLowerCase().includes(query.toLowerCase()) ||
        l.farmerName.toLowerCase().includes(query.toLowerCase()) ||
        l.batchId.toLowerCase().includes(query.toLowerCase());
      const matchesCrop = cropFilter === 'All' || l.cropName === cropFilter;
      const itemRegion = (l.region || l.district.replace(/\s*District.*$/i, '')).trim();
      const matchesRegion =
        regionFilter === 'All AP Regions' ||
        regionFilter === 'All Regions' ||
        itemRegion.toLowerCase().includes(regionFilter.toLowerCase());
      return matchesQuery && matchesCrop && matchesRegion;
    });

    if (!nearbyOrigin) {
      return base.map((item) => ({ item, distanceKm: null as number | null }));
    }

    const withDist = base
      .map((item) => {
        const coords = resolveListingCoords(item);
        const dist = Math.round(haversineKm(nearbyOrigin.lat, nearbyOrigin.lng, coords.lat, coords.lng));
        return { item, distanceKm: dist };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const withinRadius = withDist.filter((entry) => entry.distanceKm <= maxDistanceKm);
    return withinRadius.length > 0 ? withinRadius : withDist;
  }, [activeListings, query, cropFilter, regionFilter, nearbyOrigin, maxDistanceKm]);

  const resetFilters = () => {
    setQuery('');
    setCropFilter('All');
    setRegionFilter('All AP Regions');
    setNearbyOrigin(null);
  };

  const openNearbyPrompt = () => {
    setNearbyStep('consent');
    setNearbyNotice('');
    setManualLocError('');
    setNearbyLoading(false);
    setNearbyModalOpen(true);
  };

  const requestBrowserLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearbyNotice('Browser GPS is unavailable on this device. Enter your 6-digit PIN code or AP District / Village.');
      setNearbyStep('manual');
      return;
    }
    setNearbyLoading(true);
    setNearbyNotice('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearbyOrigin({
          label: 'Your Location',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        setNearbyLoading(false);
        setNearbyModalOpen(false);
      },
      () => {
        setNearbyLoading(false);
        setNearbyNotice('Location access was declined or unavailable. Enter your 6-digit PIN code or AP District / Village.');
        setNearbyStep('manual');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  };

  const handleManualLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolved = resolveManualApLocation(manualLocInput);
    if (!resolved) {
      setManualLocError('Enter a valid 6-digit Andhra Pradesh PIN (e.g. 520001, 522001) or District / Village name.');
      return;
    }
    setNearbyOrigin(resolved);
    setManualLocError('');
    setNearbyModalOpen(false);
  };

  const openBidModal = (listing: ProductListing) => {
    setSelectedListing(listing);
    setQtyKg(String(Math.min(500, listing.availableKg)));
    setOfferPrice(String(listing.pricePerKg));
    setDeliveryHub(user ? `${user.businessOrVillage}, ${user.district}` : 'APMC Wholesale Yard, Vijayawada');
    setNote('');
    setBidError('');
  };

  const handleSubmitBid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing || !user) return;
    const qty = Number(qtyKg);
    const price = Number(offerPrice);
    if (!Number.isFinite(qty) || qty <= 0 || qty > selectedListing.availableKg) {
      setBidError(`${t.pages.marketplace.qtyErrPrefix} ${formatNumberIN(selectedListing.availableKg)} ${t.units.kg}.`);
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setBidError(t.pages.marketplace.rateErr);
      return;
    }
    if (!deliveryHub.trim()) {
      setBidError(t.pages.marketplace.hubErr);
      return;
    }

    const limit = guardRateLimit('bid', {
      userId: user.id,
      userName: user.name,
      userRole: user.role,
      batchId: selectedListing.batchId,
      action: 'RATE_LIMIT_429_BID',
    });
    if (!limit.allowed) {
      setBidError(`429: ${limit.error}`);
      return;
    }

    sendPurchaseRequest({
      listingId: selectedListing.id,
      buyerId: user.id,
      buyerName: user.name,
      buyerLocation: deliveryHub.trim(),
      quantityKg: qty,
      offerPricePerKg: price,
      note,
    });

    setSuccessMsg(
      `${t.pages.marketplace.requestSentPrefix} ${formatNumberIN(qty)} ${t.units.kg} ${tCrop(selectedListing.cropName)} (${formatINR(
        computeLineTotal(qty, price)
      )}).`
    );
    setSelectedListing(null);
  };

  const parsedQty = Number(qtyKg) || 0;
  const parsedPrice = Number(offerPrice) || 0;
  const bidTotal = computeLineTotal(parsedQty, parsedPrice);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <BackToDashboard />
          <div>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#111827]">
              {t.pages.marketplace.title}
            </h1>
            <p className="mt-1 text-sm text-[#4B5563]">
              {t.pages.marketplace.subtitle}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <PageVoiceButton text={t.voiceScripts.marketplace} />
          <Link
            to="/buyer/requests"
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D97706] bg-[#FEF3C7] px-4 py-2 text-xs font-bold text-[#92400E] hover:bg-[#FDE68A] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D97706]"
          >
            {t.buyerDashboard.myRequests}
          </Link>
        </div>
      </div>

      {successMsg && (
        <div
          role="status"
          className="flex items-center justify-between rounded-2xl border border-[#047857]/30 bg-[#D1FAE5] px-4 py-3 text-sm font-semibold text-[#047857]"
        >
          <span>{successMsg}</span>
          <button
            type="button"
            aria-label="Dismiss confirmation"
            onClick={() => setSuccessMsg('')}
            className="p-1.5 rounded-lg hover:bg-black/5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Filter Bar with Sourcing Region Selector + Nearby Filter */}
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#4B5563]" aria-hidden="true" />
            <input
              type="text"
              aria-label="Search crops, farmers, or batch ID"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.pages.marketplace.searchPlaceholder}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] pl-9 pr-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            />
          </div>

          <select
            aria-label="Filter by crop"
            value={cropFilter}
            onChange={(e) => setCropFilter(e.target.value)}
            className="min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
          >
            {cropNames.map((c) => (
              <option key={c} value={c}>
                {c === 'All' ? t.pages.marketplace.allCrops : tCrop(c)}
              </option>
            ))}
          </select>

          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#166534]" aria-hidden="true" />
            <select
              aria-label="Sourcing Region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] pl-9 pr-3 py-2 text-sm font-semibold text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              {SOURCING_REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region === 'All AP Regions' ? t.pages.marketplace.allRegions : translateDistrictText(region, lang)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openNearbyPrompt}
              className={`flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                nearbyOrigin
                  ? 'bg-[#166534] text-white shadow-sm hover:bg-[#14532D]'
                  : 'border border-[#166534]/40 bg-[#DCFCE7]/60 text-[#166534] hover:bg-[#DCFCE7]'
              }`}
            >
              <Navigation className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {nearbyOrigin ? `${t.pages.marketplace.nearbyFrom}: ${nearbyOrigin.label}` : t.pages.marketplace.nearby}
              </span>
            </button>
            {nearbyOrigin && (
              <button
                type="button"
                aria-label="Clear Nearby filter"
                onClick={() => setNearbyOrigin(null)}
                className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] text-[#4B5563] hover:bg-[#F1F5F1] hover:text-[#111827]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {nearbyOrigin && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#DCFCE7]/40 border border-[#166534]/20 px-3 py-2 text-xs">
            <span className="font-semibold text-[#166534]">
              {t.pages.marketplace.sortedFrom} <strong>{translateDistrictText(nearbyOrigin.label, lang)}</strong>
            </span>
            <div className="flex items-center gap-1.5">
              {[150, 300, 600].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => setMaxDistanceKm(km)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    maxDistanceKm === km
                      ? 'bg-[#166534] text-white'
                      : 'bg-white border border-[#E2E8E2] text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {km === 600 ? t.pages.marketplace.allAp : `< ${km} km`}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Listings Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={<Store className="h-6 w-6" />}
          title={t.pages.marketplace.emptyTitle}
          description={t.pages.marketplace.emptyDesc}
          actionLabel={t.pages.marketplace.resetFilters}
          onAction={resetFilters}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map(({ item, distanceKm }) => (
            <article
              key={item.id}
              onClick={() => setDetailListing(item)}
              className="cursor-pointer flex flex-col justify-between rounded-2xl border border-[#E2E8E2] bg-white overflow-hidden shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-[#166534]/40"
            >
              <div className="flex-1 flex flex-col">
                <div className="p-4">
                  <div className="relative">
                    <img
                      src={resolvePhotoSrc(item.imageUrl)}
                      onError={onPhotoError}
                      alt={item.cropName}
                      loading="lazy"
                      className="w-full h-40 object-cover rounded-xl border border-[#E2E8E2] bg-[#EEF2EE]"
                    />
                    <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                      <StatusBadge status={item.grade} />
                      <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-[#111827] shadow-sm">
                        {item.batchId}
                      </span>
                    </div>
                    {distanceKm !== null && (
                      <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-full bg-[#166534]/90 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm tabular-nums">
                        <MapPin className="h-3 w-3" aria-hidden="true" />~{distanceKm} {t.pages.marketplace.awayKm}
                      </span>
                    )}
                  </div>
                </div>

                <div className="px-5 pb-4 flex-1 flex flex-col gap-3">
                  <div>
                    <h2 className="font-heading text-lg font-bold text-[#111827]">{tCrop(item.cropName)}</h2>
                    <p className="text-xs text-[#4B5563]">
                      {tVariety(item.variety)} • {item.farmerName} ({translateDistrictText(item.village, lang)}, {translateDistrictText(item.region || item.district, lang)})
                    </p>
                  </div>

                  <QualityFairPriceBadge mandiRefPerKg={item.mandiRefPerKg} grade={item.grade} />

                  <div className="mt-auto">
                    <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-[#F8FAF8] p-3 border border-[#E2E8E2]">
                      <div>
                        <p className="text-[11px] font-semibold uppercase text-[#4B5563]">
                          {t.pages.marketplace.farmerAskRate}
                        </p>
                        <p className="mt-0.5 font-heading text-lg font-extrabold text-[#166534] tabular-nums">
                          {formatINR(item.pricePerKg)}/{t.units.kg}
                        </p>
                        <p className="text-[11px] text-[#4B5563] tabular-nums">
                          {formatINR(perKgToPerQuintal(item.pricePerKg))}/{t.pages.marketplace.quintal}
                        </p>
                      </div>
                      <div className="border-l border-[#E2E8E2] pl-3">
                        <p className="text-[11px] font-semibold uppercase text-[#1D4ED8] flex items-center gap-1">
                          <TrendingUp className="h-3 w-3" aria-hidden="true" />
                          {t.pages.marketplace.mandiRef}
                        </p>
                        <p className="mt-0.5 font-heading text-base font-bold text-[#1D4ED8] tabular-nums">
                          {formatINR(item.mandiRefPerKg)}/{t.units.kg}
                        </p>
                        <p className="text-[11px] text-[#4B5563] tabular-nums">
                          {formatNumberIN(item.availableKg)} {t.units.kg} {t.pages.marketplace.available}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div
                className="px-5 pb-5 flex items-center gap-2.5"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => openBidModal(item)}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-3.5 py-2.5 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.pages.marketplace.sendBidBtn}
                </button>
                <Link
                  to={`/trace/${item.batchId}`}
                  aria-label={`View Origin QR for batch ${item.batchId}`}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-3 py-2.5 text-xs font-semibold text-[#111827] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                >
                  <QrCode className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                  QR
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Product Detail Modal */}
      <Modal
        open={Boolean(detailListing)}
        onClose={() => setDetailListing(null)}
        title={detailListing ? `${tCrop(detailListing.cropName)} (${detailListing.batchId})` : t.pages.marketplace.title}
        subtitle={
          detailListing
            ? `${tVariety(detailListing.variety)} • ${detailListing.farmerName}`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {detailListing && (() => {
          const linkedBatch = data.batches.find(
            (b) => b.id.toUpperCase() === detailListing.batchId.toUpperCase()
          );
          return (
            <div className="space-y-4">
              <div className="flex justify-end">
                <PageVoiceButton
                  text={`${tCrop(detailListing.cropName)}, ${detailListing.batchId}, ${tVariety(detailListing.variety)}, ${formatNumberIN(detailListing.availableKg)} ${t.units.kg}, ₹${detailListing.pricePerKg}/${t.units.kg}. ${t.voiceScripts.productModal}`}
                />
              </div>
              <img
                src={resolvePhotoSrc(detailListing.imageUrl)}
                onError={onPhotoError}
                alt={tCrop(detailListing.cropName)}
                className="h-44 w-full rounded-xl object-cover border border-[#E2E8E2] bg-[#EEF2EE]"
              />

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.marketplace.qualityGradeLabel}</span>
                  <div className="mt-1">
                    <StatusBadge status={detailListing.grade} />
                  </div>
                </div>
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.marketplace.moistureLabel}</span>
                  <strong className="mt-1 inline-flex items-center gap-1 text-sm text-[#111827] tabular-nums">
                    <Droplets className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                    {linkedBatch?.moisturePercent ? `${linkedBatch.moisturePercent}%` : t.pages.marketplace.testedClean}
                  </strong>
                </div>
                <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-2.5">
                  <span className="text-[#4B5563] block">{t.pages.marketplace.originLabel}</span>
                  <strong className="mt-1 block text-xs text-[#111827] truncate">
                    {translateDistrictText(detailListing.village, lang)}, {translateDistrictText(detailListing.region || detailListing.district, lang)}
                  </strong>
                </div>
              </div>

              <QualityFairPriceBadge
                mandiRefPerKg={detailListing.mandiRefPerKg}
                grade={detailListing.grade}
              />

              <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 flex items-center justify-between text-xs">
                <span className="font-semibold text-[#4B5563]">
                  {t.pages.marketplace.availableQtyLabel}: <strong className="text-[#111827] tabular-nums">{formatNumberIN(detailListing.availableKg)} {t.units.kg}</strong>
                </span>
                <span className="font-bold text-[#166534] tabular-nums">
                  {t.pages.marketplace.farmerAskLabel}: {formatINR(detailListing.pricePerKg)}/{t.units.kg}
                </span>
              </div>

              {/* Read-Only Verified Batch Reviews (submitted in Buyer Verification) */}
              {(() => {
                const summary = summarizeBatchRatings(verifiedRatings, detailListing.batchId);
                return (
                  <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111827]">
                        {t.extra.verifiedBatchReviews}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-xs font-bold text-[#92400E] tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-[#D97706] text-[#D97706]" aria-hidden="true" />
                        {summary.count > 0 ? `${summary.avg} / 5 (${summary.count})` : t.pages.marketplace.newLot}
                      </span>
                    </div>
                    {summary.items.length === 0 ? (
                      <p className="text-[11px] text-[#4B5563]">{t.extra.noVerifiedReviews}</p>
                    ) : (
                      <ul className="space-y-1.5 max-h-32 overflow-y-auto">
                        {summary.items.map((rev) => (
                          <li key={rev.id} className="rounded-lg border border-[#E2E8E2] bg-white p-2 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <strong className="text-[#111827]">{rev.buyerName}</strong>
                              <span className="font-bold text-[#D97706] tabular-nums">{rev.stars} ★</span>
                            </div>
                            <p className="text-[#4B5563] mt-0.5">{rev.comment}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })()}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const target = detailListing;
                    setDetailListing(null);
                    openBidModal(target);
                  }}
                  className="flex-1 min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white transition"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.pages.marketplace.sendBidBtn}
                </button>
                <Link
                  to={`/trace/${detailListing.batchId}`}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2 text-xs font-bold text-[#111827] transition"
                >
                  <QrCode className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                  {t.pages.marketplace.originQr}
                </Link>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Submit Purchase Request Modal (shared by card CTA & detail modal) */}
      <Modal
        open={Boolean(selectedListing)}
        onClose={() => setSelectedListing(null)}
        title={t.extra.submitPurchaseRequest}
        subtitle={
          selectedListing
            ? `${tCrop(selectedListing.cropName)} (${selectedListing.batchId}) • ${selectedListing.farmerName}`
            : undefined
        }
      >
        {selectedListing && (() => {
          const summary = summarizeBatchRatings(verifiedRatings, selectedListing.batchId);
          return (
          <form onSubmit={handleSubmitBid} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-[#DBEAFE]/70 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-[#1D4ED8]">
                {t.pages.listings.mandiRef}: {formatINR(selectedListing.mandiRefPerKg)}/{t.units.kg}
              </span>
              <span className="font-semibold text-[#166534]">
                {t.pages.marketplace.farmerAskLabel}: {formatINR(selectedListing.pricePerKg)}/{t.units.kg}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="bid-qty" className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.pages.marketplace.qtyLabel}
                </label>
                <input
                  id="bid-qty"
                  type="number"
                  min={1}
                  max={selectedListing.availableKg}
                  required
                  value={qtyKg}
                  onChange={(e) => {
                    setQtyKg(e.target.value);
                    setBidError('');
                  }}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm font-semibold text-[#111827] tabular-nums focus:border-[#166534] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#4B5563]">
                  {t.pages.marketplace.maxPrefix} {formatNumberIN(selectedListing.availableKg)} {t.units.kg}
                </p>
              </div>

              <div>
                <label htmlFor="bid-rate" className="block text-xs font-semibold text-[#111827] mb-1">
                  {t.pages.marketplace.offerLabel}
                </label>
                <input
                  id="bid-rate"
                  type="number"
                  min={1}
                  required
                  value={offerPrice}
                  onChange={(e) => {
                    setOfferPrice(e.target.value);
                    setBidError('');
                  }}
                  className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm font-semibold text-[#111827] tabular-nums focus:border-[#166534] focus:bg-white focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-[#4B5563]">
                  {formatINR(perKgToPerQuintal(parsedPrice))}/{t.pages.marketplace.quintal}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="bid-delivery-hub" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.extra.deliveryHubLabel}
              </label>
              <input
                id="bid-delivery-hub"
                type="text"
                required
                value={deliveryHub}
                onChange={(e) => {
                  setDeliveryHub(e.target.value);
                  setBidError('');
                }}
                placeholder={t.pages.marketplace.deliveryHubPlaceholder}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="bid-note" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.marketplace.pickupQualityNote}
              </label>
              <textarea
                id="bid-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.pages.marketplace.notePlaceholder}
                className="w-full rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
            </div>

            {/* Compact Product Reviews */}
            <div className="rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-[#111827]">
                  {t.extra.verifiedBatchReviews}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-bold text-[#92400E] tabular-nums">
                  <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" aria-hidden="true" />
                  {summary.count > 0 ? `${summary.avg} / 5 (${summary.count})` : t.pages.marketplace.newLot}
                </span>
              </div>
              {summary.items.length === 0 ? (
                <p className="text-[11px] text-[#4B5563]">{t.extra.noVerifiedReviews}</p>
              ) : (
                <p className="text-[11px] text-[#4B5563] line-clamp-2">
                  <strong className="text-[#111827]">{summary.items[0].buyerName}:</strong> {summary.items[0].comment}
                </p>
              )}
            </div>

            {bidError && (
              <p role="alert" className="rounded-xl bg-[#FEE2E2] px-3 py-2 text-xs font-semibold text-[#DC2626]">
                {bidError}
              </p>
            )}

            <div className="rounded-xl bg-[#F1F5F1] p-3.5 flex items-center justify-between">
              <span className="text-xs font-semibold text-[#4B5563]">
                {formatNumberIN(parsedQty)} {t.units.kg} × {formatINR(parsedPrice)}/{t.units.kg}
              </span>
              <span className="font-heading text-lg font-extrabold text-[#111827] tabular-nums">
                {t.pages.marketplace.totalLabel}: {formatINR(bidTotal)}
              </span>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] py-2.5 text-sm font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] focus-visible:ring-offset-2"
            >
              {t.pages.marketplace.submitRequestBtn}
            </button>
          </form>
          );
        })()}
      </Modal>

      {/* Nearby Location Consent & PIN/District Fallback Modal */}
      <Modal
        open={nearbyModalOpen}
        onClose={() => setNearbyModalOpen(false)}
        title={t.pages.marketplace.nearbyTitle}
        subtitle={t.pages.marketplace.nearbySub}
      >
        {nearbyStep === 'consent' ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DCFCE7] bg-[#F8FAF8] p-4 text-xs text-[#111827] space-y-1.5">
              <p className="font-bold text-[#166534] flex items-center gap-1.5">
                <Navigation className="h-4 w-4" aria-hidden="true" />
                {t.pages.marketplace.useBrowserLoc}
              </p>
              <p className="text-[#4B5563] leading-relaxed">
                {t.pages.marketplace.useBrowserLocDesc}
              </p>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={nearbyLoading}
                onClick={requestBrowserLocation}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#166534] hover:bg-[#14532D] disabled:opacity-60 py-2.5 text-xs font-bold text-white transition"
              >
                {nearbyLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {t.pages.marketplace.checkingGps}
                  </>
                ) : (
                  <>
                    <Navigation className="h-4 w-4" aria-hidden="true" />
                    {t.pages.marketplace.allowLocation}
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setNearbyStep('manual')}
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] py-2 text-xs font-semibold text-[#111827] transition"
              >
                {t.pages.marketplace.enterPinInstead}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleManualLocationSubmit} className="space-y-4">
            {nearbyNotice && (
              <p className="rounded-xl bg-[#FEF3C7] border border-[#FDE68A] px-3 py-2 text-xs font-medium text-[#92400E]">
                {nearbyNotice}
              </p>
            )}

            <div>
              <label htmlFor="nearby-pin-input" className="block text-xs font-semibold text-[#111827] mb-1">
                {t.pages.marketplace.pinLabel}
              </label>
              <input
                id="nearby-pin-input"
                type="text"
                autoFocus
                value={manualLocInput}
                onChange={(e) => {
                  setManualLocInput(e.target.value);
                  setManualLocError('');
                }}
                placeholder={t.pages.marketplace.pinPlaceholder}
                className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
              />
              {manualLocError && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-[#DC2626]">
                  {manualLocError}
                </p>
              )}
            </div>

            <div>
              <p className="text-[11px] font-semibold uppercase text-[#4B5563] mb-1.5">
                {t.pages.marketplace.quickSelectHub}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_AP_DISTRICTS.map((hub) => (
                  <button
                    key={hub}
                    type="button"
                    onClick={() => {
                      const resolved = resolveManualApLocation(hub);
                      if (resolved) {
                        setNearbyOrigin(resolved);
                        setNearbyModalOpen(false);
                      }
                    }}
                    className="rounded-lg border border-[#E2E8E2] bg-[#F8FAF8] hover:border-[#166534] hover:bg-[#DCFCE7] px-2.5 py-1 text-xs font-semibold text-[#111827] transition"
                  >
                    {translateDistrictText(hub, lang)}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#166534] hover:bg-[#14532D] py-2.5 text-sm font-bold text-white transition"
            >
              {t.pages.marketplace.showNearbyLots}
            </button>
          </form>
        )}
      </Modal>
    </div>
  );
}
