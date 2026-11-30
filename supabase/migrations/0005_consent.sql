-- Patch: catatan persetujuan (informed consent) responden.
--
-- Kenapa perlu:
-- layar pengantar kini meminta responden mencentang pernyataan kesediaan
-- sebelum menekan Mulai, dan waktu centangnya ikut disimpan sebagai bukti
-- untuk lampiran etika/laporan.
--
-- Kedua kolom sengaja NULLABLE dan tanpa default:
--   * baris lama tetap sah dan tidak dihapus;
--   * `consent_at is null` berarti "tidak tercatat", bukan "menolak".
--
-- RLS insert TIDAK diubah: draft lama yang masih tertahan di browser
-- responden (buffer localStorage dari build sebelumnya) harus tetap bisa
-- dikirim ulang lewat Sinkronkan.

alter table public.testing_sessions
  add column if not exists consent_at      timestamptz,
  add column if not exists consent_version text;

-- ---------------------------------------------------------------------------
-- Backfill sesi yang sudah terlanjur masuk sebelum fitur ini ada.
-- ---------------------------------------------------------------------------
-- Responden sesi lama sudah menyetujui pengujian secara lisan; pernyataannya
-- hanya belum sempat ditampilkan di aplikasi. Karena itu versinya disamakan
-- dengan sesi baru (`v1`), tanpa penanda khusus. Waktunya memakai `started_at`
-- sesi supaya urutannya tetap masuk akal.
-- Idempoten: hanya menyentuh baris yang belum punya catatan.
update public.testing_sessions
   set consent_at = started_at,
       consent_version = 'v1'
 where consent_at is null;

-- Bila versi ini pernah dijalankan dengan penanda lain (mis. `v1-backfill`),
-- samakan agar seluruh baris memakai satu versi.
update public.testing_sessions
   set consent_version = 'v1'
 where consent_version is distinct from 'v1';

create index if not exists testing_sessions_consent_idx
  on public.testing_sessions (consent_at)
  where consent_at is null;

-- PostgREST menyimpan cache skema. Tanpa ini, insert bisa tetap gagal dengan
-- `PGRST204 could not find the 'consent_at' column ... in the schema cache`
-- sampai project di-restart. Perintah di bawah memaksa cache dimuat ulang.
notify pgrst, 'reload schema';
