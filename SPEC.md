# Project: Telco OSS AI Co-Pilot & Executive Dashboard (Web + PWA)

## 1. Tech Stack & Constraints (Token-Efficient)
- Frontend: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts.
- PWA: `vite-plugin-pwa` (manifest + service worker, mobile-first responsive).
- Backend & Auth: Supabase (`@supabase/supabase-js`), PostgreSQL, Edge Functions.
- Design System: Modern Telco NOC/Executive style (Clean Slate/Dark mode default with Light toggle, glassmorphism cards, status badges: Emerald=Good, Amber=Warning, Rose=Critical).

## 2. Database Schema (Supabase PostgreSQL)
1. `profiles`:
   - `id` (uuid, PK, references `auth.users` on delete cascade)
   - `email` (text), `full_name` (text)
   - `role` (text: `'admin'` | `'regional_manager'` | `'viewer'`, default `'viewer'`)
   - `assigned_region` (text, default `'ALL'`)
   - `created_at` (timestamptz)
   - Trigger: Auto-create profile on `auth.users` insert.
2. `dim_sites`:
   - `site_id` (text PK), `site_name` (text), `region` (text), `city` (text), `vendor` (text: Ericsson/Huawei), `tech` (text: 4G/5G), `tier` (text: VIP/Urban/Rural).
3. `fact_daily_kpi`:
   - `id` (bigserial PK), `kpi_date` (date), `site_id` (text FK -> dim_sites), `prb_util_pct` (numeric), `dl_throughput_mbps` (numeric), `dcr_pct` (numeric), `cssr_pct` (numeric), `availability_pct` (numeric), `payload_gb` (numeric).
4. `fact_daily_alarms`:
   - `id` (bigserial PK), `alarm_date` (date), `site_id` (text FK -> dim_sites), `severity` (text: Critical/Major/Minor), `category` (text: Power/FO_Cut/Hardware/Interference), `duration_mins` (int), `description` (text).

## 3. Dummy Data Rules (90 Days Daily)
- Generate 25 sites across East Java (Surabaya, Malang, Jember, Bondowoso, Banyuwangi).
- Generate 90 days daily records (`CURRENT_DATE - 89` to `CURRENT_DATE`) for `fact_daily_kpi` (2,250 rows) & `fact_daily_alarms` (~300 rows).
- Embed 2 clear RCA anomalies:
  1. High congestion (`prb_util_pct > 88%` causing `dl_throughput_mbps < 8`) in Surabaya Urban sites during the last 14 days.
  2. Availability drop (`< 96%`) & high DCR (`> 2.5%`) in Bondowoso/Jember correlated with `Power` & `FO_Cut` Critical alarms.

## 4. Core Features
1. **Auth & User Management**:
   - Login/Register page + "Quick Demo Login" button (auto-fill demo credentials `admin@telco-oss.id` / `Demo1234!`).
   - Admin-only `/users` view: Table of users, ability to change `role` (`admin`, `regional_manager`, `viewer`) and `assigned_region`.
   - RLS: Enable RLS on all tables; `regional_manager` filters data by `assigned_region` unless `'ALL'`.
2. **Executive OSS Dashboard**:
   - Top KPI cards (Avg Throughput, Avg DCR, Availability, Total Payload, Critical Alarms) with MoM/WoW delta indicators.
   - Filters: Date Range (7D, 30D, 90D), City, Vendor.
   - Charts: Dual-axis Trend (Throughput vs PRB Util) & Top 5 Worst Sites table.
   - "Simulate Live Incident" button: Inserts 1 Critical Alarm today and updates UI via Supabase Realtime.
3. **AI Network Co-Pilot (Drawer/Panel)**:
   - Natural language Q&A interface with 3 preset prompt chips.
   - Calls Supabase Edge Function `oss-copilot` (uses `GEMINI_API_KEY` from Deno.env) to generate read-only SQL, execute via safe RPC `exec_readonly_sql(query text)`, and return RCA summary + Recharts-ready JSON data.
