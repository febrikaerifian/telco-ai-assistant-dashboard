import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Activity, LayoutDashboard, LogOut, Menu, Moon, RadioTower, Sun, TerminalSquare, Users, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import CopilotDrawer from './CopilotDrawer'

const navItem = (active: boolean) =>
  `flex items-center gap-2.5 px-3 py-2 rounded text-[13px] font-medium transition-colors ${active ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 border border-transparent'}`

export default function Layout() {
  const { profile, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  const nav = useNavigate()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [copilotOpen, setCopilotOpen] = useState(false)

  const onLogout = async () => { await signOut(); nav('/login') }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-4 py-4 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded bg-sky-600 flex items-center justify-center">
            <RadioTower size={18} className="text-white" />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-slate-100 leading-tight tracking-wide text-[14px]">VECTRA RAN</div>
            <div className="text-[10px] text-slate-600 dark:text-slate-500 dark:text-slate-400 leading-snug mt-0.5">Network Intelligence & Autonomous RCA Platform</div>
          </div>
        </div>
      </div>
      <div className="px-3 pt-3 pb-1">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-500 dark:text-slate-400 px-2">Operations</div>
      </div>
      <nav className="flex-1 px-3 space-y-1">
        <NavLink to="/" end onClick={() => setMobileOpen(false)} className={({ isActive }) => navItem(isActive)}>
          <LayoutDashboard size={16} /> Executive Dashboard
        </NavLink>
        {profile?.role === 'admin' && (
          <NavLink to="/users" onClick={() => setMobileOpen(false)} className={({ isActive }) => navItem(isActive)}>
            <Users size={16} /> User Management
          </NavLink>
        )}
        <button onClick={() => { setCopilotOpen(true); setMobileOpen(false) }} className={navItem(false) + ' w-full text-left'}>
          <TerminalSquare size={16} /> RCA Assistant
        </button>
      </nav>
      <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
        <div className="px-3 py-2 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60">
          <div className="text-[13px] font-medium text-slate-800 dark:text-slate-200 truncate">{profile?.full_name || profile?.email || 'User'}</div>
          <div className="text-[11px] text-slate-600 dark:text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-1">
            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20 uppercase tracking-wide text-[9px] font-semibold">{profile?.role || 'viewer'}</span>
            <span className="truncate font-mono text-[10px]">{profile?.assigned_region || 'ALL'}</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={toggle} className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded text-[12px] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/70">
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />} {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <button onClick={onLogout} className="flex items-center justify-center gap-2 px-3 py-2 rounded text-[12px] text-slate-700 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 border border-slate-200 dark:border-slate-700/70" title="Sign out">
            <LogOut size={14} />
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
      <div className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-12 bg-white/95 dark:bg-[#0B0F17]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800/80">
        <button onClick={() => setMobileOpen(true)} className="p-2 -ml-2 text-slate-700 dark:text-slate-300"><Menu size={20} /></button>
        <div className="flex items-center gap-2 font-semibold text-[13px] tracking-wide"><Activity size={16} className="text-sky-500" /> VECTRA RAN</div>
        <button onClick={() => setCopilotOpen(true)} className="p-2 -mr-2 text-sky-500"><TerminalSquare size={20} /></button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800/80">
            <button onClick={() => setMobileOpen(false)} className="absolute top-3 right-3 p-1 text-slate-500 dark:text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"><X size={18} /></button>
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="flex">
        <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800/80">
          <SidebarContent />
        </aside>
        <main className="flex-1 lg:ml-60 min-w-0">
          <div className="w-full max-w-[1600px] mx-auto px-4 lg:px-6 py-4">
            <Outlet context={{ openCopilot: () => setCopilotOpen(true) }} />
          </div>
        </main>
      </div>

      <CopilotDrawer open={copilotOpen} onClose={() => setCopilotOpen(false)} />
    </div>
  )
}
