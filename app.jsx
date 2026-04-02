import { useState, useEffect, useCallback, useMemo, useRef } from "react";

const EXPR = [
  { id: "com_certeza", t: "Com certeza" },
  { id: "e_batata", t: "É batata" },
  { id: "pode_apostar", t: "Pode apostar" },
  { id: "sem_sombra", t: "Sem sombra de dúvida" },
  { id: "ta_garantido", t: "Tá garantido" },
  { id: "muito_provavel", t: "Muito provavelmente" },
  { id: "quase_certo", t: "Quase certo" },
  { id: "tudo_indica", t: "Tudo indica que sim" },
  { id: "grandes_chances", t: "Grandes chances" },
  { id: "provavelmente", t: "Provavelmente" },
  { id: "e_provavel", t: "É provável" },
  { id: "deve_ser", t: "Deve ser" },
  { id: "acho_que_sim", t: "Acho que sim" },
  { id: "capaz", t: "Capaz" },
  { id: "vai_saber", t: "Vai saber" },
  { id: "pode_ser", t: "Pode ser que sim, pode ser que não" },
  { id: "vai_que", t: "Vai que..." },
  { id: "acho_dificil", t: "Acho difícil" },
  { id: "duvido", t: "Duvido" },
  { id: "sei_nao", t: "Sei não, hein" },
  { id: "dificilmente", t: "Dificilmente" },
  { id: "duvido_muito", t: "Duvido muito" },
  { id: "so_milagre", t: "Só um milagre" },
  { id: "impossivel", t: "Impossível" },
  { id: "nem_a_pau", t: "Nem a pau" },
  { id: "de_jeito_nenhum", t: "De jeito nenhum" },
  { id: "vaca_tussa", t: "Nem que a vaca tussa" },
  { id: "cavalinho", t: "Pode tirar o cavalinho da chuva" },
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const ESTADOS = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT",
  "PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO",
  "Fora do Brasil",
];
const AGES = ["< 18","18–24","25–34","35–44","45–54","55–64","65+"];
const ESCOLARIDADE = [
  "Ensino Fundamental",
  "Ensino Médio",
  "Superior incompleto",
  "Superior completo",
  "Pós-graduação",
];
const AREAS = [
  "Exatas / Engenharia",
  "Saúde",
  "Humanas",
  "Biológicas",
  "Negócios / Economia",
  "Artes / Comunicação",
  "Outra",
];
const FAMILIARIDADE = [
  "Nunca estudei",
  "Vi na escola/faculdade",
  "Uso no trabalho",
];

const DB = {
  async load() {
    try { const r = await window.storage.get("prob-sv4", true); return r?.value ? JSON.parse(r.value) : []; }
    catch { return []; }
  },
  async save(responses) { await window.storage.set("prob-sv4", JSON.stringify(responses), true); },
};

function boxplot(vals) {
  if (!vals || vals.length < 3) return null;
  const s = [...vals].sort((a,b) => a-b), n = s.length;
  const med = n%2 ? s[(n-1)/2] : (s[n/2-1]+s[n/2])/2;
  const lo = s.slice(0,Math.floor(n/2)), hi = s.slice(Math.ceil(n/2));
  const q = a => a.length%2 ? a[(a.length-1)/2] : (a[a.length/2-1]+a[a.length/2])/2;
  const q1 = q(lo), q3 = q(hi), iqr = q3-q1;
  const wL = s.find(v => v >= q1-1.5*iqr) ?? s[0];
  const wH = [...s].reverse().find(v => v <= q3+1.5*iqr) ?? s[n-1];
  return { med, q1, q3, wL, wH, n };
}

const C = {
  bg:"#f6f3ee", card:"#fff", ink:"#1c1917", mut:"#78716c",
  acc:"#c2410c", bdr:"#e7e5e4", trk:"#d6d3d1", whi:"#fff",
  box:"rgba(194,65,12,.22)", boxS:"#c2410c", whisk:"#a8a29e", med:"#1c1917",
};

function Slider({ value, onChange }) {
  if (value == null) {
    return (
      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
        <button
          type="button"
          onClick={() => onChange(50)}
          style={{
            flex:1, height:40, borderRadius:6, cursor:"pointer", border:`1px dashed ${C.trk}`,
            background:"transparent", fontSize:13, color:C.mut,
          }}
        >
          toque para definir
        </button>
        <span style={{ minWidth:40, textAlign:"right", fontWeight:700, fontSize:15, color:C.mut }}>–</span>
      </div>
    );
  }

  return (
    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
      <input
        type="range" min="0" max="100" step="1"
        defaultValue={value}
        onInput={e => onChange(Number(e.target.value))}
        style={{ flex:1, height:40, accentColor:C.acc }}
      />
      <span style={{ minWidth:40, textAlign:"right", fontWeight:700, fontSize:15,
        color:C.acc, fontVariantNumeric:"tabular-nums" }}>{value}%</span>
    </div>
  );
}

function BarChart({ data, myAnswers }) {
  const items = useMemo(() =>
    EXPR.map(e => ({ ...e, bp: data[e.id] ? boxplot(data[e.id]) : null }))
      .sort((a,b) => { if(!a.bp&&!b.bp) return 0; if(!a.bp) return 1; if(!b.bp) return -1; return b.bp.med-a.bp.med; }),
  [data]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
      <div style={{ position:"relative", height:16 }}>
        {[0,25,50,75,100].map(v=>(
          <span key={v} style={{ position:"absolute", left:`${v}%`, transform:"translateX(-50%)",
            fontSize:10, color:C.mut, fontVariantNumeric:"tabular-nums" }}>{v}%</span>
        ))}
      </div>
      {items.map(({ id, t, bp }) => {
        const my = myAnswers?.[id];
        return (
          <div key={id}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:2, gap:6 }}>
              <span style={{ fontSize:13, fontWeight:500, color:C.ink, lineHeight:1.2 }}>{t}</span>
              {bp && <span style={{ fontSize:10, color:C.mut, flexShrink:0 }}>n={bp.n}</span>}
            </div>
            <div style={{ position:"relative", height:26, background:C.bg, borderRadius:4, border:`1px solid ${C.bdr}` }}>
              {[25,50,75].map(v=>(<div key={v} style={{ position:"absolute", left:`${v}%`, top:0, bottom:0, width:1, background:C.bdr }} />))}
              {bp ? (<>
                <div style={{ position:"absolute", top:"50%", transform:"translateY(-50%)", left:`${bp.wL}%`, width:`${bp.wH-bp.wL}%`, height:2, background:C.whisk, borderRadius:1 }} />
                <div style={{ position:"absolute", top:"20%", height:"60%", left:`${bp.wL}%`, width:1.5, background:C.whisk }} />
                <div style={{ position:"absolute", top:"20%", height:"60%", left:`${bp.wH}%`, width:1.5, background:C.whisk, transform:"translateX(-1px)" }} />
                <div style={{ position:"absolute", top:3, bottom:3, left:`${bp.q1}%`, width:`${Math.max(.5,bp.q3-bp.q1)}%`, background:C.box, border:`1.5px solid ${C.boxS}`, borderRadius:3 }} />
                <div style={{ position:"absolute", top:2, bottom:2, left:`${bp.med}%`, width:2.5, background:C.med, borderRadius:2, transform:"translateX(-1px)" }} />
                {my!=null && (
                  <div style={{ position:"absolute", top:-6, left:`${my}%`, transform:"translateX(-50%)",
                    width:0, height:0, borderLeft:"5px solid transparent", borderRight:"5px solid transparent",
                    borderTop:`7px solid ${C.acc}` }} />
                )}
              </>) : (
                <div style={{ position:"absolute", inset:0, display:"flex", alignItems:"center", justifyContent:"center",
                  fontSize:11, color:C.mut, fontStyle:"italic" }}>sem dados</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState("survey");
  const [ans, setAns] = useState({});
  const [demo, setDemo] = useState({ age:"",gender:"",estado:"",native:"",escolaridade:"",area:"",familiaridade:"" });
  const [all, setAll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [myAns, setMyAns] = useState(null);
  const [showMy, setShowMy] = useState(false);
  const [already, setAlready] = useState(false);

  // Shuffle once on mount
  const [shuffled] = useState(() => shuffle(EXPR));

  useEffect(() => {
    (async () => {
      const d = await DB.load(); setAll(d); setLoading(false);
      try { if(await window.storage.get("prob-survey-done")) setAlready(true); } catch {}
    })();
  }, []);

  const cnt = Object.keys(ans).length;
  const done = cnt === EXPR.length;

  const submit = async () => {
    if(!done||sending) return; setSending(true);
    try {
      const fresh = await DB.load();
      fresh.push({ id:Date.now().toString(36)+Math.random().toString(36).slice(2,6), answers:{...ans}, demo:{...demo}, ts:new Date().toISOString() });
      await DB.save(fresh); setAll(fresh); setMyAns({...ans}); setShowMy(true);
      try { await window.storage.set("prob-survey-done","1"); } catch {}
      setPage("thanks");
    } catch(e){ console.error(e); }
    setSending(false);
  };

  const agg = useMemo(() => {
    const m={}; EXPR.forEach(e=>{m[e.id]=[];}); all.forEach(r=>Object.entries(r.answers).forEach(([k,v])=>{if(m[k])m[k].push(v);})); return m;
  }, [all]);

  const nav = p => { setPage(p); if(p==="results") DB.load().then(d=>setAll(d)); };

  const Card = ({ children, style={} }) => (
    <div style={{ background:C.card, borderRadius:12, border:`1px solid ${C.bdr}`, ...style }}>{children}</div>
  );

  return (
    <div style={{ minHeight:"100vh", background:C.bg, color:C.ink, fontFamily:"'Source Sans 3',system-ui,sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@300;400;500;600;700&family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700&display=swap" rel="stylesheet"/>
      <style>{`*{box-sizing:border-box;margin:0;padding:0}body{-webkit-font-smoothing:antialiased}`}</style>

      {/* NAV */}
      <header style={{ position:"sticky", top:0, zIndex:50, background:C.bg, borderBottom:`1px solid ${C.bdr}`, padding:"10px 0" }}>
        <div style={{ maxWidth:680, margin:"0 auto", padding:"0 16px", display:"flex", justifyContent:"space-between", alignItems:"center", gap:8 }}>
          <div style={{ minWidth:0 }}>
            <h1 style={{ fontFamily:"Fraunces,Georgia,serif", fontSize:17, fontWeight:700, letterSpacing:"-.02em" }}>
              Pesquisa de Probabilidade
            </h1>
            <p style={{ fontSize:11, color:C.mut }}>Expressões probabilísticas em português</p>
          </div>
          <div style={{ display:"flex", gap:4, flexShrink:0 }}>
            {[["survey","Pesquisa"],["results","Resultados"]].map(([k,l])=>(
              <button key={k} onClick={()=>nav(k)} style={{
                padding:"5px 14px", border:"none", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:600,
                background:(page===k||(page==="thanks"&&k==="results"))?C.acc:"transparent",
                color:(page===k||(page==="thanks"&&k==="results"))?C.whi:C.mut, transition:"all .15s",
              }}>{l}</button>
            ))}
          </div>
        </div>
      </header>

      <main style={{ maxWidth:680, margin:"0 auto", padding:"16px 16px 80px", display:"flex", flexDirection:"column", gap:16 }}>

        {page==="survey" && (<>
          {/* INTRO */}
          <Card style={{ padding:"20px" }}>
            <h2 style={{ fontFamily:"Fraunces,Georgia,serif", fontSize:20, fontWeight:700, marginBottom:10, letterSpacing:"-.01em" }}>
              Como você quantifica a incerteza?
            </h2>
            <p style={{ fontSize:14, lineHeight:1.7, color:C.mut, marginBottom:8 }}>
              Quando alguém diz "provavelmente", que número vem na sua cabeça? 70%? 85%? 50%?
            </p>
            <p style={{ fontSize:14, lineHeight:1.7, color:C.mut, marginBottom:8 }}>
              Essa pesquisa investiga como falantes de português mapeiam expressões do dia a dia
              para valores numéricos de probabilidade. Expressões como "é batata", "vai saber" ou
              "nem a pau" carregam uma noção intuitiva de chance, mas cada pessoa pode interpretar
              de um jeito.
            </p>
            <p style={{ fontSize:14, lineHeight:1.7, color:C.mut, marginBottom:8 }}>
              São 28 expressões. Para cada uma, arraste o controle para o valor entre 0% e 100%
              que você associa. Não existe resposta certa. O interessante é justamente a variação.
            </p>
            <p style={{ fontSize:14, lineHeight:1.7, color:C.mut }}>
              No final, você vê como suas respostas se comparam com as dos outros participantes.
            </p>
            {already && (
              <div style={{ marginTop:14, padding:"10px 14px", borderRadius:8, background:"#fef3c7", border:"1px solid #fde68a", fontSize:13, color:"#92400e", fontWeight:500 }}>
                Pô, tu já respondeu! Pode responder de novo se quiser, mas a resposta anterior fica registrada.
              </div>
            )}
            {all.length>0 && <p style={{ fontSize:13, color:C.acc, marginTop:12, fontWeight:600 }}>{all.length} {all.length===1?"resposta":"respostas"} até agora</p>}
          </Card>

          {/* EXPRESSIONS (shuffled) */}
          <Card style={{ padding:"16px" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline", marginBottom:8, padding:"0 4px" }}>
              <h3 style={{ fontFamily:"Fraunces,Georgia,serif", fontSize:15, fontWeight:600 }}>Expressões</h3>
              <span style={{ fontSize:12, color:C.mut, fontVariantNumeric:"tabular-nums" }}>{cnt}/{EXPR.length}</span>
            </div>
            <div style={{ height:3, borderRadius:2, background:C.trk, marginBottom:14 }}>
              <div style={{ height:3, borderRadius:2, background:C.acc, width:`${(cnt/EXPR.length)*100}%`, transition:"width .25s" }} />
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {shuffled.map((e,i) => (
                <div key={e.id} style={{ padding:"10px 10px", borderRadius:8, background:i%2===0?C.bg:"transparent" }}>
                  <div style={{ fontSize:14, fontWeight:500, marginBottom:4, color:ans[e.id]!=null?C.ink:C.mut, lineHeight:1.3 }}>
                    <span style={{ color:C.mut, fontSize:12, marginRight:5 }}>{i+1}.</span>"{e.t}"
                  </div>
                  <Slider value={ans[e.id]??null} onChange={v=>setAns(p=>({...p,[e.id]:v}))} />
                </div>
              ))}
            </div>
          </Card>

          {/* DEMOGRAPHICS */}
          <Card style={{ padding:"20px" }}>
            <h3 style={{ fontFamily:"Fraunces,Georgia,serif", fontSize:15, fontWeight:600, marginBottom:4 }}>
              Sobre você <span style={{ fontWeight:400, fontSize:13, color:C.mut }}>(opcional)</span>
            </h3>
            <p style={{ fontSize:12, color:C.mut, marginBottom:14 }}>Pra análise de variação demográfica, regional e por familiaridade com probabilidade.</p>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit, minmax(200px, 1fr))", gap:12 }}>
              {[
                { label:"Faixa etária", k:"age", opts:AGES },
                { label:"Gênero", k:"gender", opts:["Masculino","Feminino","Não-binário","Prefiro não dizer"] },
                { label:"Estado", k:"estado", opts:ESTADOS },
                { label:"Português nativo?", k:"native", opts:["Sim","Não"] },
                { label:"Escolaridade", k:"escolaridade", opts:ESCOLARIDADE },
                { label:"Área de formação/atuação", k:"area", opts:AREAS },
                { label:"Familiaridade com probabilidade", k:"familiaridade", opts:FAMILIARIDADE },
              ].map(f=>(
                <div key={f.k}>
                  <label style={{ display:"block", fontSize:13, fontWeight:600, color:C.ink, marginBottom:5 }}>{f.label}</label>
                  <select value={demo[f.k]} onChange={e=>setDemo(p=>({...p,[f.k]:e.target.value}))}
                    style={{ width:"100%", padding:"9px 12px", borderRadius:8, border:`1px solid ${C.bdr}`, fontSize:14, background:C.bg, color:C.ink, appearance:"auto" }}>
                    <option value="">Selecionar</option>
                    {f.opts.map(o=><option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </Card>

          {/* SUBMIT */}
          <button onClick={submit} disabled={!done||sending} style={{
            width:"100%", padding:"14px", borderRadius:10, border:"none", fontSize:15, fontWeight:700,
            cursor:done?"pointer":"not-allowed", background:done?C.acc:C.trk, color:done?C.whi:C.mut,
            transition:"all .2s", boxShadow:done?"0 4px 16px rgba(194,65,12,.25)":"none",
          }}>
            {sending?"Enviando...":done?"Enviar respostas":`Responda as ${EXPR.length} expressões`}
          </button>
        </>)}

        {page==="thanks" && (<>
          <Card style={{ padding:"24px 20px", textAlign:"center" }}>
            <div style={{ width:48, height:48, borderRadius:"50%", background:"#dcfce7", display:"inline-flex", alignItems:"center", justifyContent:"center", marginBottom:12 }}>
              <span style={{ fontSize:24, lineHeight:1 }}>✓</span>
            </div>
            <h2 style={{ fontFamily:"Fraunces,Georgia,serif", fontSize:20, fontWeight:700, marginBottom:6 }}>Valeu!</h2>
            <p style={{ fontSize:14, color:C.mut, lineHeight:1.5, marginBottom:14 }}>
              Resposta registrada. Veja como você se compara com {all.length} participante{all.length!==1?"s":""}.
            </p>
            <button onClick={()=>setShowMy(!showMy)} style={{
              padding:"7px 18px", borderRadius:8, border:`1.5px solid ${C.acc}`, cursor:"pointer",
              fontSize:13, fontWeight:600, background:showMy?C.acc:"transparent", color:showMy?C.whi:C.acc, transition:"all .15s",
            }}>
              {showMy?"Ocultar minhas respostas":"Mostrar minhas respostas"}
            </button>
          </Card>
          <Card style={{ padding:"16px 14px" }}>
            <p style={{ fontSize:11, color:C.mut, marginBottom:12, lineHeight:1.4, padding:"0 4px" }}>
              Caixa = Q1–Q3 · Traço preto = mediana · Bigodes = 1.5×IQR
              {showMy && <span style={{ color:C.acc, fontWeight:600 }}> · ▼ sua resposta</span>}
            </p>
            <BarChart data={agg} myAnswers={showMy?myAns:null} />
          </Card>
        </>)}

        {page==="results" && (<>
          <Card style={{ padding:"20px" }}>
            <h2 style={{ fontFamily:"Fraunces,Georgia,serif", fontSize:20, fontWeight:700, marginBottom:6 }}>Resultados</h2>
            <p style={{ fontSize:14, color:C.mut, lineHeight:1.5 }}>
              {loading?"Carregando...":all.length===0?"Nenhuma resposta ainda.":`${all.length} resposta${all.length!==1?"s":""} — ordenadas por mediana.`}
            </p>
          </Card>
          {!loading && all.length>0 && (
            <Card style={{ padding:"16px 14px" }}>
              <p style={{ fontSize:11, color:C.mut, marginBottom:12, lineHeight:1.4, padding:"0 4px" }}>
                Caixa = Q1–Q3 · Traço preto = mediana · Bigodes = 1.5×IQR
              </p>
              <BarChart data={agg} myAnswers={null} />
            </Card>
          )}
          {!loading && all.length===0 && (
            <Card style={{ padding:"40px 20px", textAlign:"center" }}>
              <p style={{ fontSize:14, color:C.mut, marginBottom:14 }}>Seja o primeiro a participar!</p>
              <button onClick={()=>setPage("survey")} style={{
                padding:"10px 22px", borderRadius:8, border:"none", background:C.acc, color:C.whi, fontSize:14, fontWeight:600, cursor:"pointer",
              }}>Ir para a pesquisa</button>
            </Card>
          )}
        </>)}
      </main>

      <footer style={{ borderTop:`1px solid ${C.bdr}`, padding:"14px 16px", textAlign:"center", fontSize:11, color:C.mut, lineHeight:1.5 }}>
        Inspirado por{" "}
        <a href="https://www.probabilitysurvey.com/" target="_blank" rel="noopener" style={{ color:C.acc, textDecoration:"none" }}>probabilitysurvey.com</a>
        {" "}(Mauboussin et al.) e Mosteller & Youtz (1990).
      </footer>
    </div>
  );
}
