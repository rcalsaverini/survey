# API_SPEC

TypeScript Worker (Hono + Zod) deployed on Cloudflare Workers.

Base path: `/api`


## CORS

All endpoints return these headers:

```
Access-Control-Allow-Origin: *
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Headers: Content-Type
```

All endpoints respond to `OPTIONS` with 204 and the headers above.


## Error Shape

All 4xx and 5xx responses use this JSON shape:

```json
{
    "error": "Short error code",
    "detail": "Human-readable explanation"
}
```

Content-Type is always `application/json`, including errors.


## Environment Bindings

Typed via the `Env` interface in `worker/index.ts`:

```typescript
interface Env {
  DB: D1Database;
  TURNSTILE_SECRET: string;
  IP_SALT: string;
  TURNSTILE_SITE_KEY: string;
  RATE_LIMITER?: { limit: (opts: { key: string }) => Promise<{ success: boolean }> };
}
```

| Name                 | Type       | Where                   | Description                                                                    |
|----------------------|------------|-------------------------|--------------------------------------------------------------------------------|
| `TURNSTILE_SECRET`   | secret     | `wrangler secret put`   | Turnstile server-side verification key                                         |
| `IP_SALT`            | secret     | `wrangler secret put`   | Salt for IP hashing                                                            |
| `DB`                 | D1 binding | `wrangler.toml`         | D1 database binding                                                            |
| `TURNSTILE_SITE_KEY` | var        | `wrangler.toml`         | Public Turnstile site key (also used in frontend as `VITE_TURNSTILE_SITE_KEY`) |
| `RATE_LIMITER`       | binding    | `wrangler.toml`         | Optional rate limiting binding (paid plan only; skipped in local dev)          |


## Zod Schemas

```typescript
const SurveyAnswerSchema = z.object({
  expression_id: z.number().int(),
  probability_estimate: z.number().int().min(0).max(100),
});

const DemographicsSchema = z.object({
  age: z.string().optional().nullable(),
  gender: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  native_speaker: z.string().optional().nullable(),
  education: z.string().optional().nullable(),
  field: z.string().optional().nullable(),
  stats_familiarity: z.string().optional().nullable(),
});

const SubmitRequestSchema = z.object({
  respondent_id: z.string().nullable().optional(),
  turnstile_token: z.string(),
  demographics: DemographicsSchema.default({}),
  survey: z.array(SurveyAnswerSchema).length(28),
}).superRefine((data, ctx) => {
  const ids = new Set(data.survey.map((a) => a.expression_id));
  if (ids.size !== 28) {
    ctx.addIssue({ code: "custom", message: "Duplicate expression_id" });
  }
  for (let i = 1; i <= 28; i++) {
    if (!ids.has(i)) {
      ctx.addIssue({ code: "custom", message: `Missing expression_id ${i}` });
    }
  }
});
```

Closed-list validation sets (checked after Zod parse):

```typescript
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
```

If a demographics field is non-null and not in its valid set, return 400. Null/undefined values are always accepted.

## Endpoints

### `GET /api/expressions/`

Returns all expressions from the `expressions` table. No authentication, no rate limiting. Cacheable.

**Response 200:**

```json
{
    "expressions": [
        {"expression_id": 1, "expression": "Com certeza"},
        {"expression_id": 2, "expression": "É batata"},
        ...
    ]
}
```

**Headers:** `Cache-Control: public, max-age=3600`

**Query:** `SELECT id, expression FROM expressions ORDER BY id`

---

### `POST /api/survey/`

Submit or update a survey response.

**Request headers:**

```http
Content-Type: application/json
```

**Request body:**

```json
{
    "respondent_id": null,
    "turnstile_token": "0.AaBbCc...",
    "demographics": {
        "age": "25-34",
        "gender": "Masculino",
        "state": "MG",
        "native_speaker": "Sim",
        "education": "Superior completo",
        "field": "Exatas / Engenharia",
        "stats_familiarity": "Uso no trabalho"
    },
    "survey": [
        {"expression_id": 1, "probability_estimate": 95},
        {"expression_id": 2, "probability_estimate": 88},
        ...
    ]
}
```

#### Validation Pipeline

Executed in order. First failure short-circuits.

**Step 1 - Turnstile verification:**

```
POST https://challenges.cloudflare.com/turnstile/v0/siteverify
Content-Type: application/json

{"secret": env.TURNSTILE_SECRET, "response": body.turnstile_token, "remoteip": clientIp}
```

If response `success` is false: return 403.

```json
{"error": "turnstile_failed", "detail": "Bot verification failed"}
```

**Step 2 - Rate limiting:**

Check Cloudflare Rate Limiting binding (3 requests per IP per 10 minutes). Binding is optional -- skipped if absent (local dev, free plan).

```typescript
const rateLimiter = env.RATE_LIMITER;
if (rateLimiter) {
  const outcome = await rateLimiter.limit({ key: clientIp });
  if (!outcome.success) return c.json({ error: "rate_limited", ... }, 429);
}
```

```json
{"error": "rate_limited", "detail": "Too many submissions. Try again in a few minutes."}
```

**Step 3 - Schema validation:**

Parse body with `SubmitRequestSchema.safeParse(body)`. If validation fails: return 422.

```json
{"error": "validation_error", "detail": [{"code": "custom", "message": "Duplicate expression_id", "path": []}]}
```

**Step 4 - Demographics closed-list validation:**

After Zod parse, check each non-null demographics field against its valid set. Return 400 on first mismatch.

```json
{"error": "invalid_demographics", "detail": "Invalid demographic value: \"foo\""}
```

**Step 5 - Identity check (only if respondent_id is not null):**

```sql
SELECT ip_hash FROM respondents WHERE id = ?
```

If no row found or `ip_hash` does not match `SHA-256(clientIp + env.IP_SALT)`: return 403.

```json
{"error": "invalid_respondent", "detail": "Respondent ID does not match this session"}
```

**Step 6 - Upsert:**

Two paths based on whether `respondent_id` is null:

**Path A - New respondent (respondent_id is null):**

Generate `id = crypto.randomUUID().replace(/-/g, "").slice(0, 16)`. Compute `ipHash = SHA-256(clientIp + env.IP_SALT)` via Web Crypto API.

Batch: INSERT respondent + 28 answer INSERTs (29 statements, atomic).

**Path B - Returning respondent (respondent_id provided, passed identity check):**

Batch: UPDATE respondent demographics + DELETE old answers + 28 answer INSERTs (30 statements, atomic).

**Response 200:**

```json
{
    "ok": true,
    "respondent_id": "a1b2c3d4e5f67890",
    "count": 342
}
```

`count` is fetched after upsert: `SELECT COUNT(*) as cnt FROM respondents`.


---

### `GET /api/results/`

Returns aggregated statistics for all expressions. Optionally filtered by demographic fields.

**Query parameters (all optional):**

| Param               | Type   | Example               |
|---------------------|--------|-----------------------|
| `age`               | string | `25-34`               |
| `gender`            | string | `Masculino`           |
| `state`             | string | `MG`                  |
| `native_speaker`    | string | `Sim`                 |
| `education`         | string | `Superior completo`   |
| `field`             | string | `Exatas / Engenharia` |
| `stats_familiarity` | string | `Uso no trabalho`     |

Invalid filter values are silently ignored (treated as no filter for that field).

**Query construction (TypeScript):**

```typescript
const FILTERABLE_FIELDS = new Set([
  "age", "gender", "state", "native_speaker",
  "education", "field", "stats_familiarity",
]);

const whereClauses: string[] = [];
const bindVals: string[] = [];

for (const key of FILTERABLE_FIELDS) {
  const value = url.searchParams.get(key);
  if (value) {
    whereClauses.push(`r.${key} = ?`);
    bindVals.push(value);
  }
}

const join = whereClauses.length ? "JOIN respondents r ON a.respondent_id = r.id" : "";
const where = whereClauses.length ? "WHERE " + whereClauses.join(" AND ") : "";
const sql = `SELECT a.expression_id, a.value FROM answers a ${join} ${where} ORDER BY a.expression_id, a.value`;
```

Field names in WHERE clauses come from a hardcoded set, never from user input. Only values are parameterized.

**Aggregation (in TypeScript, not SQL):**

SQLite does not have `PERCENTILE_CONT`, so quantile computation happens in the Worker from sorted value arrays:

```typescript
function quantile(sorted: number[], q: number): number {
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
  return {
    n: s.length,
    quantiles: { q10: quantile(s, 0.1), q25: quantile(s, 0.25), q50: quantile(s, 0.5), q75: quantile(s, 0.75), q90: quantile(s, 0.9) },
    histogram: hist,
  };
}
```

**Response 200:**

```json
{
    "count": 342,
    "filters_applied": {"state": "MG"},
    "stats": [
        {
            "expression_id": 1,
            "expression": "Com certeza",
            "n": 48,
            "histogram": {
                "0-10": 0, "10-20": 0, "20-30": 0, "30-40": 0, "40-50": 0,
                "50-60": 1, "60-70": 2, "70-80": 5, "80-90": 15, "90-100": 25
            },
            "quantiles": {
                "q10": 78, "q25": 85, "q50": 93, "q75": 97, "q90": 100
            }
        },
        ...
    ]
}
```

Stats array is sorted by `q50` descending.

**Headers:** `Cache-Control: public, max-age=60`

When `count` is 0, `stats` is an empty array.
