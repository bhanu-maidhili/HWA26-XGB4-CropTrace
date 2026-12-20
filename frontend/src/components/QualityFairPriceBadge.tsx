import { BadgeIndianRupee } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { QualityGrade } from '../data/types';
import { computeQualityFairPrice } from '../utils/qualityPricing';

interface QualityFairPriceBadgeProps {
  mandiRefPerKg: number;
  grade: QualityGrade | string;
}

export function QualityFairPriceBadge({ mandiRefPerKg, grade }: QualityFairPriceBadgeProps) {
  const { t, tStatus } = useLanguage();
  if (!Number.isFinite(mandiRefPerKg) || mandiRefPerKg <= 0) return null;
  const info = computeQualityFairPrice(mandiRefPerKg, grade);
  const mp = t.pages.marketplace;

  const adjustmentText =
    info.grade === 'Grade A'
      ? mp.gradePlus
      : info.grade === 'Grade C'
        ? mp.gradeMinus
        : mp.gradeBase;
  const pctTag = info.grade === 'Grade A' ? '+12%' : info.grade === 'Grade C' ? '-12%' : '0%';
  const formula = `${mp.baseLabel} ₹${info.baseRate}/${t.units.kg} × ${tStatus(info.grade)} (${pctTag}) → ${mp.fairLabel}: ₹${info.recommendedFairPerKg}/${t.units.kg}`;

  return (
    <div className="rounded-xl border border-[#166534]/20 bg-[#DCFCE7]/50 px-3 py-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="inline-flex items-center gap-1 font-bold text-[#166534]">
          <BadgeIndianRupee className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {mp.qualityFairPrice}
        </span>
        <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-bold text-[#166534] border border-[#166534]/20 tabular-nums">
          {adjustmentText}
        </span>
      </div>
      <p className="mt-1 font-medium text-[#14532D] tabular-nums">{formula}</p>
    </div>
  );
}
