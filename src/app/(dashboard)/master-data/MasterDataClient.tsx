'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Kategori, SumberDana } from '@/lib/types'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Topbar, BarButton } from '@/components/layout/Topbar'
import { categoryColor, sumberColor } from '@/lib/tokens'
import { FilterTabs, SearchPill, LedgerSummary, RowAction } from '@/components/ui/LedgerRow'
import { toast } from 'sonner'
import { Loader2, Pencil, Trash2, Plus } from 'lucide-react'

type Props = { kategoriList: Kategori[]; sumberList: SumberDana[] }

function MasterList({
  title, items, tableName, onRefresh, colorFor, query, openAdd, setOpenAdd,
}: {
  title: string
  items: { id: number; nama: string }[]
  tableName: string
  onRefresh: () => void
  colorFor: (nama: string) => string
  query: string
  openAdd: boolean
  setOpenAdd: (v: boolean) => void
}) {
  const supabase = createClient()
  const shown = items.filter(i => i.nama.toLowerCase().includes(query.trim().toLowerCase()))
  const [openEdit, setOpenEdit] = useState(false)
  const [openDel, setOpenDel]   = useState(false)
  const [editTarget, setEditTarget] = useState<{ id: number; nama: string } | null>(null)
  const [delTarget, setDelTarget]   = useState<{ id: number; nama: string } | null>(null)
  const [inputVal, setInputVal] = useState('')
  const [inlineVal, setInlineVal] = useState('')
  const [saving, setSaving]     = useState(false)

  async function handleAdd() {
    const v = inlineVal.trim()
    if (!v) return
    setSaving(true)
    const { error } = await supabase.from(tableName).insert({ nama: v })
    if (error) {
      toast.error(error.message.includes('unique') ? 'Nama sudah ada' : 'Gagal menambah')
      setSaving(false)
      return
    }
    toast.success('Berhasil ditambahkan')
    setSaving(false)
    setInlineVal('')
    setOpenAdd(false)
    onRefresh()
  }

  async function handleEdit() {
    if (!editTarget || !inputVal.trim()) return
    setSaving(true)
    const { error } = await supabase.from(tableName).update({ nama: inputVal.trim() }).eq('id', editTarget.id)
    if (error) { toast.error('Gagal mengupdate'); setSaving(false); return }
    toast.success('Berhasil diperbarui')
    setSaving(false); setOpenEdit(false); onRefresh()
  }

  async function handleDelete() {
    if (!delTarget) return
    setSaving(true)
    const { error } = await supabase.from(tableName).delete().eq('id', delTarget.id)
    if (error) { toast.error('Tidak dapat menghapus — mungkin sedang digunakan'); setSaving(false); return }
    toast.success('Berhasil dihapus')
    setSaving(false); setOpenDel(false); onRefresh()
  }

  return (
    <section className="card-shell px-6 pt-4 pb-3">
      {/* Inline add */}
      {openAdd && (
        <div className="flex items-center gap-2 py-3" style={{ borderBottom: '1px solid var(--border-hairline)' }}>
          <input
            type="text"
            autoFocus
            value={inlineVal}
            onChange={e => setInlineVal(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter') handleAdd()
              if (e.key === 'Escape') setOpenAdd(false)
            }}
            placeholder={`Nama ${title.toLowerCase()} baru`}
            aria-label={`Nama ${title.toLowerCase()} baru`}
            className="h-11 flex-1 rounded-[12px] px-4 text-[15px] outline-none focus:border-[var(--brand)]"
            style={{ background: 'var(--surface-elev)', border: '1px solid var(--border-input)', color: 'var(--text)' }}
          />
          <BarButton variant="outline" onClick={() => { setOpenAdd(false); setInlineVal('') }}>Batal</BarButton>
          <BarButton variant="primary" onClick={handleAdd} disabled={saving || !inlineVal.trim()}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Simpan'}
          </BarButton>
        </div>
      )}

      <div
        className="label-caps flex items-center justify-between py-3"
        style={{ color: 'var(--text-muted)', borderBottom: '1px solid var(--border-hairline)' }}
      >
        <span>{title}</span>
        <span>Aksi</span>
      </div>

      {/* Items */}
      {shown.length === 0 ? (
        <p className="py-10 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
          {items.length ? 'Tidak ada yang cocok' : 'Belum ada data'}
        </p>
      ) : (
        <ul>
          {shown.map(item => (
            <li key={item.id} className="row-rule flex items-center justify-between gap-3 py-[14px] last:border-b-0">
              <span className="flex min-w-0 items-center gap-3">
                <span aria-hidden className="h-[10px] w-[10px] shrink-0 rounded-[3px]" style={{ background: colorFor(item.nama) }} />
                <span className="truncate text-[14px] font-semibold" style={{ color: 'var(--text)' }}>
                  {item.nama}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1">
                <RowAction label={`Edit ${item.nama}`} onClick={() => { setEditTarget(item); setInputVal(item.nama); setOpenEdit(true) }}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                </RowAction>
                <RowAction label={`Hapus ${item.nama}`} tone="danger" onClick={() => { setDelTarget(item); setOpenDel(true) }}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                </RowAction>
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="pt-3 text-[12px]" style={{ color: 'var(--text-muted)' }}>
        Menampilkan {shown.length} {title.toLowerCase()}
      </p>

      {/* Edit Dialog */}
      <Dialog open={openEdit} onOpenChange={setOpenEdit}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Edit {title}</DialogTitle>
          </DialogHeader>
          <input
            type="text"
            value={inputVal}
            onChange={e => setInputVal(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleEdit()}
            autoFocus
            aria-label={`Nama ${title.toLowerCase()}`}
            className="h-11 w-full rounded-[12px] px-4 text-[15px] outline-none focus:border-[var(--brand)]"
            style={{ background: 'var(--surface-elev)', border: '1px solid var(--border-input)', color: 'var(--text)' }}
          />
          <DialogFooter>
            <BarButton variant="outline" onClick={() => setOpenEdit(false)} className="!text-[12.5px]">
              Batal
            </BarButton>
            <BarButton variant="primary" onClick={handleEdit} disabled={saving} className="!text-[12.5px]">
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Simpan'}
            </BarButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={openDel} onOpenChange={setOpenDel}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus {title}</DialogTitle>
          </DialogHeader>
          <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
            Hapus <strong style={{ color: 'var(--text)' }}>{delTarget?.nama}</strong>? Pastikan tidak sedang digunakan.
          </p>
          <DialogFooter>
            <BarButton variant="outline" onClick={() => setOpenDel(false)} className="!text-[12.5px]">
              Batal
            </BarButton>
            <button
              onClick={handleDelete}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-full px-[18px] py-[10px] text-[14px] font-semibold"
              style={{ background: 'var(--danger)', color: 'var(--surface-elev)' }}
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Hapus'}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}

export function MasterDataClient({ kategoriList, sumberList }: Props) {
  const router = useRouter()
  const [, startTransition] = useTransition()
  function refresh() { startTransition(() => router.refresh()) }

  const [tab, setTab] = useState<'kategori' | 'sumber'>('kategori')
  const [query, setQuery] = useState('')
  const [openAdd, setOpenAdd] = useState(false)
  const isKategori = tab === 'kategori'

  return (
    <div className="animate-fade-in">
      <Topbar
        crumb="Administrasi / Master Data"
        title="Master Data"
        subtitle="Kategori belanja dan sumber dana"
        action={
          <BarButton variant="primary" onClick={() => setOpenAdd(true)}>
            <Plus className="h-4 w-4" /> {isKategori ? 'Tambah kategori' : 'Tambah sumber dana'}
          </BarButton>
        }
      />

      <div className="cu-page">
        <div className="flex flex-wrap items-center gap-[10px]">
          <FilterTabs
            tabs={[
              { id: 'kategori' as const, label: 'Kategori', count: kategoriList.length },
              { id: 'sumber' as const, label: 'Sumber dana', count: sumberList.length },
            ]}
            active={tab}
            onChange={t => { setTab(t); setOpenAdd(false); setQuery('') }}
          />
          <span className="hidden flex-[1_1_0] md:block" />
          <SearchPill value={query} onChange={setQuery} placeholder={isKategori ? 'Cari kategori' : 'Cari sumber dana'} />
        </div>
        <LedgerSummary>
          {isKategori ? `${kategoriList.length} kategori · dipakai saat mencatat pengeluaran` : `${sumberList.length} sumber dana · dipakai saat membuat dompet`}
        </LedgerSummary>
        <MasterList
          key={tab}
          title={isKategori ? 'Kategori' : 'Sumber dana'}
          items={isKategori ? kategoriList : sumberList}
          tableName={isKategori ? 'kategori' : 'sumber_dana'}
          onRefresh={refresh}
          colorFor={isKategori ? categoryColor : sumberColor}
          query={query}
          openAdd={openAdd}
          setOpenAdd={setOpenAdd}
        />
      </div>
    </div>
  )
}
