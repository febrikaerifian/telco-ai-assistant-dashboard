import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Eye, EyeOff, Lock, Mail, RadioTower, User } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const DEMO_EMAIL = 'admin@telco-oss.id'
const DEMO_PASS = 'Demo1234!'

export default function Login() {
  const { user, signIn, signUp, loading } = useAuth()
  const nav = useNavigate()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => { if (!loading && user) nav('/', { replace: true }) }, [user, loading, nav])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null); setInfo(null); setBusy(true)
    try {
      if (mode === 'login') {
        const res = await signIn(email, password)
        if (res.error) setError(res.error)
        else nav('/')
      } else {
        if (!fullName.trim()) { setError('Full name is required'); return }
        const res = await signUp(email, password, fullName.trim())
        if (res.error) setError(res.error)
        else { setInfo('Account created. If email confirmation is enabled, check your inbox; otherwise sign in now.'); setMode('login') }
      }
    } finally { setBusy(false) }
  }

  const quickDemo = () => {
    setMode('login')
    setEmail(DEMO_EMAIL)
    setPassword(DEMO_PASS)
    setError(null)
    setInfo('Demo credentials populated. Select "Sign In". Run create_demo_admin.sql in Supabase SQL Editor if the account is not provisioned.')
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <div className="hidden lg:flex lg:w-[46%] relative overflow-hidden bg-[#0B0F17] p-10 xl:p-14 flex-col justify-between border-r border-slate-800/80">
        <div className="absolute inset-0 opacity-[0.07]" style={{ backgroundImage: 'linear-gradient(#38bdf8 1px, transparent 1px), linear-gradient(90deg, #38bdf8 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded bg-sky-600 flex items-center justify-center">
              <RadioTower size={20} className="text-white" />
            </div>
            <div>
              <div className="text-lg font-semibold text-white tracking-wide">VECTRA RAN</div>
              <div className="text-[11px] text-slate-400">Network Intelligence & Autonomous RCA Platform</div>
            </div>
          </div>
        </div>
        <div className="relative space-y-5">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded border border-sky-500/30 bg-sky-500/10 text-sky-400 text-[11px] font-medium tracking-wide">
            <Activity size={12} /> OPERATIONAL VISIBILITY PLATFORM
          </div>
          <h1 className="text-3xl xl:text-4xl font-semibold leading-tight text-white tracking-tight">
            Network intelligence.<br /><span className="text-sky-400">Operational control.</span>
          </h1>
          <p className="text-slate-300 max-w-md text-[13px] leading-relaxed">
            Unified RAN performance monitoring, anomaly detection, and root-cause analysis across the East Java footprint. Built for NOC and executive operations.
          </p>
          <div className="grid grid-cols-3 gap-3 pt-2 max-w-md">
            {[
              { k: '25', l: 'Managed sites' },
              { k: '90D', l: 'KPI retention' },
              { k: '<1s', l: 'Live alarm ingest' },
            ].map(s => (
              <div key={s.l} className="bg-[#111827] border border-slate-800/80 rounded p-3">
                <div className="text-xl font-semibold text-slate-100 kpi-value">{s.k}</div>
                <div className="text-[10px] text-slate-400 mt-1 uppercase tracking-wide">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-[11px] text-slate-500 flex items-center gap-4">
          <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> System operational</span>
          <span className="font-mono">v1.0.0</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-[420px]">
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="h-9 w-9 rounded bg-sky-600 flex items-center justify-center">
              <RadioTower size={18} className="text-white" />
            </div>
            <div>
              <div className="text-base font-semibold text-slate-900 dark:text-white tracking-wide">VECTRA RAN</div>
              <div className="text-[10px] text-slate-500">Network Intelligence & Autonomous RCA Platform</div>
            </div>
          </div>

          <div className="panel rounded p-6">
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{mode === 'login' ? 'Sign in' : 'Create account'}</h2>
              <p className="text-[12px] text-slate-600 dark:text-slate-400 mt-1">
                {mode === 'login' ? 'Access the VECTRA RAN operations console.' : 'Register a new account. Default role: viewer.'}
              </p>
            </div>

            <button onClick={quickDemo} type="button" className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[12px] font-medium transition-colors">
              Load demo credentials (Admin)
            </button>

            <div className="my-4 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-[10px] text-slate-400 uppercase tracking-wider">or</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            <form onSubmit={onSubmit} className="space-y-3.5">
              {mode === 'register' && (
                <label className="block">
                  <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300">Full name</span>
                  <div className="mt-1 relative">
                    <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                    <input value={fullName} onChange={e => setFullName(e.target.value)} required className="w-full pl-9 pr-3 py-2 rounded bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-[13px] focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500" placeholder="Full name" />
                  </div>
                </label>
              )}
              <label className="block">
                <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300">Email</span>
                <div className="mt-1 relative">
                  <Mail size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full pl-9 pr-3 py-2 rounded bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-[13px] focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500" placeholder="user@company.com" />
                </div>
              </label>
              <label className="block">
                <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300">Password</span>
                <div className="mt-1 relative">
                  <Lock size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                  <input type={showPass ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required minLength={6} className="w-full pl-9 pr-9 py-2 rounded bg-white dark:bg-[#0B0F17] border border-slate-300 dark:border-slate-700 text-[13px] focus:outline-none focus:ring-1 focus:ring-sky-500 focus:border-sky-500" placeholder="••••••••" />
                  <button type="button" onClick={() => setShowPass(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200">
                    {showPass ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </label>

              {error && <div className="text-[12px] text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded px-3 py-2">{error}</div>}
              {info && <div className="text-[12px] text-sky-700 dark:text-sky-300 bg-sky-500/10 border border-sky-500/20 rounded px-3 py-2">{info}</div>}

              <button type="submit" disabled={busy} className="w-full py-2 rounded bg-sky-600 hover:bg-sky-500 text-white font-medium text-[13px] disabled:opacity-60 transition-colors">
                {busy ? 'Processing...' : mode === 'login' ? 'Sign In' : 'Create Account'}
              </button>
            </form>

            <p className="mt-4 text-[12px] text-center text-slate-600 dark:text-slate-400">
              {mode === 'login' ? "No account?" : 'Already registered?'}{' '}
              <button onClick={() => { setMode(m => m === 'login' ? 'register' : 'login'); setError(null); setInfo(null) }} className="text-sky-600 dark:text-sky-400 font-medium hover:underline">
                {mode === 'login' ? 'Register' : 'Sign in'}
              </button>
            </p>
          </div>
          <p className="mt-3 text-[10px] text-slate-600 dark:text-slate-400 text-center">Demo provisioning: <code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">create_demo_admin.sql</code></p>
        </div>
      </div>
    </div>
  )
}
