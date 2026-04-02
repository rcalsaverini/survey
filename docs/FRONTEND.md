# FRONTEND

## Stack

- React SPA (Vite)
- Single-page app with client-side routing (hash-based: `#survey`, `#results`)
- No external state library (useState/useEffect only; state is shallow enough)
- No component library; plain HTML elements + inline styles
- Fonts: Source Sans 3 (body), Fraunces (headings), loaded via Google Fonts
- Color accent: `#c2410c`
- Max-width: 680px, padding 16px. Mobile-first.

## Screens

### 1. SurveyScreen (`#survey`, default)

The main screen. Four sections stacked vertically:

#### 1.1 Intro Card

Static text explaining the survey (see SURVEY_DESIGN.md section 1 for copy). All user-facing copy is in Portuguese. Shows:

- Total response count (fetched from `GET /results/` on mount, just the `count` field).
- Repeat warning if `localStorage.getItem("respondent_id")` exists. Warns user they already responded but allows re-submission.

#### 1.2 Expressions Card

- On mount, fetch `GET /expressions/`. Shuffle the returned array client-side using Fisher-Yates. Store shuffled order in state (stable for the session; does not re-shuffle on re-render).
- Render each expression as a row: index number + quoted expression text + slider.
- Progress bar at the top: `{answeredCount}/{totalCount}` with a thin colored fill bar.
- Rows alternate background color (subtle zebra striping).

**Slider component** has two states:

| State                       | Renders                                                                      | Interaction                                       |
|-----------------------------|------------------------------------------------------------------------------|---------------------------------------------------|
| Undefined (not yet touched) | Dashed border placeholder with hint text                                     | Click/tap sets value to 50, transitions to Active |
| Active (has value)          | Native `<input type="range">` with `defaultValue` + `onInput` (uncontrolled) | Browser handles drag natively on all devices      |

- Value display: right-aligned, bold, tabular-nums, shows `{value}%` or a dash when undefined.
- `accentColor` set to the app accent color.
- Min touch target: 44px height.
- The slider is **uncontrolled** (`defaultValue` + `onInput`, not `value` + `onChange`) so the browser manages drag state without React re-render lag.

**State:** `answers: Record<number, number | undefined>` keyed by `expression_id`.

#### 1.3 Demographics Card

Optional section with dropdowns. Grid layout: `repeat(auto-fit, minmax(200px, 1fr))` collapses to single column on mobile.

Fields and allowed values (displayed in Portuguese, stored as strings):

| Label (PT)                      | API key             | Options                                                                                                                    |
|---------------------------------|---------------------|----------------------------------------------------------------------------------------------------------------------------|
| Faixa etaria                    | `age`               | < 18, 18-24, 25-34, 35-44, 45-54, 55-64, 65+                                                                               |
| Genero                          | `gender`            | Masculino, Feminino, Nao-binario, Prefiro nao dizer                                                                        |
| Estado                          | `state`             | AC, AL, AM, AP, BA, CE, DF, ES, GO, MA, MG, MS, MT, PA, PB, PE, PI, PR, RJ, RN, RO, RR, RS, SC, SE, SP, TO, Fora do Brasil |
| Portugues nativo?               | `native_speaker`    | Sim, Nao                                                                                                                   |
| Escolaridade                    | `education`         | Ensino Fundamental, Ensino Medio, Superior incompleto, Superior completo, Pos-graduacao                                    |
| Area de formacao                | `field`             | Exatas / Engenharia, Saude, Humanas, Biologicas, Negocios / Economia, Artes / Comunicacao, Outra                           |
| Familiaridade com probabilidade | `stats_familiarity` | Nunca estudei, Vi na escola/faculdade, Uso no trabalho                                                                     |

Each renders as a `<select>` with a blank default option. All are optional (empty string = not provided, sent as `null` to API).

**State:** `demographics: Record<string, string>`.

#### 1.4 Submit Button

- Disabled until all 28 expressions have a value.
- On click:
  1. Get Turnstile token (via Turnstile widget callback).
  2. Build payload per API_SPEC.md `POST /survey/`.
  3. Include `respondent_id` from localStorage if present, else `null`.
  4. `POST /api/survey/`.
  5. On 200: save returned `respondent_id` to localStorage. Store submitted answers in component state for comparison view. Navigate to ThanksScreen.
  6. On 4xx/5xx: show inline error message above button. Do not navigate.

#### Turnstile Widget

Rendered at the bottom of the survey form using Cloudflare's script tag. Mode: `interaction-only` (invisible unless challenge is needed). The widget provides a token via callback which is included in the submit payload. Site key is a build-time environment variable (`VITE_TURNSTILE_SITE_KEY`).

### 2. ThanksScreen

Shown after successful submission. Not a separate route; it replaces SurveyScreen content in state.

- Confirmation message with checkmark icon and response count.
- Toggle button: "Show my answers" / "Hide my answers". When active, the results chart overlays the user's submitted values as triangle markers on each bar.
- Below the toggle, renders the same ResultsChart component used in ResultsScreen, with the optional `myAnswers` prop.

### 3. ResultsScreen (`#results`)

- On mount, fetch `GET /results/` (no filters initially).
- Show total response count.
- Render a BarChart component with one horizontal bar per expression, sorted by median descending.

#### BarChart Component

Pure CSS (no SVG, no canvas). Each expression is a row:

```
[Expression text]                    [n=48]
|----[====|====]-------------|
0%   25%  50%  75%          100%
```

Where:

- Thin horizontal line = whisker (from whisker_low to whisker_high)
- Vertical caps at whisker ends
- Filled box = Q1 to Q3
- Thick vertical line inside box = median
- Optional triangle marker above = user's own answer (when `myAnswers` prop provided)

All positioning uses CSS `left` and `width` as percentages, so the chart is fully responsive without horizontal scroll.

Grid lines at 25%, 50%, 75% as light vertical dividers. Axis labels at 0%, 25%, 50%, 75%, 100% above the chart.

#### Future: Demographic Filters

Not in v1. Planned as a filter bar above the chart with dropdowns matching the demographic fields. Each selection adds a query param to the `GET /results/` call and re-fetches.

## State Management

No global store. Each screen manages its own state via `useState`. Data flow:

```tree
SurveyScreen
  ├── answers: Record<number, number | undefined>    (slider values)
  ├── demographics: Record<string, string>            (dropdown values)
  ├── expressions: Expression[]                       (from API, shuffled)
  ├── submitting: boolean
  └── mySubmittedAnswers: Record<number, number> | null  (set on successful submit)

ResultsScreen
  ├── aggregatedData: ResultsResponse | null          (from API)
  └── loading: boolean
```

The `respondent_id` lives in localStorage only, not in React state. It persists across sessions.

## API Integration

All API calls go to the Worker. In development, Vite proxies `/api/*` to the local Worker dev server. In production, the Worker and Pages share the same domain (Pages serves static files, Worker handles `/api/*` routes).

| Action           | Method | Endpoint            | When                                               |
|------------------|--------|---------------------|----------------------------------------------------|
| Load expressions | GET    | `/api/expressions/` | SurveyScreen mount                                 |
| Submit survey    | POST   | `/api/survey/`      | Submit button click                                |
| Load results     | GET    | `/api/results/`     | ResultsScreen mount, ThanksScreen mount            |
| Load count only  | GET    | `/api/results/`     | SurveyScreen mount (extract `count` from response) |

Error handling: all fetches wrapped in try/catch. Network errors show a generic retry message. 4xx errors show the `error` field from the JSON response body. No automatic retries.

## Accessibility

- All sliders are native `<input type="range">`, inheriting browser accessibility (keyboard arrow keys, screen reader labels).
- All dropdowns are native `<select>`.
- Color contrast: accent `#c2410c` on `#f6f3ee` background meets WCAG AA for large text.
- Touch targets: minimum 44px on all interactive elements.
- No animations that could trigger motion sensitivity (prefers-reduced-motion not needed; there are no animations beyond CSS transitions on bar widths).
