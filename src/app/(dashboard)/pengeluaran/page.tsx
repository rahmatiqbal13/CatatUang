import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetchAll'
import { resolveBuku } from '@/lib/buku'
import { PengeluaranClient } from './PengeluaranClient'
import type { Pengeluaran, DanaMasuk, Kategori } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function PengeluaranPage({ searchParams }: { searchParams: Promise<{ buku?: string }> }) {
  const { buku: bukuParam } = await searchParams
  const supabase = await createClient()
  const { current: currentBuku } = await resolveBuku(supabase, bukuParam)
  const bukuId = currentBuku?.id ?? -1

  const [{ data: pengeluaranList }, { data: danaList }, { data: kategoriList }, { data: jabatanSetting }] = await Promise.all([
    fetchAll((from, to) => supabase.from('pengeluaran').select('*, dana_masuk!inner(buku_id)').eq('dana_masuk.buku_id', bukuId).order('tanggal', { ascending: false }).order('id').range(from, to)),
    supabase.from('dana_masuk').select('id, nama_dana').eq('buku_id', bukuId).order('nama_dana').throwOnError(),
    supabase.from('kategori').select('*').order('nama').throwOnError(),
    supabase.from('settings').select('value').eq('key', 'pihak_pertama_jabatan').maybeSingle().throwOnError(),
  ])

  return (
    <PengeluaranClient
      pengeluaranList={(pengeluaranList || []) as Pengeluaran[]}
      danaList={(danaList || []) as Pick<DanaMasuk, 'id' | 'nama_dana'>[]}
      kategoriList={(kategoriList || []) as Kategori[]}
      bukuNama={currentBuku?.nama ?? ''}
      pemberiJabatan={(jabatanSetting?.value as string | undefined) || undefined}
    />
  )
}
