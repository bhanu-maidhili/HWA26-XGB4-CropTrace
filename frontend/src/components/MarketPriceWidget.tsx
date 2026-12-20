import { useState } from 'react';
import { ArrowRight, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { MARKET_REFERENCE_PRICES } from '../data/mockData';
import { MarketReferencePrice } from '../data/types';
import { formatINR } from '../utils/format';

interface MarketPriceWidgetProps {
  compact?: boolean;
}

type CategoryFilter = 'all' | 'spices' | 'grains' | 'veg_cotton';

function getCropThumb(cropName: string): string {
  const name = cropName.toLowerCase();
  if (name.includes('chilli')) return '/images/guntur-chilli.jpg';
  if (name.includes('paddy')) return '/images/sona-masoori-paddy.jpg';
  if (name.includes('cotton')) return '/images/cotton-crop.jpg';
  if (name.includes('tomato')) return '/images/chilli-leaf.jpg';
  return '/images/land-plot-1.jpg';
}

function matchesCategory(item: MarketReferencePrice, filter: CategoryFilter): boolean {
  if (filter === 'all') return true;
  const name = item.cropName.toLowerCase();
  if (filter === 'spices') return name.includes('chilli') || name.includes('turmeric');
  if (filter === 'grains') return name.includes('paddy') || name.includes('rice');
  return name.includes('tomato') || name.includes('cotton');
}

export function MarketPriceWidget({ compact = false }: MarketPriceWidgetProps) {
  const { t, tCrop, tVariety, tMandi } = useLanguage();
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const filters: { id: CategoryFilter; label: string }[] = [
    { id: 'all', label: t.dashboard.filterAll },
    { id: 'spices', label: t.dashboard.filterSpices },
    { id: 'grains', label: t.dashboard.filterGrains },
    { id: 'veg_cotton', label: t.dashboard.filterVegCotton },
  ];

  const baseItems = compact ? MARKET_REFERENCE_PRICES.slice(0, 3) : MARKET_REFERENCE_PRICES;
  const items = baseItems.filter((item) => matchesCategory(item, filter));

  return (
    <section className="rounded-2xl border border-[#E2E8E2] bg-white p-4 sm:p-5 shadow-sm card-hover-lift">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E2E8E2]">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
            <TrendingUp className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-heading text-base sm:text-lg font-extrabold tracking-tight text-[#111827]">
              {t.dashboard.marketTitle}
            </h2>
            <p className="text-xs text-[#4B5563]">{t.dashboard.marketSub}</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[11px] font-bold text-[#166534] self-start sm:self-center shrink-0">
          <span className="h-2 w-2 rounded-full bg-[#059669]" aria-hidden="true" />
          {t.dashboard.updatedToday}
        </span>
      </div>

      {/* Interactive Category Filter Pills */}
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Filter market prices">
        {filters.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                active
                  ? 'bg-[#166534] text-white shadow-sm'
                  : 'bg-[#F1F5F1] text-[#4B5563] hover:bg-[#E2E8E2] hover:text-[#111827]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {items.length === 0 ? (
        <div className="py-8 text-center">
          <p className="text-sm font-semibold text-[#111827]">{t.dashboard.noMarketMatches}</p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="mt-2 inline-flex min-h-[44px] items-center rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-4 py-2 text-xs font-semibold text-[#166534] hover:bg-[#DCFCE7] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
          >
            {t.dashboard.showAllCrops}
          </button>
        </div>
      ) : (
        <ul className="mt-2 divide-y divide-[#E2E8E2]">
          {items.map((item) => {
            const isPositive = item.weeklyDeltaPerKg >= 0;
            const translatedCrop = tCrop(item.cropName);
            return (
              <li
                key={item.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 py-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <img
                    src={getCropThumb(item.cropName)}
                    alt={translatedCrop}
                    loading="lazy"
                    className="h-10 w-10 shrink-0 rounded-xl object-cover border border-[#E2E8E2]"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#111827] truncate">{translatedCrop}</p>
                    <p className="text-xs text-[#4B5563] truncate">
                      {tVariety(item.variety)} • {tMandi(item.mandiName)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 sm:gap-3 shrink-0 tabular-nums">
                  <div className="text-right">
                    <p className="font-heading text-sm sm:text-base font-extrabold text-[#166534]">
                      {formatINR(item.pricePerKg)}/{t.units.kg}
                    </p>
                    <p className="text-[11px] font-medium text-[#4B5563]">
                      {formatINR(item.pricePerQuintal)}/{t.units.qtl}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      isPositive
                        ? 'bg-[#D1FAE5] text-[#047857]'
                        : 'bg-[#FEE2E2] text-[#DC2626]'
                    }`}
                  >
                    <span aria-hidden="true">{isPositive ? '↗' : '↘'}</span>
                    {isPositive ? `+₹${item.weeklyDeltaPerKg}` : `-₹${Math.abs(item.weeklyDeltaPerKg)}`}
                    /{t.units.kg}
                  </span>

                  <Link
                    to="/farmer/listings"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-xs font-semibold text-[#166534] hover:border-[#166534] hover:bg-[#DCFCE7] active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                  >
                    <span>{t.dashboard.useRate}</span>
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Subtle Footer Row */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8E2] pt-3 text-xs">
        <span className="font-medium text-[#4B5563]">{t.dashboard.apmcFooterNote}</span>
        <Link
          to="/farmer/market-tracker"
          className="inline-flex min-h-[44px] items-center gap-1 font-bold text-[#166534] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] rounded px-1"
        >
          {t.dashboard.manageListings}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
