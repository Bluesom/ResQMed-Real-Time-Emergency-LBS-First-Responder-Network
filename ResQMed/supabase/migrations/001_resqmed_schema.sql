-- ResQMed Database Schema Migration (PostGIS + Operational Status + Strict RLS)
-- Jalankan di Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

create extension if not exists postgis;

-- ---------------------------------------------------------------------------
-- 1. Tabel Publik: public.facilities
--    Read-only untuk anon & authenticated. Tidak ada policy INSERT/UPDATE/DELETE publik.
-- ---------------------------------------------------------------------------
create table if not exists public.facilities (
  id text primary key,
  name text not null check (char_length(trim(name)) > 0),
  type text not null check (type in ('hospital', 'ambulance')),
  address text not null,
  phone text not null,
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  is_available boolean not null default true,
  updated_at timestamptz not null default now(),
  location geography(Point, 4326) generated always as (
    st_setsrid(st_makepoint(longitude, latitude), 4326)::geography
  ) stored
);

-- Jika tabel sudah ada dari Milestone 3, tambahkan kolom operasional & PostGIS secara idempoten.
alter table public.facilities
  add column if not exists is_available boolean not null default true,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists location geography(Point, 4326) generated always as (
    st_setsrid(st_makepoint(longitude, latitude), 4326)::geography
  ) stored;

create index if not exists facilities_location_gist_idx
  on public.facilities using gist (location);

create index if not exists facilities_available_type_idx
  on public.facilities (is_available, type);

alter table public.facilities enable row level security;

drop policy if exists "Public can read facility locations" on public.facilities;
create policy "Public can read facility locations"
  on public.facilities
  for select
  to anon, authenticated
  using (true);

grant select on public.facilities to anon, authenticated;

-- Trigger updated_at otomatis
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists facilities_set_updated_at on public.facilities;
create trigger facilities_set_updated_at
  before update on public.facilities
  for each row execute function public.set_updated_at();

-- RPC PostGIS untuk mencari fasilitas terdekat di server (siap untuk skala ribuan titik)
create or replace function public.nearby_facilities(
  user_lat double precision,
  user_lng double precision,
  radius_meters double precision default 1500
)
returns table (
  id text,
  name text,
  type text,
  address text,
  phone text,
  latitude double precision,
  longitude double precision,
  is_available boolean,
  updated_at timestamptz,
  distance_meters double precision
)
language sql
stable
security invoker
as $$
  select
    f.id,
    f.name,
    f.type,
    f.address,
    f.phone,
    f.latitude,
    f.longitude,
    f.is_available,
    f.updated_at,
    st_distance(
      f.location,
      st_setsrid(st_makepoint(user_lng, user_lat), 4326)::geography
    ) as distance_meters
  from public.facilities f
  where f.is_available = true
    and st_dwithin(
      f.location,
      st_setsrid(st_makepoint(user_lng, user_lat), 4326)::geography,
      greatest(radius_meters, 0)
    )
  order by distance_meters asc;
$$;

grant execute on function public.nearby_facilities(double precision, double precision, double precision)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tabel Privat: public.emergency_reports
--    Ketat berbasis auth.uid() = user_id (ZERO akses publik ke data korban).
-- ---------------------------------------------------------------------------
create table if not exists public.emergency_reports (
  id uuid primary key default gen_random_uuid(),
  client_report_id text not null unique,
  user_id uuid not null references auth.users(id) on delete cascade,
  facility_id text not null references public.facilities(id),
  facility_name text not null,
  note text not null default '' check (char_length(note) <= 1000),
  latitude double precision check (latitude is null or (latitude between -90 and 90)),
  longitude double precision check (longitude is null or (longitude between -180 and 180)),
  photo_path text,
  photo_mime_type text check (
    photo_mime_type is null or photo_mime_type in ('image/jpeg', 'image/png', 'image/webp')
  ),
  photo_size_bytes integer check (
    photo_size_bytes is null or (photo_size_bytes > 0 and photo_size_bytes <= 5242880)
  ),
  status text not null default 'received' check (status in ('received', 'dispatched', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists emergency_reports_user_idx
  on public.emergency_reports (user_id, created_at desc);

alter table public.emergency_reports enable row level security;

drop policy if exists "Users can read own emergency reports" on public.emergency_reports;
create policy "Users can read own emergency reports"
  on public.emergency_reports
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own emergency reports" on public.emergency_reports;
create policy "Users can insert own emergency reports"
  on public.emergency_reports
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own emergency reports" on public.emergency_reports;
create policy "Users can delete own emergency reports"
  on public.emergency_reports
  for delete
  to authenticated
  using (auth.uid() = user_id);

grant select, insert, delete on public.emergency_reports to authenticated;

drop trigger if exists emergency_reports_set_updated_at on public.emergency_reports;
create trigger emergency_reports_set_updated_at
  before update on public.emergency_reports
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Tabel Privat: public.responder_push_tokens (untuk Edge Function Dispatch)
-- ---------------------------------------------------------------------------
create table if not exists public.responder_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null unique,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.responder_push_tokens enable row level security;

drop policy if exists "Responders manage own push tokens" on public.responder_push_tokens;
create policy "Responders manage own push tokens"
  on public.responder_push_tokens
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.responder_push_tokens to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Aktifkan Realtime pada public.facilities
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'facilities'
  ) then
    alter publication supabase_realtime add table public.facilities;
  end if;
end $$;
