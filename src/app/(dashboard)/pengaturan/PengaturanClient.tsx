'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Topbar, BarButton } from '@/components/layout/Topbar'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'

type Props = { settingsMap: Record<string, string> }

export function PengaturanClient({ settingsMap }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [, startTransition] = useTransition()
  const [namaDirektorat, setNamaDirektorat] = useState(settingsMap.nama_direktorat || '')
  const [currency, setCurrency]             = useState(settingsMap.currency || 'IDR')
  const [pihakPertamaNama, setPihakPertamaNama]         = useState(settingsMap.pihak_pertama_nama || '')
  const [pihakPertamaJabatan, setPihakPertamaJabatan]   = useState(settingsMap.pihak_pertama_jabatan || '')
  const [pihakPertamaInstansi, setPihakPertamaInstansi] = useState(settingsMap.pihak_pertama_instansi || '')
  const [saving, setSaving] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword]         = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  async function handleChangePassword() {
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error('Semua kolom password wajib diisi')
      return
    }
    if (newPassword.length < 6) {
      toast.error('Password baru minimal 6 karakter')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi password baru tidak cocok')
      return
    }
    setChangingPassword(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) {
      toast.error('Sesi tidak valid, silakan login ulang')
      setChangingPassword(false)
      return
    }
    const { error: reauthError } = await supabase.auth.signInWithPassword({ email: user.email, password: currentPassword })
    if (reauthError) {
      toast.error('Password saat ini salah')
      setChangingPassword(false)
      return
    }
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword })
    if (updateError) {
      toast.error('Gagal mengubah password: ' + updateError.message)
      setChangingPassword(false)
      return
    }
    toast.success('Password berhasil diubah')
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setChangingPassword(false)
  }

  async function handleSave() {
    setSaving(true)
    const updates = [
      { key: 'nama_direktorat', value: namaDirektorat },
      { key: 'currency',        value: currency },
      { key: 'pihak_pertama_nama',     value: pihakPertamaNama },
      { key: 'pihak_pertama_jabatan',  value: pihakPertamaJabatan },
      { key: 'pihak_pertama_instansi', value: pihakPertamaInstansi },
    ]
    for (const u of updates) {
      const { error } = await supabase
        .from('settings')
        .upsert({ key: u.key, value: u.value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      if (error) { toast.error(`Gagal menyimpan ${u.key}`); setSaving(false); return }
    }
    toast.success('Pengaturan berhasil disimpan')
    setSaving(false)
    startTransition(() => router.refresh())
  }

  function handleReset() {
    setNamaDirektorat(settingsMap.nama_direktorat || '')
    setCurrency(settingsMap.currency || 'IDR')
    setPihakPertamaNama(settingsMap.pihak_pertama_nama || '')
    setPihakPertamaJabatan(settingsMap.pihak_pertama_jabatan || '')
    setPihakPertamaInstansi(settingsMap.pihak_pertama_instansi || '')
  }

  const dirty =
    namaDirektorat !== (settingsMap.nama_direktorat || '') ||
    currency !== (settingsMap.currency || 'IDR') ||
    pihakPertamaNama !== (settingsMap.pihak_pertama_nama || '') ||
    pihakPertamaJabatan !== (settingsMap.pihak_pertama_jabatan || '') ||
    pihakPertamaInstansi !== (settingsMap.pihak_pertama_instansi || '')

  return (
    <div className="animate-fade-in">
      <Topbar
        crumb="Administrasi / Pengaturan"
        title="Pengaturan"
        subtitle="Identitas instansi, penandatangan dan keamanan akun"
        action={
          <>
            <BarButton variant="outline" onClick={handleReset} disabled={!dirty || saving}>Batalkan</BarButton>
            <BarButton variant="primary" onClick={handleSave} disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" /> Menyimpan…</> : 'Simpan perubahan'}
            </BarButton>
          </>
        }
      />

      <div className="cu-page">
        <SettingsSection title="Profil instansi" description="Dipakai di sidebar, kop laporan PDF dan kuitansi.">
          <Field label="Nama direktorat" help="Tampil di sidebar dan kop laporan" className="md:col-span-2">
            <Input placeholder="cth: Direktorat Kemahasiswaan" value={namaDirektorat} onChange={e => setNamaDirektorat(e.target.value)} />
          </Field>
          <Field label="Mata uang" help="Dipakai pada seluruh tampilan nominal">
            <Select
              value={currency}
              onValueChange={v => setCurrency(v ?? 'IDR')}
              items={{
                IDR: 'Rupiah (Rp)',
                USD: 'Dolar Amerika (USD)',
                EUR: 'Euro (EUR)',
                SGD: 'Dolar Singapura (SGD)',
                MYR: 'Ringgit Malaysia (MYR)',
              }}
            >
              <SelectTrigger className="h-11 w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="IDR">Rupiah (Rp)</SelectItem>
                <SelectItem value="USD">Dolar Amerika (USD)</SelectItem>
                <SelectItem value="EUR">Euro (EUR)</SelectItem>
                <SelectItem value="SGD">Dolar Singapura (SGD)</SelectItem>
                <SelectItem value="MYR">Ringgit Malaysia (MYR)</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </SettingsSection>

        <SettingsSection
          title="Penandatangan"
          description="Isian awal Pihak Pertama saat membuat peminjaman baru. Bisa diubah di tiap peminjaman."
        >
          <Field label="Nama">
            <Input placeholder="cth: Drs. Bambang Sutrisno, M.Ak." value={pihakPertamaNama} onChange={e => setPihakPertamaNama(e.target.value)} />
          </Field>
          <Field label="Jabatan" help="Juga dipakai sebagai jabatan pemberi di bukti pengeluaran">
            <Input placeholder="cth: Bendahara Pengeluaran" value={pihakPertamaJabatan} onChange={e => setPihakPertamaJabatan(e.target.value)} />
          </Field>
          <Field label="Instansi" className="md:col-span-2">
            <Input placeholder="cth: Direktorat Keuangan" value={pihakPertamaInstansi} onChange={e => setPihakPertamaInstansi(e.target.value)} />
          </Field>
        </SettingsSection>

        <SettingsSection title="Keamanan akun" description="Ubah password akun Anda. Minimal 6 karakter.">
          <Field label="Password saat ini" className="md:col-span-2">
            <Input type="password" autoComplete="current-password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} />
          </Field>
          <Field label="Password baru" help="Minimal 6 karakter">
            <Input type="password" autoComplete="new-password" value={newPassword} onChange={e => setNewPassword(e.target.value)} />
          </Field>
          <Field label="Konfirmasi password baru">
            <Input type="password" autoComplete="new-password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} />
          </Field>
          <div className="md:col-span-2">
            <BarButton variant="ink" onClick={handleChangePassword} disabled={changingPassword}>
              {changingPassword ? <><Loader2 className="h-4 w-4 animate-spin" /> Mengubah…</> : 'Ubah password'}
            </BarButton>
          </div>
        </SettingsSection>
      </div>
    </div>
  )
}

/** Design "Bagian pengaturan": title + description on the left, a two-column field grid on the right. */
function SettingsSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="card-shell grid gap-6 px-6 py-6 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div>
        <h2 className="text-[26px] leading-tight">{title}</h2>
        <p className="mt-2 max-w-[300px] text-[13px]" style={{ color: 'var(--text-muted)' }}>{description}</p>
      </div>
      <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">{children}</div>
    </section>
  )
}

/** Design "Isian": label 13 semibold, 44px box, 12px help text. */
function Field({ label, help, className, children }: { label: string; help?: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={`flex flex-col gap-2 ${className ?? ''}`}>
      <span className="text-[13px] font-semibold" style={{ color: 'var(--text)' }}>{label}</span>
      {children}
      {help && <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{help}</span>}
    </label>
  )
}
