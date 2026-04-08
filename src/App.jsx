import { useState, useEffect, useRef } from "react";

// ---------------------------------------------------------------------------
// Demographic options -- values must match the API's closed lists exactly
// ---------------------------------------------------------------------------

const AGES = ["< 18", "18-24", "25-34", "35-44", "45-54", "55-64", "65+"];
const GENDERS = ["Masculino", "Feminino", "Não-binário", "Prefiro não dizer"];
const ESTADOS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA",
  "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN",
  "RO", "RR", "RS", "SC", "SE", "SP", "TO", "Fora do Brasil",
];
const EDUCATION = [
  "Ensino Fundamental", "Ensino Médio", "Superior incompleto",
  "Superior completo", "Pós-graduação",
];
const FIELDS = [
  "Exatas / Engenharia", "Saúde", "Humanas", "Biológicas",
  "Negócios / Economia", "Artes / Comunicação", "Outra",
];
const STATS = ["Nunca estudei", "Vi na escola/faculdade", "Uso no trabalho"];

const DEMO_SPLIT_OPTIONS = [
  { key: "age",               label: "Faixa etária",      values: AGES },
  { key: "gender",            label: "Gênero",            values: GENDERS },
  { key: "state",             label: "Estado",            values: ESTADOS },
  { key: "native_speaker",    label: "Português nativo?", values: ["Sim", "Não"] },
  { key: "education",         label: "Escolaridade",      values: EDUCATION },
  { key: "field",             label: "Área",              values: FIELDS },
  { key: "stats_familiarity", label: "Familiaridade",     values: STATS },
];

const GROUP_COLORS = ["#c2410c", "#0369a1", "#15803d", "#7c3aed", "#b45309", "#0e7490", "#be185d"];

const TURNSTILE_SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function debounce(fn, delay) {
  let timeout;
  return function(...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => fn(...args), delay);
  };
}

// ---------------------------------------------------------------------------
// Design tokens
// ---------------------------------------------------------------------------

const C = {
  bg: "#f6f3ee",
  card: "#fff",
  ink: "#1c1917",
  mut: "#78716c",
  acc: "#c2410c",
  bdr: "#e7e5e4",
  trk: "#d6d3d1",
  box: "rgba(194,65,12,.22)",
  boxS: "#c2410c",
  whisk: "#a8a29e",
  med: "#1c1917",
};

// ---------------------------------------------------------------------------
// Slider
// Two states: undefined (not yet touched) and active (has a value).
// Uncontrolled when active so the browser manages drag without React lag.
// ---------------------------------------------------------------------------

function Slider({ value, onChange }) {
  const steps = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100];
  const labelSteps = [0, 25, 50, 75, 100];
  const percent = value ?? 0;

  return (
    <div style={{ width: "100%", padding: "8px 0" }}>
      {/* Track and ticks */}
      <div style={{ position: "relative", height: 24, marginBottom: 20 }}>
        {/* Background track */}
        <div style={{
          position: "absolute", top: 10, left: 0, right: 0, height: 4,
          background: C.bdr, borderRadius: 2,
        }} />

        {/* Filled track */}
        <div style={{
          position: "absolute", top: 10, left: 0, height: 4,
          width: `${percent}%`, background: C.acc, borderRadius: 2,
        }} />

        {/* Tick marks and clickable areas */}
        {steps.map((step) => (
          <button
            key={step}
            onClick={(e) => { e.preventDefault(); onChange(step); }}
            onMouseDown={(e) => e.preventDefault()}
            onTouchStart={(e) => e.preventDefault()}
            tabIndex={-1}
            style={{
              position: "absolute", left: `${step}%`,
              top: 0, transform: "translateX(-50%)",
              width: 20, height: 20,
              background: "transparent", border: "none",
              cursor: "pointer", padding: 0,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            {/* Tick mark */}
            <div style={{
              width: 2, height: value === step ? 12 : 6,
              background: value === step ? C.acc : C.bdr,
              borderRadius: 1,
              transition: "all 0.1s",
            }} />
          </button>
        ))}

        {/* Labels below scale */}
        {labelSteps.map((step) => (
          <div
            key={`label-${step}`}
            style={{
              position: "absolute", left: `${step}%`,
              top: 20, transform: "translateX(-50%)",
              fontSize: 11, color: C.mut, fontVariantNumeric: "tabular-nums",
            }}
          >
            {step}%
          </div>
        ))}
      </div>

      {/* Value display */}
      <div style={{ textAlign: "center", fontSize: 14, fontWeight: 700, color: C.acc, fontVariantNumeric: "tabular-nums" }}>
        {value ?? "-"}%
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// BarChart
// Pure CSS box-and-whisker. Takes pre-computed stats from GET /api/results/.
// Whiskers are displayed as Q10-Q90 (the closest the API provides to Tukey
// whiskers without returning raw data).
// The optional myAnswers prop (Record<expression_id, value>) overlays the
// user's submitted values as downward triangle markers.
// ---------------------------------------------------------------------------

function BarChart({ stats, myAnswers }) {
  if (!stats || stats.length === 0) return null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {/* Axis labels */}
      <div style={{ position: "relative", height: 16, marginBottom: 2 }}>
        {[0, 25, 50, 75, 100].map(v => (
          <span key={v} style={{
            position: "absolute", left: `${v}%`, transform: "translateX(-50%)",
            fontSize: 10, color: C.mut, fontVariantNumeric: "tabular-nums",
          }}>
            {v}%
          </span>
        ))}
      </div>

      {stats.map(item => {
        const q = item.quantiles;
        const my = myAnswers?.[item.expression_id];

        return (
          <div key={item.expression_id}>
            <div style={{
              display: "flex", justifyContent: "space-between",
              alignItems: "baseline", marginBottom: 2, gap: 6,
            }}>
              <span style={{ fontSize: 13, fontWeight: 500, color: C.ink, lineHeight: 1.2 }}>
                {item.expression}
              </span>
              <span style={{ fontSize: 10, color: C.mut, flexShrink: 0 }}>n={item.n}</span>
            </div>

            <div style={{
              position: "relative", height: 26, background: C.bg,
              borderRadius: 4, border: `1px solid ${C.bdr}`,
            }}>
              {/* Grid lines at 25%, 50%, 75% */}
              {[25, 50, 75].map(v => (
                <div key={v} style={{
                  position: "absolute", left: `${v}%`, top: 0, bottom: 0,
                  width: 1, background: C.bdr,
                }} />
              ))}

              {/* Whisker line Q10-Q90 */}
              <div style={{
                position: "absolute", top: "50%", transform: "translateY(-50%)",
                left: `${q.q10}%`, width: `${Math.max(0, q.q90 - q.q10)}%`,
                height: 2, background: C.whisk, borderRadius: 1,
              }} />
              {/* Whisker caps */}
              <div style={{ position: "absolute", top: "20%", height: "60%", left: `${q.q10}%`, width: 1.5, background: C.whisk }} />
              <div style={{ position: "absolute", top: "20%", height: "60%", left: `${q.q90}%`, width: 1.5, background: C.whisk, transform: "translateX(-1px)" }} />

              {/* Box Q1-Q3 */}
              <div style={{
                position: "absolute", top: 3, bottom: 3,
                left: `${q.q25}%`, width: `${Math.max(0.5, q.q75 - q.q25)}%`,
                background: C.box, border: `1.5px solid ${C.boxS}`, borderRadius: 3,
              }} />

              {/* Median Q50 */}
              <div style={{
                position: "absolute", top: 2, bottom: 2, left: `${q.q50}%`,
                width: 2.5, background: C.med, borderRadius: 2, transform: "translateX(-1px)",
              }} />

              {/* User's answer: downward triangle */}
              {my != null && (
                <div style={{
                  position: "absolute", top: -6, left: `${my}%`,
                  transform: "translateX(-50%)",
                  width: 0, height: 0,
                  borderLeft: "5px solid transparent",
                  borderRight: "5px solid transparent",
                  borderTop: `7px solid ${C.acc}`,
                }} />
              )}

              {/* Outlier dots */}
              {item.outliers?.map((outlier, idx) => (
                <div
                  key={`outlier-${idx}`}
                  style={{
                    position: "absolute", left: `${outlier}%`, top: "50%",
                    transform: "translate(-50%, -50%)",
                    width: 4, height: 4,
                    background: C.acc, borderRadius: "50%", opacity: 0.6,
                  }}
                  title={`${outlier}%`}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// SplitBarChart
// Whiskers grouped by demographic category. One row per category per expression.
// ---------------------------------------------------------------------------

function SplitBarChart({ stats, splitData, splitField }) {
  if (!stats || stats.length === 0) return null;
  if (!splitData || Object.keys(splitData).length === 0) return null;

  const categories = Object.keys(splitData).sort();

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      {stats.map((item, exprIdx) => (
        <div key={item.expression_id}>
          {/* Expression header */}
          <div style={{
            display: "flex", justifyContent: "space-between",
            alignItems: "baseline", marginBottom: 10, gap: 6,
          }}>
            <span style={{ fontSize: 14, fontWeight: 600, color: C.ink }}>
              {item.expression}
            </span>
            <span style={{ fontSize: 10, color: C.mut, flexShrink: 0 }}>n={item.n}</span>
          </div>

          {/* Per-category rows */}
          {categories.map((cat, catIdx) => {
            const catData = splitData[cat];
            if (!catData || !catData.stats || !catData.stats[item.expression_id]) return null;

            const q = catData.stats[item.expression_id].quantiles;
            const color = GROUP_COLORS[catIdx % GROUP_COLORS.length];

            return (
              <div key={`${item.expression_id}-${cat}`} style={{
                display: "flex", alignItems: "center", gap: 8, marginBottom: 6, fontSize: 12,
              }}>
                {/* Category label */}
                <span style={{ width: 90, textAlign: "right", color: C.mut, fontVariantNumeric: "tabular-nums" }}>
                  {cat}
                </span>

                {/* Whisker bar */}
                <div style={{
                  position: "relative", height: 16, background: C.bg,
                  borderRadius: 3, border: `0.5px solid ${C.bdr}`, flex: 1,
                }}>
                  {/* Whisker line Q10-Q90 */}
                  <div style={{
                    position: "absolute", top: "50%", transform: "translateY(-50%)",
                    left: `${q.q10}%`, width: `${Math.max(0, q.q90 - q.q10)}%`,
                    height: 1.5, background: color, opacity: 0.5, borderRadius: 0.5,
                  }} />

                  {/* Box Q25-Q75 */}
                  <div style={{
                    position: "absolute", top: 1, bottom: 1,
                    left: `${q.q25}%`, width: `${Math.max(0.5, q.q75 - q.q25)}%`,
                    background: color, opacity: 0.3, border: `1px solid ${color}`, borderRadius: 2,
                  }} />

                  {/* Median Q50 */}
                  <div style={{
                    position: "absolute", top: 1, bottom: 1, left: `${q.q50}%`,
                    width: 2, background: color, borderRadius: 1, transform: "translateX(-1px)",
                  }} />
                </div>

                {/* Count */}
                <span style={{ width: 40, textAlign: "right", color: C.mut, fontVariantNumeric: "tabular-nums" }}>
                  n={catData.n}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// DemoHistogram
// Vertical bars showing respondent counts per category
// ---------------------------------------------------------------------------

function DemoHistogram({ splitData }) {
  if (!splitData || Object.keys(splitData).length === 0) return null;

  const categories = Object.keys(splitData).sort();
  const counts = categories.map(cat => splitData[cat].n);
  const maxCount = Math.max(...counts, 1); // Ensure at least 1 to avoid division by zero

  return (
    <div style={{ marginTop: 20 }}>
      <h4 style={{ fontSize: 13, fontWeight: 600, color: C.ink, marginBottom: 12 }}>
        Distribuição de respondentes
      </h4>
      <div style={{
        display: "flex", alignItems: "flex-end", gap: 8, height: 140, padding: "8px 0",
      }}>
        {categories.map((cat, idx) => {
          const count = counts[idx];
          const barHeightPercent = (count / maxCount) * 100;
          const barHeightPx = Math.max(8, (barHeightPercent / 100) * 120); // Min 8px bar, scale to 120px max

          return (
            <div key={cat} style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, gap: 3 }}>
              {/* Count label above bar */}
              <span style={{ fontSize: 11, color: C.ink, fontVariantNumeric: "tabular-nums", height: 14, fontWeight: 500 }}>
                {count}
              </span>

              {/* Bar */}
              <div style={{
                width: "100%", height: `${barHeightPx}px`, background: C.acc, borderRadius: 3, opacity: 0.8,
              }} />

              {/* Category label below bar */}
              <span style={{
                fontSize: 10, color: C.mut, textAlign: "center", wordBreak: "break-word",
                maxWidth: "100%", fontVariantNumeric: "tabular-nums", lineHeight: 1.2,
              }}>
                {cat.length > 10 ? cat.substring(0, 10) + "…" : cat}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

const EMPTY_DEMOGRAPHICS = {
  age: "", gender: "", state: "", native_speaker: "",
  education: "", field: "", stats_familiarity: "",
};

export default function App() {
  const [screen, setScreen] = useState("survey");

  // Expressions from GET /api/expressions/, shuffled once on mount
  const [shuffled, setShuffled] = useState([]);
  const [expressions, setExpressions] = useState([]);
  const [loadingExprs, setLoadingExprs] = useState(true);

  // Survey state
  const [answers, setAnswers] = useState({});  // Record<expression_id (int), value (int)>
  const [demographics, setDemographics] = useState(EMPTY_DEMOGRAPHICS);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Results from GET /api/results/
  const [results, setResults] = useState(null);
  const [loadingResults, setLoadingResults] = useState(false);

  // Post-submit state
  const [myAnswers, setMyAnswers] = useState(null);   // answers at submit time
  const [showMyAnswers, setShowMyAnswers] = useState(true);
  const [totalCount, setTotalCount] = useState(null);
  const [alreadyAnswered, setAlreadyAnswered] = useState(false);

  // Demographic split state
  const [splitBy, setSplitBy] = useState(null);  // null = no split, or field key
  const [splitData, setSplitData] = useState({}); // { categoryValue: { n, stats: { expr_id: { quantiles } } } }
  const [loadingSplit, setLoadingSplit] = useState(false);

  // Turnstile
  const turnstileContainerRef = useRef(null);
  const turnstileToken = useRef(null);

  // -------------------------------------------------------------------------
  // On mount: fetch expressions + response count, check localStorage
  // -------------------------------------------------------------------------

  useEffect(() => {
    fetch("/api/expressions/")
      .then(r => r.json())
      .then(data => {
        setExpressions(data.expressions);
        setShuffled(shuffle(data.expressions));
        setLoadingExprs(false);
      })
      .catch(() => setLoadingExprs(false));

    fetch("/api/results/")
      .then(r => r.json())
      .then(data => setTotalCount(data.count))
      .catch(() => {});

    if (localStorage.getItem("respondent_id")) {
      setAlreadyAnswered(true);
    }
  }, []);

  // -------------------------------------------------------------------------
  // Turnstile: load script and render invisible widget
  // -------------------------------------------------------------------------

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileContainerRef.current) return;

    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);

    script.onload = () => {
      window.turnstile?.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        appearance: "interaction-only",
        callback: token => { turnstileToken.current = token; },
      });
    };

    return () => {
      try { document.head.removeChild(script); } catch { /* already removed */ }
    };
  }, []);

  // Load split data when splitBy changes
  useEffect(() => {
    loadSplitData(splitBy);
  }, [splitBy]);

  // Debounced slider onChange: only update state after drag stops
  const debouncedSetAnswer = useRef(null);
  useEffect(() => {
    debouncedSetAnswer.current = debounce((exprId, value) => {
      setAnswers(prev => ({ ...prev, [exprId]: value }));
    }, 50);
  }, []);

  // -------------------------------------------------------------------------
  // Derived values
  // -------------------------------------------------------------------------

  const answeredCount = Object.keys(answers).length;
  const allAnswered = expressions.length > 0 && answeredCount === expressions.length;

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const loadResults = async () => {
    setLoadingResults(true);
    try {
      const r = await fetch("/api/results/");
      const data = await r.json();
      setResults(data);
      setTotalCount(data.count);
    } catch {
      // Results unavailable; leave state as-is
    } finally {
      setLoadingResults(false);
    }
  };

  const loadSplitData = async (field) => {
    if (!field) {
      setSplitData({});
      return;
    }

    setLoadingSplit(true);
    const fieldConfig = DEMO_SPLIT_OPTIONS.find(d => d.key === field);
    if (!fieldConfig) {
      setLoadingSplit(false);
      return;
    }

    try {
      const promises = fieldConfig.values.map(value =>
        fetch(`/api/results/?${field}=${encodeURIComponent(value)}`)
          .then(r => r.json())
          .then(data => ({ value, data }))
          .catch(() => ({ value, data: null }))
      );

      const results = await Promise.all(promises);
      const organized = {};

      results.forEach(({ value, data }) => {
        if (data && data.stats && data.stats.length > 0) {
          const statsById = {};
          const categoryCount = data.stats[0].n; // All expressions should have same n for this category
          data.stats.forEach(s => {
            statsById[s.expression_id] = { quantiles: s.quantiles };
          });
          organized[value] = { n: categoryCount, stats: statsById };
        }
      });

      setSplitData(organized);
    } catch {
      setSplitData({});
    } finally {
      setLoadingSplit(false);
    }
  };

  const handleSubmit = async () => {
    if (!allAnswered || submitting) return;
    setSubmitting(true);
    setSubmitError(null);

    const respondentId = localStorage.getItem("respondent_id");

    const payload = {
      respondent_id: respondentId || null,
      turnstile_token: turnstileToken.current || "",
      demographics: Object.fromEntries(
        Object.entries(demographics).map(([k, v]) => [k, v || null])
      ),
      survey: expressions.map(e => ({
        expression_id: e.expression_id,
        probability_estimate: answers[e.expression_id],
      })),
    };

    try {
      const r = await fetch("/api/survey/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json();

      if (!r.ok) {
        setSubmitError(data.detail || data.error || "Erro ao enviar. Tente novamente.");
        setSubmitting(false);
        return;
      }

      localStorage.setItem("respondent_id", data.respondent_id);
      setMyAnswers({ ...answers });
      setTotalCount(data.count);
      setShowMyAnswers(true);
      setScreen("thanks");
      loadResults();
    } catch {
      setSubmitError("Erro de conexão. Verifique sua conexão e tente novamente.");
    }

    setSubmitting(false);
  };

  const goTo = s => {
    setScreen(s);
    if (s === "results" && !results) loadResults();
  };

  // -------------------------------------------------------------------------
  // Shared card wrapper
  // -------------------------------------------------------------------------

  const Card = ({ children, style = {} }) => (
    <div style={{ background: C.card, borderRadius: 12, border: `1px solid ${C.bdr}`, ...style }}>
      {children}
    </div>
  );

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.ink, fontFamily: "'Source Sans 3',system-ui,sans-serif" }}>
      <link
        href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@300;400;500;600;700&family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&display=swap"
        rel="stylesheet"
      />
      <style>{`
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { -webkit-font-smoothing: antialiased; }
        input[type=range] { cursor: pointer; }
      `}</style>

      {/* Header / nav */}
      <header style={{
        position: "sticky", top: 0, zIndex: 50,
        background: C.bg, borderBottom: `1px solid ${C.bdr}`, padding: "10px 0",
      }}>
        <div style={{
          maxWidth: 680, margin: "0 auto", padding: "0 16px",
          display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8,
        }}>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ fontFamily: "Fraunces,Georgia,serif", fontSize: 17, fontWeight: 700, letterSpacing: "-.02em" }}>
              Pesquisa de Probabilidade
            </h1>
            <p style={{ fontSize: 11, color: C.mut }}>Expressões probabilísticas em português</p>
          </div>
          <nav style={{ display: "flex", gap: 4, flexShrink: 0 }}>
            {[["survey", "Pesquisa"], ["results", "Resultados"]].map(([s, label]) => {
              const active = screen === s || (screen === "thanks" && s === "results");
              return (
                <button key={s} onClick={() => goTo(s)} style={{
                  padding: "5px 14px", border: "none", borderRadius: 6, cursor: "pointer",
                  fontSize: 13, fontWeight: 600, transition: "all .15s",
                  background: active ? C.acc : "transparent",
                  color: active ? "#fff" : C.mut,
                }}>
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main style={{
        maxWidth: 680, margin: "0 auto",
        padding: "16px 16px 80px",
        display: "flex", flexDirection: "column", gap: 16,
      }}>

        {/* ================================================================
            SURVEY SCREEN
        ================================================================ */}
        {screen === "survey" && (<>

          {/* Intro card */}
          <Card style={{ padding: 20 }}>
            <h2 style={{ fontFamily: "Fraunces,Georgia,serif", fontSize: 20, fontWeight: 700, marginBottom: 10, letterSpacing: "-.01em" }}>
              Como você quantifica a incerteza?
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: C.mut, marginBottom: 8 }}>
              Quando alguém diz "provavelmente", que número vem na sua cabeça? 70%? 85%? 50%?
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: C.mut, marginBottom: 8 }}>
              Essa pesquisa investiga como falantes de português mapeiam expressões do dia a dia
              para valores numéricos de probabilidade. Expressões como "é batata", "vai saber" ou
              "nem a pau" carregam uma noção intuitiva de chance, mas cada pessoa pode interpretar
              de um jeito diferente.
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: C.mut, marginBottom: 8 }}>
              São {expressions.length || 28} expressões. Para cada uma, arraste o controle para
              o valor entre 0% e 100% que você associa a ela. Não existe resposta certa.
            </p>
            <p style={{ fontSize: 14, lineHeight: 1.7, color: C.mut }}>
              No final, você vê como suas respostas se comparam com as dos outros participantes.
            </p>
            {alreadyAnswered && (
              <div style={{
                marginTop: 14, padding: "10px 14px", borderRadius: 8,
                background: "#fef3c7", border: "1px solid #fde68a",
                fontSize: 13, color: "#92400e", fontWeight: 500,
              }}>
                Você já participou antes. Pode responder de novo para atualizar suas respostas.
              </div>
            )}
            {totalCount != null && totalCount > 0 && (
              <p style={{ fontSize: 13, color: C.acc, marginTop: 12, fontWeight: 600 }}>
                {totalCount} {totalCount === 1 ? "resposta" : "respostas"} até agora
              </p>
            )}
          </Card>

          {/* Expressions card */}
          <Card style={{ padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8, padding: "0 4px" }}>
              <h3 style={{ fontFamily: "Fraunces,Georgia,serif", fontSize: 15, fontWeight: 600 }}>
                Expressões
              </h3>
              <span style={{ fontSize: 12, color: C.mut, fontVariantNumeric: "tabular-nums" }}>
                {answeredCount}/{expressions.length}
              </span>
            </div>

            {/* Progress bar */}
            <div style={{ height: 3, borderRadius: 2, background: C.trk, marginBottom: 14 }}>
              <div style={{
                height: 3, borderRadius: 2, background: C.acc, transition: "width .25s",
                width: expressions.length ? `${(answeredCount / expressions.length) * 100}%` : "0%",
              }} />
            </div>

            {loadingExprs ? (
              <p style={{ fontSize: 14, color: C.mut, padding: "16px 4px" }}>
                Carregando expressões...
              </p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {shuffled.map((expr, i) => (
                  <div key={expr.expression_id} style={{
                    padding: 10, borderRadius: 8,
                    background: i % 2 === 0 ? C.bg : "transparent",
                  }}>
                    <div style={{
                      fontSize: 14, fontWeight: 500, marginBottom: 4, lineHeight: 1.3,
                      color: answers[expr.expression_id] != null ? C.ink : C.mut,
                    }}>
                      <span style={{ color: C.mut, fontSize: 12, marginRight: 5 }}>{i + 1}.</span>
                      "{expr.expression}"
                    </div>
                    <Slider
                      value={answers[expr.expression_id] ?? null}
                      onChange={v => debouncedSetAnswer.current(expr.expression_id, v)}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Demographics card */}
          <Card style={{ padding: 20 }}>
            <h3 style={{ fontFamily: "Fraunces,Georgia,serif", fontSize: 15, fontWeight: 600, marginBottom: 4 }}>
              Sobre você{" "}
              <span style={{ fontWeight: 400, fontSize: 13, color: C.mut }}>(opcional)</span>
            </h3>
            <p style={{ fontSize: 12, color: C.mut, marginBottom: 14 }}>
              Para análise de variação demográfica, regional e por familiaridade com probabilidade.
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
              {[
                { label: "Faixa etária",                    key: "age",               opts: AGES },
                { label: "Gênero",                          key: "gender",            opts: GENDERS },
                { label: "Estado",                          key: "state",             opts: ESTADOS },
                { label: "Português nativo?",               key: "native_speaker",    opts: ["Sim", "Não"] },
                { label: "Escolaridade",                    key: "education",         opts: EDUCATION },
                { label: "Área de formação/atuação",        key: "field",             opts: FIELDS },
                { label: "Familiaridade com probabilidade", key: "stats_familiarity", opts: STATS },
              ].map(f => (
                <div key={f.key}>
                  <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.ink, marginBottom: 5 }}>
                    {f.label}
                  </label>
                  <select
                    value={demographics[f.key]}
                    onChange={e => setDemographics(prev => ({ ...prev, [f.key]: e.target.value }))}
                    style={{
                      width: "100%", padding: "9px 12px", borderRadius: 8,
                      border: `1px solid ${C.bdr}`, fontSize: 14, minHeight: 44,
                      background: C.bg, color: C.ink, appearance: "auto",
                    }}
                  >
                    <option value="">Selecionar</option>
                    {f.opts.map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </Card>

          {/* Submit error */}
          {submitError && (
            <div style={{
              padding: "12px 16px", borderRadius: 8,
              background: "#fef2f2", border: "1px solid #fecaca",
              fontSize: 14, color: "#991b1b",
            }}>
              {submitError}
            </div>
          )}

          {/* Turnstile invisible widget */}
          <div ref={turnstileContainerRef} />

          {/* Submit button */}
          <button
            onClick={handleSubmit}
            disabled={!allAnswered || submitting}
            style={{
              width: "100%", padding: 14, borderRadius: 10, border: "none",
              fontSize: 15, fontWeight: 700, transition: "all .2s",
              cursor: allAnswered && !submitting ? "pointer" : "not-allowed",
              background: allAnswered ? C.acc : C.trk,
              color: allAnswered ? "#fff" : C.mut,
              boxShadow: allAnswered ? "0 4px 16px rgba(194,65,12,.25)" : "none",
            }}
          >
            {submitting
              ? "Enviando..."
              : allAnswered
                ? "Enviar respostas"
                : `Responda todas as expressões (${answeredCount}/${expressions.length})`}
          </button>
        </>)}

        {/* ================================================================
            THANKS SCREEN
        ================================================================ */}
        {screen === "thanks" && (<>
          <Card style={{ padding: "24px 20px", textAlign: "center" }}>
            <div style={{
              width: 48, height: 48, borderRadius: "50%", background: "#dcfce7",
              display: "inline-flex", alignItems: "center", justifyContent: "center", marginBottom: 12,
            }}>
              <span style={{ fontSize: 24, lineHeight: 1 }}>✓</span>
            </div>
            <h2 style={{ fontFamily: "Fraunces,Georgia,serif", fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
              Valeu!
            </h2>
            <p style={{ fontSize: 14, color: C.mut, lineHeight: 1.5, marginBottom: 14 }}>
              Resposta registrada.
              {totalCount != null && ` Você foi o participante número ${totalCount}.`}
            </p>
            <button
              onClick={() => setShowMyAnswers(v => !v)}
              style={{
                padding: "7px 18px", borderRadius: 8, cursor: "pointer",
                border: `1.5px solid ${C.acc}`, fontSize: 13, fontWeight: 600,
                background: showMyAnswers ? C.acc : "transparent",
                color: showMyAnswers ? "#fff" : C.acc, transition: "all .15s",
              }}
            >
              {showMyAnswers ? "Ocultar minhas respostas" : "Mostrar minhas respostas"}
            </button>
          </Card>

          <Card style={{ padding: "16px 14px" }}>
            <p style={{ fontSize: 11, color: C.mut, marginBottom: 12, lineHeight: 1.4, padding: "0 4px" }}>
              Caixa = Q1-Q3 · Traço = mediana · Bigodes = Q10-Q90
              {showMyAnswers && <span style={{ color: C.acc, fontWeight: 600 }}> · ▼ sua resposta</span>}
            </p>
            {loadingResults ? (
              <p style={{ fontSize: 14, color: C.mut }}>Carregando resultados...</p>
            ) : results ? (
              <BarChart stats={results.stats} myAnswers={showMyAnswers ? myAnswers : null} />
            ) : null}
          </Card>
        </>)}

        {/* ================================================================
            RESULTS SCREEN
        ================================================================ */}
        {screen === "results" && (<>
          <Card style={{ padding: 20 }}>
            <h2 style={{ fontFamily: "Fraunces,Georgia,serif", fontSize: 20, fontWeight: 700, marginBottom: 6 }}>
              Resultados
            </h2>
            <p style={{ fontSize: 14, color: C.mut, lineHeight: 1.5 }}>
              {loadingResults
                ? "Carregando..."
                : results == null
                  ? "Sem dados."
                  : results.count === 0
                    ? "Nenhuma resposta ainda."
                    : `${results.count} resposta${results.count !== 1 ? "s" : ""} - ordenadas por mediana.`}
            </p>
          </Card>

          {!loadingResults && results && results.count > 0 && (
            <>
              {/* Split by dropdown */}
              <Card style={{ padding: 16 }}>
                <label style={{ display: "block", fontSize: 13, fontWeight: 600, color: C.ink, marginBottom: 8 }}>
                  Dividir por demografia:
                </label>
                <select
                  value={splitBy || ""}
                  onChange={e => setSplitBy(e.target.value || null)}
                  style={{
                    width: "100%", padding: "9px 12px", borderRadius: 8,
                    border: `1px solid ${C.bdr}`, fontSize: 14, minHeight: 44,
                    background: C.bg, color: C.ink, appearance: "auto",
                  }}
                >
                  <option value="">Sem filtro</option>
                  {DEMO_SPLIT_OPTIONS.map(d => (
                    <option key={d.key} value={d.key}>{d.label}</option>
                  ))}
                </select>
              </Card>

              {/* Chart section */}
              <Card style={{ padding: "16px 14px" }}>
                <p style={{ fontSize: 11, color: C.mut, marginBottom: 12, lineHeight: 1.4, padding: "0 4px" }}>
                  Caixa = Q1-Q3 · Traço = mediana · Bigodes = Q10-Q90
                </p>

                {splitBy && loadingSplit ? (
                  <p style={{ fontSize: 14, color: C.mut, padding: "16px 0" }}>
                    Carregando dados...
                  </p>
                ) : splitBy && Object.keys(splitData).length > 0 ? (
                  <>
                    <SplitBarChart stats={results.stats} splitData={splitData} splitField={splitBy} />
                    <DemoHistogram splitData={splitData} />
                  </>
                ) : !splitBy ? (
                  <BarChart stats={results.stats} myAnswers={null} />
                ) : (
                  <p style={{ fontSize: 14, color: C.mut }}>Sem dados para este filtro.</p>
                )}
              </Card>
            </>
          )}

          {!loadingResults && results && results.count === 0 && (
            <Card style={{ padding: "40px 20px", textAlign: "center" }}>
              <p style={{ fontSize: 14, color: C.mut, marginBottom: 14 }}>
                Seja o primeiro a participar!
              </p>
              <button
                onClick={() => setScreen("survey")}
                style={{
                  padding: "10px 22px", borderRadius: 8, border: "none",
                  background: C.acc, color: "#fff", fontSize: 14, fontWeight: 600, cursor: "pointer",
                }}
              >
                Ir para a pesquisa
              </button>
            </Card>
          )}
        </>)}
      </main>

      <footer style={{
        borderTop: `1px solid ${C.bdr}`, padding: "14px 16px",
        textAlign: "center", fontSize: 11, color: C.mut, lineHeight: 1.5,
      }}>
        Inspirado por{" "}
        <a
          href="https://www.probabilitysurvey.com/"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: C.acc, textDecoration: "none" }}
        >
          probabilitysurvey.com
        </a>
        {" "}(Mauboussin et al.) e Mosteller & Youtz (1990).
      </footer>
    </div>
  );
}
