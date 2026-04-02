# Pesquisa de Probabilidade

## Overview

This project is a survey site that measures how Brazilian Portuguese speakers map colloquial uncertainty expressions (e.g. "é batata", "vai saber", "nem a pau") to numeric probabilities (0-100%). Inspired by [probabilitysurvey.com](https://www.probabilitysurvey.com/) (Mauboussin et al.) and Mosteller & Youtz (1990).

---

## Documentation Index

### [ARCHITECTURE.md](docs/ARCHITECTURE.md)

System topology, infrastructure, component diagram, anti-spam mechanisms, and high-level design decisions. Start here for the big picture.

### [SURVEY_DESIGN.md](docs/SURVEY_DESIGN.md)

Survey methodology, expression selection rationale, response format design, randomization strategy, demographic variables, statistical approach, known biases, and comparison with related work. Read this to understand what the survey measures and why.

### [FRONTEND.md](docs/FRONTEND.md)

Screens, components, user flows, state management, slider behavior, API integration, and accessibility. Read this to implement the React SPA.

### [API_SPEC.md](docs/API_SPEC.md)

Complete API contract: endpoints, Pydantic models, request/response shapes, error format, validation pipeline, CORS, Turnstile flow, upsert logic, query construction, and environment variables. Read this to implement the Python Worker.

### [schema.sql](./sql/schema.sql)

Standalone executable DDL for Cloudflare D1. Creates tables, indexes, and seeds the 28 expressions. Run with `wrangler d1 execute prob-survey --file schema.sql`.

### [GETTING_STARTED.md](docs/GETTING_STARTED.md)

Prerequisites, local development setup (frontend + Worker + D1), production bootstrap, deployment commands, and style conventions.

---

## Secrets Policy

### What counts as a secret

| Name                      | Classification               | Storage                                  |
|---------------------------|------------------------------|------------------------------------------|
| `TURNSTILE_SECRET`        | Secret -- never commit       | `pywrangler secret put TURNSTILE_SECRET` |
| `IP_SALT`                 | Secret -- never commit       | `pywrangler secret put IP_SALT`          |
| `TURNSTILE_SITE_KEY`      | Public var -- safe to commit | `wrangler.toml` under `[vars]`           |
| `VITE_TURNSTILE_SITE_KEY` | Public var -- safe to commit | `.env` or CI environment variable        |

### Hard rules

**Never commit:**

- `.dev.vars` (wrangler's local secrets file -- gitignored)
- `.env` or any `.env.*` file (may contain `VITE_TURNSTILE_SITE_KEY`)
- Any file containing a literal value for `TURNSTILE_SECRET` or `IP_SALT`

**Never hardcode in source:**

- `TURNSTILE_SECRET` and `IP_SALT` are accessed only via `env.TURNSTILE_SECRET` and `env.IP_SALT` inside `worker/index.py`. No other access pattern is acceptable.
- `VITE_TURNSTILE_SITE_KEY` is injected at build time by Vite from the environment. It must never appear as a string literal in any `.jsx` or `.js` file.

**`wrangler.toml` rules:**

- `[vars]` is for public configuration only (e.g. `TURNSTILE_SITE_KEY`).
- `TURNSTILE_SECRET` and `IP_SALT` must never appear in `wrangler.toml` under any section.

### Local development secrets

Copy `.dev.vars.example` to `.dev.vars` and fill in the values. Wrangler and pywrangler load `.dev.vars` automatically during local dev. `.dev.vars` is gitignored; `.dev.vars.example` is safe to commit (contains only key names, no values).

```bash
cp .dev.vars.example .dev.vars
# edit .dev.vars and set real values
```
