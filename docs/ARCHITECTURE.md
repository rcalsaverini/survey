# ARCHITECTURE

```mermaid
flowchart LR
    subgraph Client
        A["<b>Cloudflare Pages</b><br/>(static)<br/>React SPA<br/>+ Turnstile widget"]
    end

    subgraph API
        B["<b>Cloudflare Worker</b><br/>GET /expressions/<br/>POST /survey/<br/>GET /results/"]
    end

    subgraph Database
        C[("<b>D1</b><br/>SQLite<br/>respondents<br/>expressions<br/>answers")]
    end

    subgraph Validation
        D["Turnstile<br/>siteverify API"]
        E["CF Rate Limiting<br/>(edge, on D1)"]
    end

    A -- "POST /survey/<br/>(answers + token)" --> B
    B -- "aggregated JSON" --> A
    B -- "INSERT batch" --> C
    C -- "SELECT values<br/>GROUP BY expression" --> B
    B -. "validate token<br/>server-side" .-> D
    B -. "3 req/IP/10min" .-> E
```

## Components

### Frontend

- Stack: React SPA, single-file JSX, hosted statically at Cloudflare Pages.
- Build: Vite with output to dist/, deploy via wrangler pages.
- Two screens:
  - survey (a slider for each expression + optional demographics)
  - results (box-and-whisker charts, histograms, pure CSS)
- Turnstile widget: rendered invisible (appearance: 'interaction-only'). Generates a token on submit that is sent to the Worker with the data.
- Expressions are fetched from `GET /expressions/` and shuffled client-side (Fisher-Yates) to avoid ordering bias.
- Repeat detection:
  - On first submit, server generates a `respondent_id` and returns it in the response.
  - Client stores this `respondent_id` in localStorage.
  - Doesn't prevent submitting again, only warns "hey, you already answered".
  - If the user submits again, client sends the stored `respondent_id`. Server validates it matches the original `ip_hash` before allowing update.
  - Results aggregation only considers the latest answers per `respondent_id`.

### API

- Stack: Python + pywrangler + FastAPI + Pydantic (validation) + prepared statements for D1.
- Rate limiting via Cloudflare Workers Rate Limiting binding (edge-level, no D1 queries).

Three endpoints:

#### `GET /expressions/`

Lists all currently valid expressions.

```json
{
    "expressions": [
        {"expression_id": 1, "expression": "Nem que a vaca tussa"},
        {"expression_id": 2, "expression": "Nem a pau"},
        {"expression_id": 3, "expression": "É batata"}
    ]
}
```

#### `POST /survey/`

Receives a new response, validates turnstile token, stores on D1.

Request payload:

```json
{
    "respondent_id": null,
    "turnstile_token": "0.xxxxx...",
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
        {"expression_id": 1, "probability_estimate": 10},
        {"expression_id": 2, "probability_estimate": 15},
        {"expression_id": 3, "probability_estimate": 85}
    ]
}
```

- `respondent_id`: null on first submit (server generates and returns it), or a previously returned ID for re-submission.

Response:

```json
{
    "ok": true,
    "respondent_id": "a1b2c3d4e5f6",
    "count": 342
}
```

Validation pipeline:

| Stage         | Description                                                                                                                                           | Rejection                  |
|---------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------|
| 1. Turnstile  | `POST siteverify` with token + secret (env var)                                                                                                       | 403 "Verification failure" |
| 2. Rate limit | Max 3 submits per IP per 10 min (Cloudflare Rate Limiting binding, edge-level)                                                                        | 429 "Try again later"      |
| 3. Schema     | `survey` has exactly 28 entries with valid `expression_id` values, all `probability_estimate` integers 0-100; `demographics` values from closed lists | 400 "Invalid data"         |
| 4. Identity   | If `respondent_id` provided, verify it exists and matches current `ip_hash`                                                                           | 403 "Invalid respondent"   |
| 5. Upsert     | INSERT (new) or UPDATE (existing respondent_id) on D1                                                                                                 | 200                        |

#### `GET /results/`

Returns aggregated stats. Filters via query params.

```curl
GET /results/?state=MG&age=25-34&stats_familiarity=Uso+no+trabalho
```

All filter params are optional. No params returns global aggregation.

Response:

```json
{
    "count": 342,
    "filters_applied": {"state": "MG"},
    "stats": [
        {
            "expression_id": 1,
            "expression": "Nem que a vaca tussa",
            "n": 48,
            "histogram": {"0-10": 12, "10-20": 8, "20-30": 5},
            "quantiles": {"q10": 5, "q25": 12, "q50": 18, "q75": 35, "q90": 52}
        }
    ]
}
```

Using GET enables:

- `Cache-Control: public, max-age=60` (POST would bypass cache).
- Shareable URLs ("look at the results filtered by Sul").
- Browser navigation (back/forward).

### Database

Column names are in English. Stored values are in Portuguese (domain language).

```sql
CREATE TABLE respondents (
    id                TEXT PRIMARY KEY,
    age               TEXT,                -- age range, e.g. "25-34"
    gender            TEXT,
    state             TEXT,                -- Brazilian state, e.g. "MG", "SP"
    native_speaker    TEXT,                -- native Portuguese speaker, "Sim"/"Não"
    education         TEXT,                -- education level
    field             TEXT,                -- field of work/study
    stats_familiarity TEXT,                -- familiarity with probability/statistics
    ip_hash           TEXT NOT NULL,       -- SHA-256(IP + salt), for rate limiting and identity
    created_at        TEXT DEFAULT (datetime('now'))
);

CREATE TABLE expressions (
    id          INTEGER PRIMARY KEY,
    expression  TEXT NOT NULL
);

CREATE TABLE answers (
    respondent_id  TEXT NOT NULL REFERENCES respondents(id),
    expression_id  INTEGER NOT NULL REFERENCES expressions(id),
    value          INTEGER NOT NULL CHECK (value BETWEEN 0 AND 100),
    PRIMARY KEY (respondent_id, expression_id)
);

CREATE INDEX idx_ip ON respondents(ip_hash, created_at);
CREATE INDEX idx_expr ON answers(expression_id);

-- Seed expressions
INSERT INTO expressions (id, expression) VALUES
    (1,  'Com certeza'),
    (2,  'É batata'),
    (3,  'Pode apostar'),
    (4,  'Sem sombra de dúvida'),
    (5,  'Tá garantido'),
    (6,  'Muito provavelmente'),
    (7,  'Quase certo'),
    (8,  'Tudo indica que sim'),
    (9,  'Grandes chances'),
    (10, 'Provavelmente'),
    (11, 'É provável'),
    (12, 'Deve ser'),
    (13, 'Acho que sim'),
    (14, 'Capaz'),
    (15, 'Vai saber'),
    (16, 'Pode ser que sim, pode ser que não'),
    (17, 'Vai que...'),
    (18, 'Acho difícil'),
    (19, 'Duvido'),
    (20, 'Sei não, hein'),
    (21, 'Dificilmente'),
    (22, 'Duvido muito'),
    (23, 'Só um milagre'),
    (24, 'Impossível'),
    (25, 'Nem a pau'),
    (26, 'De jeito nenhum'),
    (27, 'Nem que a vaca tussa'),
    (28, 'Pode tirar o cavalinho da chuva');
```

### Anti-spam

- **Turnstile**: Managed mode (invisible in most cases, challenges when suspicious). Site key is public (in frontend). Secret key stored as Worker secret (`pywrangler secret put TURNSTILE_SECRET`). Validated server-side on every POST /survey/.
- **Rate limiting**: Cloudflare Workers Rate Limiting binding (edge-level, no D1 overhead). 3 requests per IP per 10 minutes.
- **IP hashing**: SHA-256(IP + salt) stored in respondents for identity validation on re-submission. Salt stored as Worker secret (`pywrangler secret put IP_SALT`).
