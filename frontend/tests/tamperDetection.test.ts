import { describe, expect, it } from 'vitest';
import { DEMO_CT104_HANDOVERS } from '../src/services/handoverService';
import {
  buildFiveRecordSampleChain,
  runFiveRecordTamperDemo,
  verifyHashChain,
} from '../src/utils/hashChain';

describe('R2: SHA-256 Hash Chain & 5-Record Tamper Detection', () => {
  it('verifies a valid 5-record hash chain and precomputed CT-104 SQL seed hashes', async () => {
    const chain = await buildFiveRecordSampleChain();
    const res = await verifyHashChain(chain);
    expect(res.isValid).toBe(true);
    expect(res.brokenIndex).toBeNull();
    expect(res.checkedCount).toBe(5);

    // Ensure Postgres round-trip representations (numeric string & empty string vs null) remain valid
    const roundTripped = chain.map((r, idx) =>
      idx === 3 ? { ...r, price_per_kg: '205.00' as unknown as number, notes: '' } : r
    );
    const rtRes = await verifyHashChain(roundTripped);
    expect(rtRes.isValid).toBe(true);

    // Verify CT-104 precomputed seed hashes match SQL file
    const seedRes = await verifyHashChain(DEMO_CT104_HANDOVERS);
    expect(seedRes.isValid).toBe(true);
    expect(seedRes.checkedCount).toBe(4);
  });

  it('detects 5/5 tampered records across separate fields and prints a 5-row result table', async () => {
    const { results, detectedCount } = await runFiveRecordTamperDemo();

    expect(results).toHaveLength(5);
    for (const row of results) {
      expect(row.detected, `Expected tamper detection for: ${row.label}`).toBe(true);
      expect(row.brokenIndex).toBe(row.stepNo - 1);
    }
    expect(detectedCount).toBe(5);

    console.table(
      results.map((r) => ({
        Case: `(${r.caseNumber}) ${r.label}`,
        Step: `Step ${r.stepNo} (${r.stage})`,
        Field: r.field,
        Reason: r.reason,
        Status: r.detected ? 'DETECTED' : 'MISSED',
      }))
    );
    console.log(`${detectedCount}/5 Detected (100%)`);
  });
});
