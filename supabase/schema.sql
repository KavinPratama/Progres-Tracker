-- ============================================================================
-- GymPulse (Progres-Tracker) Supabase Schema
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query
-- ============================================================================

-- 1. PROFILES: Menyimpan profil tubuh, target kalori, dan status onboarding jadwal
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  height_cm numeric(5, 1) not null default 178,
  target_kg numeric(5, 1) not null default 72,
  daily_calorie_target integer not null default 2200,
  daily_protein_target integer not null default 140,
  selected_split_template text,
  onboarding_completed boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 2. WORKOUT PLANS: Menyimpan menu latihan Senin (0) s/d Minggu (6) per user
create table if not exists public.workout_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day_index smallint not null check (day_index between 0 and 6),
  program_json jsonb not null,
  updated_at timestamptz not null default now(),
  unique (user_id, day_index)
);

-- 3. WORKOUT SESSIONS: Menyimpan log set, beban, repetisi, feeling, dan treadmill
create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id text not null,
  plan_index smallint not null,
  session_date timestamptz not null,
  minutes integer not null default 45,
  work_json jsonb not null,
  reflection_json jsonb,
  treadmill_json jsonb,
  created_at timestamptz not null default now(),
  unique (user_id, client_id)
);

-- 4. WEIGHT ENTRIES: Menyimpan catatan berat badan mingguan, BMI, & URL foto timbangan
create table if not exists public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  weight_kg numeric(5, 1) not null,
  height_cm numeric(5, 1) not null,
  target_kg numeric(5, 1),
  photo_url text,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- 5. FOOD LOGS: Siap untuk fitur Tracking Kalori via Foto Makanan (AI Vision)
create table if not exists public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  food_name text not null,
  portion_label text default '1 porsi',
  calories integer not null check (calories >= 0),
  protein_g numeric(6, 1) not null default 0,
  carbs_g numeric(6, 1) not null default 0,
  fat_g numeric(6, 1) not null default 0,
  photo_url text,
  ai_confidence text,
  meal_type text default 'makan_utama', -- sarapan | makan_siang | makan_malam | snack
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Index untuk query cepat di dashboard
create index if not exists idx_workout_sessions_user_date on public.workout_sessions (user_id, session_date desc);
create index if not exists idx_weight_entries_user_date on public.weight_entries (user_id, recorded_at desc);
create index if not exists idx_food_logs_user_date on public.food_logs (user_id, logged_at desc);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS): Data tiap akun terpisah 100% aman
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.workout_plans enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.weight_entries enable row level security;
alter table public.food_logs enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);

-- Workout plans policies
drop policy if exists "Users manage own workout plans" on public.workout_plans;
create policy "Users manage own workout plans"
  on public.workout_plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Workout sessions policies
drop policy if exists "Users manage own workout sessions" on public.workout_sessions;
create policy "Users manage own workout sessions"
  on public.workout_sessions for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Weight entries policies
drop policy if exists "Users manage own weight entries" on public.weight_entries;
create policy "Users manage own weight entries"
  on public.weight_entries for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Food logs policies
drop policy if exists "Users manage own food logs" on public.food_logs;
create policy "Users manage own food logs"
  on public.food_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================================
-- AUTO CREATE PROFILE SAAT USER BARU LOGIN GOOGLE
-- ============================================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================================
-- STORAGE BUCKET UNTUK FOTO TIMBANGAN & FOTO MAKANAN
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('gym-photos', 'gym-photos', true)
on conflict (id) do nothing;

drop policy if exists "Users can upload own gym photos" on storage.objects;
create policy "Users can upload own gym photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'gym-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can update own gym photos" on storage.objects;
create policy "Users can update own gym photos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'gym-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Users can delete own gym photos" on storage.objects;
create policy "Users can delete own gym photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'gym-photos'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "Public read gym photos" on storage.objects;
create policy "Public read gym photos"
  on storage.objects for select
  using (bucket_id = 'gym-photos');
