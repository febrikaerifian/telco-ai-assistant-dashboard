import { createContext, useContext, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'

interface AuthCtx {
  session: Session | null
  user: User | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<{ error?: string }>
  signUp: (email: string, password: string, fullName: string) => Promise<{ error?: string }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthCtx>({
  session: null, user: null, profile: null, loading: true,
  signIn: async () => ({}), signUp: async () => ({}), signOut: async () => {}, refreshProfile: async () => {},
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchProfile = async (userId: string, email?: string | null) => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
    if (!error && data) { setProfile(data as Profile); return }
    // fallback if profile trigger didn't run / not visible yet
    if (email) {
      setProfile({
        id: userId, email, full_name: email.split('@')[0], role: 'viewer', assigned_region: 'ALL', created_at: new Date().toISOString(),
      })
    }
  }

  useEffect(() => {
    let mounted = true
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return
      setSession(data.session)
      if (data.session?.user) fetchProfile(data.session.user.id, data.session.user.email).finally(() => mounted && setLoading(false))
      else setLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      if (s?.user) fetchProfile(s.user.id, s.user.email)
      else setProfile(null)
    })
    return () => { mounted = false; sub.subscription.unsubscribe() }
  }, [])

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    return error ? { error: error.message } : {}
  }

  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName, role: 'viewer', assigned_region: 'ALL' } },
    })
    if (error) return { error: error.message }
    // if email confirmation is off, session may exist; also ensure profile row exists
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id, email, full_name: fullName, role: 'viewer', assigned_region: 'ALL'
      }, { onConflict: 'id' })
    }
    return {}
  }

  const signOut = async () => { await supabase.auth.signOut(); setProfile(null) }

  const refreshProfile = async () => { if (session?.user) await fetchProfile(session.user.id, session.user.email) }

  return <Ctx.Provider value={{ session, user: session?.user ?? null, profile, loading, signIn, signUp, signOut, refreshProfile }}>{children}</Ctx.Provider>
}

export const useAuth = () => useContext(Ctx)
