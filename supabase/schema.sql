-- ============================================================
-- ZizaStay Multi-Tenant Schema  (idempotent)
-- ============================================================

-- Extensions
create extension if not exists "uuid-ossp";

-- ── Hotels ──────────────────────────────────────────────────
create table if not exists public.hotels (
  id            uuid primary key default uuid_generate_v4(),
  slug          text unique not null,
  name          text not null,
  tagline       text,
  promo_headline text,
  welcome_msg   text,
  checkin_rules text,
  whatsapp      text,
  logo_url      text,
  banner_url    text,
  owner_id      uuid references auth.users(id) on delete cascade,
  created_at    timestamptz default now()
);

-- ── Hotel Staff ─────────────────────────────────────────────
create table if not exists public.hotel_staff (
  id         uuid primary key default uuid_generate_v4(),
  hotel_id   uuid references public.hotels(id) on delete cascade,
  user_id    uuid references auth.users(id) on delete cascade,
  role       text check (role in ('owner','receptionist')) default 'receptionist',
  full_name  text,
  created_at timestamptz default now(),
  unique(hotel_id, user_id)
);

-- ── Rooms ────────────────────────────────────────────────────
create table if not exists public.rooms (
  id           uuid primary key default uuid_generate_v4(),
  hotel_id     uuid references public.hotels(id) on delete cascade,
  room_number  text not null,
  category     text check (category in ('Standard','Deluxe','Executive','VIP Suite')) default 'Standard',
  nightly_rate numeric(12,2) not null default 0,
  short_rest_rate numeric(12,2),
  amenities    text[] default '{}',
  photo_url    text,
  status       text check (status in ('available','occupied','reserved','cleaning','maintenance')) default 'available',
  created_at   timestamptz default now(),
  unique(hotel_id, room_number)
);

-- ── Reservations ─────────────────────────────────────────────
create table if not exists public.reservations (
  id              uuid primary key default uuid_generate_v4(),
  hotel_id        uuid references public.hotels(id) on delete cascade,
  room_id         uuid references public.rooms(id) on delete set null,
  ref_code        text unique not null,
  guest_name      text not null,
  guest_phone     text not null,
  id_type         text check (id_type in ('NIN','Voters Card','Drivers License','Passport')),
  id_number       text,
  checkin_date    date not null,
  checkout_date   date not null,
  payment_method  text check (payment_method in ('cash','pos','transfer','online')) default 'cash',
  payment_status  text check (payment_status in ('pending','paid')) default 'pending',
  status          text check (status in ('pending','approved','checked_in','checked_out','denied')) default 'pending',
  total_amount    numeric(12,2),
  paystack_ref    text,
  approved_by     uuid references auth.users(id),
  created_at      timestamptz default now()
);

-- ── Audit Logs ───────────────────────────────────────────────
create table if not exists public.audit_logs (
  id         uuid primary key default uuid_generate_v4(),
  hotel_id   uuid references public.hotels(id) on delete cascade,
  user_id    uuid references auth.users(id),
  staff_name text,
  action     text not null,
  details    jsonb,
  created_at timestamptz default now()
);

-- ── RLS ──────────────────────────────────────────────────────
alter table public.hotels       enable row level security;
alter table public.hotel_staff  enable row level security;
alter table public.rooms        enable row level security;
alter table public.reservations enable row level security;
alter table public.audit_logs   enable row level security;

-- Hotels: owner full access; public read for guest portal
create policy if not exists "hotels_public_read"  on public.hotels for select using (true);
create policy if not exists "hotels_owner_all"    on public.hotels for all using (auth.uid() = owner_id);

-- Hotel staff: staff can read their hotel; owner manages
create policy if not exists "staff_read_own"      on public.hotel_staff for select using (auth.uid() = user_id);
create policy if not exists "staff_owner_manage"  on public.hotel_staff for all
  using (exists (select 1 from public.hotels h where h.id = hotel_id and h.owner_id = auth.uid()));

-- Rooms: public read; staff of hotel can manage
create policy if not exists "rooms_public_read"   on public.rooms for select using (true);
create policy if not exists "rooms_staff_manage"  on public.rooms for all
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = hotel_id and s.user_id = auth.uid()));

-- Reservations: public insert (guest booking); staff read/update
create policy if not exists "res_public_insert"   on public.reservations for insert with check (true);
create policy if not exists "res_staff_read"      on public.reservations for select
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = hotel_id and s.user_id = auth.uid()));
create policy if not exists "res_staff_update"    on public.reservations for update
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = hotel_id and s.user_id = auth.uid()));

-- Audit logs: staff read; system insert
create policy if not exists "audit_staff_read"    on public.audit_logs for select
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = hotel_id and s.user_id = auth.uid()));
create policy if not exists "audit_insert_all"    on public.audit_logs for insert with check (true);

-- ── Storage bucket ───────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('hotel-media', 'hotel-media', true)
on conflict (id) do nothing;

create policy if not exists "media_public_read" on storage.objects
  for select using (bucket_id = 'hotel-media');
create policy if not exists "media_auth_upload" on storage.objects
  for insert with check (bucket_id = 'hotel-media' and auth.role() = 'authenticated');
create policy if not exists "media_auth_update" on storage.objects
  for update using (bucket_id = 'hotel-media' and auth.role() = 'authenticated');
