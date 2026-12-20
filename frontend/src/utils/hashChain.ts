export type HandoverStage = 'harvest' | 'aggregator' | 'transporter' | 'retailer';

export interface HandoverHashInput {
  batch_id: string;
  sequence_no: number;
  stage: string;
  handler_name: string;
  location: string;
  price_per_kg: number | string | null | undefined;
  notes?: string | null;
  prev_hash: string;
}

export interface BatchHandover extends HandoverHashInput {
  id?: string;
  handler_role: string;
  price_per_kg: number;
  photo_url?: string | null;
  notes: string | null;
  recorded_at: string;
  event_hash: string;
  created_by?: string | null;
}

export interface HashChainVerification {
  isValid: boolean;
  brokenIndex: number | null;
  expectedHash?: string;
  actualHash?: string;
  checkedCount: number;
}

/**
 * Deterministic canonical payload for SHA-256 hashing so Postgres numeric/null round-trips match identically.
 */
export function canonicalEventString(event: HandoverHashInput): string {
  const price = Number(event.price_per_kg ?? 0);
  return [
    String(event.batch_id).trim(),
    String(Number(event.sequence_no)),
    String(event.stage).trim(),
    String(event.handler_name).trim(),
    String(event.location).trim(),
    (Number.isFinite(price) ? price : 0).toFixed(2),
    String(event.notes ?? '').trim(),
    String(event.prev_hash).trim(),
  ].join('|');
}

export async function computeEventHash(event: HandoverHashInput): Promise<string> {
  const payload = canonicalEventString(event);
  const bytes = new TextEncoder().encode(payload);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyHashChain(
  events: Array<HandoverHashInput & { event_hash: string }>
): Promise<HashChainVerification> {
  if (events.length === 0) {
    return { isValid: true, brokenIndex: null, checkedCount: 0 };
  }

  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    const expectedPrev = i === 0 ? 'GENESIS' : events[i - 1].event_hash;
    if (String(ev.prev_hash).trim() !== expectedPrev) {
      return {
        isValid: false,
        brokenIndex: i,
        expectedHash: expectedPrev,
        actualHash: ev.prev_hash,
        checkedCount: i + 1,
      };
    }

    const expectedHash = await computeEventHash(ev);
    if (expectedHash !== ev.event_hash) {
      return {
        isValid: false,
        brokenIndex: i,
        expectedHash,
        actualHash: ev.event_hash,
        checkedCount: i + 1,
      };
    }
  }

  return { isValid: true, brokenIndex: null, checkedCount: events.length };
}

export interface TamperDemoResult {
  caseNumber: number;
  label: string;
  field: string;
  stepNo: number;
  stage: string;
  reason: string;
  detected: boolean;
  brokenIndex: number | null;
  expectedHash: string;
  actualHash: string;
}

export async function buildFiveRecordSampleChain(): Promise<BatchHandover[]> {
  const specs = [
    {
      sequence_no: 1,
      stage: 'harvest',
      handler_name: 'Ramesh Naidu',
      handler_role: 'Farmer',
      location: 'Survey 142/A, Anakapalli, AP',
      price_per_kg: 170,
      notes: '2026-11-24 | First-pick dry chilli lot.',
    },
    {
      sequence_no: 2,
      stage: 'aggregator',
      handler_name: 'Anakapalli FPO Grading Hub',
      handler_role: 'Aggregator',
      location: 'Anakapalli FPO Center, AP',
      price_per_kg: 182,
      notes: '2026-11-26 | Moisture 10.2%, Grade A sealed.',
    },
    {
      sequence_no: 3,
      stage: 'transporter',
      handler_name: 'Sri Sai Cold Chain Logistics',
      handler_role: 'Transporter',
      location: 'NH-16 Corridor, Guntur',
      price_per_kg: 190,
      notes: '2026-11-27 | Seal #CT-TR-884 intact.',
    },
    {
      sequence_no: 4,
      stage: 'retailer',
      handler_name: 'FreshMart Wholesale',
      handler_role: 'Retailer',
      location: 'Guntur Spice Yard, AP',
      price_per_kg: 205,
      notes: null,
    },
    {
      sequence_no: 5,
      stage: 'retailer',
      handler_name: 'FreshMart Consumer Store',
      handler_role: 'Retailer',
      location: 'Vijayawada Retail Bay, AP',
      price_per_kg: 215,
      notes: '2026-11-28 | Ready for retail shelf.',
    },
  ];

  const chain: BatchHandover[] = [];
  let prevHash = 'GENESIS';

  for (const item of specs) {
    const base = {
      batch_id: 'CT-TEST-500',
      sequence_no: item.sequence_no,
      stage: item.stage,
      handler_name: item.handler_name,
      location: item.location,
      price_per_kg: item.price_per_kg,
      notes: item.notes,
      prev_hash: prevHash,
    };
    const event_hash = await computeEventHash(base);
    chain.push({
      ...base,
      handler_role: item.handler_role,
      recorded_at: new Date().toISOString(),
      event_hash,
    });
    prevHash = event_hash;
  }

  return chain;
}

export async function runFiveRecordTamperDemo(): Promise<{
  chain: BatchHandover[];
  results: TamperDemoResult[];
  detectedCount: number;
}> {
  const chain = await buildFiveRecordSampleChain();

  const cases: Array<{
    caseNumber: number;
    label: string;
    field: string;
    index: number;
    reason: string;
    mutate: (r: BatchHandover) => BatchHandover;
  }> = [
    {
      caseNumber: 1,
      label: 'Price altered',
      field: 'price_per_kg',
      index: 1,
      reason: 'price_per_kg changed from ₹182 to ₹999 on Step 2 (Aggregator)',
      mutate: (r) => ({ ...r, price_per_kg: 999 }),
    },
    {
      caseNumber: 2,
      label: 'Date/Notes altered',
      field: 'notes',
      index: 0,
      reason: 'Date/notes backdated from 2026-11-24 to 2026-10-01 on Step 1 (Harvest)',
      mutate: (r) => ({ ...r, notes: '2026-10-01 | Backdated harvest note.' }),
    },
    {
      caseNumber: 3,
      label: 'Location altered',
      field: 'location',
      index: 2,
      reason: 'location changed to "Unverified Warehouse, Hyderabad" on Step 3 (Transporter)',
      mutate: (r) => ({ ...r, location: 'Unverified Warehouse, Hyderabad' }),
    },
    {
      caseNumber: 4,
      label: 'Handler name altered',
      field: 'handler_name',
      index: 3,
      reason: 'handler_name changed to "Fake Middleman Traders" on Step 4 (Retailer)',
      mutate: (r) => ({ ...r, handler_name: 'Fake Middleman Traders' }),
    },
    {
      caseNumber: 5,
      label: 'Chain link (prev_hash) altered',
      field: 'prev_hash',
      index: 4,
      reason: 'prev_hash link forged to 0000...0000 on Step 5 (Retailer)',
      mutate: (r) => ({ ...r, prev_hash: '0'.repeat(64) }),
    },
  ];

  const results: TamperDemoResult[] = [];
  for (const tc of cases) {
    const tampered = chain.map((row, idx) => (idx === tc.index ? tc.mutate(row) : row));
    const verification = await verifyHashChain(tampered);
    results.push({
      caseNumber: tc.caseNumber,
      label: tc.label,
      field: tc.field,
      stepNo: tc.index + 1,
      stage: chain[tc.index].stage,
      reason: tc.reason,
      detected: !verification.isValid && verification.brokenIndex === tc.index,
      brokenIndex: verification.brokenIndex,
      expectedHash: verification.expectedHash ?? '',
      actualHash: verification.actualHash ?? '',
    });
  }

  return {
    chain,
    results,
    detectedCount: results.filter((r) => r.detected).length,
  };
}
