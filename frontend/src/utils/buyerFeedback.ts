export interface BatchRating {
  id: string;
  batchId: string;
  buyerName: string;
  stars: number;
  comment: string;
  createdAt: string;
}

export type BuyerIssueType =
  | 'Quality Mismatch'
  | 'Damaged / Spoiled Produce'
  | 'Wrong Weight'
  | 'Suspected Tampering'
  | 'Other';

export interface BuyerQualityIssueReport {
  id: string;
  batchId: string;
  buyerName: string;
  issueType: BuyerIssueType;
  description: string;
  createdAt: string;
}

const RATINGS_KEY = 'croptrace_produce_ratings_v1';
const ISSUES_KEY = 'croptrace_buyer_issues_v1';

const DEFAULT_RATINGS: BatchRating[] = [
  {
    id: 'REV-1',
    batchId: 'CT-104',
    buyerName: 'FreshMart Wholesale',
    stars: 5,
    comment: 'Deep crimson Sannam S4 pods, clean sun-drying and 10.2% moisture.',
    createdAt: '2026-11-29',
  },
  {
    id: 'REV-2',
    batchId: 'CT-103',
    buyerName: 'Heritage AgriMart',
    stars: 4,
    comment: 'Uniform BPT-5204 grain quality and timely loading at Kakinada.',
    createdAt: '2026-11-24',
  },
];

export function loadBatchRatings(): BatchRating[] {
  try {
    const raw = localStorage.getItem(RATINGS_KEY);
    return raw ? (JSON.parse(raw) as BatchRating[]) : DEFAULT_RATINGS;
  } catch {
    return DEFAULT_RATINGS;
  }
}

export function saveBatchRating(rating: Omit<BatchRating, 'id' | 'createdAt'>): BatchRating[] {
  const existing = loadBatchRatings();
  const next: BatchRating[] = [
    {
      ...rating,
      id: `REV-${Date.now()}`,
      createdAt: new Date().toISOString().slice(0, 10),
    },
    ...existing,
  ];
  try {
    localStorage.setItem(RATINGS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

export function summarizeBatchRatings(
  ratings: BatchRating[],
  batchId: string
): { avg: number; count: number; items: BatchRating[] } {
  const matched = ratings.filter((r) => r.batchId.toUpperCase() === batchId.toUpperCase());
  if (matched.length === 0) return { avg: 0, count: 0, items: [] };
  const sum = matched.reduce((acc, r) => acc + r.stars, 0);
  return {
    avg: Math.round((sum / matched.length) * 10) / 10,
    count: matched.length,
    items: matched,
  };
}

export function loadBuyerIssueReports(): BuyerQualityIssueReport[] {
  try {
    const raw = localStorage.getItem(ISSUES_KEY);
    return raw ? (JSON.parse(raw) as BuyerQualityIssueReport[]) : [];
  } catch {
    return [];
  }
}

export function saveBuyerIssueReport(
  input: Omit<BuyerQualityIssueReport, 'id' | 'createdAt'>
): { report: BuyerQualityIssueReport; all: BuyerQualityIssueReport[] } {
  const report: BuyerQualityIssueReport = {
    ...input,
    id: `RPT-2026-${Math.floor(1000 + Math.random() * 9000)}`,
    createdAt: new Date().toISOString(),
  };
  const all = [report, ...loadBuyerIssueReports()];
  try {
    localStorage.setItem(ISSUES_KEY, JSON.stringify(all));
  } catch {
    // ignore storage quota errors
  }
  return { report, all };
}
