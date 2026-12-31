import { useEffect, useRef, useState } from 'react'
import { Send, TerminalSquare, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

interface Msg {
  role: 'user' | 'assistant'
  content: string
  sql?: string
  data?: Record<string, unknown>[]
  chart?: { xKey: string; yKey: string; label?: string }
}

const PRESETS = [
  'Why did throughput drop in Surabaya last 14 days?',
  'Show top 5 sites with highest DCR this week and likely cause',
  'Summarize availability issues in Bondowoso/Jember correlated with alarms',
]

export default function CopilotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'assistant', content: 'RCA Assistant ready. Ask about KPI degradation, alarm correlation, or site-level root cause. Queries are executed as read-only SQL via RPC.' }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, open])

  const send = async (text: string) => {
    const q = text.trim()
    if (!q || loading) return
    setMessages(m => [...m, { role: 'user', content: q }])
    setInput('')
    setLoading(true)
    try {
      const { data, error } = await supabase.functions.invoke('oss-copilot', { body: { question: q } })
      if (error) throw error
      const payload = data as any
      setMessages(m => [...m, {
        role: 'assistant',
        content: payload?.answer || 'No answer returned.',
        sql: payload?.sql,
        data: Array.isArray(payload?.data) ? payload.data : undefined,
        chart: payload?.chart,
      }])
    } catch (e: any) {
      const msg = e?.message || 'Failed to call oss-copilot.'
      setMessages(m => [...m, { role: 'assistant', content: `Error: ${msg}. Verify \`oss-copilot\` Edge Function deployment and GEMINI_API_KEY secret.` }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`fixed inset-0 z-50 ${open ? '' : 'pointer-events-none'}`}>
      <div className={`absolute inset-0 bg-black/50 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`} onClick={onClose} />
      <aside className={`absolute inset-y-0 right-0 w-full sm:w-[520px] max-w-[100vw] bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-slate-800/80 shadow-2xl transform transition-transform duration-200 flex flex-col ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded bg-sky-600 flex items-center justify-center text-white"><TerminalSquare size={16} /></div>
            <div>
              <div className="font-semibold text-slate-900 dark:text-slate-100 text-[13px]">RCA Assistant</div>
              <div className="text-[10px] text-slate-600 dark:text-slate-500 dark:text-slate-400 font-mono">Query Engine / read-only SQL</div>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded hover:bg-slate-100 dark:hover:bg-slate-800"><X size={16} /></button>
        </div>

        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800/80 flex flex-wrap gap-1.5">
          {PRESETS.map(p => (
            <button key={p} onClick={() => send(p)} disabled={loading} className="text-[10px] px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-left disabled:opacity-50 leading-snug">
              {p}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[94%] rounded px-3 py-2.5 text-[12px] ${m.role === 'user' ? 'bg-sky-600 text-white' : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700/70'}`}>
                <div className="whitespace-pre-wrap leading-relaxed">{m.content}</div>
                {m.sql && (
                  <details className="mt-2.5">
                    <summary className="cursor-pointer text-[10px] text-slate-600 dark:text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 font-mono">SQL</summary>
                    <pre className="mt-1.5 text-[10px] overflow-x-auto p-2 rounded bg-[#0B0F17] text-slate-200 border border-slate-800 font-mono">{m.sql}</pre>
                  </details>
                )}
                {m.data && m.data.length > 0 && m.chart && (
                  <div className="mt-2.5 h-44 bg-white dark:bg-[#0B0F17] rounded p-2 border border-slate-200 dark:border-slate-700">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={m.data.slice(0, 10)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#33415533" />
                        <XAxis dataKey={m.chart.xKey} tick={{ fontSize: 9 }} stroke="#64748b" />
                        <YAxis tick={{ fontSize: 9 }} stroke="#64748b" />
                        <Tooltip contentStyle={{ background: '#111827', border: '1px solid #334155', borderRadius: 4, fontSize: 11 }} />
                        <Bar dataKey={m.chart.yKey} fill="#0ea5e9" radius={[2,2,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {m.data && m.data.length > 0 && !m.chart && (
                  <div className="mt-2.5 overflow-x-auto">
                    <table className="w-full text-[10px] font-mono">
                      <thead><tr className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-700">{Object.keys(m.data[0]).slice(0,5).map(k => <th key={k} className="pr-3 py-1 font-medium">{k}</th>)}</tr></thead>
                      <tbody>{m.data.slice(0,6).map((row, ri) => <tr key={ri} className="border-b border-slate-100 dark:border-slate-800">{Object.keys(m.data![0]).slice(0,5).map(k => <td key={k} className="pr-3 py-1 whitespace-nowrap">{String(row[k] ?? '')}</td>)}</tr>)}</tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded px-3 py-2.5 text-[12px] text-slate-600 dark:text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-sky-500 animate-pulse" /> Executing analysis...
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800/80">
          <form onSubmit={(e) => { e.preventDefault(); send(input) }} className="flex gap-2">
            <input value={input} onChange={e => setInput(e.target.value)} placeholder="Query KPI, alarms, or RCA..." className="flex-1 px-3 py-2 rounded bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-700 text-[12px] focus:outline-none focus:ring-1 focus:ring-sky-500 text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:text-slate-400" />
            <button type="submit" disabled={loading || !input.trim()} className="px-3 py-2 rounded bg-sky-600 hover:bg-sky-500 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors">
              <Send size={14} />
            </button>
          </form>
          <p className="text-[10px] text-slate-600 dark:text-slate-500 dark:text-slate-400 mt-2 font-mono">exec_readonly_sql · SELECT/WITH only · verify before action</p>
        </div>
      </aside>
    </div>
  )
}
