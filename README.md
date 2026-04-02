# Pesquisa de Probabilidade

## Overview

Projeto de pesquisa para estimar como falantes de português brasileiro interpretam expressões coloquiais de incerteza (por ex. "é batata", "vai saber", "nem a pau") como probabilidades numéricas (0-100%). Inspirado em probabilitysurvey.com (Mauboussin et al.) e Mosteller & Youtz (1990).

## Documentação

- `CLAUDE.md`: índice da documentação com apontadores (progressive disclosure).
- `docs/ARCHITECTURE.md`: arquitetura da solução (Cloudflare Pages + Worker + D1 + Turnstile + rate limit), endpoints API, e design de banco de dados.
- `docs/SURVEY_DESIGN.md`: metodologia de pesquisa, seleção de expressões, desenho de questionário, aleatorização, variáveis demográficas, análises estatísticas e vieses.
- `docs/FRONTEND.md`: implementação da SPA React (survey + results), comportamento do slider, fluxos de usuário, acessibilidade e integração API.
- `docs/API_SPEC.md`: contrato API, modelos Pydantic, validação, formato de erro, endpoints `/api/expressions/`, `/api/survey/`, `/api/results/`, e detalhes de Upsert.
- `docs/GETTING_STARTED.md`: comandos de dev e deploy, convenções de estilo.
- `sql/schema.sql`: DDL de D1 (tabelas respondents, expressions, answers + seed de 28 expressões).

## Projeto

- Frontend: React (Vite), Cloudflare Pages estático.
- Backend: Cloudflare Worker Python (pywrangler + FastAPI). API REST leve.
- Banco de dados: Cloudflare D1 (SQLite).
- Anti-spam: Cloudflare Turnstile + Rate Limiting + IP hash para re-submissões.

## Estrutura de pastas

```tree
prob-survey/
    ├── docs/
    │   ├── ARCHITECTURE.md        # system topology, infra, database schema
    │   ├── SURVEY_DESIGN.md       # methodology, expressions, statistics
    │   ├── FRONTEND.md            # screens, components, state, user flows
    │   └── API_SPEC.md            # endpoint contracts, Pydantic models, errors
    ├── src/
    │   ├── App.jsx                # React SPA (survey + results screens)
    │   └── main.jsx               # Vite entrypoint
    ├── worker/
    │   └── index.py               # Cloudflare Worker (FastAPI + D1)
    ├── dist/                      # Vite build output (generated, gitignored)
    ├── schema.sql                 # D1 DDL + seed data (idempotent)
    ├── wrangler.toml              # Cloudflare Worker config + D1 binding
    ├── pyproject.toml             # Python Worker dependencies
    ├── package.json               # Frontend dependencies + scripts
    ├── vite.config.js             # Vite config (dev proxy for /api/*)
    ├── CLAUDE.md                  # Documentation index (read this first)
    └── README.md
```

## First Time Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [uv](https://docs.astral.sh/uv/)
- Wrangler: `npm install -g wrangler`
- pywrangler: invoked via `uvx` on demand, no global install needed
- A Cloudflare account (free tier)

### Local dev (from a fresh clone)

```bash
# 1. Install frontend dependencies
npm install

# 2. Set up local secrets
cp .dev.vars.example .dev.vars
# edit .dev.vars and fill in TURNSTILE_SECRET and IP_SALT

# 3. Initialize local D1 database
wrangler d1 execute prob-survey --local --file schema.sql

# 4. Start both servers (two terminals)
uvx --from workers-py pywrangler dev   # Worker on :8787
npm run dev                            # Frontend on :5173
```

The frontend proxies `/api/*` to the Worker via `vite.config.js`.

### Cloudflare production setup (one-time)

```bash
wrangler login
wrangler d1 create prob-survey
# paste the returned database_id into wrangler.toml

wrangler d1 execute prob-survey --file schema.sql

# Create a Turnstile widget in the Cloudflare dashboard (Invisible mode)
# then set secrets:
uvx --from workers-py pywrangler secret put TURNSTILE_SECRET
uvx --from workers-py pywrangler secret put IP_SALT
# IP_SALT: use a random string, e.g. $(openssl rand -hex 32)

# Add public site key to wrangler.toml [vars] and to .env:
# TURNSTILE_SITE_KEY = "0x..."
# VITE_TURNSTILE_SITE_KEY=0x...
```

See [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md) for the full step-by-step guide.

## Deploy

```bash
uvx --from workers-py pywrangler deploy
npm run build && wrangler pages deploy dist/
```

## Notas

- `CLAUDE.md` é o ponto de entrada para entendimento rápido de onde cada tema está documentado.
- A documentação mais técnica e detalhada está em `docs/`.
- O arquivo `schema.sql` é o schema operativo para D1 e deve ser executado antes da primeira deploy.
