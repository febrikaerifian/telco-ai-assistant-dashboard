export type Role = 'admin' | 'regional_manager' | 'viewer'

export interface Profile {
  id: string
  email: string | null
  full_name: string | null
  role: Role
  assigned_region: string
  created_at: string
}

export interface Site {
  site_id: string
  site_name: string
  region: string
  city: string
  vendor: 'Ericsson' | 'Huawei'
  tech: '4G' | '5G'
  tier: 'VIP' | 'Urban' | 'Rural'
}

export interface KpiRow {
  id: number
  kpi_date: string
  site_id: string
  prb_util_pct: number
  dl_throughput_mbps: number
  dcr_pct: number
  cssr_pct: number
  availability_pct: number
  payload_gb: number
  dim_sites?: Pick<Site, 'city' | 'vendor' | 'site_name' | 'tier' | 'region'>
}

export interface AlarmRow {
  id: number
  alarm_date: string
  site_id: string
  severity: 'Critical' | 'Major' | 'Minor'
  category: 'Power' | 'FO_Cut' | 'Hardware' | 'Interference'
  duration_mins: number
  description: string
  dim_sites?: Pick<Site, 'city' | 'vendor' | 'site_name'>
}

export interface TrendPoint {
  date: string
  throughput: number
  prb: number
  dcr: number
  availability: number
  payload: number
}

export interface WorstSite {
  site_id: string
  site_name: string
  city: string
  vendor: string
  throughput: number
  dcr: number
  availability: number
  prb: number
}
