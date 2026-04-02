# API_SPEC

Python Worker (FastAPI + Pydantic) deployed on Cloudflare Workers via pywrangler.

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

**Headers:** `Cache-Control: public, max-age=3600` (expressions change rarely).

**Query:** `SELECT id, expression FROM expressions ORDER BY id`


---

### `POST /api/survey/`

Submit or update a survey response.

**Request headers:**
```
Content-Type: application/json
```

**Request body (Pydantic model: `SubmitRequest`):**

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

#### Pydantic Models

```python
class SurveyAnswer(BaseModel):
    expression_id: int
    probability_estimate: int = Field(ge=0, le=100)

class Demographics(BaseModel):
    age: str | None = None
    gender: str | None = None
    state: str | None = None
    native_speaker: str | None = None
    education: str | None = None
    field: str | None = None
    stats_familiarity: str | None = None

class SubmitRequest(BaseModel):
    respondent_id: str | None = None
    turnstile_token: str
    demographics: Demographics = Demographics()
    survey: list[SurveyAnswer]

    @model_validator(mode="after")
    def validate_survey(self):
        if len(self.survey) != 28:
            raise ValueError("Exactly 28 answers required")
        ids = {a.expression_id for a in self.survey}
        if len(ids) != 28:
            raise ValueError("Duplicate expression_id")
        if ids != set(range(1, 29)):
            raise ValueError("Invalid expression_id values")
        return self
```

Demographics values are validated against closed lists:

```python
VALID_AGE = {"< 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"}
VALID_GENDER = {"Masculino", "Feminino", "Não-binário", "Prefiro não dizer"}
VALID_STATE = {"AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA",
               "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
               "RO", "RR", "RS", "SC", "SE", "SP", "TO", "Fora do Brasil"}
VALID_NATIVE = {"Sim", "Não"}
VALID_EDUCATION = {"Ensino Fundamental", "Ensino Médio", "Superior incompleto",
                   "Superior completo", "Pós-graduação"}
VALID_FIELD = {"Exatas / Engenharia", "Saúde", "Humanas", "Biológicas",
               "Negócios / Economia", "Artes / Comunicação", "Outra"}
VALID_STATS = {"Nunca estudei", "Vi na escola/faculdade", "Uso no trabalho"}
```

If a demographics field is not null and not in its valid set, return 400. Null values are always accepted (fields are optional).

#### Validation Pipeline

Executed in order. First failure short-circuits.

**Step 1 - Turnstile verification:**

```
POST https://challenges.cloudflare.com/turnstile/v0/siteverify
Content-Type: application/json

{"secret": env.TURNSTILE_SECRET, "response": body.turnstile_token, "remoteip": client_ip}
```

If response `success` is false: return 403.

```json
{"error": "turnstile_failed", "detail": "Bot verification failed"}
```

**Step 2 - Rate limiting:**

Check Cloudflare Rate Limiting binding (3 requests per IP per 10 minutes). If exceeded: return 429.

```json
{"error": "rate_limited", "detail": "Too many submissions. Try again in a few minutes."}
```

**Step 3 - Schema validation:**

Handled automatically by Pydantic. If validation fails: return 422 (FastAPI default).

```json
{"detail": [{"loc": ["body", "survey"], "msg": "Exactly 28 answers required", "type": "value_error"}]}
```

Note: 422 is FastAPI's default for validation errors. The shape differs from our custom error shape (it uses FastAPI's standard error list format).

**Step 4 - Identity check (only if respondent_id is not null):**

```sql
SELECT ip_hash FROM respondents WHERE id = ?
```

If no row found or `ip_hash` does not match `SHA-256(client_ip + env.IP_SALT)`: return 403.

```json
{"error": "invalid_respondent", "detail": "Respondent ID does not match this session"}
```

**Step 5 - Upsert:**

Two paths based on whether `respondent_id` is null:

**Path A - New respondent (respondent_id is null):**

Generate `id = uuid4().hex[:16]`. Compute `ip_hash = SHA-256(client_ip + env.IP_SALT)`.

```python
statements = [
    db.prepare(
        "INSERT INTO respondents (id, age, gender, state, native_speaker, "
        "education, field, stats_familiarity, ip_hash) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, *demographic_values, ip_hash),
]
for answer in body.survey:
    statements.append(
        db.prepare("INSERT INTO answers (respondent_id, expression_id, value) VALUES (?, ?, ?)")
        .bind(id, answer.expression_id, answer.probability_estimate)
    )
await db.batch(statements)  # 29 statements, atomic
```

**Path B - Returning respondent (respondent_id provided, passed identity check):**

Update demographics and replace all answers:

```python
statements = [
    db.prepare(
        "UPDATE respondents SET age=?, gender=?, state=?, native_speaker=?, "
        "education=?, field=?, stats_familiarity=? WHERE id=?"
    ).bind(*demographic_values, respondent_id),
    db.prepare("DELETE FROM answers WHERE respondent_id = ?").bind(respondent_id),
]
for answer in body.survey:
    statements.append(
        db.prepare("INSERT INTO answers (respondent_id, expression_id, value) VALUES (?, ?, ?)")
        .bind(respondent_id, answer.expression_id, answer.probability_estimate)
    )
await db.batch(statements)  # 30 statements, atomic
```

**Response 200:**

```json
{
    "ok": true,
    "respondent_id": "a1b2c3d4e5f67890",
    "count": 342
}
```

`count` is the total number of respondents after this submission:

```sql
SELECT COUNT(*) as cnt FROM respondents
```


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

**Query construction:**

```python
where_clauses = []
params = []
for key, value in filters.items():
    if value and key in FILTERABLE_FIELDS:
        where_clauses.append(f"r.{key} = ?")
        params.append(value)

where_sql = " AND ".join(where_clauses)
join = "JOIN respondents r ON a.respondent_id = r.id" if where_clauses else ""
where = f"WHERE {where_sql}" if where_clauses else ""

query = f"SELECT a.expression_id, a.value FROM answers a {join} {where} ORDER BY a.expression_id, a.value"
```

Note: field names in WHERE clauses are hardcoded from a set, never from user input. Only the values are parameterized. This prevents SQL injection.

**Aggregation (in Python, not SQL):**

```python
def compute_stats(values: list[int]) -> dict:
    # quantiles at 10, 25, 50, 75, 90
    # histogram in bins of 10 (0-10, 10-20, ..., 90-100)
    # box plot: q1, q3, median, whiskers at 1.5*IQR
```

SQLite does not have `PERCENTILE_CONT`, so quantile computation happens in the Worker from sorted value arrays.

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

Stats array is sorted by `q50` (median) descending.

**Headers:** `Cache-Control: public, max-age=60` (results are not real-time critical; 1-minute staleness is acceptable).

When `count` is 0, `stats` is an empty array.


## Environment Variables and Secrets

| Name                 | Type       | Where                   | Description                                                                    |
|----------------------|------------|-------------------------|--------------------------------------------------------------------------------|
| `TURNSTILE_SECRET`   | secret     | `pywrangler secret put` | Turnstile server-side verification key                                         |
| `IP_SALT`            | secret     | `pywrangler secret put` | Salt for IP hashing                                                            |
| `DB`                 | D1 binding | `wrangler.toml`         | D1 database binding                                                            |
| `TURNSTILE_SITE_KEY` | var        | `wrangler.toml`         | Public Turnstile site key (also used in frontend as `VITE_TURNSTILE_SITE_KEY`) |
