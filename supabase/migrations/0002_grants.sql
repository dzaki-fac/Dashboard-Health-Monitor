-- Patch cepat: jalankan di Supabase SQL Editor.
-- Menambahkan GRANT yang terlewat pada migrasi versi pertama.
grant insert on public.testing_sessions to anon;
grant select, update, delete on public.testing_sessions to authenticated;
grant select on public.testing_admins to authenticated;
