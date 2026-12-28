// GrossBox App – GrossCompetition per chi viene da fuori: scheda pubblica dell'evento, registrazione "con pettorale" e area gare.
// Qui c'è solo la grafica: registrazione, iscrizione e pagamento restano in pubblico.js e gare.js.
import { S, api, h, schermi, azioni, vai, ridisegna, imgSicura, icona, euro, dataIt, oggi, giornoLungo, descrSessoCat, vibra, toast } from "/core.js?v=20261224i";

const TIPI = { WOD: "WOD", HYBRID: "Hybrid", ERG: "ERG Marathon" };
const ATT = { ROW: "Row", SKI: "Ski", BIKE: "Bike" };
const nomeTipo = (g) => (g.tipo === "ERG" ? `ERG Marathon ${ATT[g.attrezzo] || ""}`.trim() : TIPI[g.tipo] || "Gara");
const maiusc = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
const giorniA = (iso) => Math.round((Date.parse(`${iso}T12:00:00Z`) - Date.parse(`${oggi()}T12:00:00Z`)) / 864e5);
const foto = (g, w, hh) => (imgSicura(g.foto) ? `${h(imgSicura(g.foto))}/v1/fill/w_${w},h_${hh},al_c,q_80,enc_auto/gara.jpg` : "");
const quando = (g) => (g.data ? `${maiusc(giornoLungo(g.data))}${g.ora ? `, ore ${h(g.ora)}` : ""}` : "Data in arrivo");
const adattaSesso = (c) => !(c.sesso === "M" || c.sesso === "F") || !S.utente || !S.utente.sesso || S.utente.sesso === c.sesso;
const sottoCat = (c) => `${c.squadra > 1 ? `Squadra da ${c.squadra}` : "Individuale"}${c.sesso ? ` · ${descrSessoCat(c).toLowerCase()}` : ""}`;
const SAVE = "gb-gara-dopo";
export const ricordaGara = (id, cat) => { try { localStorage.setItem(SAVE, JSON.stringify({ id, cat: cat || "", t: Date.now() })); } catch (e) { /* senza memoria si apre dalla scheda Gare */ } };

// conto dei giorni: quello che un atleta guarda per primo
function conto(g) {
  if (!g.data) return "";
  const n = giorniA(g.data);
  if (n < 0) return "";
  return `<div class="evConto"><b>${n === 0 ? "OGGI" : n}</b>${n === 0 ? "" : `<span>${n === 1 ? "giorno" : "giorni"}<br>alla gara</span>`}</div>`;
}
const testa = (g, stato, livello = 1) => `<section class="evHero${foto(g, 1080, 900) ? "" : " senza"}">${foto(g, 1080, 900) ? `<img src="${foto(g, 1080, 900)}" alt="">` : ""}
  <div class="evSopra"><span>${h(nomeTipo(g))}</span>${stato ? `<span class="${stato[1]}">${h(stato[0])}</span>` : ""}</div>
  <div class="evSotto">${conto(g)}<h${livello}>${h(g.nome)}</h${livello}><p>${quando(g)}${g.luogo ? `<br>${h(g.luogo)}` : ""}</p></div></section>`;

// ── pettorale: si riempie con nome e categoria man mano che ci si iscrive ──
export function htmlPettorale({ gara, nome, cat, squadra, stato }) {
  const n = String(nome || "").trim();
  return `<div class="evPett"><i></i><i></i><i></i><i></i>
    <div class="evPettT"><span>${h(gara || "")}</span><span>GrossBox</span></div>
    <b class="evPettN${n ? "" : " vuoto"}" data-pett="nome" style="--l:${Math.max(6, n.length)}">${h(n || "Il tuo nome")}</b>
    <div class="evPettB"><span data-pett="cat">${h([cat, squadra].filter(Boolean).join(" · ") || "Categoria da scegliere")}</span>${stato ? `<em class="${stato[1]}">${h(stato[0])}</em>` : ""}</div></div>`;
}
export function scriviPettorale(nome) {
  const b = document.querySelector('[data-pett="nome"]'); if (!b) return;
  const n = String(nome || "").trim();
  b.textContent = n || "Il tuo nome"; b.classList.toggle("vuoto", !n); b.style.setProperty("--l", Math.max(6, n.length));
}

// ── home senza accesso: l'evento aperto sta in cima ──
export function htmlEventiHome(gare) {
  stile();
  return (gare || []).map((g) => `<button type="button" class="evCard${foto(g, 900, 560) ? "" : " senza"}" data-act="evApri" data-id="${h(g._id)}">${foto(g, 900, 560) ? `<img src="${foto(g, 900, 560)}" alt="">` : ""}
    <span class="evSopra"><span>${h(nomeTipo(g))}</span><span class="ok">Iscrizioni aperte</span></span>
    <span class="evSotto">${conto(g).replace(/div/g, "span")}<b class="evNome">${h(g.nome)}</b><span>${quando(g)}</span><span class="evVai">Scopri e iscriviti${icona("chev")}</span></span></button>`).join("");
}
azioni.evApri = (el) => { S.cache.evId = el.dataset.id; S.cache.evCat = ""; vai("evento"); };

// ── scheda pubblica dell'evento ──
const garaOra = () => (S.cache.gareHome || []).find((g) => g._id === S.cache.evId) || null;
const cateScelta = (g) => { const c = g.categorie || []; return c.find((x) => x.id === S.cache.evCat) || (c.length === 1 ? c[0] : null); };
const passiFatti = (g) => [["Scegli la categoria", "Puoi cambiarla fino alla conferma."], ["Lascia i tuoi dati e firma", "Tieni pronto il codice fiscale: bastano pochi minuti."], g.prezzoCent ? ["Paga l'iscrizione", [g.pagaOnline !== false && "con carta dall'app", g.pagaCassa !== false && "al box"].filter(Boolean).join(" o ") || "secondo le indicazioni dello staff"] : ["Sei in gara", "L'iscrizione è gratuita."]];
schermi.evento = {
  titolo: "GrossCompetition", nav: false, indietro: "home",
  carica: async () => { S.cache.gareHome = (await api("gareAperte")).gare || []; },
  html: () => {
    stile();
    const g = garaOra();
    if (!g) return `<div class="evVuoto"><h1>Iscrizioni chiuse</h1><p>Le iscrizioni a questo evento non sono aperte in questo momento.</p><button class="btn pri full" data-act="vai" data-to="home">Torna all'inizio</button></div>`;
    const cat = cateScelta(g), cs = g.categorie || [], wk = g.workouts || [], pieno = typeof g.liberi === "number" && g.liberi <= 0;
    const righe = [["Iscrizione", g.prezzoCent ? `${euro(g.prezzoCent)}${cat && cat.squadra > 1 ? " a squadra" : ""}` : "Gratuita"], g.iscrizioniFino ? ["Iscriviti entro", new Date(`${g.iscrizioniFino}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" })] : null, typeof g.liberi === "number" ? ["Posti", pieno ? "Esauriti" : `${g.liberi} ${g.liberi === 1 ? "libero" : "liberi"}`] : null].filter(Boolean);
    return `<div class="ev"><div class="evCol">${testa(g, pieno ? ["Posti esauriti", "no"] : ["Iscrizioni aperte", "ok"])}
        <dl class="evFatti">${righe.map(([k, v]) => `<div><dt>${k}</dt><dd>${h(v)}</dd></div>`).join("")}</dl>
        ${g.descrizione ? `<p class="evTesto">${h(g.descrizione)}</p>` : ""}
        ${wk.length ? `<section><h2>Workout</h2><div class="evWod">${wk.map((w) => `<details${wk.length === 1 ? " open" : ""}><summary><b>${h(w.nome)}</b><span>${h(w.metodoNome || w.metodo || "")}${w.capMin ? ` · cap ${h(w.capMin)}′` : ""}</span></summary>${w.descrizione ? `<p>${h(w.descrizione)}</p>` : ""}${(w.stazioni || []).length ? `<ol>${w.stazioni.map((s) => `<li>${h(s)}</li>`).join("")}</ol>` : ""}</details>`).join("")}</div></section>` : ""}</div>
      <div class="evLato">${cs.length ? `<section><h2>Scegli la categoria</h2><div class="evCat" role="radiogroup" aria-label="Categoria">${cs.map((c) => `<button type="button" role="radio" aria-checked="${!!cat && cat.id === c.id}" data-act="evCat" data-c="${h(c.id)}"><span><b>${h(c.nome)}</b><small>${sottoCat(c)}</small></span><i></i></button>`).join("")}</div>
          ${cs.some((c) => c.squadra > 1) ? '<p class="evNota">Un compagno ti ha già dato il codice squadra? Registrati: lo scrivi al momento dell\'iscrizione.</p>' : ""}</section>` : ""}
        <section><h2>Come funziona</h2><ol class="evPassi">${passiFatti(g).map(([t, d]) => `<li><b>${t}</b><span>${maiusc(d)}</span></li>`).join("")}</ol></section>
        <div class="evFine"><button class="btn pri full" data-act="evIscriviti" ${pieno ? "disabled" : ""}>${pieno ? "Posti esauriti" : `Iscriviti${cat ? ` in ${h(cat.nome)}` : ""}`}</button>
          <p>Hai già un account GrossBox? <button class="link" data-act="evAccedi">Accedi</button></p></div></div></div>`;
  },
};
azioni.evCat = (el) => { S.cache.evCat = el.dataset.c; vibra(); const y = window.scrollY; ridisegna(); window.scrollTo(0, y); const b = document.querySelector(`.evCat [data-c="${CSS.escape(el.dataset.c)}"]`); if (b) b.focus({ preventScroll: true }); };
azioni.evAccedi = () => { const g = garaOra(); if (g) ricordaGara(g._id, (cateScelta(g) || {}).id); vai("login"); };
azioni.evIscriviti = () => {
  const g = garaOra(); if (!g) return;
  const c = cateScelta(g);
  ricordaGara(g._id, (c || {}).id);
  S.regGara({ id: g._id, nome: g.nome, cat: c ? c.id : "", catNome: c ? c.nome : "", prezzoCent: g.prezzoCent || 0 });
};

// ── testata della registrazione: pettorale e passi con il nome ──
export function htmlTestataReg(gara, dati, ordine, passo) {
  stile();
  const NOMI = { 1: "Dati", 2: "Residenza", 5: "Genitore", 3: "Privacy", 4: "Firma" }, i = ordine.indexOf(passo);
  return `<div class="evReg">${htmlPettorale({ gara: gara.nome, nome: `${dati.nome || ""} ${dati.cognome || ""}`, cat: gara.catNome })}
    <ol class="evPunti" aria-label="Passo ${i + 1} di ${ordine.length}">${ordine.map((x, j) => `<li class="${j < i ? "fatto" : j === i ? "ora" : ""}"${j === i ? ' aria-current="step"' : ""}><i></i>${NOMI[x]}</li>`).join("")}</ol>
    ${passo === 1 ? '<p class="evNota">Dopo la registrazione confermi la categoria e completi l\'iscrizione. Hai già un account? <button class="link" data-act="vai" data-to="login">Accedi</button></p>' : ""}</div>`;
}

// ── area di chi è iscritto solo alle gare: la sua gara davanti a tutto ──
export const statoMia = (m) => (m.stato === "CONFERMATA" ? ["Confermata", "ok"] : ["Da pagare", "att"]);
const nomeIo = () => `${(S.utente || {}).nome || ""} ${(S.utente || {}).cognome || ""}`.trim();
export function htmlMioPettorale(d) {
  const g = d.gara, m = d.mia, c = (g.categorie || []).find((x) => x.id === m.categoriaId) || {};
  stile();
  return htmlPettorale({ gara: g.nome, nome: nomeIo(), cat: c.nome, squadra: c.squadra > 1 ? m.nome : "", stato: statoMia(m) });
}
function cosaManca(d) {
  const g = d.gara, m = d.mia, c = (g.categorie || []).find((x) => x.id === m.categoriaId) || {};
  if (m.stato !== "CONFERMATA") return m.capitano ? `Manca il pagamento di ${euro(m.importoCent)}.` : "Il capitano deve ancora pagare l'iscrizione.";
  const posti = (c.squadra || 1) - (m.membri || []).length;
  if (c.squadra > 1 && posti > 0) return `${posti === 1 ? "Manca un compagno" : `Mancano ${posti} compagni`} per completare la squadra.`;
  return "È tutto a posto: ci vediamo in gara.";
}
export function htmlCasaGare(e, d) {
  stile();
  const mia = d && d.mia ? d : null;
  const altre = e.gare.filter((g) => !(mia && g._id === mia.gara._id));
  const aperte = altre.filter((g) => g.iscrizioniAperte && !g.iscritto), resto = altre.filter((g) => !aperte.includes(g));
  const riga = (g) => `<button class="el" data-act="garaApri" data-id="${h(g._id)}"><div class="cosa"><b>${h(g.nome)}</b><span class="small muted">${g.data ? dataIt(g.data) : "Data in arrivo"} · ${h(nomeTipo(g))}</span></div>${g.invito ? '<span class="badge warn">Invito</span>' : g.iscritto ? '<span class="badge ok">Iscritto</span>' : g.stato === "CONCLUSA" ? '<span class="badge">Conclusa</span>' : ""}${icona("chev", "chev")}</button>`;
  return `<div class="evCasa">${mia ? `<section class="evMia"><button type="button" class="evCard${foto(mia.gara, 900, 560) ? "" : " senza"}" data-act="garaApri" data-id="${h(mia.gara._id)}">${foto(mia.gara, 900, 560) ? `<img src="${foto(mia.gara, 900, 560)}" alt="">` : ""}<span class="evSotto">${conto(mia.gara).replace(/div/g, "span")}<b class="evNome">${h(mia.gara.nome)}</b><span>${quando(mia.gara)}</span></span></button>
        ${htmlMioPettorale(mia)}<p class="evManca">${cosaManca(mia)}</p>
        <button class="btn ${mia.mia.stato === "CONFERMATA" ? "" : "pri"} full" data-act="garaApri" data-id="${h(mia.gara._id)}">${mia.mia.stato !== "CONFERMATA" && mia.mia.capitano ? "Completa l'iscrizione" : "Apri la gara"}</button></section>` : ""}
    ${aperte.map((g) => `<button type="button" class="evCard${foto(g, 900, 560) ? "" : " senza"}" data-act="garaApri" data-id="${h(g._id)}">${foto(g, 900, 560) ? `<img src="${foto(g, 900, 560)}" alt="">` : ""}<span class="evSopra"><span>${h(nomeTipo(g))}</span><span class="ok">${g.invito ? "Sei stato invitato" : "Iscrizioni aperte"}</span></span><span class="evSotto">${conto(g).replace(/div/g, "span")}<b class="evNome">${h(g.nome)}</b><span>${quando(g)}</span><span class="evVai">Iscriviti${icona("chev")}</span></span></button>`).join("")}
    ${resto.length ? `<section><h3>Altre gare</h3><div class="lista">${resto.map(riga).join("")}</div></section>` : ""}
    ${!mia && !altre.length ? '<div class="evVuoto"><h2>Nessuna gara in programma</h2><p>Quando ne apriamo una la trovi qui.</p></div>' : ""}</div>`;
}
export const htmlTestaGara = (g, stato) => { stile(); return testa(g, stato, 2); };

// ── iscrizione dentro l'app: categorie da toccare al posto del menu a tendina ──
export const htmlSceltaCat = (g, scelta) => {
  stile();
  const ok = (g.categorie || []).filter(adattaSesso), gia = ok.find((c) => c.id === scelta) || ok[0] || {};
  return `<fieldset class="evCat evCatF"><legend>Categoria</legend>${(g.categorie || []).map((c) => `<label class="${adattaSesso(c) ? "" : "no"}"><input type="radio" name="categoriaId" value="${h(c.id)}" data-sq="${c.squadra}" data-sx="${h(descrSessoCat(c))}" ${adattaSesso(c) ? "" : "disabled"} ${gia.id === c.id ? "checked" : ""}><span><b>${h(c.nome)}</b><small>${sottoCat(c)}</small></span><i></i></label>`).join("")}</fieldset>`;
};

let messo = false;
function stile() {
  if (messo) return; messo = true;
  const s = document.createElement("style"); s.id = "evStile"; s.textContent = CSS_EV; document.head.appendChild(s);
}
const CSS_EV = `
.evHero,.evCard{position:relative;display:flex;flex-direction:column;justify-content:space-between;gap:40px;overflow:hidden;border-radius:26px;color:#f4f4f2;background:#1a1a1d;text-align:left;isolation:isolate}
.evHero{min-height:min(118vw,440px);padding:18px 20px 22px}
.evCard{width:100%;min-height:270px;padding:16px 18px 18px;border:0;font:inherit;cursor:pointer;transition:transform .12s ease-out}.evCard:active{transform:scale(.985)}
.evHero>img,.evCard>img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover}
.evHero::after,.evCard::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(rgba(12,12,12,.45),rgba(12,12,12,.1) 30%,rgba(12,12,12,.9) 82%)}
.evHero.senza,.evCard.senza{background:linear-gradient(150deg,#ff9a45,#fd7205 48%,#d95a00);color:#111}
.evHero.senza::after,.evCard.senza::after{background:repeating-linear-gradient(104deg,rgba(17,17,17,.09) 0 26px,transparent 26px 64px)}
.evSopra{display:flex;justify-content:space-between;gap:10px;font-weight:700;font-size:14px}
.evSopra>span{padding:5px 12px;border-radius:999px;background:rgba(12,12,12,.74);color:#f4f4f2}.evSopra>.ok{background:#3ccf74;color:#06210f}.evSopra>.no{background:#ff5d52;color:#210503}.evSopra>.att{background:#ffc23d;color:#241a00}
.evHero,.evCard{box-shadow:0 0 0 1px rgba(255,255,255,.1)}
.evSotto{margin-top:auto;display:flex;flex-direction:column;gap:8px;align-items:flex-start;min-width:0}
.evHero h1,.evHero h2,.evNome{font:700 clamp(40px,12vw,60px)/.92 var(--display);text-transform:uppercase;letter-spacing:0;color:inherit;overflow-wrap:anywhere;text-wrap:balance}
.evNome{font-size:clamp(34px,10vw,46px)}
.evSotto p,.evSotto>span{font-size:17px;line-height:1.35}
.evConto{display:flex;align-items:flex-end;gap:10px}.evConto b{font:700 76px/.8 var(--display);letter-spacing:-.02em;color:#fd7205;font-variant-numeric:tabular-nums}.evConto span{font-weight:600;font-size:16px;line-height:1.15}.senza .evConto b{color:#111}
.evVai{display:flex;align-items:center;justify-content:center;gap:6px;align-self:stretch;min-height:52px;margin-top:8px;border-radius:999px;background:#fd7205;color:#111;font-weight:700;font-size:18px!important}.senza .evVai{background:#111;color:#f4f4f2}.evVai svg{width:20px;height:20px}
.evCol,.evLato{display:contents}.ev,.evCasa,.evMia{display:flex;flex-direction:column;gap:22px;min-width:0}.evCasa,.evMia{gap:14px}
.ev h2{font-size:28px;margin-bottom:12px}
.evFatti{margin:0;display:flex;border-radius:20px;background:#1a1a1d}.evFatti>div{flex:1 1 0;min-width:0;padding:14px 14px 13px}.evFatti>div+div{border-left:1px solid #333}
.evFatti dt{font-size:14px;color:#b4b4b0}.evFatti dd{margin:2px 0 0;font:700 23px/1.05 var(--display);overflow-wrap:anywhere}
.evTesto{white-space:pre-line;font-size:17px;line-height:1.5;color:#e2e2de;max-width:66ch}
.evCat{display:flex;flex-direction:column;gap:8px;border:0;padding:0;margin:0;min-width:0}
.evCat legend{font-weight:600;font-size:15px;margin-bottom:8px;padding:0}
.evCat>button,.evCat>label{position:relative;display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;min-height:66px;padding:10px 16px 10px 18px;border:2px solid #333338;border-radius:20px;background:#1a1a1d;color:#f4f4f2;font:inherit;text-align:left;cursor:pointer}
.evCat b{display:block;font:700 25px/1.05 var(--display);text-transform:uppercase}.evCat small{font-size:14px;color:#c4c4c0}
.evCat i{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #77777c}
.evCat [aria-checked="true"]{border-color:#fd7205;background:#2a1a0e}.evCat label:has(:checked){border-color:#fd7205;background:#2a1a0e}.evCat [aria-checked="true"] i,.evCat input:checked~i{border:8px solid #fd7205;background:#111}
.evCat input{position:absolute;opacity:0;width:1px;height:1px}.evCat label:has(:focus-visible){outline:3px solid #f4f4f2;outline-offset:2px}.evCat label.no{opacity:.45;cursor:default}
.evNota{font-size:15px;line-height:1.4;color:#c4c4c0;margin-top:10px}.evReg .evNota{margin:0}
.evPassi{list-style:none;counter-reset:p;margin:0;padding:0;display:flex;flex-direction:column}
.evPassi li{counter-increment:p;position:relative;padding:0 0 20px 52px;min-height:58px}.evPassi li::before{content:counter(p);position:absolute;left:0;top:0;width:36px;height:36px;border-radius:50%;background:#fd7205;color:#111;font:700 22px/36px var(--display);text-align:center}
.evPassi li:not(:last-child)::after{content:"";position:absolute;left:17px;top:40px;bottom:4px;width:2px;background:#3a3a3f}.evPassi b{display:block;font-size:17px}.evPassi span{font-size:15px;color:#c4c4c0}
.evWod{display:flex;flex-direction:column;gap:8px}.evWod details{border-radius:20px;background:#1a1a1d;padding:0 18px}.evWod summary{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:16px 0;cursor:pointer;list-style:none}.evWod summary::-webkit-details-marker{display:none}
.evWod summary b{font:700 23px/1.05 var(--display);text-transform:uppercase}.evWod summary span{font-size:14px;color:#ffb06b;text-align:right}.evWod p{white-space:pre-line;padding-bottom:16px;line-height:1.5}.evWod ol{margin:0;padding:0 0 16px 20px}
.evFine{position:sticky;bottom:0;z-index:5;margin:0 -16px calc(-28px - var(--sab) - var(--nav));padding:14px 16px calc(14px + var(--sab));background:linear-gradient(rgba(12,12,12,0),#0c0c0c 22%);display:flex;flex-direction:column;gap:8px;text-align:center}
.evFine .btn{min-height:58px;border-radius:999px;font-size:19px}.evFine p{font-size:15px;color:#c4c4c0}.evFine .link{min-height:44px}
.evVuoto{display:flex;flex-direction:column;gap:14px;padding:40px 0;text-align:center}.evVuoto p{color:#c4c4c0}
.evReg{display:flex;flex-direction:column;gap:16px}
.evPett{position:relative;background:#f4f4f2;color:#111;border-radius:10px;padding:16px 26px 14px;display:flex;flex-direction:column;gap:8px;container-type:inline-size;box-shadow:0 14px 30px rgba(0,0,0,.4)}
.evPett::before{content:"";position:absolute;inset:0 0 auto;height:8px;border-radius:10px 10px 0 0;background:#fd7205}
.evPett>i{position:absolute;width:9px;height:9px;border-radius:50%;background:#0c0c0c}.evPett>i:nth-of-type(1){left:9px;top:16px}.evPett>i:nth-of-type(2){right:9px;top:16px}.evPett>i:nth-of-type(3){left:9px;bottom:9px}.evPett>i:nth-of-type(4){right:9px;bottom:9px}
.evPettT,.evPettB{display:flex;justify-content:space-between;align-items:center;gap:12px;font-weight:600;font-size:14px;line-height:1.2}.evPettT span:first-child,.evPettB span{min-width:0;overflow-wrap:anywhere}.evPettT span+span{flex:none;font-weight:700}
.evPettN{font:700 34px/.95 var(--display);font:700 clamp(26px,calc(210cqw/var(--l)),72px)/.95 var(--display);text-transform:uppercase;text-align:center;padding:6px 0 4px;overflow-wrap:anywhere}.evPettN.vuoto{color:#b9b9b4}
.evPettB em{flex:none;font-style:normal;font-weight:700;padding:3px 10px;border-radius:999px;background:#d9d9d4}.evPettB em.ok{background:#3ccf74;color:#06210f}.evPettB em.att{background:#ffc23d;color:#241a00}
.evPunti{list-style:none;margin:0;padding:0;display:flex;gap:6px}.evPunti li{flex:1;min-width:0;font-size:13px;font-weight:600;color:#a3a3a0;text-align:center}.evPunti i{display:block;height:6px;border-radius:3px;background:#333338;margin-bottom:6px}.evPunti .fatto i,.evPunti .ora i{background:#fd7205}.evPunti .ora{color:#f4f4f2}
.evManca{font-size:16px;text-align:center;color:#f4f4f2;background:#1a1a1d;border-radius:18px;padding:12px 16px}.evCasa h3{margin:10px 0 8px}
@media (min-width:900px){main:has(>.ev){max-width:1120px}.ev{flex-direction:row;align-items:flex-start;gap:36px}.evCol,.evLato{display:flex;flex-direction:column;gap:22px;min-width:0}.evCol{flex:1.25}.evLato{flex:1;position:sticky;top:84px}.evHero{min-height:460px}.evFine{position:static;margin:0;padding:0;background:none}}
@media (prefers-reduced-motion:no-preference){.evPett{animation:evPett .5s cubic-bezier(.2,.9,.3,1.1) backwards}@keyframes evPett{from{opacity:0;transform:translateY(-22px) rotate(-1.5deg)}}}
body.nuova .evPett>i{background:#101012}`;
