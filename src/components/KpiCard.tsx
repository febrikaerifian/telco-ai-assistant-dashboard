import { Minus, TrendingDown, TrendingUp } from 'lucide-react'

interface Props {
  title: string
  value: string
  unit?: string
  delta?: number | null
  deltaLabel?: string
  inverse?: boolean
  icon: React.ReactNode
  accent: string
}

export default function KpiCard({ title, value, unit, delta, deltaLabel, inverse, icon, accent }: Props) {
  const good = delta == null ? null : inverse ? delta <= 0 : delta >= 0
  const DeltaIcon = delta == null || Math.abs(delta) < 0.05 ? Minus : delta > 0 ? TrendingUp : TrendingDown
  const deltaColor = good == null ? 'text-slate-400' : good ? 'text-emerald-500' : 'text-rose-500'
  return (
    <div className="panel rounded p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-500 dark:text-slate-400 uppercase tracking-wider">{title}</p>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100 kpi-value">{value}</span>
            {unit && <span className="text-[11px] text-slate-500 font-medium">{unit}</span>}
          </div>
          <div className={`mt-1.5 flex items-center gap-1 text-[11px] ${deltaColor}`}>
            <DeltaIcon size={12} />
            <span className="font-mono font-medium">{delta == null ? '—' : `${delta > 0 ? '+' : ''}${delta.toFixed(2)}%`}</span>
            <span className="text-slate-500 dark:text-slate-500 dark:text-slate-400 ml-0.5">{deltaLabel || 'vs prev period'}</span>
          </div>
        </div>
        <div className={`h-9 w-9 rounded flex items-center justify-center shrink-0 ${accent}`}>
          {icon}
        </div>
      </div>
    </div>
  )
}
