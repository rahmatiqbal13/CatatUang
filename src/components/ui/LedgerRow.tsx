import type { ReactNode } from 'react'
import { Search } from 'lucide-react'

/**
 * The PennyLog ledger kit (design: "Baris pengeluaran", variant B "Kartu"):
 * one card per transaction, a date block, title + meta, then a fixed-width
 * status / amount / actions strip so amounts line up row to row.
 */
export function LedgerRow({
  date, title, meta, dotColor, status, amount, amountColor, actions,
}: {
  date: string
  title: ReactNode
  meta?: ReactNode
  dotColor?: string
  status?: ReactNode
  amount: ReactNode
  amountColor?: string
  actions?: ReactNode
}) {
  const d = new Date(date)
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border py-4 pr-5 pl-4"
      style={{ background: 'var(--surface-elev)', borderColor: 'var(--border-hairline)' }}
    >
      <div className="flex min-w-0 flex-[1_1_320px] items-center gap-4">
        <div className="flex w-[52px] shrink-0 flex-col items-center gap-1 rounded-xl py-2" style={{ background: 'var(--surface-3)' }}>
          <div className="serif text-[24px] leading-none">{d.getDate()}</div>
          <div className="cu-mono text-[11px] tracking-[.1em] uppercase" style={{ color: 'var(--text-muted)' }}>
            {d.toLocaleDateString('id-ID', { month: 'short' }).replace('.', '')}
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold" style={{ textWrap: 'pretty' }}>{title}</div>
          {meta && (
            <div className="mt-1 flex flex-wrap items-center gap-[6px] text-[13px]" style={{ color: 'var(--text-muted)' }}>
              {dotColor && <span className="h-2 w-2 shrink-0 rounded-[2px]" style={{ background: dotColor }} />}
              {meta}
            </div>
          )}
        </div>
      </div>
      <div className="flex flex-[1_1_auto] flex-wrap items-center gap-x-4 gap-y-2 md:max-w-[488px] md:flex-nowrap">
        <div className="md:w-[104px] md:text-center">{status}</div>
        <span
          className="cu-mono ml-auto text-right text-[18px] font-semibold whitespace-nowrap md:w-[160px]"
          style={{ color: amountColor ?? 'var(--text)' }}
        >
          {amount}
        </span>
        <div className="flex items-center gap-2 md:w-[192px] md:justify-end">{actions}</div>
      </div>
    </div>
  )
}

/** Round 32px icon action used in ledger rows. tone="danger" tints the hover. */
export function RowAction({
  label, onClick, disabled, tone, children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  tone?: 'danger'
  children: ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors disabled:opacity-50 ${tone === 'danger' ? 'hover:bg-[var(--danger-soft)]' : 'hover:bg-[var(--surface-2)]'}`}
      style={{ color: 'var(--text-muted)' }}
    >
      {children}
    </button>
  )
}

/** Pill filter tabs with a mono count, as in the design's "Tab filter". */
export function FilterTabs<T extends string>({
  tabs, active, onChange,
}: {
  tabs: { id: T; label: string; count: number }[]
  active: T
  onChange: (id: T) => void
}) {
  // Mobile: one horizontally scrolling strip below the search (order-2); desktop: inline pills.
  return (
    <div className="order-2 -mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 pb-1 md:order-none md:mx-0 md:w-auto md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
      {tabs.map(t => {
        const on = active === t.id
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            aria-pressed={on}
            className="inline-flex min-h-[38px] items-center gap-[7px] rounded-full px-[14px] py-2 text-[13px] font-semibold whitespace-nowrap transition-colors"
            style={{
              background: on ? 'var(--accent-100)' : 'transparent',
              color: on ? 'var(--brand)' : 'var(--text)',
              border: on ? '1px solid #9DBBA8' : '1px solid var(--border-dashed)',
            }}
          >
            {t.label}
            <span className="cu-mono text-[11px]" style={{ color: on ? 'var(--brand)' : 'var(--text-muted)' }}>{t.count}</span>
          </button>
        )
      })}
    </div>
  )
}

/** Rounded search field used in list filter bars. */
export function SearchPill({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <div
      className="order-1 flex h-[42px] w-full flex-[1_1_220px] items-center gap-2 rounded-full px-[14px] focus-within:border-[var(--brand)] md:order-none md:w-auto md:max-w-[320px]"
      style={{ border: '1px solid var(--border-input)', background: 'var(--surface)' }}
    >
      <Search className="h-4 w-4 shrink-0" style={{ color: 'var(--text-muted)' }} aria-hidden />
      <input
        className="flex-1 bg-transparent text-[14px] outline-none"
        style={{ color: 'var(--text)' }}
        placeholder={placeholder}
        aria-label={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
      />
    </div>
  )
}

/** Mono caps summary line under the filter bar. */
export function LedgerSummary({ children }: { children: ReactNode }) {
  return (
    <div className="label-caps -mt-2 text-[11px] tracking-[.12em]" style={{ color: 'var(--text-muted)' }}>
      {children}
    </div>
  )
}
