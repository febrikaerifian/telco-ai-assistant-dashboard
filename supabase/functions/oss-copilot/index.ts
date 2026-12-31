// Supabase Edge Function: oss-copilot
// Deploy: supabase functions deploy oss-copilot --no-verify-jwt=false
// Secret: supabase secrets set GEMINI_API_KEY=... 
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SCHEMA_CONTEXT = `
You are a Telco OSS analytics SQL assistant for PostgreSQL.
Generate a SINGLE read-only SQL SELECT query (or WITH ... SELECT) for this schema:

Tables:
- public.dim_sites(site_id text PK, site_name text, region text, city text, vendor text['Ericsson','Huawei'], tech text['4G','5G'], tier text['VIP','Urban','Rural'])
- public.fact_daily_kpi(id bigserial, kpi_date date, site_id text FK dim_sites, prb_util_pct numeric, dl_throughput_mbps numeric, dcr_pct numeric, cssr_pct numeric, availability_pct numeric, payload_gb numeric)
- public.fact_daily_alarms(id bigserial, alarm_date date, site_id text FK dim_sites, severity text['Critical','Major','Minor'], category text['Power','FO_Cut','Hardware','Interference'], duration_mins int, description text)

Rules:
- ONLY SELECT/WITH queries. No DML/DDL. No semicolon.
- Use explicit joins when referencing dim_sites.
- Prefer aggregated results (max 200 rows). Use ORDER BY + LIMIT.
- For "last 14 days" use: kpi_date >= CURRENT_DATE - INTERVAL '13 days' (or alarm_date).
- For "this week" use: kpi_date >= date_trunc('week', CURRENT_DATE)::date.
- Cities: Surabaya, Malang, Jember, Bondowoso, Banyuwangi (region East Java).
- Throughput drop/congestion signal: high prb_util_pct and low dl_throughput_mbps.
- Availability issue signal: availability_pct < 96 or dcr_pct > 2.5.
- Return columns with clear names.
`;

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message?: string };
};

function extractSql(text: string): string {
  const fence = text.match(/```sql\s*([\s\S]*?)```/i) || text.match(/```\s*([\s\S]*?)```/i);
  let sql = (fence ? fence[1] : text).trim();
  sql = sql.replace(/;+\s*$/g, "").trim();
  return sql;
}

function pickChart(data: Record<string, unknown>[]) {
  if (!data.length) return undefined;
  const cols = Object.keys(data[0]);
  const x = cols.find((c) => /date|day|city|site|name|category|severity/i.test(c)) || cols[0];
  const y = cols.find((c) => c !== x && /throughput|dcr|prb|avail|count|total|payload|avg|pct|drop/i.test(c)) ||
    cols.find((c) => c !== x && typeof data[0][c] === "number");
  if (x && y) return { xKey: x, yKey: y, label: y };
  return undefined;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { question } = await req.json();
    if (!question || typeof question !== "string") {
      return new Response(JSON.stringify({ error: "question is required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseAnon = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const authHeader = req.headers.get("Authorization") ?? "";

    if (!geminiKey) {
      return new Response(JSON.stringify({ error: "GEMINI_API_KEY is not set" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(supabaseUrl, supabaseAnon, {
      global: { headers: { Authorization: authHeader } },
    });

    // 1) Ask Gemini for SQL + RCA
    const prompt = `${SCHEMA_CONTEXT}

User question: ${question}

Respond in STRICT JSON only with this shape:
{
  "sql": "SELECT ...",
  "answer": "Short RCA/insight in English, 3-6 bullet-like lines or concise paragraphs. Mention likely root cause and evidence.",
  "chart": {"xKey":"...","yKey":"..."} // optional, pick columns from sql result
}`;

    const gRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" },
        }),
      },
    );

    const gJson = (await gRes.json()) as GeminiResponse;
    if (!gRes.ok) {
      return new Response(JSON.stringify({ error: gJson.error?.message || "Gemini request failed" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const text = gJson.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "{}";
    let parsed: { sql?: string; answer?: string; chart?: { xKey: string; yKey: string } } = {};
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { sql: extractSql(text), answer: "Generated SQL from model response." };
    }

    const sql = extractSql(parsed.sql || "");
    if (!sql) {
      return new Response(JSON.stringify({ error: "Model did not produce SQL", raw: text }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // 2) Execute via safe RPC
    const { data: rows, error: sqlErr } = await supabase.rpc("exec_readonly_sql", { query: sql });
    if (sqlErr) {
      return new Response(JSON.stringify({ error: sqlErr.message, sql, answer: parsed.answer || null }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const data = Array.isArray(rows) ? rows : [];
    const chart = parsed.chart && parsed.chart.xKey && parsed.chart.yKey ? parsed.chart : pickChart(data as Record<string, unknown>[]);

    // 3) Optional: ask Gemini to refine answer with actual data summary (lightweight)
    let answer = parsed.answer || "Query executed successfully.";
    try {
      const summaryPrompt = `You are a Telco OSS RCA assistant. User question: "${question}"
SQL executed: ${sql}
Result rows (JSON, up to 20): ${JSON.stringify(data.slice(0, 20))}

Write a concise RCA answer (max 120 words). Include: what happened, evidence (numbers/sites/dates), likely root cause, and recommended next action. Plain text.`;
      const g2 = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: summaryPrompt }] }], generationConfig: { temperature: 0.2 } }),
        },
      );
      const g2j = (await g2.json()) as GeminiResponse;
      const t2 = g2j.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("").trim();
      if (g2.ok && t2) answer = t2;
    } catch (_) { /* keep first answer */ }

    return new Response(JSON.stringify({ answer, sql, data, chart }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
