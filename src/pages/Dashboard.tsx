import { useCallback, useEffect, useMemo, useState } from 'react'
import { Activity, AlertTriangle, Calendar, MapPin, RadioTower, RefreshCw, Signal, Siren, Zap } from 'lucide-react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from 'recharts'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { AlarmRow, KpiRow, TrendPoint, WorstSite } from '../lib/types'
import KpiCard from '../components/KpiCard'

type RangeKey = '7D' | '30D' | '90D'
const RANGE_DAYS: Record<RangeKey, number> = { '7D': 7, '30D': 30, '90D': 90 }

function fmtDate(d: Date) { return d.toISOString().slice(0, 10) }
function avg(nums: number[]) { return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0 }
function pctDelta(curr: number, prev: number) { return prev === 0 ? null : ((curr - prev) / Math.abs(prev)) * 100 }

export default function Dashboard() {
  const { profile } = useAuth()
  const [range, setRange] = useState<RangeKey>('30D')
  const [city, setCity] = useState('ALL')
  const [vendor, setVendor] = useState('ALL')
  const [kpi, setKpi] = useState<KpiRow[]>([])
  const [alarms, setAlarms] = useState<AlarmRow[]>([])
  const [prevKpi, setPrevKpi] = useState<KpiRow[]>([])
  const [prevAlarms, setPrevAlarms] = useState<AlarmRow[]>([])
  const [loading, setLoading] = useState(true)
  const [simulating, setSimulating] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const { start, end, prevStart, prevEnd } = useMemo(() => {
    const days = RANGE_DAYS[range]
    const endD = new Date()
    const startD = new Date(); startD.setDate(endD.getDate() - (days - 1))
    const prevEndD = new Date(startD); prevEndD.setDate(prevEndD.getDate() - 1)
    const prevStartD = new Date(prevEndD); prevStartD.setDate(prevStartD.getDate() - (days - 1))
    return { start: fmtDate(startD), end: fmtDate(endD), prevStart: fmtDate(prevStartD), prevEnd: fmtDate(prevEndD) }
  }, [range])

  const fetchAll = useCallback(async () => {
    setLoading(true)
    setNotice(null)
    // current
    let kq = supabase.from('fact_daily_kpi').select('*, dim_sites!inner(site_name,city,vendor,tier,region)').gte('kpi_date', start).lte('kpi_date', end)
    let aq = supabase.from('fact_daily_alarms').select('*, dim_sites!inner(site_name,city,vendor,region)').gte('alarm_date', start).lte('alarm_date', end)
    let pkq = supabase.from('fact_daily_kpi').select('*, dim_sites!inner(site_name,city,vendor,tier,region)').gte('kpi_date', prevStart).lte('kpi_date', prevEnd)
    let paq = supabase.from('fact_daily_alarms').select('*, dim_sites!inner(site_name,city,vendor,region)').gte('alarm_date', prevStart).lte('alarm_date', prevEnd)
    if (city !== 'ALL') { kq = kq.eq('dim_sites.city', city); aq = aq.eq('dim_sites.city', city); pkq = pkq.eq('dim_sites.city', city); paq = paq.eq('dim_sites.city', city) }
    if (vendor !== 'ALL') { kq = kq.eq('dim_sites.vendor', vendor); aq = aq.eq('dim_sites.vendor', vendor); pkq = pkq.eq('dim_sites.vendor', vendor); paq = paq.eq('dim_sites.vendor', vendor) }

    const [kRes, aRes, pkRes, paRes] = await Promise.all([kq, aq, pkq, paq])
    const err = kRes.error || aRes.error || pkRes.error || paRes.error
    if (err) setNotice(`Load error: ${err.message}`)
    setKpi((kRes.data || []) as unknown as KpiRow[])
    setAlarms((aRes.data || []) as unknown as AlarmRow[])
    setPrevKpi((pkRes.data || []) as unknown as KpiRow[])
    setPrevAlarms((paRes.data || []) as unknown as AlarmRow[])
    setLastUpdated(new Date())
    setLoading(false)
  }, [start, end, prevStart, prevEnd, city, vendor])

  useEffect(() => { fetchAll() }, [fetchAll])

  // Realtime: refresh on new alarm inserts
  useEffect(() => {
    const channel = supabase.channel('alarms-live')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'fact_daily_alarms' }, (payload) => {
        const row = payload.new as AlarmRow
        // Only react if in range (and let filters be handled by refetch for correctness)
        if (row.alarm_date >= start && row.alarm_date <= end) {
          setNotice(`Live incident: ${row.severity} ${row.category} alarm on ${row.site_id}`)
          fetchAll()
        }
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [start, end, fetchAll])

  const metrics = useMemo(() => {
    const tput = avg(kpi.map(r => Number(r.dl_throughput_mbps)))
    const dcr = avg(kpi.map(r => Number(r.dcr_pct)))
    const avail = avg(kpi.map(r => Number(r.availability_pct)))
    const payload = kpi.reduce((s, r) => s + Number(r.payload_gb), 0)
    const crit = alarms.filter(a => a.severity === 'Critical').length
    const ptput = avg(prevKpi.map(r => Number(r.dl_throughput_mbps)))
    const pdcr = avg(prevKpi.map(r => Number(r.dcr_pct)))
    const pavail = avg(prevKpi.map(r => Number(r.availability_pct)))
    const ppayload = prevKpi.reduce((s, r) => s + Number(r.payload_gb), 0)
    const pcrit = prevAlarms.filter(a => a.severity === 'Critical').length
    return {
      tput, dcr, avail, payload, crit,
      dTput: pctDelta(tput, ptput),
      dDcr: pctDelta(dcr, pdcr),
      dAvail: pctDelta(avail, pavail),
      dPayload: pctDelta(payload, ppayload),
      dCrit: pctDelta(crit, pcrit),
    }
  }, [kpi, alarms, prevKpi, prevAlarms])

  const trend: TrendPoint[] = useMemo(() => {
    const map = new Map<string, { t: number[]; p: number[]; d: number[]; a: number[]; pl: number[] }>()
    for (const r of kpi) {
      const k = r.kpi_date
      if (!map.has(k)) map.set(k, { t: [], p: [], d: [], a: [], pl: [] })
      const m = map.get(k)!
      m.t.push(Number(r.dl_throughput_mbps)); m.p.push(Number(r.prb_util_pct)); m.d.push(Number(r.dcr_pct)); m.a.push(Number(r.availability_pct)); m.pl.push(Number(r.payload_gb))
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(([date, v]) => ({
      date: date.slice(5),
      throughput: +avg(v.t).toFixed(2),
      prb: +avg(v.p).toFixed(2),
      dcr: +avg(v.d).toFixed(3),
      availability: +avg(v.a).toFixed(3),
      payload: +v.pl.reduce((s, n) => s + n, 0).toFixed(1),
    }))
  }, [kpi])

  const worstSites: WorstSite[] = useMemo(() => {
    const map = new Map<string, { name: string; city: string; vendor: string; t: number[]; d: number[]; a: number[]; p: number[] }>()
    for (const r of kpi) {
      const id = r.site_id
      if (!map.has(id)) map.set(id, { name: r.dim_sites?.site_name || id, city: r.dim_sites?.city || '-', vendor: r.dim_sites?.vendor || '-', t: [], d: [], a: [], p: [] })
      const m = map.get(id)!
      m.t.push(Number(r.dl_throughput_mbps)); m.d.push(Number(r.dcr_pct)); m.a.push(Number(r.availability_pct)); m.p.push(Number(r.prb_util_pct))
    }
    return Array.from(map.entries()).map(([site_id, v]) => ({
      site_id, site_name: v.name, city: v.city, vendor: v.vendor,
      throughput: +avg(v.t).toFixed(2), dcr: +avg(v.d).toFixed(3), availability: +avg(v.a).toFixed(3), prb: +avg(v.p).toFixed(2),
    })).sort((a, b) => (b.dcr - a.dcr) || (a.availability - b.availability) || (a.throughput - b.throughput)).slice(0, 5)
  }, [kpi])

  const simulateIncident = async () => {
    setSimulating(true); setNotice(null)
    try {
      // pick a site matching current filter context
      let sq = supabase.from('dim_sites').select('site_id,city').limit(50)
      if (city !== 'ALL') sq = sq.eq('city', city)
      if (vendor !== 'ALL') sq = sq.eq('vendor', vendor)
      const { data: sites, error: sErr } = await sq
      if (sErr) throw sErr
      const pool = (sites && sites.length ? sites : [{ site_id: 'EJ-SUR-001', city: 'Surabaya' }]) as { site_id: string; city: string }[]
      const pick = pool[Math.floor(Math.random() * pool.length)]
      const payload = {
        alarm_date: fmtDate(new Date()),
        site_id: pick.site_id,
        severity: 'Critical' as const,
        category: (Math.random() < 0.5 ? 'Power' : 'FO_Cut') as 'Power' | 'FO_Cut',
        duration_mins: 30 + Math.floor(Math.random() * 90),
        description: `[SIMULATED] Live incident injected from dashboard for ${pick.site_id}`,
      }
      const { error } = await supabase.from('fact_daily_alarms').insert(payload)
      if (error) throw error
      setNotice(`Simulated Critical ${payload.category} alarm injected for ${pick.site_id}.`)
      // realtime will also refresh; do a manual refresh for safety
      fetchAll()
    } catch (e: any) {
      setNotice(`Simulation failed: ${e.message || e}`)
    } finally {
      setSimulating(false)
    }
  }

  const cityOptions = ['ALL', 'Surabaya', 'Malang', 'Jember', 'Bondowoso', 'Banyuwangi']
  const vendorOptions = ['ALL', 'Ericsson', 'Huawei']

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 text-[11px] font-medium uppercase tracking-wider"><span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" /> Network Operations · East Java</div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1 tracking-tight">Executive Performance Overview</h1>
          <p className="text-[12px] text-slate-600 dark:text-slate-500 dark:text-slate-400 mt-0.5">
            RAN KPI monitoring and alarm correlation{profile?.assigned_region && profile.assigned_region !== 'ALL' ? ` · Scope: ${profile.assigned_region}` : ' · Scope: National/All'}.
            {lastUpdated && <span className="ml-2 text-slate-500 dark:text-slate-400 font-mono text-[11px]">Last refresh {lastUpdated.toLocaleTimeString()}</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] p-0.5">
            {(['7D', '30D', '90D'] as RangeKey[]).map(r => (
              <button key={r} onClick={() => setRange(r)} className={`px-2.5 py-1.5 text-[12px] rounded-[3px] font-medium transition-colors ${range === r ? 'bg-sky-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>{r}</button>
            ))}
          </div>
          <div className="relative">
            <MapPin size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <select value={city} onChange={e => setCity(e.target.value)} className="pl-7 pr-2.5 py-1.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-[12px] focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-700 dark:text-slate-200">
              {cityOptions.map(c => <option key={c} value={c}>{c === 'ALL' ? 'All Cities' : c}</option>)}
            </select>
          </div>
          <div className="relative">
            <RadioTower size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <select value={vendor} onChange={e => setVendor(e.target.value)} className="pl-7 pr-2.5 py-1.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 text-[12px] focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-700 dark:text-slate-200">
              {vendorOptions.map(v => <option key={v} value={v}>{v === 'ALL' ? 'All Vendors' : v}</option>)}
            </select>
          </div>
          <button onClick={fetchAll} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[12px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> <span className="hidden sm:inline">Refresh</span>
          </button>
          <button onClick={simulateIncident} disabled={simulating} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[12px] font-medium disabled:opacity-60">
            <Siren size={13} className={simulating ? 'animate-pulse' : ''} /> {simulating ? 'Injecting...' : 'Simulate Live Incident'}
          </button>
        </div>
      </div>

      {notice && (
        <div className="px-3 py-2 rounded border border-sky-500/20 bg-sky-500/10 text-sky-800 dark:text-sky-200 text-[12px] flex items-start gap-2">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" /> <span>{notice}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        <KpiCard title="Avg Throughput" value={metrics.tput.toFixed(2)} unit="Mbps" delta={metrics.dTput} deltaLabel={`vs prev ${range}`} icon={<Zap size={18} className="text-sky-600 dark:text-sky-400" />} accent="bg-sky-500/10 border border-sky-500/20" />
        <KpiCard title="Avg DCR" value={metrics.dcr.toFixed(2)} unit="%" delta={metrics.dDcr} deltaLabel={`vs prev ${range}`} inverse icon={<Signal size={18} className="text-rose-600 dark:text-rose-400" />} accent="bg-rose-500/10 border border-rose-500/20" />
        <KpiCard title="Availability" value={metrics.avail.toFixed(2)} unit="%" delta={metrics.dAvail} deltaLabel={`vs prev ${range}`} icon={<Activity size={18} className="text-emerald-600 dark:text-emerald-400" />} accent="bg-emerald-500/10 border border-emerald-500/20" />
        <KpiCard title="Total Payload" value={(metrics.payload / 1000).toFixed(2)} unit="TB" delta={metrics.dPayload} deltaLabel={`vs prev ${range}`} icon={<Calendar size={18} className="text-slate-700 dark:text-slate-300" />} accent="bg-slate-500/10 border border-slate-500/20" />
        <KpiCard title="Critical Alarms" value={String(metrics.crit)} delta={metrics.dCrit} deltaLabel={`vs prev ${range}`} inverse icon={<AlertTriangle size={18} className="text-amber-600 dark:text-amber-400" />} accent="bg-amber-500/10 border border-amber-500/20" />
      </div>

      {/* Chart + summary */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-3">
        <div className="xl:col-span-2 panel rounded">
          <div className="panel-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">Throughput vs PRB Utilization</h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 mt-0.5">Dual-axis daily average across filtered scope</p>
            </div>
            <div className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 font-mono">{trend.length} points</div>
          </div>
          <div className="p-4 h-72 sm:h-80">
            {trend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-500 text-sm">No KPI data for selected filters.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={trend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gTput" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.25}/>
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#64748b22" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="#64748b" />
                  <YAxis yAxisId="left" tick={{ fontSize: 10 }} stroke="#64748b" label={{ value: 'Mbps', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} stroke="#64748b" domain={[0, 100]} label={{ value: 'PRB %', angle: 90, position: 'insideRight', fill: '#64748b', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: '#111827f2', border: '1px solid #334155', borderRadius: 4, fontSize: 11, color: '#e2e8f0' }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area yAxisId="left" type="monotone" dataKey="throughput" name="DL Throughput (Mbps)" stroke="#0ea5e9" fill="url(#gTput)" strokeWidth={2} />
                  <Line yAxisId="right" type="monotone" dataKey="prb" name="PRB Util (%)" stroke="#f59e0b" strokeWidth={1.8} dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="panel rounded">
          <div className="panel-header">
            <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">Network Health Snapshot</h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 mt-0.5">Key indicators for selected scope</p>
          </div>
          <div className="p-4 space-y-4">
            {[
              { label: 'Avg Availability', value: metrics.avail, suffix: '%', good: metrics.avail >= 99, warn: metrics.avail >= 97 },
              { label: 'Avg DCR', value: metrics.dcr, suffix: '%', good: metrics.dcr <= 1.0, warn: metrics.dcr <= 2.0, inverse: true },
              { label: 'Avg PRB Util', value: avg(kpi.map(r => Number(r.prb_util_pct))), suffix: '%', good: avg(kpi.map(r => Number(r.prb_util_pct))) <= 75, warn: avg(kpi.map(r => Number(r.prb_util_pct))) <= 85, inverse: true },
            ].map(m => {
              const status = m.good ? 'good' : m.warn ? 'warn' : 'crit'
              const color = status === 'good' ? 'bg-emerald-500' : status === 'warn' ? 'bg-amber-500' : 'bg-rose-500'
              const badge = status === 'good' ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10' : status === 'warn' ? 'text-amber-700 dark:text-amber-300 bg-amber-500/10' : 'text-rose-700 dark:text-rose-300 bg-rose-500/10'
              const pct = m.inverse ? Math.max(0, Math.min(100, m.value)) : Math.max(0, Math.min(100, m.value))
              return (
                <div key={m.label}>
                  <div className="flex items-center justify-between text-[12px] mb-1.5">
                    <span className="text-slate-700 dark:text-slate-300">{m.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-medium ${badge}`}>{m.value.toFixed(2)}{m.suffix}</span>
                  </div>
                  <div className="h-1.5 rounded-sm bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className={`h-full ${color}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider mb-2.5">Alarm breakdown</div>
            <div className="flex flex-wrap gap-2">
              {(['Critical', 'Major', 'Minor'] as const).map(sev => {
                const count = alarms.filter(a => a.severity === sev).length
                const cls = sev === 'Critical' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/20' : sev === 'Major' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20'
                return <span key={sev} className={`px-2 py-1 rounded border text-[11px] font-medium font-mono ${cls}`}>{sev}: {count}</span>
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Worst sites table */}
      <div className="panel rounded overflow-hidden">
        <div className="panel-header flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">Top 5 Worst Sites</h2>
            <p className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 mt-0.5">Ranked by DCR, then availability and throughput (selected period)</p>
          </div>
          <span className="text-[10px] px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">AUTO-RANK</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] min-w-[760px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-3 py-2 font-semibold">Site</th>
                <th className="text-left px-3 py-2 font-semibold">City</th>
                <th className="text-left px-3 py-2 font-semibold">Vendor</th>
                <th className="text-right px-3 py-2 font-semibold">Avg Tput (Mbps)</th>
                <th className="text-right px-3 py-2 font-semibold">Avg DCR (%)</th>
                <th className="text-right px-3 py-2 font-semibold">Avail (%)</th>
                <th className="text-right px-3 py-2 font-semibold">PRB (%)</th>
                <th className="text-left px-3 py-2 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="font-mono text-[11px]">
              {loading ? (
                <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-600 dark:text-slate-500 dark:text-slate-400 font-sans text-[12px]">Loading KPI data...</td></tr>
              ) : worstSites.length === 0 ? (
                <tr><td colSpan={8} className="px-3 py-8 text-center text-slate-600 dark:text-slate-500 dark:text-slate-400 font-sans text-[12px]">No data.</td></tr>
              ) : worstSites.map((s, i) => {
                const status = s.availability < 96 || s.dcr > 2.5 ? 'Critical' : s.dcr > 1.2 || s.prb > 85 ? 'Warning' : 'Good'
                const badge = status === 'Critical' ? 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/20' : status === 'Warning' ? 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/20' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/20'
                return (
                  <tr key={s.site_id} className="border-t border-slate-200 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded flex items-center justify-center text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">{i + 1}</span>
                        <div>
                          <div className="font-medium text-slate-900 dark:text-slate-100 font-sans text-[12px]">{s.site_name}</div>
                          <div className="text-[10px] text-slate-600 dark:text-slate-500 dark:text-slate-400">{s.site_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 font-sans">{s.city}</td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 font-sans">{s.vendor}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700 dark:text-slate-200">{s.throughput.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right tabular-nums font-medium text-rose-600 dark:text-rose-400">{s.dcr.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700 dark:text-slate-200">{s.availability.toFixed(2)}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-slate-700 dark:text-slate-200">{s.prb.toFixed(1)}</td>
                    <td className="px-3 py-2"><span className={`inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold border font-sans ${badge}`}>{status.toUpperCase()}</span></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
