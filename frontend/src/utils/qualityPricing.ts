import { QualityGrade } from '../data/types';

export interface QualityFairPriceInfo {
  baseRate: number;
  grade: QualityGrade;
  minFairPerKg: number;
  maxFairPerKg: number;
  recommendedFairPerKg: number;
  adjustmentLabel: string;
  formulaText: string;
}

export function normalizeQualityGrade(grade?: string): QualityGrade {
  if (grade === 'Grade C') return 'Grade C';
  if (grade === 'Grade B') return 'Grade B';
  return 'Grade A';
}

export function computeQualityFairPrice(
  baseMandiPerKg: number,
  gradeInput?: QualityGrade | string
): QualityFairPriceInfo {
  const base = Math.max(0, Math.round(Number(baseMandiPerKg) || 0));
  const grade = normalizeQualityGrade(gradeInput);

  if (grade === 'Grade A') {
    const minFairPerKg = Math.round(base * 1.1);
    const maxFairPerKg = Math.round(base * 1.12);
    const recommendedFairPerKg = maxFairPerKg;
    return {
      baseRate: base,
      grade,
      minFairPerKg,
      maxFairPerKg,
      recommendedFairPerKg,
      adjustmentLabel: '+10% to +12%',
      formulaText: `Base ₹${base}/kg × Grade A (+12%) → Fair: ₹${recommendedFairPerKg}/kg`,
    };
  }

  if (grade === 'Grade C') {
    const minFairPerKg = Math.round(base * 0.85);
    const maxFairPerKg = Math.round(base * 0.9);
    const recommendedFairPerKg = Math.round(base * 0.88);
    return {
      baseRate: base,
      grade,
      minFairPerKg,
      maxFairPerKg,
      recommendedFairPerKg,
      adjustmentLabel: '-10% to -15%',
      formulaText: `Base ₹${base}/kg × Grade C (-12%) → Fair: ₹${recommendedFairPerKg}/kg`,
    };
  }

  return {
    baseRate: base,
    grade: 'Grade B',
    minFairPerKg: base,
    maxFairPerKg: base,
    recommendedFairPerKg: base,
    adjustmentLabel: 'Base mandi rate (0%)',
    formulaText: `Base ₹${base}/kg × Grade B (0%) → Fair: ₹${base}/kg`,
  };
}
