-- Patch: jumlah task menjadi 6 (Task 6 = heatmap kualitas data).
--
-- Kenapa perlu:
-- policy insert di `0001_testing.sql` / `0003_insert_authenticated.sql` memakai
--   jsonb_array_length(tasks) = 5
-- sehingga sesi 6 task ditolak `new row violates row-level security policy`
-- dan penyimpanan responden gagal sampai policy ini dijalankan.
--
-- Sesi lama (5 task) sengaja tetap sah: data yang sudah ada harus tetap
-- terbaca, dan buffer pending lama masih bisa dikirim ulang lewat Sinkronkan.

drop policy if exists "anon insert sessions" on public.testing_sessions;
drop policy if exists "insert sessions" on public.testing_sessions;

create policy "insert sessions" on public.testing_sessions
  for insert to anon, authenticated
  with check (
    length(respondent_nama) between 1 and 80
    and length(respondent_nim) between 1 and 32
    and sus_score between 0 and 100
    and jsonb_array_length(tasks) between 5 and 6
    and excluded_at is null
  );
