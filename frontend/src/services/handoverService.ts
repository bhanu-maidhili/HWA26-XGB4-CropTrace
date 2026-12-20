import { User } from '../data/types';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { createId } from '../utils/format';
import { BatchHandover, computeEventHash, HandoverStage } from '../utils/hashChain';
import { guardRateLimit, RateLimitError } from '../utils/rateLimiter';
import { uploadMediaToStorage } from './supabaseDataService';

const LOCAL_HANDOVERS_KEY = 'croptrace_handovers_v1';
const LOCAL_AUDIT_KEY = 'croptrace_audit_logs_v1';

// Precomputed SHA-256 chain matching backend/supabase/r1_r2_phase2.sql seed rows for CT-104.
export const DEMO_CT104_HANDOVERS: BatchHandover[] = [
  {
    id: 'DEMO-HO-1',
    batch_id: 'CT-104',
    sequence_no: 1,
    stage: 'harvest',
    handler_name: 'Ramesh Naidu',
    handler_role: 'Farmer',
    location: 'Survey 142/A, Anakapalli, AP',
    price_per_kg: 170,
    photo_url: '/images/guntur-chilli.jpg',
    notes: 'First-pick sun-dried Guntur Sannam S4 (1,400 kg, 10.2% moisture).',
    recorded_at: '2026-11-24T08:30:00Z',
    prev_hash: 'GENESIS',
    event_hash: '14e2bf1a612efc2f2566232659900cae10fbe8bdb92217bc4587a941b025abd5',
  },
  {
    id: 'DEMO-HO-2',
    batch_id: 'CT-104',
    sequence_no: 2,
    stage: 'aggregator',
    handler_name: 'Anakapalli FPO Grading Hub',
    handler_role: 'Aggregator',
    location: 'Anakapalli FPO Collection Center, AP',
    price_per_kg: 182,
    photo_url: '/images/step-harvest-qr.jpg',
    notes: 'Grade A moisture & aflatoxin check passed; 40 kg jute bags sealed.',
    recorded_at: '2026-11-26T11:15:00Z',
    prev_hash: '14e2bf1a612efc2f2566232659900cae10fbe8bdb92217bc4587a941b025abd5',
    event_hash: '88d60b12d611cd0a4e02a5d39b3d7acfd7b15e8c899f34fcac97ec23aa2da96b',
  },
  {
    id: 'DEMO-HO-3',
    batch_id: 'CT-104',
    sequence_no: 3,
    stage: 'transporter',
    handler_name: 'Sri Sai Cold Chain Logistics',
    handler_role: 'Transporter',
    location: 'NH-16 Corridor, Anakapalli to Guntur',
    price_per_kg: 190,
    photo_url: '/images/feat-dispatch-truck.jpg',
    notes: 'Dry ventilated cargo dispatch; seal #CT-TR-884 intact.',
    recorded_at: '2026-11-27T15:45:00Z',
    prev_hash: '88d60b12d611cd0a4e02a5d39b3d7acfd7b15e8c899f34fcac97ec23aa2da96b',
    event_hash: '0ac2b16d506987253a77a17101913a6482b3c23235d9c9977d49f720ac9145b0',
  },
  {
    id: 'DEMO-HO-4',
    batch_id: 'CT-104',
    sequence_no: 4,
    stage: 'retailer',
    handler_name: 'FreshMart Wholesale & Retail',
    handler_role: 'Retailer',
    location: 'Guntur Spice Market Yard, AP',
    price_per_kg: 210,
    photo_url: '/images/feat-mandi-market.jpg',
    notes: 'Batch received at retail cold bay; QR passport verified for consumers.',
    recorded_at: '2026-11-28T10:20:00Z',
    prev_hash: '0ac2b16d506987253a77a17101913a6482b3c23235d9c9977d49f720ac9145b0',
    event_hash: 'f0ad445665e036dd2bf5811e719773ba99015f9d6ed58df94c7b2264bf336128',
  },
];

function readLocalMap(): Record<string, BatchHandover[]> {
  try {
    const raw = localStorage.getItem(LOCAL_HANDOVERS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, BatchHandover[]>) : {};
  } catch {
    return {};
  }
}

function writeLocalBatch(batchId: string, rows: BatchHandover[]) {
  try {
    const map = readLocalMap();
    map[batchId] = rows;
    localStorage.setItem(LOCAL_HANDOVERS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function appendLocalAudit(entry: Record<string, unknown>) {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    const list = raw ? (JSON.parse(raw) as Record<string, unknown>[]) : [];
    list.unshift(entry);
    localStorage.setItem(LOCAL_AUDIT_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

function mapHandoverRow(row: Record<string, unknown>): BatchHandover {
  return {
    id: row.id ? String(row.id) : undefined,
    batch_id: String(row.batch_id || '').toUpperCase(),
    sequence_no: Number(row.sequence_no || 1),
    stage: String(row.stage || 'harvest'),
    handler_name: String(row.handler_name || ''),
    handler_role: String(row.handler_role || ''),
    location: String(row.location || ''),
    price_per_kg: Number(row.price_per_kg || 0),
    photo_url: row.photo_url ? String(row.photo_url) : null,
    notes: row.notes != null ? String(row.notes) : null,
    recorded_at: String(row.recorded_at || new Date().toISOString()),
    prev_hash: String(row.prev_hash || 'GENESIS'),
    event_hash: String(row.event_hash || ''),
    created_by: row.created_by ? String(row.created_by) : null,
  };
}

export interface RecordHandoverInput {
  batchId: string;
  stage: HandoverStage;
  handlerName: string;
  location: string;
  pricePerKg: number;
  photoDataUrl?: string;
  notes?: string;
}

export interface AuditLogEntry {
  id: string;
  user_id?: string | null;
  user_name: string | null;
  user_role: string | null;
  action: string;
  batch_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

const DEMO_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'DEMO-AUD-1',
    user_name: 'Ramesh Naidu',
    user_role: 'Farmer',
    action: 'BATCH_CREATED',
    batch_id: 'CT-104',
    details: { sequence_no: 1, stage: 'harvest' },
    created_at: '2026-11-24T08:30:00Z',
  },
  {
    id: 'DEMO-AUD-2',
    user_name: 'Anakapalli FPO Grading Hub',
    user_role: 'Aggregator',
    action: 'HANDOVER_AGGREGATOR',
    batch_id: 'CT-104',
    details: { sequence_no: 2, stage: 'aggregator' },
    created_at: '2026-11-26T11:15:00Z',
  },
  {
    id: 'DEMO-AUD-3',
    user_name: 'Sri Sai Cold Chain Logistics',
    user_role: 'Transporter',
    action: 'HANDOVER_TRANSPORTER',
    batch_id: 'CT-104',
    details: { sequence_no: 3, stage: 'transporter' },
    created_at: '2026-11-27T15:45:00Z',
  },
  {
    id: 'DEMO-AUD-4',
    user_name: 'FreshMart Wholesale & Retail',
    user_role: 'Retailer',
    action: 'HANDOVER_RETAILER',
    batch_id: 'CT-104',
    details: { sequence_no: 4, stage: 'retailer' },
    created_at: '2026-11-28T10:20:00Z',
  },
];

function readLocalAudits(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_AUDIT_KEY);
    return raw ? (JSON.parse(raw) as AuditLogEntry[]) : [];
  } catch {
    return [];
  }
}

export const handoverService = {
  async logAuditEvent(params: {
    actor: User | null;
    action: string;
    batchId?: string | null;
    details?: Record<string, unknown>;
  }): Promise<void> {
    const recordedAt = new Date().toISOString();
    const sessionUser = isSupabaseConfigured
      ? (await supabase.auth.getSession()).data.session?.user ?? null
      : null;

    const entry = {
      user_id: sessionUser?.id ?? null,
      user_name: params.actor?.name || 'System User',
      user_role: params.actor?.role || 'farmer',
      action: params.action,
      batch_id: params.batchId ?? null,
      details: params.details ?? {},
      created_at: recordedAt,
    };

    if (sessionUser) {
      const { error } = await supabase.from('audit_logs').insert(entry);
      if (!error) return;
    }
    appendLocalAudit({ ...entry, id: createId('AUD') });
  },

  async fetchAllHandovers(): Promise<BatchHandover[]> {
    const localMap = readLocalMap();
    const byBatch = new Map<string, BatchHandover[]>();
    byBatch.set('CT-104', [...DEMO_CT104_HANDOVERS]);

    for (const [bId, rows] of Object.entries(localMap)) {
      const existing = byBatch.get(bId) ?? [];
      const maxSeq = existing.length ? existing[existing.length - 1].sequence_no : 0;
      const merged = [...existing, ...rows.filter((r) => r.sequence_no > maxSeq)];
      byBatch.set(bId, merged.sort((a, b) => a.sequence_no - b.sequence_no));
    }

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('batch_handovers')
          .select('*')
          .order('batch_id', { ascending: true })
          .order('sequence_no', { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0) {
          const remoteByBatch = new Map<string, BatchHandover[]>();
          for (const raw of data) {
            const mapped = mapHandoverRow(raw as Record<string, unknown>);
            const list = remoteByBatch.get(mapped.batch_id) ?? [];
            list.push(mapped);
            remoteByBatch.set(mapped.batch_id, list);
          }
          for (const [bId, remoteRows] of remoteByBatch.entries()) {
            const localRows = localMap[bId] ?? [];
            const maxRemote = remoteRows[remoteRows.length - 1].sequence_no;
            byBatch.set(bId, [...remoteRows, ...localRows.filter((r) => r.sequence_no > maxRemote)]);
          }
        }
      } catch {
        // Fallback to local/demo
      }
    }

    return Array.from(byBatch.values()).flat();
  },

  async fetchAuditLogs(): Promise<AuditLogEntry[]> {
    const local = readLocalAudits();
    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(200);
        if (!error && Array.isArray(data) && data.length > 0) {
          const remote = data.map((r) => ({
            id: String(r.id),
            user_id: r.user_id ? String(r.user_id) : null,
            user_name: r.user_name ? String(r.user_name) : null,
            user_role: r.user_role ? String(r.user_role) : null,
            action: String(r.action || ''),
            batch_id: r.batch_id ? String(r.batch_id) : null,
            details: (r.details && typeof r.details === 'object' ? r.details : {}) as Record<string, unknown>,
            created_at: String(r.created_at || new Date().toISOString()),
          }));
          return [...local, ...remote];
        }
      } catch {
        // Fall through
      }
    }
    return [...local, ...DEMO_AUDIT_LOGS];
  },
  async fetchHandoversForBatch(batchId: string): Promise<BatchHandover[]> {
    const normalizedId = batchId.trim().toUpperCase();
    if (!normalizedId) return [];

    const localRows = readLocalMap()[normalizedId] ?? [];

    if (isSupabaseConfigured) {
      try {
        const { data, error } = await supabase
          .from('batch_handovers')
          .select('*')
          .eq('batch_id', normalizedId)
          .order('sequence_no', { ascending: true });

        if (!error && Array.isArray(data) && data.length > 0) {
          const remoteRows = data.map((r) => mapHandoverRow(r as Record<string, unknown>));
          const maxRemoteSeq = remoteRows[remoteRows.length - 1].sequence_no;
          const extraLocal = localRows.filter((r) => r.sequence_no > maxRemoteSeq);
          return [...remoteRows, ...extraLocal];
        }
      } catch {
        // Fall through to local/demo fallback if Supabase is unreachable
      }
    }

    if (localRows.length > 0) return localRows;
    if (normalizedId === 'CT-104') return DEMO_CT104_HANDOVERS;
    return [];
  },

  async recordHandover(
    input: RecordHandoverInput,
    actor: User | null
  ): Promise<{ record: BatchHandover; savedRemotely: boolean }> {
    const normalizedId = input.batchId.trim().toUpperCase();
    const limit = guardRateLimit('handover', {
      userId: actor?.id ?? null,
      userName: actor?.name || input.handlerName.trim(),
      userRole: actor?.role || input.stage,
      batchId: normalizedId,
      action: 'RATE_LIMIT_429_HANDOVER',
    });
    if (!limit.allowed) {
      throw new RateLimitError(limit.error);
    }

    const sessionUser = isSupabaseConfigured
      ? (await supabase.auth.getSession()).data.session?.user ?? null
      : null;

    let existing = await this.fetchHandoversForBatch(normalizedId);

    // If CT-104 was only in local demo state and user is Supabase-authenticated, ensure seed rows exist first
    if (sessionUser && normalizedId === 'CT-104') {
      const { data: remoteCheck } = await supabase
        .from('batch_handovers')
        .select('sequence_no')
        .eq('batch_id', 'CT-104')
        .limit(1);
      if (Array.isArray(remoteCheck) && remoteCheck.length === 0) {
        const seedRows = DEMO_CT104_HANDOVERS.map(({ id: _id, ...rest }) => ({
          ...rest,
          created_by: sessionUser.id,
        }));
        await supabase
          .from('batch_handovers')
          .upsert(seedRows, { onConflict: 'batch_id,sequence_no', ignoreDuplicates: true });
        existing = await this.fetchHandoversForBatch(normalizedId);
      }
    }

    const latest = existing[existing.length - 1];
    const sequence_no = latest ? latest.sequence_no + 1 : 1;
    const prev_hash = latest ? latest.event_hash : 'GENESIS';

    const roleLabelMap: Record<HandoverStage, string> = {
      harvest: 'Farmer',
      aggregator: 'Aggregator',
      transporter: 'Transporter',
      retailer: 'Retailer',
    };

    let photoUrl: string | null = null;
    if (input.photoDataUrl) {
      if (sessionUser) {
        try {
          photoUrl = await uploadMediaToStorage(sessionUser.id, 'handovers', input.photoDataUrl);
        } catch {
          photoUrl = input.photoDataUrl;
        }
      } else {
        photoUrl = input.photoDataUrl;
      }
    }

    const notesClean = input.notes?.trim() || null;
    const priceNum = Number.isFinite(input.pricePerKg) ? Number(input.pricePerKg) : 0;
    const payloadForHash = {
      batch_id: normalizedId,
      sequence_no,
      stage: input.stage,
      handler_name: input.handlerName.trim(),
      location: input.location.trim(),
      price_per_kg: priceNum,
      notes: notesClean,
      prev_hash,
    };
    const event_hash = await computeEventHash(payloadForHash);
    const recorded_at = new Date().toISOString();

    const record: BatchHandover = {
      ...payloadForHash,
      handler_role: roleLabelMap[input.stage],
      photo_url: photoUrl,
      recorded_at,
      event_hash,
      created_by: sessionUser?.id ?? actor?.id ?? null,
    };

    const auditAction = `HANDOVER_${input.stage.toUpperCase()}`;
    const auditEntry = {
      user_id: sessionUser?.id ?? null,
      user_name: actor?.name || input.handlerName.trim(),
      user_role: actor?.role || roleLabelMap[input.stage].toLowerCase(),
      action: auditAction,
      batch_id: normalizedId,
      details: {
        sequence_no,
        stage: input.stage,
        location: record.location,
        price_per_kg: priceNum,
        event_hash,
      },
      created_at: recorded_at,
    };

    if (sessionUser) {
      const { data: inserted, error } = await supabase
        .from('batch_handovers')
        .insert({
          batch_id: record.batch_id,
          sequence_no: record.sequence_no,
          stage: record.stage,
          handler_name: record.handler_name,
          handler_role: record.handler_role,
          location: record.location,
          price_per_kg: record.price_per_kg,
          photo_url: record.photo_url,
          notes: record.notes,
          recorded_at: record.recorded_at,
          prev_hash: record.prev_hash,
          event_hash: record.event_hash,
          created_by: sessionUser.id,
        })
        .select('*')
        .single();

      if (!error && inserted) {
        await supabase.from('audit_logs').insert(auditEntry);
        return { record: mapHandoverRow(inserted as Record<string, unknown>), savedRemotely: true };
      }
    }

    // Local fallback when offline or using demo account without Supabase Auth session
    const savedRecord = { ...record, id: createId('HO') };
    writeLocalBatch(normalizedId, [...existing, savedRecord]);
    appendLocalAudit({ ...auditEntry, id: createId('AUD') });
    return { record: savedRecord, savedRemotely: false };
  },
};
