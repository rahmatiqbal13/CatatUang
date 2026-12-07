import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetchAll'
import { resolveBuku } from '@/lib/buku'
import { PeminjamanClient } from './PeminjamanClient'
import type { Peminjaman, DanaMasuk } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function PeminjamanPage({ searchParams }: { searchParams: Promise<{ buku?: string }> }) {
  const { buku: bukuParam } = await searchParams
  const supabase = await createClient()
  const { current: currentBuku } = await resolveBuku(supabase, bukuParam)
  const bukuId = currentBuku?.id ?? -1

  const [{ data: danaList }, { data: settings }] = await Promise.all([
    supabase.from('dana_masuk').select('id, nama_dana').eq('buku_id', bukuId).order('nama_dana').throwOnError(),
    supabase.from('settings').select('key, value').throwOnError(),
  ])

  // Loans of this book's wallets, plus loans whose wallet was deleted (dana_id set to NULL):
  // an inner join would hide those for good, so show them here to be re-linked via Edit.
  const danaIds = (danaList || []).map(d => d.id)
  const scope = danaIds.length ? `dana_id.in.(${danaIds.join(',')}),dana_id.is.null` : 'dana_id.is.null'
  const { data: peminjamanList } = await fetchAll((from, to) =>
    supabase.from('peminjaman').select('*').or(scope).order('tanggal', { ascending: false }).order('id').range(from, to))

  const settingsMap = Object.fromEntries((settings || []).map(s => [s.key, s.value || '']))

  return (
    <PeminjamanClient
      peminjamanList={(peminjamanList || []) as Peminjaman[]}
      danaList={(danaList || []) as Pick<DanaMasuk, 'id' | 'nama_dana'>[]}
      bukuNama={currentBuku?.nama ?? ''}
      pihakPertamaNama={settingsMap.pihak_pertama_nama || ''}
      pihakPertamaJabatan={settingsMap.pihak_pertama_jabatan || ''}
      pihakPertamaInstansi={settingsMap.pihak_pertama_instansi || ''}
    />
  )
}
