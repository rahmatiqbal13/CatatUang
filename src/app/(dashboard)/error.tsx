'use client'

import { useEffect } from 'react'
import { Topbar, BarButton } from '@/components/layout/Topbar'

/** Shown when a page's data fails to load — never render totals from a failed query as zero. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error) }, [error])
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined

  return (
    <div className="animate-fade-in">
      <Topbar title="Gagal memuat data" />
      <div className="cu-page">
        <div className="card-shell flex flex-col items-center gap-4 px-6 py-14 text-center">
          <p className="m-0 max-w-md text-[14px]" style={{ color: 'var(--text-2)' }}>
            Data tidak dapat dimuat dari server, jadi angka tidak ditampilkan agar tidak keliru.
            Periksa koneksi lalu coba lagi.
          </p>
          {digest && <p className="cu-mono m-0 text-[11px]" style={{ color: 'var(--text-dim)' }}>Kode: {digest}</p>}
          <BarButton variant="primary" onClick={() => retry()}>Coba lagi</BarButton>
        </div>
      </div>
    </div>
  )
}
