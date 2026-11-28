import { useEffect, useMemo, useRef, useState } from 'react'
import { Search, ChevronDown, Check } from 'lucide-react'

export interface SearchOption {
  value: string
  label: string
  /** nilai pendukung yang ditampilkan di kanan opsi */
  hint?: string
  /** penanda Kabupaten/Kota */
  kind?: 'kabupaten' | 'kota'
  /** tandai opsi yang namanya kembar Kab/Kota */
  warn?: boolean
}

/** buang awalan KABUPATEN/KOTA — badge sudah menyatakan jenisnya */
function baseName(label: string): string {
  return label.replace(/^(KABUPATEN|KOTA)\s+/i, '').trim()
}

/**
 * Dropdown dengan pencarian, tanpa dependency.
 * Dipakai untuk wilayah / tahun / jenis pada panel pengujian.
 *
 * Wilayah ditampilkan sebagai badge `KAB.`/`KOTA` + nama dasar ("KAB. BOGOR"),
 * bukan "KAB. KABUPATEN BOGOR". Pencarian tetap mencocokkan label lengkap.
 */
export function SearchSelect({
  options,
  value,
  onChange,
  placeholder = 'Pilih…',
  disabled,
  id,
}: {
  options: SearchOption[]
  value?: string
  onChange: (value: string) => void
  placeholder?: string
  disabled?: boolean
  id?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const boxRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selected = options.find((o) => o.value === value)

  /** duplikat dasar nama (setelah awalan KABUPATEN/KOTA) pada hasil pencarian */
  const dupWarning = useMemo(() => {
    if (!open) return null
    const bases = new Map<string, number>()
    for (const o of options) {
      const b = baseName(o.label)
      bases.set(b, (bases.get(b) ?? 0) + 1)
    }
    const q = query.trim().toLowerCase()
    const shown = options.filter(
      (o) => q === '' || o.label.toLowerCase().includes(q) || o.value.includes(q),
    )
    const hit = shown.find((o) => (bases.get(baseName(o.label)) ?? 0) > 1)
    return hit ? baseName(hit.label) : null
  }, [open, options, query])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q === '') return options
    return options.filter(
      (o) => o.label.toLowerCase().includes(q) || o.value.includes(q),
    )
  }, [options, query])

  useEffect(() => {
    if (!open) return
    inputRef.current?.focus()
    const onDocClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        id={id}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs transition-colors hover:border-slate-400 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
          selected ? 'text-slate-800' : 'text-slate-400'
        }`}
      >
        <span className="flex items-center gap-1.5 truncate">
          {selected?.kind && (
            <span
              className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                selected.kind === 'kota'
                  ? 'bg-purple-100 text-purple-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {selected.kind === 'kota' ? 'KOTA' : 'KAB.'}
            </span>
          )}
          <span className="truncate">
            {selected ? baseName(selected.label) : placeholder}
          </span>
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </button>

      {open && !disabled && (
        <div className="absolute left-0 top-full z-30 mt-1 w-full min-w-56 rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center gap-1.5 border-b border-slate-100 px-2 py-1.5">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari…"
              className="w-full bg-transparent text-xs outline-none placeholder:text-slate-400"
            />
          </div>
          <ul className="max-h-56 overflow-auto py-1">
            {filtered.length === 0 && (
              <li className="px-3 py-2 text-xs text-slate-400">Tidak ada hasil</li>
            )}
            {filtered.map((o) => (
              <li key={o.value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value)
                    setOpen(false)
                    setQuery('')
                  }}
                  className={`flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-slate-50 ${
                    o.value === value ? 'bg-brand-50 text-brand-800' : 'text-slate-700'
                  }`}
                >
                  {o.kind && (
                    <span
                      className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold uppercase ${
                        o.kind === 'kota'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >
                      {o.kind === 'kota' ? 'KOTA' : 'KAB.'}
                    </span>
                  )}
                  <span className="flex-1 truncate">{baseName(o.label)}</span>
                  {o.warn && (
                    <span
                      className="shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-700"
                      title="Ada Kabupaten dan Kota dengan nama sama"
                    >
                      ⚠ kembar
                    </span>
                  )}
                  {o.hint && (
                    <span className="shrink-0 tabular-nums text-[10px] text-slate-400">
                      {o.hint}
                    </span>
                  )}
                  {o.value === value && <Check className="h-3 w-3 shrink-0" />}
                </button>
              </li>
            ))}
          </ul>
          {dupWarning && (
            <p className="border-t border-amber-100 bg-amber-50 px-2.5 py-1.5 text-[10px] leading-relaxed text-amber-800">
              ⚠ Ada <strong>Kabupaten</strong> dan <strong>Kota</strong> {dupWarning} pada daftar.
              Nilainya berbeda — pilih sesuai soal.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
