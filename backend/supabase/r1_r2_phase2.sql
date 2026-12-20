-- CropTrace Phase-2 (R1 Batch Traceability + R2 Tamper-Evident SHA-256 Hash Chain & Audit Logs)
-- Paste into Supabase Dashboard -> SQL Editor -> New Query and click Run.

create extension if not exists pgcrypto;

-- 1. batch_handovers: Append-only SHA-256 hash-chained handover ledger
create table if not exists public.batch_handovers (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null,
  sequence_no integer not null check (sequence_no > 0),
  stage text not null check (stage in ('harvest', 'aggregator', 'transporter', 'retailer')),
  handler_name text not null,
  handler_role text not null,
  location text not null,
  price_per_kg numeric not null default 0,
  photo_url text,
  notes text,
  recorded_at timestamptz not null default now(),
  prev_hash text not null,
  event_hash text not null,
  created_by uuid references auth.users(id),
  constraint uq_batch_handovers_batch_seq unique (batch_id, sequence_no)
);

create index if not exists idx_batch_handovers_batch_seq
  on public.batch_handovers(batch_id, sequence_no);

-- 2. audit_logs: Immutable security & handover activity trail
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  user_name text,
  user_role text,
  action text not null,
  batch_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_batch_created
  on public.audit_logs(batch_id, created_at desc);

-- 3. Row Level Security (RLS)
alter table public.batch_handovers enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists "Public read batch_handovers" on public.batch_handovers;
create policy "Public read batch_handovers"
  on public.batch_handovers for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated insert batch_handovers" on public.batch_handovers;
create policy "Authenticated insert batch_handovers"
  on public.batch_handovers for insert
  to authenticated
  with check (created_by is null or created_by = auth.uid());

drop policy if exists "Authenticated read audit_logs" on public.audit_logs;
create policy "Authenticated read audit_logs"
  on public.audit_logs for select
  to authenticated
  using (true);

drop policy if exists "Authenticated insert audit_logs" on public.audit_logs;
create policy "Authenticated insert audit_logs"
  on public.audit_logs for insert
  to authenticated
  with check (user_id is null or user_id = auth.uid());

-- 4. Seed demo batch CT-104 (4 stages with precomputed SHA-256 hashes matching canonicalEventString)
insert into public.batch_handovers (
  batch_id, sequence_no, stage, handler_name, handler_role, location,
  price_per_kg, photo_url, notes, recorded_at, prev_hash, event_hash
) values
(
  'CT-104', 1, 'harvest', 'Ramesh Naidu', 'Farmer', 'Survey 142/A, Anakapalli, AP',
  170, '/images/guntur-chilli.jpg',
  'First-pick sun-dried Guntur Sannam S4 (1,400 kg, 10.2% moisture).',
  '2026-11-24T08:30:00Z',
  'GENESIS',
  '14e2bf1a612efc2f2566232659900cae10fbe8bdb92217bc4587a941b025abd5'
),
(
  'CT-104', 2, 'aggregator', 'Anakapalli FPO Grading Hub', 'Aggregator', 'Anakapalli FPO Collection Center, AP',
  182, '/images/step-harvest-qr.jpg',
  'Grade A moisture & aflatoxin check passed; 40 kg jute bags sealed.',
  '2026-11-26T11:15:00Z',
  '14e2bf1a612efc2f2566232659900cae10fbe8bdb92217bc4587a941b025abd5',
  '88d60b12d611cd0a4e02a5d39b3d7acfd7b15e8c899f34fcac97ec23aa2da96b'
),
(
  'CT-104', 3, 'transporter', 'Sri Sai Cold Chain Logistics', 'Transporter', 'NH-16 Corridor, Anakapalli to Guntur',
  190, '/images/feat-dispatch-truck.jpg',
  'Dry ventilated cargo dispatch; seal #CT-TR-884 intact.',
  '2026-11-27T15:45:00Z',
  '88d60b12d611cd0a4e02a5d39b3d7acfd7b15e8c899f34fcac97ec23aa2da96b',
  '0ac2b16d506987253a77a17101913a6482b3c23235d9c9977d49f720ac9145b0'
),
(
  'CT-104', 4, 'retailer', 'FreshMart Wholesale & Retail', 'Retailer', 'Guntur Spice Market Yard, AP',
  210, '/images/feat-mandi-market.jpg',
  'Batch received at retail cold bay; QR passport verified for consumers.',
  '2026-11-28T10:20:00Z',
  '0ac2b16d506987253a77a17101913a6482b3c23235d9c9977d49f720ac9145b0',
  'f0ad445665e036dd2bf5811e719773ba99015f9d6ed58df94c7b2264bf336128'
)
on conflict (batch_id, sequence_no) do nothing;

insert into public.audit_logs (user_name, user_role, action, batch_id, details, created_at)
select v.user_name, v.user_role, v.action, v.batch_id, v.details::jsonb, v.created_at::timestamptz
from (values
  ('Ramesh Naidu', 'Farmer', 'BATCH_CREATED', 'CT-104', '{"sequence_no":1,"stage":"harvest"}', '2026-11-24T08:30:00Z'),
  ('Anakapalli FPO Grading Hub', 'Aggregator', 'HANDOVER_AGGREGATOR', 'CT-104', '{"sequence_no":2,"stage":"aggregator"}', '2026-11-26T11:15:00Z'),
  ('Sri Sai Cold Chain Logistics', 'Transporter', 'HANDOVER_TRANSPORTER', 'CT-104', '{"sequence_no":3,"stage":"transporter"}', '2026-11-27T15:45:00Z'),
  ('FreshMart Wholesale & Retail', 'Retailer', 'HANDOVER_RETAILER', 'CT-104', '{"sequence_no":4,"stage":"retailer"}', '2026-11-28T10:20:00Z')
) as v(user_name, user_role, action, batch_id, details, created_at)
where not exists (
  select 1 from public.audit_logs a
  where a.batch_id = v.batch_id and a.action = v.action
);
