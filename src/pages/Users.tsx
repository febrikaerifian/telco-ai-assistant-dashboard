import { useEffect, useMemo, useState } from 'react'
import { RefreshCw, Search, Shield, UserCog } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import type { Profile, Role } from '../lib/types'

const ROLES: Role[] = ['admin', 'regional_manager', 'viewer']
const REGIONS = ['ALL', 'East Java', 'Surabaya', 'Malang', 'Jember', 'Bondowoso', 'Banyuwangi']

export default function Users() {
  const { profile: me } = useAuth()
  const [rows, setRows] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('profiles').select('*').order('created_at', { ascending: false })
    if (error) setMsg({ type: 'err', text: error.message })
    else setRows((data || []) as Profile[])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const filtered = useMemo(() => {
    const s = q.toLowerCase().trim()
    if (!s) return rows
    return rows.filter(r => (r.full_name || '').toLowerCase().includes(s) || (r.email || '').toLowerCase().includes(s) || r.role.includes(s) || r.assigned_region.toLowerCase().includes(s))
  }, [rows, q])

  const updateRow = (id: string, patch: Partial<Profile>) => {
    setRows(rs => rs.map(r => r.id === id ? { ...r, ...patch } : r))
  }

  const save = async (row: Profile) => {
    setSavingId(row.id); setMsg(null)
    const { error } = await supabase.from('profiles').update({ role: row.role, assigned_region: row.assigned_region }).eq('id', row.id)
    if (error) setMsg({ type: 'err', text: `Save failed: ${error.message}` })
    else setMsg({ type: 'ok', text: `Updated ${row.email || row.id}.` })
    setSavingId(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 text-[11px] font-medium uppercase tracking-wider"><Shield size={13} /> Administration</div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-100 mt-1 tracking-tight">User Management</h1>
          <p className="text-[12px] text-slate-600 dark:text-slate-500 dark:text-slate-400 mt-0.5">Manage roles and regional access scope for VECTRA RAN users.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] text-[12px] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 self-start">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {msg && <div className={`text-[12px] px-3 py-2 rounded border ${msg.type === 'ok' ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border-emerald-500/20' : 'text-rose-700 dark:text-rose-300 bg-rose-500/10 border-rose-500/20'}`}>{msg.text}</div>}

      <div className="panel rounded overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search users..." className="w-full pl-8 pr-3 py-1.5 rounded bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-[12px] focus:outline-none focus:ring-1 focus:ring-sky-500" />
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 font-mono">{filtered.length} record(s)</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12px] min-w-[760px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 text-[10px] uppercase tracking-wider">
              <tr>
                <th className="text-left px-3 py-2 font-semibold">User</th>
                <th className="text-left px-3 py-2 font-semibold">Role</th>
                <th className="text-left px-3 py-2 font-semibold">Assigned Region</th>
                <th className="text-left px-3 py-2 font-semibold">Created</th>
                <th className="text-right px-3 py-2 font-semibold">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-600 dark:text-slate-500 dark:text-slate-400">Loading users...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={5} className="px-3 py-8 text-center text-slate-600 dark:text-slate-500 dark:text-slate-400">No users found.</td></tr>
              ) : filtered.map(r => {
                const isSelf = r.id === me?.id
                return (
                  <tr key={r.id} className="border-t border-slate-200 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/30">
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-300 font-semibold text-[10px] font-mono">
                          {(r.full_name || r.email || '?').slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate text-[12px]">{r.full_name || '—'} {isSelf && <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-500 font-mono">SELF</span>}</div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 truncate font-mono">{r.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <select value={r.role} onChange={e => updateRow(r.id, { role: e.target.value as Role })} className="px-2 py-1.5 rounded bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-[12px] focus:outline-none focus:ring-1 focus:ring-sky-500">
                        {ROLES.map(role => <option key={role} value={role}>{role}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2">
                      <select value={r.assigned_region} onChange={e => updateRow(r.id, { assigned_region: e.target.value })} className="px-2 py-1.5 rounded bg-white dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-[12px] focus:outline-none focus:ring-1 focus:ring-sky-500">
                        {REGIONS.map(reg => <option key={reg} value={reg}>{reg}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-2 text-slate-500 text-[11px] whitespace-nowrap font-mono">{new Date(r.created_at).toLocaleString()}</td>
                    <td className="px-3 py-2 text-right">
                      <button onClick={() => save(r)} disabled={savingId === r.id} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-medium disabled:opacity-50">
                        <UserCog size={13} /> {savingId === r.id ? 'Saving...' : 'Save'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800/80 text-[10px] text-slate-500">
          RLS enforces regional scope for <span className="font-mono">regional_manager</span>. Changes apply on next data fetch.
        </div>
      </div>
    </div>
  )
}
