'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { formatTanggal } from '@/lib/formatters'
import type { Profile, UserRole } from '@/lib/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { toast } from 'sonner'
import { Plus, Trash2, Loader2 } from 'lucide-react'
import { Topbar, BarButton } from '@/components/layout/Topbar'
import { TableWrap, Th, Td } from '@/components/ui/TableWrap'
import { SolidBadge, StatusBadge } from '@/components/ui/StatusBadge'
import { FilterTabs, SearchPill, LedgerSummary, RowAction } from '@/components/ui/LedgerRow'
import { palette } from '@/lib/tokens'

type Props = { profiles: Profile[]; currentUserId: string }

const roleLabels: Record<UserRole, string> = { super_admin: 'Super Admin', admin: 'Admin' }

type FormData = { nama: string; email: string; password: string; role: UserRole }
const emptyForm: FormData = { nama: '', email: '', password: '', role: 'admin' }

export function PenggunaClient({ profiles, currentUserId }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [, startTransition] = useTransition()

  const [openAdd, setOpenAdd] = useState(false)
  const [openDel, setOpenDel] = useState(false)
  const [delTarget, setDelTarget] = useState<Profile | null>(null)
  const [form, setForm] = useState<FormData>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState<string | null>(null)
  const [tab, setTab] = useState<'semua' | 'aktif' | 'nonaktif'>('semua')
  const [search, setSearch] = useState('')

  function refresh() { startTransition(() => router.refresh()) }

  async function handleAdd() {
    if (!form.nama.trim() || !form.email.trim() || !form.password) {
      toast.error('Semua kolom wajib diisi')
      return
    }
    if (form.password.length < 6) {
      toast.error('Password minimal 6 karakter')
      return
    }
    setSaving(true)
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const result = await res.json()
    if (!res.ok) {
      toast.error(result.error || 'Gagal menambah pengguna')
      setSaving(false)
      return
    }
    toast.success('Pengguna berhasil ditambahkan')
    setSaving(false)
    setOpenAdd(false)
    setForm(emptyForm)
    refresh()
  }

  async function handleRoleChange(profile: Profile, role: UserRole) {
    setUpdatingId(profile.id)
    const { error } = await supabase.from('profiles').update({ role }).eq('id', profile.id)
    if (error) toast.error('Gagal mengubah role: ' + error.message)
    else { toast.success('Role diperbarui'); refresh() }
    setUpdatingId(null)
  }

  async function handleToggleActive(profile: Profile) {
    setUpdatingId(profile.id)
    const res = await fetch('/api/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: profile.id, is_active: !profile.is_active }),
    })
    const result = await res.json()
    if (!res.ok) toast.error('Gagal mengubah status: ' + (result.error || res.statusText))
    else { toast.success(profile.is_active ? 'Pengguna dinonaktifkan' : 'Pengguna diaktifkan'); refresh() }
    setUpdatingId(null)
  }

  async function handleDelete() {
    if (!delTarget) return
    setSaving(true)
    const res = await fetch(`/api/users?id=${delTarget.id}`, { method: 'DELETE' })
    const result = await res.json()
    if (!res.ok) {
      toast.error(result.error || 'Gagal menghapus pengguna')
      setSaving(false)
      return
    }
    toast.success('Pengguna dihapus')
    setSaving(false)
    setOpenDel(false)
    setDelTarget(null)
    refresh()
  }

  const activeCount = profiles.filter(p => p.is_active).length
  const superCount = profiles.filter(p => p.role === 'super_admin').length
  const q = search.trim().toLowerCase()
  const shown = profiles.filter(p =>
    (tab === 'semua' || (tab === 'aktif') === p.is_active) &&
    (!q || p.nama.toLowerCase().includes(q) || (p.email ?? '').toLowerCase().includes(q))
  )

  return (
    <div className="animate-fade-in">
      <Topbar
        crumb="Administrasi / Pengguna"
        title="Pengguna"
        subtitle="Siapa yang bisa membuka dan mengubah buku kas"
        action={
          <BarButton variant="primary" onClick={() => { setForm(emptyForm); setOpenAdd(true) }}>
            <Plus className="h-4 w-4" /> Tambah pengguna
          </BarButton>
        }
      />

      <div className="cu-page">
        <div className="flex flex-wrap items-center gap-[10px]">
          <FilterTabs
            tabs={[
              { id: 'semua' as const, label: 'Semua', count: profiles.length },
              { id: 'aktif' as const, label: 'Aktif', count: activeCount },
              { id: 'nonaktif' as const, label: 'Nonaktif', count: profiles.length - activeCount },
            ]}
            active={tab}
            onChange={setTab}
          />
          <span className="hidden flex-[1_1_0] md:block" />
          <SearchPill value={search} onChange={setSearch} placeholder="Cari nama atau email" />
        </div>
        <LedgerSummary>
          {profiles.length} pengguna · {superCount} super admin · {profiles.length - activeCount} nonaktif
        </LedgerSummary>

        <div className="card-shell px-6 pt-2 pb-3">
          {shown.length === 0 ? (
            <div className="py-16 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
              {profiles.length ? 'Tidak ada pengguna yang cocok' : 'Belum ada pengguna'}
            </div>
          ) : (
            <TableWrap minWidth={640}>
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <Th>Pengguna</Th>
                    <Th width={170}>Peran</Th>
                    <Th width={130}>Dibuat</Th>
                    <Th width={120}>Status</Th>
                    <Th width={48}></Th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(profile => {
                    const self = profile.id === currentUserId
                    const initials = profile.nama.split(/\s+/).filter(w => /^[A-Za-z]/.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase()
                    return (
                      <tr key={profile.id}>
                        <Td>
                          <div className="flex items-center gap-3">
                            <span
                              aria-hidden
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold"
                              style={{ background: profile.role === 'super_admin' ? 'var(--danger-soft)' : 'var(--accent-100)', color: profile.role === 'super_admin' ? 'var(--danger)' : 'var(--brand)' }}
                            >
                              {initials || '?'}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 text-[14px] font-semibold whitespace-nowrap" style={{ color: 'var(--text)' }}>
                                {profile.nama}
                                {self && <SolidBadge color={palette.ink}>Anda</SolidBadge>}
                              </div>
                              <div className="truncate text-[12px]" style={{ color: 'var(--text-muted)' }}>{profile.email || '—'}</div>
                            </div>
                          </div>
                        </Td>
                        <Td>
                          <Select
                            value={profile.role}
                            onValueChange={v => v && handleRoleChange(profile, v as UserRole)}
                            items={roleLabels}
                          >
                            <SelectTrigger
                              className="h-9 w-40 rounded-full text-[14px]"
                              disabled={updatingId === profile.id}
                              aria-label={`Peran ${profile.nama}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="super_admin">Super Admin</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </Td>
                        <Td>
                          <span className="text-[13px] whitespace-nowrap" style={{ color: 'var(--text-2)' }}>
                            {formatTanggal(profile.created_at)}
                          </span>
                        </Td>
                        <Td>
                          <button
                            onClick={() => handleToggleActive(profile)}
                            disabled={updatingId === profile.id || self}
                            className="disabled:cursor-not-allowed"
                            title={self ? 'Tidak bisa nonaktifkan akun sendiri' : profile.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            aria-label={`${profile.is_active ? 'Nonaktifkan' : 'Aktifkan'} ${profile.nama}`}
                          >
                            <StatusBadge status={profile.is_active ? 'aktif' : 'nonaktif'} />
                          </button>
                        </Td>
                        <Td>
                          {!self && (
                            <RowAction label={`Hapus ${profile.nama}`} tone="danger" onClick={() => { setDelTarget(profile); setOpenDel(true) }}>
                              <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            </RowAction>
                          )}
                        </Td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </TableWrap>
          )}
          <p className="pt-3 text-[12px]" style={{ color: 'var(--text-muted)' }}>Menampilkan {shown.length} pengguna</p>
        </div>
      </div>

      {/* Add Dialog */}
      <Dialog open={openAdd} onOpenChange={setOpenAdd}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tambah Pengguna</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label className="mb-2 block">Nama *</Label>
              <Input value={form.nama} onChange={e => setForm(f => ({ ...f, nama: e.target.value }))} className="text-[14px]" />
            </div>
            <div>
              <Label className="mb-2 block">Email *</Label>
              <Input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} className="text-[14px]" />
            </div>
            <div>
              <Label className="mb-2 block">Password Awal *</Label>
              <Input type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} className="text-[14px]" />
              <p className="text-[11px] mt-1.5" style={{ color: 'var(--text-muted)' }}>
                Minimal 6 karakter. Pengguna bisa menggantinya sendiri lewat Pengaturan.
              </p>
            </div>
            <div>
              <Label className="mb-2 block">Role *</Label>
              <Select value={form.role} onValueChange={v => v && setForm(f => ({ ...f, role: v as UserRole }))} items={roleLabels}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="super_admin">Super Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpenAdd(false)}>Batal</Button>
            <Button onClick={handleAdd} disabled={saving}>
              {saving ? <><Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />Menyimpan…</> : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={openDel} onOpenChange={setOpenDel}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle style={{ color: 'var(--danger)' }}>
              Hapus Pengguna
            </DialogTitle>
          </DialogHeader>
          <div className="py-3 text-[13px]" style={{ color: 'var(--text-2)' }}>
            Yakin ingin menghapus <strong style={{ color: 'var(--text)' }}>{delTarget?.nama}</strong>? Akun login orang ini akan ikut dihapus. Tindakan ini tidak dapat dibatalkan.
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setOpenDel(false)}>Batal</Button>
            <Button onClick={handleDelete} disabled={saving} style={{ background: 'var(--danger)', color: 'var(--surface-elev)' }}>
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Hapus'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
