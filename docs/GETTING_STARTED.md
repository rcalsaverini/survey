# Getting Started

## Prerequisites

- [Node.js](https://nodejs.org/) 18+ (tested: v24.14.1)
- [uv](https://docs.astral.sh/uv/) (tested: 0.11.3) -- used to run pywrangler without a global install
- [Wrangler](https://developers.cloudflare.com/workers/wrangler/) 4+ -- install globally: `npm install -g wrangler` (tested: 4.80.0)
- pywrangler is invoked via `uvx --from workers-py pywrangler` (no global install needed; tested: 1.9.2)
- A Cloudflare account (free tier is sufficient)

## Project Structure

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

### Local environment

These steps take a fresh clone to a fully running local dev environment.

#### 1. Install prerequisites

Install [Node.js](https://nodejs.org/) 18+ and [uv](https://docs.astral.sh/uv/), then install Wrangler globally:

```bash
npm install -g wrangler
```

pywrangler does not need a global install -- it is invoked via `uvx` on demand.

#### 2. Install frontend dependencies

```bash
npm install
```

#### 3. Set up local secrets

```bash
cp .dev.vars.example .dev.vars
```

Open `.dev.vars` and fill in both values. For local dev, these can be placeholder strings (real Turnstile tokens are only needed for production). See the Secrets Policy section in `CLAUDE.md` for details.

#### 4. Initialize the local D1 database

```bash
wrangler d1 execute prob-survey --local --file schema.sql
```

This creates a local SQLite file under `.wrangler/state/v3/d1/` seeded with all 28 expressions. Re-run if you ever wipe that directory.

#### 5. Start the dev servers

In two separate terminals:

```bash
# Terminal 1: Python Worker (API) on http://localhost:8787
uvx --from workers-py pywrangler dev

# Terminal 2: React frontend on http://localhost:5173
npm run dev
```

The frontend proxies `/api/*` to the Worker automatically via `vite.config.js`.

---

### Cloudflare production infrastructure

One-time steps to set up the remote Cloudflare resources. Only needed for the first production deploy or when bootstrapping a new Cloudflare account.

#### 1. Authenticate

```bash
wrangler login
```

#### 2. Create the D1 database

```bash
wrangler d1 create prob-survey
```

Copy the `database_id` from the output and update `wrangler.toml`:

```toml
[[d1_databases]]
binding = "DB"
database_name = "prob-survey"
database_id = "<paste id here>"
```

#### 3. Initialize the remote database

```bash
wrangler d1 execute prob-survey --file schema.sql
```

#### 4. Create a Turnstile widget

In the Cloudflare dashboard: Turnstile > Add site. Choose "Invisible" mode. Copy the site key and the secret key.

#### 5. Set Worker secrets

Interactive prompts -- values are never stored in files:

```bash
uvx --from workers-py pywrangler secret put TURNSTILE_SECRET
uvx --from workers-py pywrangler secret put IP_SALT
```

For `IP_SALT`, use a random string (e.g. output of `openssl rand -hex 32`).

#### 6. Add the public site key to `wrangler.toml`

```toml
[vars]
TURNSTILE_SITE_KEY = "0x..."
```

#### 7. Add the public site key for the frontend build

Create a `.env` file (gitignored) for local builds, or set it in your CI environment:

```bash
VITE_TURNSTILE_SITE_KEY=0x...
```

---

## Local Development

Day-to-day commands once setup is complete.

### Frontend

```bash
npm run dev                    # Vite dev server on http://localhost:5173
```

### Worker

```bash
uvx --from workers-py pywrangler dev    # Python Worker on http://localhost:8787
```

The local D1 database lives under `.wrangler/state/v3/d1/` and persists between runs.

## Deployment

```bash
# Deploy the Worker (API)
uvx --from workers-py pywrangler deploy

# Build and deploy the frontend (static site)
npm run build
wrangler pages deploy dist/
```

Both can be automated via GitHub Actions. The Worker and Pages share the same Cloudflare domain: Pages serves static files, the Worker handles `/api/*` routes.

## Style Conventions

### Language

- All user-facing text is in Brazilian Portuguese.
- All code, comments, variable names, API keys, and documentation are in English.
- Portuguese appears only in data values (expression text, demographic option labels).

### Typography

- Never use em-dashes in any text (user-facing or documentation).
- Fonts: Source Sans 3 (body), Fraunces (headings), loaded from Google Fonts.

### Layout

- Mobile-first. Max-width 680px with 16px horizontal padding.
- All interactive elements have a minimum 44px touch target.
- Demographics grid: `repeat(auto-fit, minmax(200px, 1fr))`, collapses to single column on small screens.

### Color

- Background: `#f6f3ee`
- Cards: `#ffffff`
- Primary text: `#1c1917`
- Muted text: `#78716c`
- Accent: `#c2410c` (warm terracotta)
- Borders: `#e7e5e4`

### Components

- No component library. Plain HTML elements with inline styles.
- Native `<input type="range">` for sliders (uncontrolled: `defaultValue` + `onInput`).
- Native `<select>` for dropdowns.
- Charts are pure CSS (percentage-based positioning), no SVG or canvas.
