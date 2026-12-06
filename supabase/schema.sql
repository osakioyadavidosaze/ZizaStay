-- ZizaStay multi-tenant schema. Safe to run repeatedly in the Supabase SQL editor.
create extension if not exists pgcrypto;

create table if not exists public.hotels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text,
  promo_headline text,
  welcome_msg text,
  checkin_rules text,
  whatsapp text,
  logo_url text,
  banner_url text,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.hotel_staff (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'receptionist',
  full_name text,
  created_at timestamptz not null default now(),
  unique (hotel_id, user_id)
);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_number text not null,
  category text not null default 'Standard',
  nightly_rate numeric(12,2) not null default 0,
  short_rest_rate numeric(12,2),
  amenities text[] not null default '{}',
  photo_url text,
  status text not null default 'available',
  created_at timestamptz not null default now(),
  unique (hotel_id, room_number)
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  ref_code text not null unique,
  guest_name text not null,
  guest_phone text not null,
  id_type text,
  id_number text,
  checkin_date date not null,
  checkout_date date not null,
  payment_method text not null default 'cash',
  payment_status text not null default 'pending',
  status text not null default 'pending',
  total_amount numeric(12,2),
  paystack_ref text unique,
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  hotel_id uuid not null references public.hotels(id) on delete cascade,
  user_id uuid default auth.uid() references auth.users(id),
  staff_name text,
  action text not null,
  details jsonb,
  created_at timestamptz not null default now()
);

alter table public.hotel_staff drop constraint if exists hotel_staff_role_check;
alter table public.hotel_staff add constraint hotel_staff_role_check check (role in ('owner', 'receptionist'));
alter table public.rooms drop constraint if exists rooms_category_check;
alter table public.rooms add constraint rooms_category_check check (category in ('Standard', 'Deluxe', 'Executive', 'VIP Suite'));
alter table public.rooms drop constraint if exists rooms_status_check;
alter table public.rooms add constraint rooms_status_check check (status in ('available', 'occupied', 'reserved', 'cleaning', 'maintenance'));
alter table public.rooms drop constraint if exists rooms_nightly_rate_check;
alter table public.rooms add constraint rooms_nightly_rate_check check (nightly_rate >= 0 and (short_rest_rate is null or short_rest_rate >= 0));
alter table public.reservations drop constraint if exists reservations_id_type_check;
update public.reservations set id_type = 'Voter''s Card' where id_type = 'Voters Card';
update public.reservations set id_type = 'Driver''s License' where id_type = 'Drivers License';
alter table public.reservations add constraint reservations_id_type_check check (id_type is null or id_type in ('NIN', 'Voter''s Card', 'Driver''s License', 'Passport'));
alter table public.reservations drop constraint if exists reservations_payment_method_check;
alter table public.reservations add constraint reservations_payment_method_check check (payment_method in ('cash', 'pos', 'transfer', 'online'));
alter table public.reservations drop constraint if exists reservations_payment_status_check;
alter table public.reservations add constraint reservations_payment_status_check check (payment_status in ('pending', 'paid'));
alter table public.reservations drop constraint if exists reservations_status_check;
alter table public.reservations add constraint reservations_status_check check (status in ('pending', 'approved', 'checked_in', 'checked_out', 'denied'));
alter table public.reservations drop constraint if exists reservations_dates_check;
alter table public.reservations add constraint reservations_dates_check check (checkout_date > checkin_date);

create index if not exists hotel_staff_user_id_idx on public.hotel_staff (user_id);
create index if not exists rooms_hotel_status_idx on public.rooms (hotel_id, status);
create index if not exists reservations_hotel_status_created_idx on public.reservations (hotel_id, status, created_at desc);
create unique index if not exists reservations_paystack_ref_unique_idx
  on public.reservations (paystack_ref) where paystack_ref is not null;
create index if not exists audit_logs_hotel_created_idx on public.audit_logs (hotel_id, created_at desc);

create or replace function public.create_hotel_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  created_hotel_id uuid;
  hotel_slug text := new.raw_user_meta_data ->> 'hotel_slug';
  hotel_name text := new.raw_user_meta_data ->> 'hotel_name';
  staff_name text := coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'username');
begin
  if hotel_slug is null or hotel_name is null then
    return new;
  end if;

  insert into public.hotels (slug, name, owner_id)
  values (hotel_slug, hotel_name, new.id)
  returning id into created_hotel_id;

  insert into public.hotel_staff (hotel_id, user_id, role, full_name)
  values (created_hotel_id, new.id, 'owner', staff_name);

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_hotel on auth.users;
create trigger on_auth_user_created_hotel
  after insert on auth.users
  for each row execute function public.create_hotel_for_new_user();

alter table public.hotels enable row level security;
alter table public.hotel_staff enable row level security;
alter table public.rooms enable row level security;
alter table public.reservations enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists hotels_public_read on public.hotels;
create policy hotels_public_read on public.hotels for select to anon, authenticated using (true);
drop policy if exists hotels_owner_all on public.hotels;
drop policy if exists hotels_owner_update on public.hotels;
create policy hotels_owner_update on public.hotels for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

drop policy if exists staff_read_same_hotel on public.hotel_staff;
create policy staff_read_same_hotel on public.hotel_staff for select to authenticated
  using (user_id = auth.uid());
drop policy if exists staff_owner_manage on public.hotel_staff;
create policy staff_owner_manage on public.hotel_staff for all to authenticated
  using (exists (select 1 from public.hotels h where h.id = hotel_id and h.owner_id = auth.uid()))
  with check (exists (select 1 from public.hotels h where h.id = hotel_id and h.owner_id = auth.uid()));

drop policy if exists rooms_public_read on public.rooms;
create policy rooms_public_read on public.rooms for select to anon, authenticated using (true);
drop policy if exists rooms_staff_manage on public.rooms;
create policy rooms_staff_manage on public.rooms for all to authenticated
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = rooms.hotel_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.hotel_staff s where s.hotel_id = rooms.hotel_id and s.user_id = auth.uid()));

drop policy if exists reservations_public_pending_insert on public.reservations;
drop policy if exists res_public_insert on public.reservations;
create policy reservations_public_pending_insert on public.reservations for insert to anon, authenticated
  with check (
    status = 'pending'
    and payment_status = 'pending'
    and room_id is null
    and checkout_date > checkin_date
    and exists (select 1 from public.hotels h where h.id = hotel_id)
  );
drop policy if exists reservations_staff_insert on public.reservations;
create policy reservations_staff_insert on public.reservations for insert to authenticated
  with check (exists (
    select 1 from public.hotel_staff s where s.hotel_id = reservations.hotel_id and s.user_id = auth.uid()
  ));
drop policy if exists reservations_staff_read on public.reservations;
drop policy if exists res_staff_read on public.reservations;
create policy reservations_staff_read on public.reservations for select to authenticated
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = reservations.hotel_id and s.user_id = auth.uid()));
drop policy if exists reservations_staff_update on public.reservations;
drop policy if exists res_staff_update on public.reservations;
create policy reservations_staff_update on public.reservations for update to authenticated
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = reservations.hotel_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.hotel_staff s where s.hotel_id = reservations.hotel_id and s.user_id = auth.uid()));

drop policy if exists audit_staff_read on public.audit_logs;
create policy audit_staff_read on public.audit_logs for select to authenticated
  using (exists (select 1 from public.hotel_staff s where s.hotel_id = audit_logs.hotel_id and s.user_id = auth.uid()));
drop policy if exists audit_staff_insert on public.audit_logs;
drop policy if exists audit_insert_all on public.audit_logs;
create policy audit_staff_insert on public.audit_logs for insert to authenticated
  with check (
    (user_id is null or user_id = auth.uid())
    and exists (select 1 from public.hotel_staff s where s.hotel_id = audit_logs.hotel_id and s.user_id = auth.uid())
  );

insert into storage.buckets (id, name, public)
values ('hotel-media', 'hotel-media', true)
on conflict (id) do update set public = true;

drop policy if exists hotel_media_public_read on storage.objects;
drop policy if exists media_public_read on storage.objects;
create policy hotel_media_public_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'hotel-media');
drop policy if exists hotel_media_staff_upload on storage.objects;
drop policy if exists media_auth_upload on storage.objects;
create policy hotel_media_staff_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'hotel-media'
    and exists (
      select 1 from public.hotel_staff s
      where s.hotel_id::text = (storage.foldername(name))[2]
        and s.user_id = auth.uid()
    )
  );
drop policy if exists hotel_media_staff_update on storage.objects;
drop policy if exists media_auth_update on storage.objects;
create policy hotel_media_staff_update on storage.objects for update to authenticated
  using (
    bucket_id = 'hotel-media'
    and exists (
      select 1 from public.hotel_staff s
      where s.hotel_id::text = (storage.foldername(name))[2]
        and s.user_id = auth.uid()
    )
  )
  with check (
    bucket_id = 'hotel-media'
    and exists (
      select 1 from public.hotel_staff s
      where s.hotel_id::text = (storage.foldername(name))[2]
        and s.user_id = auth.uid()
    )
  );
drop policy if exists hotel_media_staff_delete on storage.objects;
create policy hotel_media_staff_delete on storage.objects for delete to authenticated
  using (
    bucket_id = 'hotel-media'
    and exists (
      select 1 from public.hotel_staff s
      where s.hotel_id::text = (storage.foldername(name))[2]
        and s.user_id = auth.uid()
    )
  );
