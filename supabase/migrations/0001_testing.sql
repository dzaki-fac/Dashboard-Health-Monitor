-- Modul Pengujian Kinerja (Tugas 2 / Munzner Level 4)
-- Jalankan di Supabase SQL Editor SATU KALI pada project baru.
--
-- Setelah migrasi:
--   1. Authentication → Users → Add user → isi email + password penguji
--      (matikan "Auto confirm" bila perlu, atau konfirmasi lewat email)
--   2. Ganti email di INSERT di bawah dengan email penguji tersebut.
--   3. Isi .env.local: VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY.

-- ---------------------------------------------------------------------------
-- 1. Daftar akun penguji (hanya email di tabel ini boleh membaca/menghapus)
-- ---------------------------------------------------------------------------
create table if not exists public.testing_admins (
  email text primary key
);

alter table public.testing_admins enable row level security;

-- ganti dengan email penguji Anda
insert into public.testing_admins (email)
values ('penguji@example.com')
on conflict (email) do nothing;

-- ---------------------------------------------------------------------------
-- 2. Tabel sesi pengujian (1 baris = 1 responden)
-- ---------------------------------------------------------------------------
create table if not exists public.testing_sessions (
  id              text primary key,                  -- sp_<epoch>_<rand> (dibuat klien)
  respondent_nama text not null,
  respondent_nim  text not null,
  started_at      timestamptz not null,
  completed_at    timestamptz not null,
  created_at      timestamptz not null default now(),
  tasks           jsonb not null,                    -- 5 item TaskResult
  sus_answers     smallint[] not null,               -- q1..q10 (1-5)
  sus_score       numeric(5,2) not null,             -- 0-100
  completion_rate numeric(4,3) not null,             -- 0..1
  mean_duration   numeric(6,2) not null,             -- detik
  interruptions   int not null default 0,            -- jumlah refresh di tengah task
  app_version     text,
  user_agent      text,
  -- soft delete (kecualikan dari rekap, tetap ada sebagai audit)
  excluded_at     timestamptz,
  excluded_reason text,
  excluded_by     text
);

create index if not exists testing_sessions_created_idx
  on public.testing_sessions (created_at desc);

create index if not exists testing_sessions_nim_idx
  on public.testing_sessions (respondent_nim);

create index if not exists testing_sessions_active_idx
  on public.testing_sessions (created_at desc)
  where excluded_at is null;

alter table public.testing_sessions enable row level security;

-- ---------------------------------------------------------------------------
-- 3. GRANT tabel (WAJIB, terpisah dari RLS)
-- ---------------------------------------------------------------------------
-- Postgres memeriksa GRANT lebih dulu, baru RLS. Tanpa grant di bawah, anon
-- mendapat `42501 permission denied for table` walaupun policy-nya benar.
-- Sengaja sesempit mungkin: anon hanya INSERT, penguji hanya SELECT/UPDATE/DELETE.
grant insert on public.testing_sessions to anon, authenticated;
grant select, update, delete on public.testing_sessions to authenticated;
grant select on public.testing_admins to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Helper: apakah pemanggil adalah penguji terdaftar
-- ---------------------------------------------------------------------------
-- SECURITY DEFINER wajib: fungsi ini membaca `testing_admins` yang ber-RLS.
-- Tanpa definer, query di dalamnya ikut dibatasi RLS pemanggil sehingga
-- hasilnya selalu false dan seluruh policy admin menjadi mati.
create or replace function public.is_testing_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.testing_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- penguji boleh melihat barisnya sendiri (mis. untuk menampilkan status)
drop policy if exists "admin read own row" on public.testing_admins;
create policy "admin read own row" on public.testing_admins
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- ---------------------------------------------------------------------------
-- 5. RLS policy
-- ---------------------------------------------------------------------------

-- peserta (anon) DAN penguji (authenticated) boleh menambah; tidak bisa
-- membaca/mengubah/menghapus. Insert dari `authenticated` disertakan karena
-- browser yang pernah login penguji tetap boleh mengisi pengujian.
drop policy if exists "anon insert sessions" on public.testing_sessions;
drop policy if exists "insert sessions" on public.testing_sessions;
create policy "insert sessions" on public.testing_sessions
  for insert to anon, authenticated with check (
    length(respondent_nama) between 1 and 80
    and length(respondent_nim) between 1 and 32
    and sus_score between 0 and 100
    and jsonb_array_length(tasks) between 5 and 6
    and excluded_at is null
  );

-- penguji (authenticated & terdaftar): baca, kecualikan/buka, hapus
drop policy if exists "admin select sessions" on public.testing_sessions;
create policy "admin select sessions" on public.testing_sessions
  for select to authenticated
  using (public.is_testing_admin());

drop policy if exists "admin update sessions" on public.testing_sessions;
create policy "admin update sessions" on public.testing_sessions
  for update to authenticated
  using (public.is_testing_admin())
  with check (public.is_testing_admin());

drop policy if exists "admin delete sessions" on public.testing_sessions;
create policy "admin delete sessions" on public.testing_sessions
  for delete to authenticated
  using (public.is_testing_admin());

