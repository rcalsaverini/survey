import { Hono } from "hono";
import { cors } from "hono/cors";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Environment bindings
// ---------------------------------------------------------------------------

interface Env {
  DB: D1Database;
  TURNSTILE_SECRET: string;
  IP_SALT: string;
  TURNSTILE_SITE_KEY: string;
  RATE_LIMITER?: { limit: (opts: { key: string }) => Promise<{ success: boolean }> };
}

// ---------------------------------------------------------------------------
// Closed-list validation sets
// ---------------------------------------------------------------------------

const VALID_AGE = new Set(["< 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"]);
const VALID_GENDER = new Set(["Masculino", "Feminino", "Não-binário", "Prefiro não dizer"]);
const VALID_STATE = new Set([
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA",
  "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
  "RO", "RR", "RS", "SC", "SE", "SP", "TO", "Fora do Brasil",
]);
const VALID_NATIVE = new Set(["Sim", "Não"]);
const VALID_EDUCATION = new Set([
  "Ensino Fundamental", "Ensino Médio", "Superior incompleto",
  "Superior completo", "Pós-graduação",
]);
const VALID_FIELD = new Set([
  "Exatas / Engenharia", "Saúde", "Humanas", "Biológicas",
  "Negócios / Economia", "Artes / Comunicação", "Outra",
]);
const VALID_STATS = new Set(["Nunca estudei", "Vi na escola/faculdade", "Uso no trabalho"]);

const FILTERABLE_FIELDS = new Set([
  "age", "gender", "state", "native_speaker",
  "education", "field", "stats_familiarity",
]);

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

const SurveyAnswerSchema = z.object({
  expression_id: z.number().int(),
  probability_estimate: z.number().int().min(0).max(100),
});

const DemographicsSchema = z.object({
  age: z.string().nullable().optional(),
  gender: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  native_speaker: z.string().nullable().optional(),
  education: z.string().nullable().optional(),
  field: z.string().nullable().optional(),
  stats_familiarity: z.string().nullable().optional(),
});

const SubmitRequestSchema = z.object({
  respondent_id: z.string().nullable().optional(),
  turnstile_token: z.string(),
  demographics: DemographicsSchema.default({}),
  survey: z.array(SurveyAnswerSchema).length(28),
}).superRefine((data, ctx) => {
  const ids = new Set(data.survey.map((a) => a.expression_id));
  if (ids.size !== 28) {
    ctx.addIssue({ code: "custom", message: "Duplicate expression_id", path: ["survey"] });
    return;
  }
  for (let i = 1; i <= 28; i++) {
    if (!ids.has(i)) {
      ctx.addIssue({ code: "custom", message: `Missing expression_id ${i}`, path: ["survey"] });
    }
  }
});

// ---------------------------------------------------------------------------
// Domain helpers
// ---------------------------------------------------------------------------

async function computeIpHash(ip: string, salt: string): Promise<string> {
  const data = new TextEncoder().encode(ip + salt);
  const hashBuf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyTurnstile(secret: string, token: string, clientIp: string): Promise<boolean> {
  const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ secret, response: token, remoteip: clientIp }),
  });
  const data = await resp.json() as { success: boolean };
  return data.success === true;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = q * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.min(lo + 1, sorted.length - 1);
  return Math.round(sorted[lo] + (idx - lo) * (sorted[hi] - sorted[lo]));
}

function computeStats(values: number[]) {
  const s = [...values].sort((a, b) => a - b);
  const hist: Record<string, number> = {};
  for (let i = 0; i < 10; i++) hist[`${i * 10}-${(i + 1) * 10}`] = 0;
  for (const v of s) {
    const bin = Math.min(Math.floor(v / 10), 9);
    hist[`${bin * 10}-${(bin + 1) * 10}`]++;
  }

  // Tukey outliers: values < Q1 - 1.5*IQR or > Q3 + 1.5*IQR
  const q1 = quantile(s, 0.25);
  const q3 = quantile(s, 0.75);
  const iqr = q3 - q1;
  const lowerBound = q1 - 1.5 * iqr;
  const upperBound = q3 + 1.5 * iqr;
  const outliers = s.filter(v => v < lowerBound || v > upperBound);

  return {
    n: s.length,
    quantiles: {
      q10: quantile(s, 0.1),
      q25: quantile(s, 0.25),
      q50: quantile(s, 0.5),
      q75: quantile(s, 0.75),
      q90: quantile(s, 0.9),
    },
    histogram: hist,
    outliers,
  };
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

const app = new Hono<{ Bindings: Env }>();

app.use(
  "/api/*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "OPTIONS"],
    allowHeaders: ["Content-Type"],
  }),
);

// ---------------------------------------------------------------------------
// GET /api/expressions/
// ---------------------------------------------------------------------------

app.get("/api/expressions/", async (c) => {
  const result = await c.env.DB.prepare(
    "SELECT id, expression FROM expressions ORDER BY id",
  ).all<{ id: number; expression: string }>();

  const expressions = result.results.map((r) => ({
    expression_id: r.id,
    expression: r.expression,
  }));

  return c.json({ expressions }, 200, { "Cache-Control": "public, max-age=3600" });
});

// ---------------------------------------------------------------------------
// POST /api/survey/
// ---------------------------------------------------------------------------

app.post("/api/survey/", async (c) => {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json", detail: "Request body is not valid JSON" }, 400);
  }

  const clientIp = c.req.header("CF-Connecting-IP") ?? "";

  // Step 1: Turnstile
  if (c.env.TURNSTILE_SECRET) {
    const tokenRaw = (raw as Record<string, unknown>)?.turnstile_token;
    const token = typeof tokenRaw === "string" ? tokenRaw : "";
    const ok = await verifyTurnstile(c.env.TURNSTILE_SECRET, token, clientIp);
    if (!ok) {
      return c.json({ error: "turnstile_failed", detail: "Bot verification failed" }, 403);
    }
  }

  // Step 2: Rate limiting
  if (c.env.RATE_LIMITER) {
    const outcome = await c.env.RATE_LIMITER.limit({ key: clientIp });
    if (!outcome.success) {
      return c.json(
        { error: "rate_limited", detail: "Too many submissions. Try again in a few minutes." },
        429,
      );
    }
  }

  // Step 3: Schema validation
  const parsed = SubmitRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return c.json({ error: "validation_error", detail: parsed.error.issues }, 422);
  }
  const body = parsed.data;

  // Step 4: Demographics closed-list validation
  const d = body.demographics;
  const demoChecks: [string | null | undefined, Set<string>][] = [
    [d.age, VALID_AGE],
    [d.gender, VALID_GENDER],
    [d.state, VALID_STATE],
    [d.native_speaker, VALID_NATIVE],
    [d.education, VALID_EDUCATION],
    [d.field, VALID_FIELD],
    [d.stats_familiarity, VALID_STATS],
  ];
  for (const [value, validSet] of demoChecks) {
    if (value != null && !validSet.has(value)) {
      return c.json(
        { error: "invalid_demographics", detail: `Invalid demographic value: ${JSON.stringify(value)}` },
        400,
      );
    }
  }

  const ipHash = await computeIpHash(clientIp, c.env.IP_SALT ?? "");

  // Step 5: Identity check for returning respondents
  let respondentId = body.respondent_id ?? null;
  if (respondentId !== null) {
    const row = await c.env.DB.prepare(
      "SELECT ip_hash FROM respondents WHERE id = ?",
    ).bind(respondentId).first<{ ip_hash: string }>();

    if (!row || row.ip_hash !== ipHash) {
      return c.json(
        { error: "invalid_respondent", detail: "Respondent ID does not match this session" },
        403,
      );
    }
  }

  // Step 6: Upsert
  const dv = (v: string | null | undefined) => v ?? null;

  let statements: D1PreparedStatement[];
  if (respondentId === null) {
    respondentId = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    statements = [
      c.env.DB.prepare(
        "INSERT INTO respondents (id, age, gender, state, native_speaker, education, field, stats_familiarity, ip_hash) " +
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(
        respondentId,
        dv(d.age), dv(d.gender), dv(d.state), dv(d.native_speaker),
        dv(d.education), dv(d.field), dv(d.stats_familiarity),
        ipHash,
      ),
      ...body.survey.map((ans) =>
        c.env.DB.prepare(
          "INSERT INTO answers (respondent_id, expression_id, value) VALUES (?, ?, ?)",
        ).bind(respondentId, ans.expression_id, ans.probability_estimate),
      ),
    ];
  } else {
    statements = [
      c.env.DB.prepare(
        "UPDATE respondents SET age=?, gender=?, state=?, native_speaker=?, " +
        "education=?, field=?, stats_familiarity=? WHERE id=?",
      ).bind(
        dv(d.age), dv(d.gender), dv(d.state), dv(d.native_speaker),
        dv(d.education), dv(d.field), dv(d.stats_familiarity),
        respondentId,
      ),
      c.env.DB.prepare("DELETE FROM answers WHERE respondent_id = ?").bind(respondentId),
      ...body.survey.map((ans) =>
        c.env.DB.prepare(
          "INSERT INTO answers (respondent_id, expression_id, value) VALUES (?, ?, ?)",
        ).bind(respondentId, ans.expression_id, ans.probability_estimate),
      ),
    ];
  }

  await c.env.DB.batch(statements);

  const countRow = await c.env.DB.prepare(
    "SELECT COUNT(*) as cnt FROM respondents",
  ).first<{ cnt: number }>();
  const count = countRow?.cnt ?? 0;

  return c.json({ ok: true, respondent_id: respondentId, count });
});

// ---------------------------------------------------------------------------
// GET /api/results/
// ---------------------------------------------------------------------------

app.get("/api/results/", async (c) => {
  const url = new URL(c.req.url);
  const whereClauses: string[] = [];
  const bindVals: string[] = [];
  const filtersApplied: Record<string, string> = {};

  for (const key of FILTERABLE_FIELDS) {
    const value = url.searchParams.get(key);
    if (value) {
      whereClauses.push(`r.${key} = ?`);
      bindVals.push(value);
      filtersApplied[key] = value;
    }
  }

  const join = whereClauses.length ? "JOIN respondents r ON a.respondent_id = r.id" : "";
  const where = whereClauses.length ? "WHERE " + whereClauses.join(" AND ") : "";
  const answersSql =
    `SELECT a.expression_id, a.value FROM answers a ${join} ${where} ORDER BY a.expression_id, a.value`;

  const [exprsResult, answersResult, countRow] = await Promise.all([
    c.env.DB.prepare("SELECT id, expression FROM expressions ORDER BY id")
      .all<{ id: number; expression: string }>(),
    (bindVals.length
      ? c.env.DB.prepare(answersSql).bind(...bindVals)
      : c.env.DB.prepare(answersSql)
    ).all<{ expression_id: number; value: number }>(),
    c.env.DB.prepare("SELECT COUNT(*) as cnt FROM respondents").first<{ cnt: number }>(),
  ]);

  const expressions = new Map(exprsResult.results.map((r) => [r.id, r.expression]));
  const totalCount = countRow?.cnt ?? 0;

  const grouped = new Map<number, number[]>();
  for (const row of answersResult.results) {
    const arr = grouped.get(row.expression_id) ?? [];
    arr.push(row.value);
    grouped.set(row.expression_id, arr);
  }

  const stats = [];
  for (const [exprId, exprText] of expressions) {
    const vals = grouped.get(exprId);
    if (vals && vals.length > 0) {
      stats.push({ expression_id: exprId, expression: exprText, ...computeStats(vals) });
    }
  }
  stats.sort((a, b) => b.quantiles.q50 - a.quantiles.q50);

  return c.json(
    { count: totalCount, filters_applied: filtersApplied, stats },
    200,
    { "Cache-Control": "public, max-age=60" },
  );
});

// ---------------------------------------------------------------------------
// 404 catch-all
// ---------------------------------------------------------------------------

app.all("*", (c) => c.json({ error: "not_found", detail: "Endpoint not found" }, 404));

export default app;
