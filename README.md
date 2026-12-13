# Pesquisa de Probabilidade

**Maturidade: Experimental (desenvolvimento pausado).** Protótipo funcional de coleta e visualização; a aplicação não constitui, por si só, um estudo representativo da população brasileira.

## Overview

Projeto de pesquisa para estimar como falantes de português brasileiro interpretam expressões coloquiais de incerteza (por ex. "é batata", "vai saber", "nem a pau") como probabilidades numéricas (0-100%). Inspirado em probabilitysurvey.com (Mauboussin et al.) e Mosteller & Youtz (1990).

## Interpretação e privacidade

O objetivo é estimar distribuições de respostas para expressões linguísticas, não atribuir uma probabilidade universal a cada expressão. Amostragem voluntária, contexto, composição demográfica e desenho do questionário podem influenciar as estimativas. O código de coleta e implantação não deve incluir respostas individuais, credenciais ou bases de produção; configure seus próprios recursos e segredos conforme as instruções abaixo.

## Documentação

- `CLAUDE.md`: índice da documentação com apontadores (progressive disclosure).
- `docs/ARCHITECTURE.md`: arquitetura da solução (Cloudflare Pages + Worker + D1 + Turnstile + rate limit), endpoints API, e design de banco de dados.
- `docs/SURVEY_DESIGN.md`: metodologia de pesquisa, seleção de expressões, desenho de questionário, aleatorização, variáveis demográficas, análises estatísticas e vieses.
- `docs/FRONTEND.md`: implementação da SPA React (survey + results), comportamento do slider, fluxos de usuário, acessibilidade e integração API.
- `docs/API_SPEC.md`: contrato API, schemas Zod, validação, formato de erro, endpoints `/api/expressions/`, `/api/survey/`, `/api/results/`, e detalhes de Upsert.
- `docs/GETTING_STARTED.md`: comandos de dev e deploy, convenções de estilo.
- `schema.sql`: DDL de D1 (tabelas respondents, expressions, answers + seed de 28 expressões).

## Projeto

- Frontend: React (Vite), Cloudflare Pages estático.
- Backend: Cloudflare Worker TypeScript (Hono + Zod). API REST leve.
- Banco de dados: Cloudflare D1 (SQLite).
- Anti-spam: Cloudflare Turnstile + Rate Limiting + IP hash para re-submissões.

## Estrutura de pastas

```tree
prob-survey/
    ├── docs/
    │   ├── ARCHITECTURE.md        # system topology, infra, database schema
    │   ├── SURVEY_DESIGN.md       # methodology, expressions, statistics
    │   ├── FRONTEND.md            # screens, components, state, user flows
    │   └── API_SPEC.md            # endpoint contracts, Zod schemas, errors
    ├── src/
    │   ├── App.jsx                # React SPA (survey + results screens)
    │   └── main.jsx               # Vite entrypoint
    ├── worker/
    │   └── index.ts               # Cloudflare Worker (Hono + Zod + D1)
    ├── dist/                      # Vite build output (generated, gitignored)
    ├── schema.sql                 # D1 DDL + seed data (idempotent)
    ├── wrangler.toml              # Cloudflare Worker config + D1 binding
    ├── tsconfig.json              # TypeScript config for Worker
    ├── package.json               # All dependencies + scripts
    ├── vite.config.js             # Vite config (dev proxy for /api/*)
    ├── CLAUDE.md                  # Documentation index (read this first)
    └── README.md
```

## First Time Setup

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- Wrangler: `npm install -g wrangler`
- A Cloudflare account (free tier)

### Local dev (from a fresh clone)

```bash
# 1. Install dependencies (frontend + worker)
npm install

# 2. Set up local secrets
cp .dev.vars.example .dev.vars
# edit .dev.vars and fill in TURNSTILE_SECRET and IP_SALT

# 3. Initialize local D1 database
wrangler d1 execute prob-survey --local --file schema.sql

# 4. Start both servers (two terminals)
wrangler dev          # Worker on :8787
npm run dev           # Frontend on :5173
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
wrangler secret put TURNSTILE_SECRET
wrangler secret put IP_SALT
# IP_SALT: use a random string, e.g. $(openssl rand -hex 32)

# Add public site key to wrangler.toml [vars] and to .env:
# TURNSTILE_SITE_KEY = "0x..."
# VITE_TURNSTILE_SITE_KEY=0x...
```

See [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md) for the full step-by-step guide.

## Deploy

```bash
wrangler deploy
npm run build && wrangler pages deploy dist/
```

## Notas

- `CLAUDE.md` é o ponto de entrada para entendimento rápido de onde cada tema está documentado.
- A documentação mais técnica e detalhada está em `docs/`.
- O arquivo `schema.sql` é o schema operativo para D1 e deve ser executado antes da primeira deploy.

## Licença

O código-fonte original e a documentação técnica são licenciados sob a [Apache License 2.0](LICENSE). A licença não abrange dados de participantes, respostas individuais, credenciais, marcas ou serviços de terceiros.
