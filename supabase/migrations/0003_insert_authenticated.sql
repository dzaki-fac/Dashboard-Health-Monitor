-- Patch: izinkan INSERT dari role `authenticated`.
--
-- Kenapa perlu:
-- `0001_testing.sql` hanya memberi `grant insert ... to anon` dan policy insert
-- `to anon`. Padahal `getSupabase()` (dipakai halaman admin) menyimpan sesi
-- login, dan browser yang pernah login penguji akan mengirim insert dari
-- `/testing.html` sebagai role `authenticated`. Tanpa grant + policy di bawah,
-- insert itu ditolak `42501 permission denied for table testing_sessions`
-- walaupun payloadnya valid.
--
-- Fix utamanya ada di kode (client anon terpisah), migrasi ini hanya jaring
-- pengaman agar skenario apa pun tetap bisa menyimpan.

grant insert on public.testing_sessions to authenticated;

drop policy if exists "anon insert sessions" on public.testing_sessions;

create policy "insert sessions" on public.testing_sessions
  for insert to anon, authenticated
  with check (
    length(respondent_nama) between 1 and 80
    and length(respondent_nim) between 1 and 32
    and sus_score between 0 and 100
    and jsonb_array_length(tasks) between 5 and 6
    and excluded_at is null
  );
