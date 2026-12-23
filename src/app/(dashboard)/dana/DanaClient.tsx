'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { formatRupiah } from '@/lib/formatters'
import { handleSupabaseError } from '@/lib/error-handler'
import { validateForm, danaMasukSchema, danaMasukEditSchema } from '@/lib/validation'
import { useDebounce } from '@/hooks/use-debounce'
import { usePagination, CompactPagination } from '@/hooks/use-pagination'
import { useSupabaseMutation } from '@/hooks/use-supabase-mutation'
import { ExcelExportButton } from '@/components/excel-export-button'
import type { DanaMasukWithSaldo, Pengeluaran, SumberDana } from '@/lib/types'
import { Topbar, BarButton } from '@/components/layout/Topbar'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { LedgerRow, RowAction, FilterTabs, SearchPill, LedgerSummary } from '@/components/ui/LedgerRow'
import { sumberColor, formatRp } from '@/lib/tokens'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { Plus, Pencil, Trash2, Loader2 } from 'lucide-react'

type Props = {
  danaList: DanaMasukWithSaldo[]
  pengeluaranList: Pick<Pengeluaran, 'dana_id' | 'jumlah' | 'status'>[]
  sumberList: SumberDana[]
  bukuId: number
  bukuNama: string
  bukuKosong: boolean
}

type FormData = {
  nama_dana: string; jumlah: string; tanggal: string; sumber: string; keterangan: string
}
const emptyForm: FormData = { nama_dana: '', jumlah: '', tanggal: '', sumber: '', keterangan: '' }

function fmtCompact(n: number) {
  const abs = Math.abs(n)
  if (abs >= 1e9) return `${(n / 1e9).toFixed(2)} M`
  if (abs >= 1e6) return `${(n / 1e6).toFixed(1)} jt`
  return formatRupiah(n)
}

export function DanaClient({ danaList, pengeluaranList, sumberList, bukuId, bukuNama, bukuKosong }: Props) {
  const router = useRouter()
  const supabase = createClient()

  const [search, setSearch] = useState('')
  const [activeSumber, setActiveSumber] = useState('semua')
  const debouncedSearch = useDebounce(search, 300)
  const [openForm, setOpenForm] = useState(false)
  const [openDelete, setOpenDelete] = useState(false)
  const [editTarget, setEditTarget] = useState<DanaMasukWithSaldo | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DanaMasukWithSaldo | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [formErrors, setFormErrors] = useState<string[]>([])

  const { mutate: saveDana, isLoading: saving } = useSupabaseMutation()
  const { mutate: deleteDana, isLoading: deleting } = useSupabaseMutation()

  const filtered = useMemo(() => {
    const q = debouncedSearch.toLowerCase()
    return danaList.filter(d =>
      (activeSumber === 'semua' || d.sumber === activeSumber) &&
      (d.nama_dana.toLowerCase().includes(q) || d.sumber.toLowerCase().includes(q))
    )
  }, [danaList, debouncedSearch, activeSumber])

  const sumberTabs = useMemo(() => {
    const counts = new Map<string, number>()
    for (const d of danaList) counts.set(d.sumber, (counts.get(d.sumber) ?? 0) + 1)
    return [
      { id: 'semua', label: 'Semua', count: danaList.length },
      ...[...counts].map(([id, count]) => ({ id, label: id, count })),
    ]
  }, [danaList])

  const { currentPage, totalPages, paginatedData, goToPage, totalItems, startIndex, endIndex } =
    usePagination({ data: filtered, itemsPerPage: 8 })

  const getKeluar = (id: number) =>
    pengeluaranList.filter(p => p.dana_id === id && p.status === 'approved').reduce((s, p) => s + Number(p.jumlah), 0)
  const getPending = (id: number) =>
    pengeluaranList.filter(p => p.dana_id === id && p.status === 'pending').reduce((s, p) => s + Number(p.jumlah), 0)

  const openAdd = () => { setEditTarget(null); setForm(emptyForm); setFormErrors([]); setOpenForm(true) }
  const openEdit = (dana: DanaMasukWithSaldo) => {
    setEditTarget(dana)
    setForm({ nama_dana: dana.nama_dana, jumlah: String(dana.jumlah), tanggal: dana.tanggal, sumber: dana.sumber, keterangan: dana.keterangan || '' })
    setFormErrors([])
    setOpenForm(true)
  }

  const validateAndSave = async () => {
    setFormErrors([])
    const base = {
      nama_dana: form.nama_dana,
      tanggal: form.tanggal,
      sumber: form.sumber,
      keterangan: form.keterangan || undefined,
    }

    if (editTarget) {
      const validation = validateForm(danaMasukEditSchema, base)
      if (!validation.success) { setFormErrors(validation.errors); toast.error(validation.errors[0]); return }
      const payload = { nama_dana: form.nama_dana, tanggal: form.tanggal, sumber: form.sumber, keterangan: form.keterangan || null, updated_at: new Date().toISOString() }
      await saveDana(
        async () => { const { error } = await supabase.from('dana_masuk').update(payload).eq('id', editTarget.id); if (error) throw error },
        { onSuccess: () => { toast.success('Dana diperbarui'); setOpenForm(false); router.refresh() }, onError: (e) => toast.error(handleSupabaseError(e)) }
      )
    } else {
      const validation = validateForm(danaMasukSchema, { ...base, jumlah: parseFloat(form.jumlah) || 0 })
      if (!validation.success) { setFormErrors(validation.errors); toast.error(validation.errors[0]); return }
      const saldoAwal = parseFloat(form.jumlah) || 0
      const payload = { nama_dana: form.nama_dana, tanggal: form.tanggal, sumber: form.sumber, keterangan: form.keterangan || null, buku_id: bukuId }
      await saveDana(
        async () => {
          const { data: created, error } = await supabase.from('dana_masuk').insert(payload).select('id').single()
          if (error) throw error
          if (saldoAwal > 0) {
            const { error: pemasukanError } = await supabase.from('pemasukan').insert({
              dana_id: created.id, nama_dana: form.nama_dana, uraian: 'Saldo Awal', jumlah: saldoAwal, tanggal: form.tanggal,
            })
            if (pemasukanError) throw pemasukanError
          }
        },
        { onSuccess: () => { toast.success('Dana ditambahkan'); setOpenForm(false); setForm(emptyForm); router.refresh() }, onError: (e) => toast.error(handleSupabaseError(e)) }
      )
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    if (pengeluaranList.some(p => p.dana_id === deleteTarget.id)) {
      toast.error('Dana tidak dapat dihapus karena memiliki pengeluaran terkait')
      setOpenDelete(false)
      return
    }
    // Deleting would set peminjaman.dana_id to NULL (ON DELETE SET NULL) and detach those loans.
    const { count, error: countError } = await supabase
      .from('peminjaman').select('id', { count: 'exact', head: true }).eq('dana_id', deleteTarget.id)
    if (countError) { toast.error(handleSupabaseError(countError)); return }
    if (count) {
      toast.error(`Dana tidak dapat dihapus karena memiliki ${count} peminjaman terkait`)
      setOpenDelete(false)
      return
    }
    await deleteDana(
      async () => { const { error } = await supabase.from('dana_masuk').delete().eq('id', deleteTarget.id); if (error) throw error },
      { onSuccess: () => { toast.success('Dana dihapus'); setOpenDelete(false); setDeleteTarget(null); router.refresh() }, onError: (e) => toast.error(handleSupabaseError(e)) }
    )
  }

  // Summary strip totals
  const totalAlokasi = danaList.reduce((s, d) => s + Number(d.jumlah), 0)
  const totalKeluar  = danaList.reduce((s, d) => s + getKeluar(d.id), 0)
  const totalSisa    = totalAlokasi - totalKeluar

  return (
    <div className="animate-fade-in">
      <Topbar
        crumb={`${bukuNama} / Dana Masuk`}
        title="Dana Masuk"
        subtitle={`${danaList.length} dompet · ${bukuNama}`}
        action={
          <>
            <ExcelExportButton type="dana" danaList={danaList} filename="dana_masuk" />
            <BarButton variant="primary" onClick={openAdd} disabled={bukuKosong}>
              <Plus className="h-4 w-4" /> Dompet baru
            </BarButton>
          </>
        }
      />

      {bukuKosong && (
        <div className="cu-page">
          <div className="card-shell py-16 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
            Belum ada buku. Buat buku pertama Anda lewat pemilih buku di sidebar.
          </div>
        </div>
      )}

      {!bukuKosong && (
      <div className="cu-page">
        {/* Filter bar */}
        <div className="flex flex-wrap items-center gap-[10px]">
          <FilterTabs tabs={sumberTabs} active={activeSumber} onChange={setActiveSumber} />
          <span className="hidden flex-[1_1_0] md:block" />
          <SearchPill value={search} onChange={setSearch} placeholder="Cari nama dompet atau sumber" />
        </div>
        <LedgerSummary>
          {danaList.length} dompet · Rp {fmtCompact(totalAlokasi)} masuk · Rp {fmtCompact(totalKeluar)} terpakai · Rp {fmtCompact(totalSisa)} sisa
        </LedgerSummary>

        {paginatedData.length === 0 ? (
          <div className="card-shell py-16 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
            {debouncedSearch || activeSumber !== 'semua' ? 'Tidak ada dana yang cocok' : 'Belum ada data dana masuk'}
          </div>
        ) : (
          <div>
            <div className="flex flex-col gap-2">
              {paginatedData.map(dana => {
                const keluar  = getKeluar(dana.id)
                const pending = getPending(dana.id)
                const sisa    = Number(dana.jumlah) - keluar
                return (
                  <LedgerRow
                    key={dana.id}
                    date={dana.tanggal}
                    title={
                      <Link href={`/dana/${dana.id}`} className="hover:underline underline-offset-2">
                        {dana.nama_dana}
                      </Link>
                    }
                    dotColor={sumberColor(dana.sumber)}
                    meta={
                      <>
                        {dana.sumber} · sisa{' '}
                        <span className="cu-mono" style={{ color: sisa < 0 ? 'var(--danger)' : undefined }}>Rp {formatRp(sisa)}</span>
                        {dana.keterangan && <> · {dana.keterangan}</>}
                      </>
                    }
                    status={pending > 0 ? <StatusBadge status="pending" /> : null}
                    amount={`+Rp ${formatRp(Number(dana.jumlah))}`}
                    amountColor="var(--accent)"
                    actions={
                      <>
                        <RowAction label={`Edit ${dana.nama_dana}`} onClick={() => openEdit(dana)}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                        </RowAction>
                        <RowAction label={`Hapus ${dana.nama_dana}`} tone="danger" onClick={() => { setDeleteTarget(dana); setOpenDelete(true) }}>
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </RowAction>
                      </>
                    }
                  />
                )
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
              <span className="text-[12px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                Menampilkan {startIndex + 1}–{Math.min(endIndex, totalItems)} dari {totalItems} dompet
              </span>
              <CompactPagination currentPage={currentPage} totalPages={totalPages} onPageChange={goToPage} />
            </div>
          </div>
        )}
      </div>
      )}

      {/* Form Dialog */}
      <Dialog open={openForm} onOpenChange={setOpenForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editTarget ? 'Edit Dana' : 'Tambah Dana Masuk'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            {formErrors.length > 0 && (
              <div className="text-[12px] px-3 py-2 space-y-0.5" style={{ background: 'var(--status-no-bg)', color: 'var(--status-no-fg)' }}>
                {formErrors.map((err, i) => <p key={i}>· {err}</p>)}
              </div>
            )}
            <div>
              <Label className="mb-2 block">Nama Dana *</Label>
              <Input placeholder="cth: Dana DIPA Semester Ganjil 2026" value={form.nama_dana} onChange={e => setForm(f => ({ ...f, nama_dana: e.target.value }))} className="text-[14px]" />
            </div>
            <div className={editTarget ? '' : 'grid grid-cols-2 gap-3'}>
              {!editTarget && (
                <div>
                  <Label className="mb-2 block">Saldo Awal</Label>
                  <Input type="number" placeholder="0" value={form.jumlah} onChange={e => setForm(f => ({ ...f, jumlah: e.target.value }))} className="text-[14px]" />
                </div>
              )}
              <div>
                <Label className="mb-2 block">Tanggal *</Label>
                <Input type="date" value={form.tanggal} onChange={e => setForm(f => ({ ...f, tanggal: e.target.value }))} className="text-[14px]" />
              </div>
            </div>
            {editTarget && (
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                Untuk menambah saldo, buka detail wallet ini lalu gunakan tombol &quot;+ Pemasukan&quot;.
              </p>
            )}
            <div>
              <Label className="mb-2 block">Sumber Dana *</Label>
              <Select
                value={form.sumber}
                onValueChange={v => setForm(f => ({ ...f, sumber: v ?? '' }))}
                items={Object.fromEntries(sumberList.map(s => [s.nama, s.nama]))}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Pilih sumber dana" /></SelectTrigger>
                <SelectContent>
                  {sumberList.map(s => <SelectItem key={s.id} value={s.nama}>{s.nama}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="mb-2 block">Keterangan</Label>
              <Textarea placeholder="Keterangan tambahan (opsional)" rows={2} value={form.keterangan} onChange={e => setForm(f => ({ ...f, keterangan: e.target.value }))} className="text-[13px]" />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpenForm(false)}>Batal</Button>
            <Button onClick={validateAndSave} disabled={saving}>
              {saving ? <><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />Menyimpan…</> : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={openDelete} onOpenChange={setOpenDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle style={{ color: 'var(--danger)' }}>
              Hapus Dana
            </DialogTitle>
          </DialogHeader>
          <div className="py-3 text-[13px]" style={{ color: 'var(--text-2)' }}>
            Yakin ingin menghapus <strong style={{ color: 'var(--text)' }}>{deleteTarget?.nama_dana}</strong>? Tindakan ini tidak dapat dibatalkan.
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpenDelete(false)}>Batal</Button>
            <Button onClick={handleDelete} disabled={deleting} style={{ background: 'var(--danger)', color: 'var(--surface-elev)' }}>
              {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
