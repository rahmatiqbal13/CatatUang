/** Buku Kas design tokens shared by every PennyLog screen. */

import type { CSSProperties } from 'react'

export const palette = {
  blue: '#3B5488',
  red: '#C2412D',
  green: '#2E7650',
  purple: '#7F4A74',
  amber: '#A8741F',
  teal: '#2F7F80',
  rust: '#C0562E',
  orange: '#B0632A',
  brand: '#1E4D3A',
  grey: '#6F766F',
  ink: '#18241E',
} as const

const dataCycle = [palette.blue, palette.teal, palette.purple, palette.green, palette.amber, palette.rust]

/** Stable color for a name outside the known maps below — same name always picks the same hue. */
function hashColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0
  return dataCycle[Math.abs(hash) % dataCycle.length]
}

/**
 * Fund-source colour — drives card top borders, dots and progress fills.
 * `sumber` is free text from the editable `sumber_dana` master-data table, not a
 * closed union, so named entries from the design spec are exact and anything
 * else (custom master data) still gets a stable colour via the hash fallback.
 */
const namedSumberColor: Record<string, string> = {
  dipa: palette.blue,
  apbn: palette.blue,
  blu: palette.teal,
  pnbp: palette.purple,
  hibah: palette.green,
  kerjasama: palette.amber,
  'kerja sama': palette.amber,
  'dana mandiri': palette.rust,
}

export const sumberColor = (sumber: string): string =>
  namedSumberColor[sumber.trim().toLowerCase()] ?? hashColor(sumber)

/** Expense-category colour — drives badges and bars. Same free-text situation as sumber. */
const namedKategoriColor: Record<string, string> = {
  'atk & perlengkapan kantor': palette.blue,
  'belanja barang': palette.blue,
  'perjalanan dinas': palette.orange,
  'honor & jasa': palette.purple,
  honorarium: palette.purple,
  'konsumsi & akomodasi': palette.amber,
  konsumsi: palette.amber,
  'pemeliharaan & perbaikan': palette.teal,
  pemeliharaan: palette.teal,
  'pengembangan sdm': palette.green,
  'kegiatan mahasiswa': palette.brand,
  'operasional lainnya': palette.grey,
}

export const categoryColor = (name: string): string =>
  namedKategoriColor[name.trim().toLowerCase()] ?? hashColor(name)

export type StatusKind = 'wait' | 'ok' | 'no'

export const statusStyle: Record<StatusKind, { bg: string; fg: string }> = {
  wait: { bg: '#F3E6CB', fg: '#7A5312' },
  ok: { bg: '#DCE7DF', fg: '#1E4D3A' },
  no: { bg: '#F6DED6', fg: '#B03A26' },
}

/** Ink colour for the rubber-stamp status label (outlined, slightly rotated). */
export const stampColor: Record<StatusKind, string> = {
  wait: '#7A5312',
  ok: '#2E7650',
  no: '#B03A26',
}

/** Map this repo's status strings (pengeluaran/peminjaman/invoice) onto the three visual kinds. */
export const statusKind = (s: string): StatusKind => {
  const v = s.toLowerCase()
  if (['approved', 'lunas', 'aktif', 'dibayar', 'selesai'].includes(v)) return 'ok'
  if (['rejected', 'ditolak', 'dibatalkan', 'nonaktif'].includes(v)) return 'no'
  return 'wait'
}

/** Human label for this repo's raw status strings, used alongside statusKind for the badge text. */
export const statusLabel = (s: string): string => {
  const map: Record<string, string> = {
    approved: 'Disetujui',
    pending: 'Menunggu',
    rejected: 'Ditolak',
    lunas: 'Lunas',
    belum_lunas: 'Dipinjam',
    belum_dibayar: 'Belum Dibayar',
    aktif: 'Aktif',
    nonaktif: 'Nonaktif',
  }
  return map[s] ?? s
}

const rp = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 })

/** 1850000000 -> "1.850.000.000" (prefix "Rp" separately). */
export const formatRp = (n: number) => rp.format(Math.round(n))

/** 1850000000 -> { value: "1,85", unit: "M" } for the serif KPI numerals. */
export const formatCompact = (n: number): { value: string; unit: string } => {
  const one = (x: number) => x.toFixed(2).replace('.', ',').replace(/,00$/, '')
  const abs = Math.abs(n)
  if (abs >= 1e9) return { value: one(n / 1e9), unit: 'M' }
  if (abs >= 1e6) return { value: one(n / 1e6), unit: 'jt' }
  if (abs >= 1e3) return { value: one(n / 1e3), unit: 'rb' }
  return { value: rp.format(n), unit: '' }
}

export const pct = (part: number, whole: number) =>
  whole <= 0 ? 0 : Math.min(100, Math.round((part / whole) * 1000) / 10)

/** Grid that never crushes its cells. Use instead of grid-cols-N per the anti-clipping rules. */
export const autoGrid = (min: number, gap = 16): CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(auto-fit, minmax(${min}px, 1fr))`,
  gap,
})

/** 1850000000 -> "Rp 1,85 M" — compact money for dense rows. */
export const formatRpCompact = (n: number) => {
  const { value, unit } = formatCompact(n)
  return unit ? `Rp ${value} ${unit}` : `Rp ${value}`
}
