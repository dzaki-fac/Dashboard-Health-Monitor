/**
 * Pernyataan kesediaan (informed consent) untuk pengujian kinerja.
 *
 * Teks dan versinya disimpan di satu tempat supaya panel admin bisa
 * menampilkan kalimat yang benar-benar disetujui responden, bukan teks dari
 * build terbaru. Bila kalimatnya diubah, naikkan `CONSENT_VERSION` (mis. v2):
 * sesi lama tetap terbaca dengan versi yang tercatat saat itu.
 */

/** versi teks yang dipakai sesi baru */
export const CONSENT_VERSION = 'v1'

/**
 * Versi untuk sesi yang sudah ada sebelum pernyataan ini ditambahkan.
 * Dibedakan agar laporan tidak mengklaim responden mencentang di layar,
 * sementara persetujuannya sebenarnya dikumpulkan di luar aplikasi.
 */
export const CONSENT_BACKFILL_VERSION = 'v1-backfill'

/** kalimat persetujuan yang ditampilkan di layar pengantar */
export const CONSENT_TEXT =
  'Saya menyatakan bahwa saya telah memahami tujuan pengujian ini dan bersedia ' +
  'berpartisipasi secara sukarela tanpa adanya paksaan dari pihak mana pun. Saya ' +
  'juga bersedia menyelesaikan tugas serta memberikan jawaban sesuai dengan ' +
  'pemahaman dan pendapat pribadi selama proses pengujian berlangsung.'
