'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { LayoutDashboard, Landmark, Receipt, ChartColumn, LayoutGrid, ChevronRight } from 'lucide-react'
import { useUserProfile } from '@/hooks/use-user-profile'
import { useLogout } from '@/hooks/use-logout'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import { NAV_GROUPS, MORE_PATHS, BOOK_SCOPED_PATHS, isActivePath, initials, roleLabel } from './nav-items'

/** One-line hints for the "Lainnya" menu rows. */
const MORE_DESC: Record<string, string> = {
  '/peminjaman': 'Uang muka dan kasbon pegawai',
  '/bukti-uang': 'Bukti penerimaan dan serah terima',
  '/nota': 'Nota toko dan rekanan',
  '/master-data': 'Kategori belanja dan sumber dana',
  '/pengguna': 'Akun dan peran pengguna',
  '/pengaturan': 'Identitas instansi dan penandatangan',
}

/**
 * Bottom tab bar (design "Navigasi bawah"): Ringkasan · Dana Masuk · Pengeluaran ·
 * Laporan · Lainnya. "Lainnya" opens a grouped menu with the remaining routes and logout.
 */
export function MobileTabBar() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { profile } = useUserProfile()
  const logout = useLogout()
  const [open, setOpen] = useState(false)

  const buku = searchParams.get('buku')
  const hrefFor = (href: string) => {
    const path = href.split('?')[0]
    if (!buku || !BOOK_SCOPED_PATHS.includes(path)) return href
    return `${href}${href.includes('?') ? '&' : '?'}buku=${buku}`
  }

  const tabInner = (label: string, Icon: typeof Landmark, active: boolean) => (
    <>
      <span
        className="flex h-8 w-14 items-center justify-center rounded-full transition-colors"
        style={{ background: active ? 'var(--accent-100)' : 'transparent' }}
      >
        <Icon size={20} strokeWidth={1.8} aria-hidden />
      </span>
      <span className="whitespace-nowrap">{label}</span>
    </>
  )
  const tabCls = 'flex min-h-[52px] w-full flex-col items-center justify-center gap-1 text-[11px]'
  const tabStyle = (active: boolean) => ({ color: active ? 'var(--brand)' : 'var(--text-muted)', fontWeight: active ? 700 : 500 })

  const tab = (href: string, label: string, Icon: typeof Landmark) => {
    const active = isActivePath(pathname, href)
    return (
      <Link href={hrefFor(href)} aria-current={active ? 'page' : undefined} className={tabCls} style={tabStyle(active)}>
        {tabInner(label, Icon, active)}
      </Link>
    )
  }

  const moreActive = MORE_PATHS.some(p => isActivePath(pathname, p))
  const moreGroups = NAV_GROUPS
    .map(g => ({ ...g, items: g.items.filter(i => MORE_PATHS.includes(i.href) && (!i.superAdminOnly || profile?.role === 'super_admin')) }))
    .filter(g => g.items.length > 0)

  return (
    <>
      <nav
        aria-label="Navigasi mobile"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 items-end border-t px-1 pt-2 pb-[calc(10px+env(safe-area-inset-bottom))] backdrop-blur-[14px] md:hidden"
        style={{ background: 'rgba(251,249,244,.94)', borderColor: 'var(--divider)' }}
      >
        {tab('/dashboard', 'Ringkasan', LayoutDashboard)}
        {tab('/dana', 'Dana Masuk', Landmark)}
        {tab('/pengeluaran', 'Pengeluaran', Receipt)}
        {tab('/laporan', 'Laporan', ChartColumn)}
        <button onClick={() => setOpen(true)} aria-expanded={open} className={tabCls} style={tabStyle(moreActive || open)}>
          {tabInner('Lainnya', LayoutGrid, moreActive || open)}
        </button>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent title="Lainnya">
          {profile && (
            <div className="card-shell flex items-center gap-3 px-4 py-4">
              <span
                aria-hidden
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold"
                style={{ background: 'var(--brand)', color: 'var(--surface-elev)' }}
              >
                {initials(profile.nama)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">{profile.nama}</span>
                <span className="block text-[13px]" style={{ color: 'var(--text-muted)' }}>{roleLabel(profile.role)}</span>
              </span>
              <button
                onClick={logout}
                className="min-h-10 rounded-full border px-4 text-[14px] font-semibold"
                style={{ borderColor: 'var(--divider)', color: 'var(--danger)' }}
              >
                Keluar
              </button>
            </div>
          )}
          {moreGroups.map(g => (
            <div key={g.label} className="mt-5">
              <div className="label-caps mb-2" style={{ color: 'var(--text-muted)' }}>{g.label}</div>
              <div className="card-shell px-4 py-1">
                {g.items.map(({ href, label, Icon }) => {
                  const active = isActivePath(pathname, href)
                  return (
                    <Link
                      key={href}
                      href={hrefFor(href)}
                      onClick={() => setOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className="row-rule flex min-h-[60px] items-center gap-[14px] py-3 last:border-b-0"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px]" style={{ background: 'var(--accent-100)', color: 'var(--brand)' }}>
                        <Icon size={20} strokeWidth={1.8} aria-hidden />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[16px] font-semibold" style={{ color: active ? 'var(--brand)' : 'var(--text)' }}>{label}</span>
                        <span className="block text-[13px]" style={{ color: 'var(--text-muted)' }}>{MORE_DESC[href]}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden style={{ color: 'var(--text-muted)' }} />
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </SheetContent>
      </Sheet>
    </>
  )
}
