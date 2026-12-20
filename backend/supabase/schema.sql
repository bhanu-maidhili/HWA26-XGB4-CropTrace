-- CropTrace Production PostgreSQL Schema, RLS Policies, Triggers & Storage Policies
-- Run this entire script in the Supabase SQL Editor (Dashboard -> SQL Editor -> New Query).

-- 0. Extensions
create extension if not exists pgcrypto;

-- 1. Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role text not null check (role in ('farmer', 'buyer')),
  phone text default '',
  email text default '',
  village text default '',
  district text default '',
  state text default 'Andhra Pradesh',
  avatar_url text default '',
  language text not null default 'en' check (language in ('en', 'te', 'hi')),
  created_at timestamptz not null default now()
);

-- Public non-sensitive profile view for marketplace & QR origin lookups
create or replace view public.public_profiles as
select
  id,
  full_name,
  role,
  village,
  district,
  state
from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- Automatically create a profile row when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', 'farmer');
  if v_role not in ('farmer', 'buyer') then
    v_role := 'farmer';
  end if;

  insert into public.profiles (
    id, full_name, role, phone, email, village, district, state, language
  ) values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(coalesce(new.email, 'User'), '@', 1)),
    v_role,
    coalesce(new.raw_user_meta_data->>'phone', new.phone, ''),
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'village', ''),
    coalesce(new.raw_user_meta_data->>'district', ''),
    coalesce(new.raw_user_meta_data->>'state', 'Andhra Pradesh'),
    coalesce(nullif(new.raw_user_meta_data->>'language', ''), 'en')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Lands
create table if not exists public.lands (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  survey_number text not null,
  area_acres numeric not null check (area_acres > 0),
  location text not null default '',
  village text not null default '',
  district text not null default '',
  soil_type text not null,
  irrigation_type text not null default '',
  document_url text default '',
  photos jsonb not null default '[]'::jsonb,
  documents jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_lands_farmer_id on public.lands(farmer_id);

-- 3. Crops
create table if not exists public.crops (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  land_id uuid not null references public.lands(id) on delete cascade,
  crop_name text not null,
  variety text not null,
  sowing_date date not null,
  expected_harvest_date date not null,
  status text not null default 'Growing' check (status in ('Growing', 'Flowering', 'Ready to Harvest', 'Harvested')),
  area_acres numeric not null default 1 check (area_acres > 0),
  notes text default '',
  records jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_crops_farmer_id on public.crops(farmer_id);
create index if not exists idx_crops_land_id on public.crops(land_id);

-- 4. Harvest Batches
create table if not exists public.harvest_batches (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null unique,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  crop_id uuid references public.crops(id) on delete set null,
  land_id uuid references public.lands(id) on delete set null,
  crop_name text not null,
  variety text not null,
  quantity_kg numeric not null check (quantity_kg > 0),
  sowing_date date,
  harvest_date date not null,
  quality_grade text not null check (quality_grade in ('Grade A', 'Grade B')),
  moisture_percent numeric,
  organic_certified boolean not null default false,
  photos jsonb not null default '[]'::jsonb,
  notes text default '',
  timeline jsonb not null default '[]'::jsonb,
  qr_payload text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_harvest_batches_batch_id on public.harvest_batches(batch_id);
create index if not exists idx_harvest_batches_farmer_id on public.harvest_batches(farmer_id);

-- 5. Marketplace Listings
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  batch_id text not null references public.harvest_batches(batch_id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  price_per_kg numeric not null check (price_per_kg > 0),
  mandi_ref_per_kg numeric not null default 0,
  available_kg numeric not null check (available_kg >= 0),
  status text not null default 'active' check (status in ('active', 'sold', 'paused')),
  image_url text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_listings_farmer_id on public.marketplace_listings(farmer_id);
create index if not exists idx_listings_status on public.marketplace_listings(status);

-- 6. Orders & Purchase Requests
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.marketplace_listings(id) on delete cascade,
  batch_id text not null references public.harvest_batches(batch_id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  quantity_kg numeric not null check (quantity_kg > 0),
  offered_price numeric not null check (offered_price > 0),
  mandi_ref_per_kg numeric not null default 0,
  status text not null default 'pending' check (status in ('pending', 'countered', 'accepted', 'rejected', 'completed')),
  fulfillment_status text not null default 'Confirmed' check (fulfillment_status in ('Confirmed', 'Packed', 'In Transit', 'Delivered')),
  delivery_address text default '',
  negotiation_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_buyer_id on public.orders(buyer_id);
create index if not exists idx_orders_farmer_id on public.orders(farmer_id);
create index if not exists idx_orders_batch_id on public.orders(batch_id);

-- 7. Disease Reports
create table if not exists public.disease_reports (
  id uuid primary key default gen_random_uuid(),
  farmer_id uuid not null references public.profiles(id) on delete cascade,
  crop_id uuid references public.crops(id) on delete set null,
  land_id uuid references public.lands(id) on delete set null,
  crop_name text default '',
  land_name text default '',
  image_url text not null,
  disease_name text not null,
  confidence numeric not null check (confidence >= 0 and confidence <= 100),
  severity text not null check (severity in ('Healthy', 'Moderate', 'Alert')),
  treatment_advice text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_disease_reports_farmer_id on public.disease_reports(farmer_id);

-- Trigger: keep listing inventory & batch traceability timeline in sync when orders are accepted/fulfilled
create or replace function public.sync_order_side_effects()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_buyer_name text;
  v_farmer_name text;
  v_location text;
  v_remaining numeric;
begin
  -- When transitioning into 'accepted'
  if (tg_op = 'UPDATE' and old.status <> 'accepted' and new.status = 'accepted') then
    select full_name into v_buyer_name from public.profiles where id = new.buyer_id;
    select full_name, concat_ws(', ', nullif(village, ''), nullif(district, ''))
      into v_farmer_name, v_location
      from public.profiles where id = new.farmer_id;

    update public.marketplace_listings
    set
      available_kg = greatest(0, available_kg - new.quantity_kg),
      status = case when available_kg - new.quantity_kg <= 0 then 'sold' else status end,
      updated_at = now()
    where id = new.listing_id
    returning available_kg into v_remaining;

    update public.harvest_batches
    set timeline = timeline || jsonb_build_array(
      jsonb_build_object(
        'id', 'TE-' || substr(gen_random_uuid()::text, 1, 8),
        'stage', format('Buyer Order Confirmed (%s)', coalesce(v_buyer_name, 'Buyer')),
        'date', to_char(now(), 'YYYY-MM-DD'),
        'location', coalesce(nullif(v_location, ''), 'Farm Gate'),
        'actor', coalesce(v_farmer_name, 'Farmer'),
        'notes', format('%s kg agreed at ₹%s/kg.', new.quantity_kg, new.offered_price),
        'verified', true
      )
    )
    where batch_id = new.batch_id;
  end if;

  -- When fulfillment_status progresses on an accepted/completed order
  if (tg_op = 'UPDATE' and old.fulfillment_status is distinct from new.fulfillment_status and new.status in ('accepted', 'completed')) then
    select full_name, concat_ws(', ', nullif(village, ''), nullif(district, ''))
      into v_farmer_name, v_location
      from public.profiles where id = new.farmer_id;
    select full_name into v_buyer_name from public.profiles where id = new.buyer_id;

    update public.harvest_batches
    set timeline = timeline || jsonb_build_array(
      jsonb_build_object(
        'id', 'TE-' || substr(gen_random_uuid()::text, 1, 8),
        'stage', format('Order %s — %s', substr(new.id::text, 1, 8), new.fulfillment_status),
        'date', to_char(now(), 'YYYY-MM-DD'),
        'location', coalesce(nullif(v_location, ''), 'Transit'),
        'actor', coalesce(v_farmer_name, 'Farmer'),
        'notes', format('Lot status updated to %s for %s.', new.fulfillment_status, coalesce(v_buyer_name, 'Buyer')),
        'verified', true
      )
    )
    where batch_id = new.batch_id;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_sync_order_side_effects on public.orders;
create trigger trg_sync_order_side_effects
  before update on public.orders
  for each row execute function public.sync_order_side_effects();

-- Public Traceability RPC (safe non-sensitive origin lookup by batch_id or land_id, callable by anon & authenticated)
create or replace function public.get_public_trace(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_batch record;
  v_land record;
  v_farmer record;
  v_listing record;
  v_diseases jsonb;
begin
  if v_code = '' then
    return null;
  end if;

  select * into v_batch
  from public.harvest_batches
  where upper(batch_id) = v_code
  limit 1;

  if v_batch is not null then
    select id, full_name, village, district, state
      into v_farmer
      from public.profiles
      where id = v_batch.farmer_id;

    if v_batch.land_id is not null then
      select id, name, survey_number, area_acres, location, village, district, soil_type, irrigation_type, photos, created_at
        into v_land
        from public.lands
        where id = v_batch.land_id;
    end if;

    select id, price_per_kg, mandi_ref_per_kg, available_kg, status
      into v_listing
      from public.marketplace_listings
      where batch_id = v_batch.batch_id
      order by created_at desc
      limit 1;

    select coalesce(jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'cropId', d.crop_id,
        'landId', d.land_id,
        'cropName', d.crop_name,
        'landName', d.land_name,
        'imageUrl', d.image_url,
        'diseaseName', d.disease_name,
        'confidence', d.confidence,
        'severity', d.severity,
        'recommendedAction', d.treatment_advice,
        'detectedAt', to_char(d.created_at, 'YYYY-MM-DD'),
        'resolved', d.resolved
      ) order by d.created_at desc
    ), '[]'::jsonb)
    into v_diseases
    from public.disease_reports d
    where (v_batch.crop_id is not null and d.crop_id = v_batch.crop_id)
       or (v_batch.land_id is not null and d.land_id = v_batch.land_id);

    return jsonb_build_object(
      'batch', to_jsonb(v_batch),
      'land', case when v_land is not null then to_jsonb(v_land) else null end,
      'farmer', case when v_farmer is not null then to_jsonb(v_farmer) else null end,
      'listing', case when v_listing is not null then to_jsonb(v_listing) else null end,
      'diseaseReports', v_diseases
    );
  end if;

  return null;
end;
$$;

grant execute on function public.get_public_trace(text) to anon, authenticated;

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.lands enable row level security;
alter table public.crops enable row level security;
alter table public.harvest_batches enable row level security;
alter table public.marketplace_listings enable row level security;
alter table public.orders enable row level security;
alter table public.disease_reports enable row level security;

-- PROFILES
drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users insert own profile" on public.profiles;
create policy "Users insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- LANDS
drop policy if exists "Farmers manage own lands" on public.lands;
create policy "Farmers manage own lands"
  on public.lands for all
  to authenticated
  using (auth.uid() = farmer_id)
  with check (auth.uid() = farmer_id);

drop policy if exists "Public read lands linked to harvest batches" on public.lands;
create policy "Public read lands linked to harvest batches"
  on public.lands for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.harvest_batches hb where hb.land_id = lands.id
    )
  );

-- CROPS
drop policy if exists "Farmers manage own crops" on public.crops;
create policy "Farmers manage own crops"
  on public.crops for all
  to authenticated
  using (auth.uid() = farmer_id)
  with check (auth.uid() = farmer_id);

drop policy if exists "Public read crops linked to harvest batches" on public.crops;
create policy "Public read crops linked to harvest batches"
  on public.crops for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.harvest_batches hb where hb.crop_id = crops.id
    )
  );

-- HARVEST BATCHES (publicly readable by batch_id for QR trace; farmers manage own)
drop policy if exists "Public read harvest batches" on public.harvest_batches;
create policy "Public read harvest batches"
  on public.harvest_batches for select
  to anon, authenticated
  using (true);

drop policy if exists "Farmers insert own harvest batches" on public.harvest_batches;
create policy "Farmers insert own harvest batches"
  on public.harvest_batches for insert
  to authenticated
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers update own harvest batches" on public.harvest_batches;
create policy "Farmers update own harvest batches"
  on public.harvest_batches for update
  to authenticated
  using (auth.uid() = farmer_id)
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers delete own harvest batches" on public.harvest_batches;
create policy "Farmers delete own harvest batches"
  on public.harvest_batches for delete
  to authenticated
  using (auth.uid() = farmer_id);

-- MARKETPLACE LISTINGS (buyers browse active; farmers manage own)
drop policy if exists "Anyone read active listings or own listings" on public.marketplace_listings;
create policy "Anyone read active listings or own listings"
  on public.marketplace_listings for select
  to anon, authenticated
  using (status = 'active' or auth.uid() = farmer_id);

drop policy if exists "Farmers insert own listings" on public.marketplace_listings;
create policy "Farmers insert own listings"
  on public.marketplace_listings for insert
  to authenticated
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers update own listings" on public.marketplace_listings;
create policy "Farmers update own listings"
  on public.marketplace_listings for update
  to authenticated
  using (auth.uid() = farmer_id)
  with check (auth.uid() = farmer_id);

drop policy if exists "Farmers delete own listings" on public.marketplace_listings;
create policy "Farmers delete own listings"
  on public.marketplace_listings for delete
  to authenticated
  using (auth.uid() = farmer_id);

-- ORDERS (buyers manage own bids/orders; farmers manage incoming orders for their lots)
drop policy if exists "Participants read own orders" on public.orders;
create policy "Participants read own orders"
  on public.orders for select
  to authenticated
  using (auth.uid() = buyer_id or auth.uid() = farmer_id);

drop policy if exists "Buyers create purchase requests" on public.orders;
create policy "Buyers create purchase requests"
  on public.orders for insert
  to authenticated
  with check (
    auth.uid() = buyer_id
    and status = 'pending'
    and exists (
      select 1 from public.marketplace_listings ml
      where ml.id = listing_id and ml.farmer_id = farmer_id and ml.status = 'active'
    )
  );

drop policy if exists "Participants update own orders" on public.orders;
create policy "Participants update own orders"
  on public.orders for update
  to authenticated
  using (auth.uid() = buyer_id or auth.uid() = farmer_id)
  with check (auth.uid() = buyer_id or auth.uid() = farmer_id);

-- DISEASE REPORTS
drop policy if exists "Farmers manage own disease reports" on public.disease_reports;
create policy "Farmers manage own disease reports"
  on public.disease_reports for all
  to authenticated
  using (auth.uid() = farmer_id)
  with check (auth.uid() = farmer_id);

-- =============================================================================
-- STORAGE BUCKET & POLICIES (croptrace-media)
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'croptrace-media',
  'croptrace-media',
  true,
  2097152, -- 2 MB ceiling; client compresses images under 300 KB
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

drop policy if exists "Public read croptrace-media" on storage.objects;
create policy "Public read croptrace-media"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'croptrace-media');

drop policy if exists "Authenticated upload own folder in croptrace-media" on storage.objects;
create policy "Authenticated upload own folder in croptrace-media"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'croptrace-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated update own objects in croptrace-media" on storage.objects;
create policy "Authenticated update own objects in croptrace-media"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'croptrace-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated delete own objects in croptrace-media" on storage.objects;
create policy "Authenticated delete own objects in croptrace-media"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'croptrace-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
