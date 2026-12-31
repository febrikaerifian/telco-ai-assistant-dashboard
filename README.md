# Telco OSS AI Co-Pilot & Executive Dashboard

React + Vite + TypeScript + Tailwind + Supabase (Auth/Postgres/Realtime/Edge Functions) + Recharts PWA.

## Setup
1. Install deps: `npm install`
2. Configure `.env` (already set in this workspace):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Provision demo admin in Supabase SQL Editor:
   - Run `create_demo_admin.sql`
   - Demo login: `admin@telco-oss.id` / `Demo1234!`
4. Deploy Edge Function (for AI Co-Pilot):
   - `supabase functions deploy oss-copilot`
   - `supabase secrets set GEMINI_API_KEY=your_key`
5. Run: `npm run dev` / build: `npm run build`

## Features
- Auth (login/register) + Quick Demo Login
- Admin User Management (`/users`): change role & assigned_region
- Executive Dashboard: KPI cards (with previous-period delta), filters (7D/30D/90D, City, Vendor), Throughput vs PRB chart, Top 5 Worst Sites, Simulate Live Incident (Realtime)
- AI Network Co-Pilot drawer: calls `oss-copilot` Edge Function -> Gemini generates safe SELECT SQL -> executed via `exec_readonly_sql` RPC -> RCA + chart/data

## Notes
- RLS is enforced in Supabase; `regional_manager` is scoped by `assigned_region` (or ALL).
- `exec_readonly_sql` allows SELECT/WITH only and runs in read-only transaction mode.
