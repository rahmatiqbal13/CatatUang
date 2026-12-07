import { createClient } from '@/lib/supabase/server'
import { fetchAll } from '@/lib/fetchAll'
import { notFound } from 'next/navigation'
import { DanaDetailClient } from './DanaDetailClient'
import type { DanaMasuk, Pemasukan, Pengeluaran, Kategori } from '@/lib/types'

export const dynamic = 'force-dynamic'

export default async function DanaDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d+$/.test(id)) notFound()
  const supabase = await createClient()

  const [{ data: dana }, { data: pengeluaranList }, { data: pemasukanList }, { data: kategoriList }] = await Promise.all([
    supabase.from('dana_masuk').select('*').eq('id', id).maybeSingle().throwOnError(),
    fetchAll((from, to) => supabase.from('pengeluaran').select('*').eq('dana_id', id).order('tanggal', { ascending: false }).order('id').range(from, to)),
    fetchAll((from, to) => supabase.from('pemasukan').select('*').eq('dana_id', id).order('tanggal', { ascending: false }).order('id').range(from, to)),
    supabase.from('kategori').select('*').order('nama').throwOnError(),
  ])

  if (!dana) notFound()

  return (
    <DanaDetailClient
      dana={dana as DanaMasuk}
      pengeluaranList={(pengeluaranList || []) as Pengeluaran[]}
      pemasukanList={(pemasukanList || []) as Pemasukan[]}
      kategoriList={(kategoriList || []) as Kategori[]}
    />
  )
}
