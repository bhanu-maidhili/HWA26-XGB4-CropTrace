import { useMemo, useState } from 'react';
import { ArrowRight, MapPin, Search, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useLanguage } from '../../context/LanguageContext';
import { formatINR } from '../../utils/format';

type MarketCategory = 'All' | 'Vegetables' | 'Spices' | 'Grains' | 'Commercial';

interface MarketTrackerItem {
  id: string;
  cropName: string;
  variety: string;
  category: Exclude<MarketCategory, 'All'>;
  mandiName: string;
  pricePerKg: number;
  pricePerQuintal: number;
  minPerKg: number;
  maxPerKg: number;
  weeklyDeltaPerKg: number;
}

const TRACKER_ITEMS: MarketTrackerItem[] = [
  {
    id: 'MT-1',
    cropName: 'Tomato',
    variety: 'Desi Hybrid',
    category: 'Vegetables',
    mandiName: 'Madanapalle Mandi',
    pricePerKg: 26,
    pricePerQuintal: 2600,
    minPerKg: 22,
    maxPerKg: 30,
    weeklyDeltaPerKg: -2,
  },
  {
    id: 'MT-2',
    cropName: 'Onion',
    variety: 'Kurnool Red',
    category: 'Vegetables',
    mandiName: 'Kurnool APMC',
    pricePerKg: 34,
    pricePerQuintal: 3400,
    minPerKg: 30,
    maxPerKg: 38,
    weeklyDeltaPerKg: 4,
  },
  {
    id: 'MT-3',
    cropName: 'Potato',
    variety: 'Jyoti',
    category: 'Vegetables',
    mandiName: 'Chittoor Yard',
    pricePerKg: 28,
    pricePerQuintal: 2800,
    minPerKg: 25,
    maxPerKg: 31,
    weeklyDeltaPerKg: 1,
  },
  {
    id: 'MT-4',
    cropName: 'Brinjal',
    variety: 'Bhagyamati',
    category: 'Vegetables',
    mandiName: 'Vijayawada Rythu Bazaar',
    pricePerKg: 32,
    pricePerQuintal: 3200,
    minPerKg: 28,
    maxPerKg: 36,
    weeklyDeltaPerKg: -1,
  },
  {
    id: 'MT-5',
    cropName: 'Okra (Bhindi)',
    variety: 'Arka Anamika',
    category: 'Vegetables',
    mandiName: 'Tenali APMC',
    pricePerKg: 42,
    pricePerQuintal: 4200,
    minPerKg: 38,
    maxPerKg: 46,
    weeklyDeltaPerKg: 3,
  },
  {
    id: 'MT-6',
    cropName: 'Guntur Sannam Chilli',
    variety: 'Sannam S4',
    category: 'Spices',
    mandiName: 'Guntur Mirchi Yard',
    pricePerKg: 170,
    pricePerQuintal: 17000,
    minPerKg: 162,
    maxPerKg: 178,
    weeklyDeltaPerKg: 8,
  },
  {
    id: 'MT-7',
    cropName: 'Turmeric',
    variety: 'Duggirala Finger',
    category: 'Spices',
    mandiName: 'Duggirala Yard',
    pricePerKg: 142,
    pricePerQuintal: 14200,
    minPerKg: 136,
    maxPerKg: 148,
    weeklyDeltaPerKg: 6,
  },
  {
    id: 'MT-8',
    cropName: 'BPT-5204 Sona Masoori Paddy',
    variety: 'BPT-5204',
    category: 'Grains',
    mandiName: 'Tenali APMC',
    pricePerKg: 38,
    pricePerQuintal: 3800,
    minPerKg: 36,
    maxPerKg: 41,
    weeklyDeltaPerKg: 2,
  },
  {
    id: 'MT-9',
    cropName: 'Cotton',
    variety: 'Narasimha Bt',
    category: 'Commercial',
    mandiName: 'Chilakaluripet Yard',
    pricePerKg: 68,
    pricePerQuintal: 6800,
    minPerKg: 64,
    maxPerKg: 72,
    weeklyDeltaPerKg: 3,
  },
];

export function LiveMarketTrackerPage() {
  const { t, tCrop, tVariety, tMandi } = useLanguage();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<MarketCategory>('All');
  const [mandi, setMandi] = useState<string>('All');

  const mandis = useMemo(
    () => ['All', ...Array.from(new Set(TRACKER_ITEMS.map((i) => i.mandiName)))],
    []
  );

  const categories: { id: MarketCategory; label: string }[] = [
    { id: 'All', label: t.pages.marketTracker.catAll },
    { id: 'Vegetables', label: t.pages.marketTracker.catVegetables },
    { id: 'Spices', label: t.pages.marketTracker.catSpices },
    { id: 'Grains', label: t.pages.marketTracker.catGrains },
    { id: 'Commercial', label: t.pages.marketTracker.catCommercial },
  ];

  const filtered = useMemo(
    () =>
      TRACKER_ITEMS.filter((item) => {
        const matchesCat = category === 'All' || item.category === category;
        const matchesMandi = mandi === 'All' || item.mandiName === mandi;
        const q = search.trim().toLowerCase();
        const matchesQuery =
          !q ||
          item.cropName.toLowerCase().includes(q) ||
          tCrop(item.cropName).toLowerCase().includes(q) ||
          item.variety.toLowerCase().includes(q) ||
          item.mandiName.toLowerCase().includes(q) ||
          tMandi(item.mandiName).toLowerCase().includes(q);
        return matchesCat && matchesMandi && matchesQuery;
      }),
    [search, category, mandi, tCrop, tMandi]
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setMandi('All');
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <BackToDashboard />
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <TrendingUp className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold tracking-tight text-[#111827]">
                {t.pages.marketTracker.title}
              </h1>
              <p className="mt-1 text-sm text-[#4B5563]">{t.pages.marketTracker.subtitle}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center shrink-0">
          <PageVoiceButton text={t.voiceScripts.marketTracker} />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-bold text-[#166534]">
            <span className="h-2 w-2 rounded-full bg-[#059669]" aria-hidden="true" />
            {t.dashboard.updatedToday}
          </span>
        </div>
      </div>

      {/* Search, Category Pills & Mandi Dropdown */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-4 sm:p-5 shadow-sm space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#4B5563]" aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.pages.marketTracker.searchPlaceholder}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] pl-9 pr-3 py-2 text-sm text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            />
          </div>

          <div className="relative">
            <MapPin className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#166534]" aria-hidden="true" />
            <select
              aria-label={t.pages.marketTracker.allMandis}
              value={mandi}
              onChange={(e) => setMandi(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] pl-9 pr-3 py-2 text-sm font-semibold text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
            >
              {mandis.map((m) => (
                <option key={m} value={m}>
                  {m === 'All' ? t.pages.marketTracker.allMandis : tMandi(m)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Crop categories">
          {categories.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                aria-pressed={active}
                className={`min-h-[40px] rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534] ${
                  active
                    ? 'bg-[#166534] text-white shadow-sm'
                    : 'bg-[#F1F5F1] text-[#4B5563] hover:bg-[#E2E8E2] hover:text-[#111827]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* APMC Market Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E8E2] bg-white p-10 text-center shadow-sm space-y-3">
          <p className="text-sm font-semibold text-[#111827]">{t.pages.marketTracker.noMatches}</p>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#166534] px-4 py-2 text-xs font-bold text-white"
          >
            {t.pages.marketTracker.resetFilters}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((item) => {
            const isPositive = item.weeklyDeltaPerKg >= 0;
            return (
              <article
                key={item.id}
                className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="font-heading text-base font-extrabold text-[#111827] truncate">
                        {tCrop(item.cropName)}
                      </h2>
                      <p className="text-xs text-[#4B5563] truncate">
                        {tVariety(item.variety)} • {tMandi(item.mandiName)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2.5 py-1 text-[11px] font-bold tabular-nums ${
                        isPositive
                          ? 'bg-[#D1FAE5] text-[#047857]'
                          : 'bg-[#FEE2E2] text-[#DC2626]'
                      }`}
                    >
                      <span aria-hidden="true">{isPositive ? '↗' : '↘'}</span>
                      {isPositive ? `+₹${item.weeklyDeltaPerKg}` : `-₹${Math.abs(item.weeklyDeltaPerKg)}`}
                      /{t.units.kg}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] p-3 tabular-nums">
                    <div>
                      <span className="text-[11px] font-semibold text-[#4B5563] block">
                        ₹/{t.units.kg}
                      </span>
                      <strong className="font-heading text-xl font-extrabold text-[#166534]">
                        {formatINR(item.pricePerKg)}
                      </strong>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] font-semibold text-[#4B5563] block">
                        ₹/{t.units.qtl}
                      </span>
                      <strong className="font-heading text-base font-bold text-[#111827]">
                        {formatINR(item.pricePerQuintal)}
                      </strong>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs text-[#4B5563] tabular-nums">
                    {t.pages.marketTracker.dailyRange}:{' '}
                    <strong className="text-[#111827]">
                      {formatINR(item.minPerKg)} – {formatINR(item.maxPerKg)}/{t.units.kg}
                    </strong>
                  </p>
                </div>

                <Link
                  to="/farmer/listings"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] active:scale-[0.98] px-4 py-2 text-xs font-bold text-white transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#166534]"
                >
                  <span>{t.pages.marketTracker.listAtRate}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
