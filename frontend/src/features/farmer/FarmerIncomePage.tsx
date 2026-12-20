import { useEffect, useMemo, useState } from 'react';
import { Download, IndianRupee, Printer, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BackToDashboard } from '../../components/BackToDashboard';
import { PageVoiceButton } from '../../components/PageVoiceButton';
import { useAppData } from '../../context/AppDataContext';
import { useLanguage } from '../../context/LanguageContext';
import { handoverService } from '../../services/handoverService';
import { formatINR, getIntlLocale } from '../../utils/format';
import { BatchHandover } from '../../utils/hashChain';

interface BatchPriceShare {
  batchId: string;
  cropName: string;
  farmerPrice: number;
  aggregatorPrice: number;
  transporterPrice: number;
  consumerPrice: number;
  farmerSharePct: number;
  source: 'batch_handovers' | 'demo_benchmark';
}

// Baseline stage prices for demo batches that do not yet have 4-stage rows in batch_handovers
const DEMO_BATCH_BENCHMARKS: BatchPriceShare[] = [
  {
    batchId: 'CT-103',
    cropName: 'BPT-5204 Sona Masoori Paddy',
    farmerPrice: 43,
    aggregatorPrice: 46,
    transporterPrice: 49,
    consumerPrice: 54,
    farmerSharePct: Math.round((43 / 54) * 100),
    source: 'demo_benchmark',
  },
  {
    batchId: 'CT-101',
    cropName: 'Guntur Sannam Chilli (Grade B)',
    farmerPrice: 188,
    aggregatorPrice: 198,
    transporterPrice: 206,
    consumerPrice: 228,
    farmerSharePct: Math.round((188 / 228) * 100),
    source: 'demo_benchmark',
  },
];

function buildBatchPriceShares(
  handovers: BatchHandover[],
  batches: { id: string; cropName: string; grade: string }[],
  orders: { batchId: string; cropName: string; pricePerKg: number }[],
  listings: { batchId: string; cropName: string; pricePerKg: number }[]
): BatchPriceShare[] {
  const cropByBatchId = new Map(batches.map((b) => [b.id.toUpperCase(), b.cropName]));
  const byBatch = new Map<string, BatchHandover[]>();
  for (const ho of handovers) {
    const key = ho.batch_id.toUpperCase();
    const list = byBatch.get(key) ?? [];
    list.push(ho);
    byBatch.set(key, list);
  }

  const results: BatchPriceShare[] = [];
  const seen = new Set<string>();

  for (const [batchId, rows] of byBatch.entries()) {
    const sorted = [...rows].sort((a, b) => a.sequence_no - b.sequence_no);
    const byStage = new Map<string, number>();
    for (const r of sorted) byStage.set(r.stage, Number(r.price_per_kg || 0));

    const farmerPrice = byStage.get('harvest') ?? sorted[0]?.price_per_kg ?? 0;
    const aggregatorPrice = byStage.get('aggregator') ?? Math.round(farmerPrice * 1.07);
    const transporterPrice = byStage.get('transporter') ?? Math.round(aggregatorPrice * 1.05);
    const consumerPrice =
      byStage.get('retailer') ?? sorted[sorted.length - 1]?.price_per_kg ?? Math.round(transporterPrice * 1.1);

    if (farmerPrice > 0 && consumerPrice > 0) {
      seen.add(batchId);
      results.push({
        batchId,
        cropName: cropByBatchId.get(batchId) ?? (batchId === 'CT-104' ? 'Guntur Sannam Chilli' : `Batch ${batchId}`),
        farmerPrice,
        aggregatorPrice,
        transporterPrice,
        consumerPrice,
        farmerSharePct: Math.min(100, Math.round((farmerPrice / consumerPrice) * 100)),
        source: 'batch_handovers',
      });
    }
  }

  for (const ord of orders) {
    const batchId = ord.batchId.toUpperCase();
    if (seen.has(batchId) || ord.pricePerKg <= 0) continue;
    seen.add(batchId);
    const farmerPrice = Math.round(ord.pricePerKg);
    const aggregatorPrice = Math.round(farmerPrice * 1.06);
    const transporterPrice = Math.round(aggregatorPrice * 1.05);
    const consumerPrice = Math.round(transporterPrice * 1.1);
    results.push({
      batchId,
      cropName: ord.cropName,
      farmerPrice,
      aggregatorPrice,
      transporterPrice,
      consumerPrice,
      farmerSharePct: Math.min(100, Math.round((farmerPrice / consumerPrice) * 100)),
      source: 'demo_benchmark',
    });
  }

  for (const lst of listings) {
    const batchId = lst.batchId.toUpperCase();
    if (seen.has(batchId) || lst.pricePerKg <= 0) continue;
    seen.add(batchId);
    const farmerPrice = Math.round(lst.pricePerKg);
    const aggregatorPrice = Math.round(farmerPrice * 1.06);
    const transporterPrice = Math.round(aggregatorPrice * 1.05);
    const consumerPrice = Math.round(transporterPrice * 1.1);
    results.push({
      batchId,
      cropName: lst.cropName,
      farmerPrice,
      aggregatorPrice,
      transporterPrice,
      consumerPrice,
      farmerSharePct: Math.min(100, Math.round((farmerPrice / consumerPrice) * 100)),
      source: 'demo_benchmark',
    });
  }

  for (const bench of DEMO_BATCH_BENCHMARKS) {
    if (!seen.has(bench.batchId)) {
      seen.add(bench.batchId);
      results.push(bench);
    }
  }

  return results;
}

export function FarmerIncomePage() {
  const { data } = useAppData();
  const { lang, t, tCrop } = useLanguage();
  const [handovers, setHandovers] = useState<BatchHandover[]>([]);
  const [selectedBatchId, setSelectedBatchId] = useState<string>('CT-104');

  useEffect(() => {
    let active = true;
    handoverService.fetchAllHandovers().then((rows) => {
      if (active) setHandovers(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const batchShares = useMemo(
    () => buildBatchPriceShares(handovers, data.batches, data.orders, data.listings),
    [handovers, data.batches, data.orders, data.listings]
  );

  const activeBatch =
    batchShares.find((b) => b.batchId === selectedBatchId) ?? batchShares[0];

  const breakdownChartData = activeBatch
    ? [
        { stage: t.fairIncome.stageFarmGate, price: activeBatch.farmerPrice, color: '#166534' },
        { stage: t.fairIncome.stageAggregator, price: activeBatch.aggregatorPrice, color: '#15803D' },
        { stage: t.fairIncome.stageTransporter, price: activeBatch.transporterPrice, color: '#D97706' },
        { stage: t.fairIncome.stageRetailer, price: activeBatch.consumerPrice, color: '#0F3D22' },
      ]
    : [];

  const incomeSpeech = activeBatch
    ? `${t.voiceScripts.fairIncome} ${t.fairIncome.farmerShare} ${activeBatch.batchId}: ₹${activeBatch.farmerPrice}/${t.units.kg}, ${activeBatch.farmerSharePct}% ${t.fairIncome.ofConsumerPrice} (₹${activeBatch.consumerPrice}/${t.units.kg}).`
    : t.voiceScripts.fairIncome;

  const monthlyIncomeData = useMemo(() => {
    const locale = getIntlLocale(lang);
    const totals = new Map<string, { label: string; earnings: number; ordersCount: number }>();
    for (const order of data.orders) {
      const dateStr = order.paidAt || order.orderedAt;
      const dt = new Date(dateStr);
      const key = Number.isNaN(dt.getTime())
        ? '2026-11'
        : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      const label = Number.isNaN(dt.getTime())
        ? dateStr
        : new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' }).format(dt);
      const prev = totals.get(key) ?? { label, earnings: 0, ordersCount: 0 };
      totals.set(key, {
        label,
        earnings: prev.earnings + (Number(order.totalAmount) || 0),
        ordersCount: prev.ordersCount + 1,
      });
    }
    return Array.from(totals.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);
  }, [data.orders, lang]);

  const totalEarnings = useMemo(
    () => monthlyIncomeData.reduce((sum, m) => sum + m.earnings, 0),
    [monthlyIncomeData]
  );

  const avgSharePct = useMemo(() => {
    if (batchShares.length === 0) return 0;
    return Math.round(batchShares.reduce((s, b) => s + b.farmerSharePct, 0) / batchShares.length);
  }, [batchShares]);

  const handleDownloadCsv = () => {
    const lines = [
      ['Report Section', 'Batch / Month', 'Crop / Orders', 'Farmer Price (INR/kg)', 'Consumer Price (INR/kg)', 'Farmer Share / Total Earnings'].join(','),
      ...batchShares.map((b) =>
        [
          'Batch Price Share',
          b.batchId,
          `"${b.cropName}"`,
          b.farmerPrice,
          b.consumerPrice,
          `${b.farmerSharePct}%`,
        ].join(',')
      ),
      ...monthlyIncomeData.map((m) =>
        [
          'Monthly Income',
          `"${m.label}"`,
          `${m.ordersCount} orders`,
          '',
          '',
          m.earnings,
        ].join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'croptrace-fair-income-report.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-2">
          <BackToDashboard />
          <div className="flex items-start gap-3">
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
              <IndianRupee className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="font-heading text-2xl font-extrabold text-[#111827]">
                {t.fairIncome.title}
              </h1>
              <p className="text-sm text-[#4B5563]">
                {t.fairIncome.subtitle}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <PageVoiceButton text={incomeSpeech} />
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] hover:bg-[#F1F5F1] px-4 py-2 text-xs font-bold text-[#111827] transition"
          >
            <Printer className="h-4 w-4 text-[#166534]" aria-hidden="true" />
            {t.fairIncome.printReport}
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#166534] hover:bg-[#14532D] px-4 py-2 text-xs font-bold text-white shadow-sm transition"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {t.fairIncome.downloadCsv}
          </button>
        </div>
      </div>

      {/* KPI Cards: Farmer % Share per Batch + Total Earnings */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {activeBatch && (
          <div className="rounded-2xl border-2 border-[#166534]/30 bg-[#DCFCE7]/50 p-5 shadow-sm">
            <p className="text-xs font-bold uppercase tracking-wide text-[#166534]">
              {t.fairIncome.farmerShare} ({activeBatch.batchId})
            </p>
            <p className="mt-2 font-heading text-3xl font-extrabold text-[#111827] tabular-nums">
              {activeBatch.farmerSharePct}%
            </p>
            <p className="mt-1 text-xs font-semibold text-[#14532D] tabular-nums">
              {formatINR(activeBatch.farmerPrice)} ÷ {formatINR(activeBatch.consumerPrice)} ={' '}
              {activeBatch.farmerSharePct}% {t.fairIncome.ofConsumerPrice}
            </p>
          </div>
        )}

        <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-[#4B5563]">
            {t.fairIncome.avgShare}
          </p>
          <p className="mt-2 font-heading text-3xl font-extrabold text-[#166534] tabular-nums">
            {avgSharePct}%
          </p>
          <p className="mt-1 text-xs text-[#4B5563]">
            {batchShares.length} {t.fairIncome.acrossBatches}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm">
          <p className="text-xs font-bold uppercase tracking-wide text-[#4B5563]">
            {t.fairIncome.totalEarnings}
          </p>
          <p className="mt-2 font-heading text-3xl font-extrabold text-[#111827] tabular-nums">
            {formatINR(totalEarnings)}
          </p>
          <p className="mt-1 text-xs text-[#D97706] font-semibold flex items-center gap-1">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{data.orders.length} {t.fairIncome.settledOrders}</span>
          </p>
        </div>
      </div>

      {/* Price Breakdown per Batch */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-extrabold text-[#111827]">
              {t.fairIncome.breakdownTitle}
            </h2>
            <p className="text-xs text-[#4B5563]">
              {t.fairIncome.breakdownSub}
            </p>
          </div>
          <div className="sm:min-w-[280px]">
            <label htmlFor="choose-produce-select" className="block text-[11px] font-bold uppercase text-[#4B5563] mb-1">
              {t.fairIncome.chooseProduce}
            </label>
            <select
              id="choose-produce-select"
              value={activeBatch?.batchId || ''}
              onChange={(e) => setSelectedBatchId(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[#E2E8E2] bg-[#F8FAF8] px-3 py-2 text-xs sm:text-sm font-semibold text-[#111827] focus:border-[#166534] focus:bg-white focus:outline-none"
            >
              {batchShares.map((b) => (
                <option key={b.batchId} value={b.batchId}>
                  {b.batchId} — {tCrop(b.cropName)} ({b.farmerSharePct}%)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={breakdownChartData} margin={{ top: 12, right: 16, left: 4, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E2" />
              <XAxis dataKey="stage" tick={{ fontSize: 12, fill: '#111827' }} />
              <YAxis tick={{ fontSize: 12, fill: '#4B5563' }} tickFormatter={(v) => `₹${v}`} />
              <Tooltip
                formatter={(value) => [`₹${value}/${t.units.kg}`, t.fairIncome.stagePriceTooltip]}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#E2E8E2',
                  backgroundColor: '#FFFFFF',
                }}
              />
              <Bar dataKey="price" radius={[10, 10, 0, 0]} maxBarSize={68}>
                {breakdownChartData.map((entry) => (
                  <Cell key={entry.stage} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Monthly Income Report */}
      <section className="rounded-2xl border border-[#E2E8E2] bg-white p-5 shadow-sm space-y-4">
        <div>
          <h2 className="font-heading text-lg font-extrabold text-[#111827]">
            {t.fairIncome.monthlyTitle}
          </h2>
          <p className="text-xs text-[#4B5563]">
            {t.fairIncome.monthlySub}
          </p>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyIncomeData} margin={{ top: 12, right: 16, left: 8, bottom: 8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8E2" />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#111827' }} />
              <YAxis
                tick={{ fontSize: 12, fill: '#4B5563' }}
                tickFormatter={(v) => `₹${Math.round(Number(v) / 1000)}k`}
              />
              <Tooltip
                formatter={(value) => [formatINR(Number(value)), t.fairIncome.earningsTooltip]}
                contentStyle={{
                  borderRadius: '12px',
                  borderColor: '#E2E8E2',
                  backgroundColor: '#FFFFFF',
                }}
              />
              <Bar dataKey="earnings" fill="#166534" radius={[10, 10, 0, 0]} maxBarSize={72} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
    </div>
  );
}
