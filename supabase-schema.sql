-- =============================================================
-- PitStop Car Rental — Supabase schema
-- Run this whole file in the Supabase SQL Editor
-- (Dashboard → SQL Editor → New query → paste → Run)
-- =============================================================

-- ---------- Tables ----------
create table if not exists public.cars (
  id uuid primary key default gen_random_uuid(),
  make text not null,
  model text not null,
  year int not null,
  type text not null,
  price_per_day numeric not null,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars(id) on delete cascade,
  customer_name text not null,
  customer_email text not null,
  start_date date not null,
  end_date date not null,
  total_price numeric not null,
  status text not null default 'confirmed',
  created_at timestamptz not null default now(),
  constraint dates_valid check (end_date > start_date)
);

-- ---------- Row Level Security (public demo app, anon key) ----------
alter table public.cars enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "cars are publicly readable" on public.cars;
create policy "cars are publicly readable"
  on public.cars for select to anon using (true);

drop policy if exists "bookings are publicly readable" on public.bookings;
create policy "bookings are publicly readable"
  on public.bookings for select to anon using (true);

drop policy if exists "anyone can create a booking" on public.bookings;
create policy "anyone can create a booking"
  on public.bookings for insert to anon with check (true);

-- ---------- Seed fleet (Indonesian market pricing) ----------
insert into public.cars (make, model, year, type, price_per_day)
select make, model, year, type, price_per_day
from (values
  ('Honda', 'Brio', 2023, 'Hatchback', 300000),
  ('Toyota', 'Avanza', 2022, 'MPV', 350000),
  ('Suzuki', 'Ertiga', 2022, 'MPV', 400000),
  ('Toyota', 'Innova', 2023, 'MPV', 550000),
  ('Honda', 'CR-V', 2023, 'SUV', 700000),
  ('Toyota', 'Fortuner', 2022, 'SUV', 950000),
  ('Mitsubishi', 'Pajero Sport', 2022, 'SUV', 900000),
  ('Toyota', 'Alphard', 2023, 'Luxury', 1500000)
) as fleet(make, model, year, type, price_per_day)
where not exists (select 1 from public.cars);
