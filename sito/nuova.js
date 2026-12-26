// GrossBox App – PROVA della nuova Home del socio ("Via di mezzo"), con menu a vetro e animazioni.
// Si carica solo per chi è abilitato alla prova (app.js, caricaNuova) e si spegne dall'interruttore in Altro.
// Per tutti gli altri questo file non viene nemmeno aperto: l'app resta quella di prima.
import { S, h, schermi, azioni, vai, ridisegna, ridisegnaChrome, icona, LOGO_PICCOLO, imgSicura, iniziali, isStaff, oggi, addGiorni, giornoBreve, giornoLungo, numGiorno, apiVeloce, apiOffline, numeroVai, vibra, toast, conferma } from "/core.js?v=20261224i";
import { htmlAvvisiSocio, messaggioRitmo, messaggioRaccolta, raccolta, numRitmo } from "/socio.js?v=20261224i";

// ── interruttore (su questo telefono) ──
const CHIAVE = "gbNuovaHome";
const accesa = () => { try { return localStorage.getItem(CHIAVE) !== "0"; } catch (e) { return true; } };
const permesso = () => !!(S.utente && !S.utente.soloGare && S.perProva && S.perProva(S.utente));
const attiva = () => S.area === "socio" && permesso() && accesa();

const VOCI = [
  { id: "homeSocio", nome: "Home", icona: "" },
  { id: "palinsesto", nome: "Palinsesto", icona: "cal" },
  { id: "porta", nome: "Porta", icona: "porta" },
  { id: "wodSoci", nome: "WOD", icona: "wod" },
  { id: "altroSocio", nome: "Altro", icona: "more" },
];
const svg = (d, l = 24) => `<svg aria-hidden="true" width="${l}" height="${l}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I_CASA = '<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>';
const I_CAMPANA = '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>';
const I_PORTA = '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h8l3 2v16M14 12h.01M18 5v16"/>';
const I_OK = '<path d="M4 12l5 5L20 6"/>';
const maiusc = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ── telefoni: chi ha chiesto meno movimento non vede animazioni; sugli Android datati niente sfocature né scie ──
const fermo = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };
const LEGGERO = (() => {
  const ua = navigator.userAgent || "";
  if (!/Android/i.test(ua)) return false;
  const cr = Number((ua.match(/Chrome\/(\d+)/) || [])[1] || 0), an = Number((ua.match(/Android (\d+)/) || [])[1] || 0);
  return (cr && cr < 100) || (an && an < 11) || (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 4;
})();

// ── ora del box ──
const adesso = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome", hour12: false }).slice(0, 16);
const ms = (data, ora) => Date.parse(`${data}T${String(ora).padStart(5, "0")}:00Z`);
const minutiA = (c) => { const [d, o] = adesso().split(" "); return Math.round((ms(c.data, c.ora) - ms(d, o)) / 60000); };
const finita = (c) => minutiA(c) + (Number(c.durata) || 60) <= 0;
const lunedi = (iso) => addGiorni(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
function quando(c) {
  const m = minutiA(c);
  if (m <= 0) return "In corso adesso";
  if (c.data === oggi()) return m < 60 ? `Tra ${m} ${m === 1 ? "minuto" : "minuti"}` : `Oggi, tra ${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? "ora" : "ore"}`;
  if (c.data === addGiorni(oggi(), 1)) return "Domani";
  return maiusc(giornoLungo(c.data));
}

// ── anteprima del WOD: il testo dei coach non viene mai riscritto, solo impaginato ──
const NOTE = /^(rx|sc\d?|scaled|target|note|score)(?=[\s\d.:=]|$)/i;
const LUNGA = 42, CORTA = 21, RIGHE = 4;
function unisci(righe) {
  const out = [];
  for (const r of righe) {
    const p = out[out.length - 1];
    if (p && p.length > 25 && ((/[a-z,] ?\d+$/i.test(p) && /^[a-z]/i.test(r)) || /^\d+(\/\d+)? ?kg$/i.test(r))) out[out.length - 1] = `${p} ${r}`;
    else out.push(r);
  }
  return out;
}
function dividi(testo) {
  const righe = String(testo || "").split("\n").map((r) => r.trim());
  while (righe.length && !righe[0]) righe.shift();
  const titolo = righe.shift() || "";
  let n = righe.findIndex((r, i) => NOTE.test(r) || (i > 0 && !righe[i - 1] && /\S ?(=|→) ?\S/.test(r)));
  if (n < 0) n = righe.length;
  return { titolo, corpo: unisci(righe.slice(0, n).filter(Boolean)) };
}
const FORMATO = /amrap|emom|e\dmom|every|for time|rft|round|rnd|\boff\b|x ?\d|cap/i;
function anteprima(testo) {
  const { titolo, corpo } = dividi(testo);
  const sotto = !FORMATO.test(titolo) && corpo[0] && corpo[0].length <= 26 && FORMATO.test(corpo[0]) ? corpo.shift() : "";
  const colonne = corpo.length > RIGHE && corpo.every((r) => r.length <= CORTA) ? 2 : 1;
  let mostra = [], usate = 0;
  if (colonne === 2) mostra = corpo.slice(0, RIGHE * 2);
  else for (const r of corpo) { const k = Math.ceil(r.length / LUNGA); if (mostra.length && usate + k > RIGHE) break; mostra.push(r); usate += k; }
  return { titolo, sotto, colonne, mostra, altre: corpo.length - mostra.length };
}
const numero = (r) => { const m = /^\d+[:)]/.test(r) ? null : r.match(/^\d+([/.,x×-]\d+)*['’"”]*/i); return m ? [m[0], r.slice(m[0].length)] : ["", r]; };
function htmlWod(data) {
  const w = (S.cache.hWod || {})[lunedi(data)];
  const nome = data === oggi() ? "WOD di oggi" : `WOD di ${giornoLungo(data)}`;
  const vuoto = (t) => `<button type="button" class="nhC nhWodNo" data-act="tab" data-to="wodSoci"><b>${h(nome)}</b><span>${h(t)}</span></button>`;
  if (!w) return "";
  const blocchi = w.blocchi.filter((b) => b.data === data && String(b.contenuto || "").trim());
  if (!blocchi.length) return vuoto("Non ancora pubblicato");
  const i = Math.max(0, blocchi.findIndex((b) => /wod|cross/i.test(b.sezione))), a = anteprima(blocchi[i].contenuto);
  const riga = (r) => { const [n, t] = numero(r); return `<span>${n ? `<b>${h(n)}</b>` : ""}${h(t)}</span>`; };
  const prima = blocchi.slice(0, i), dopo = blocchi.slice(i + 1);
  const primaRiga = (b) => (String(b.contenuto).split("\n").map((x) => x.trim()).find((x) => x.length > 2) || "");
  const altri = [...prima.map((b) => `<span><b>Prima, ${h(b.sezione)}:</b> ${h(primaRiga(b))}</span>`),
    ...(dopo.length ? [`<span><b>Anche:</b> ${h(dopo.map((b) => b.sezione).join(", "))}</span>`] : [])];
  return `<section class="nhC nhWod" aria-label="${h(nome)}">
    <div class="nhWodT"><h2 class="${a.titolo.length > 34 ? "lunga" : a.titolo.length > 18 ? "media" : ""}">${h(a.titolo)}</h2><button type="button" data-act="tab" data-to="wodSoci">Tutto il WOD</button></div>
    ${a.sotto ? `<b>${h(a.sotto)}</b>` : ""}
    ${a.mostra.length ? `<div class="nhRighe${a.colonne === 2 ? " due" : ""}">${a.mostra.map(riga).join("")}</div>` : ""}
    ${a.altre > 0 ? `<span class="nhAltre">+ altre ${a.altre} ${a.altre === 1 ? "riga" : "righe"}</span>`.replace("altre 1 riga", "un'altra riga") : ""}
    ${altri.length ? `<div class="nhAnche">${altri.join("")}</div>` : ""}</section>`;
}

// ── contagiri del ritmo (stesse soglie di ZONE_RITMO in socio.js) ──
const ZONE_GIRI = {
  open: [[1.5, "#f4f4f2"], [3, "#ffc23d"], [4.5, "#fd7205"], [6, "#ff5d52"]],
  due: [[1.2, "#f4f4f2"], [1.7, "#ffc23d"], [2, "#fd7205"], [2.6, "#ff5d52"]],
};
function svgRitmo(media, tipo, obiettivo) {
  const z = ZONE_GIRI[tipo] || ZONE_GIRI.open, tot = z[z.length - 1][0], N = 22, x0 = 118, passo = (326 - x0 - 14) / N;
  let col = "#a3a3a0", spente = "", accese = "";
  for (let i = 0; i < N; i++) {
    const v = ((i + 0.5) / N) * tot, c = z.find(([t]) => v <= t)[1], alt = 12 + (i / (N - 1)) ** 1.5 * 50, x = x0 + i * passo;
    const d = `M${x.toFixed(1)} 66L${(x + alt * 0.28).toFixed(1)} ${(66 - alt).toFixed(1)}h${(passo - 3).toFixed(1)}L${(x + passo - 3).toFixed(1)} 66z`;
    spente += `<path d="${d}" fill="${c === "#ff5d52" ? "#4a1a16" : "#303030"}"/>`;
    if (media != null && v <= media) { col = c; accese += `<path class="on" style="animation-delay:${80 + i * 26}ms" d="${d}" fill="${c}"/>`; }
  }
  const xt = x0 + Math.min(1, obiettivo / tot) * N * passo, fine = xt > 235;
  return `<svg aria-hidden="true" width="100%" viewBox="0 0 326 80"><text class="nhNum" data-v="${media == null ? "" : media}" x="8" y="66" transform="skewX(-9) translate(9 0)" fill="${col}" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="84" letter-spacing="-3">${numRitmo(media)}</text>${spente}${accese}<path d="M${xt.toFixed(1)} 70v9" stroke="#f4f4f2" stroke-width="2"/><text x="${(fine ? xt - 6 : xt + 6).toFixed(1)}" y="79" text-anchor="${fine ? "end" : "start"}" fill="#d0d0cc" font-family="Barlow, sans-serif" font-weight="600" font-size="12">obiettivo ${numRitmo(obiettivo)}</text></svg>`;
}
function htmlContagiri() {
  const r = S.cache.ritmo;
  if (!r || !(Number(r.obiettivo) > 0)) return "";
  const poco = raccolta(r), m = poco ? messaggioRaccolta(r) : messaggioRitmo(r);
  return `<button type="button" class="nhC nhRitmo" data-act="apriRitmo" aria-label="Il tuo ritmo: ${poco || r.media == null ? "" : `${numRitmo(r.media)} allenamenti a settimana. `}${h(m.t)}">
    ${svgRitmo(poco ? null : r.media, r.tipo, r.obiettivo)}<span class="nhRitmoT"><b>${h(m.t)}</b><span>${poco ? "pronto tra poco" : "media di 4 settimane"}</span></span></button>`;
}

// ── dati della Home ──
// "accedi di nuovo" e "aggiorna l'app" li gestisce il resto dell'app: non vanno nascosti
const serio = (e) => { if (e && (e.codice === "LOGIN" || e.codice === "AGGIORNA")) throw e; };
const leggi = (azione, dati) => apiVeloce(azione, dati).catch((e) => { serio(e); return apiOffline(azione, dati); }).catch((e) => { serio(e); return null; });
const classiDi = (data) => { const g = ((S.cache.pal || {}).giorni || []).find((x) => x.data === data); return g ? g.classi : []; };
const giornoPal = (data) => ((S.cache.pal || {}).giorni || []).find((x) => x.data === data);
const TUA = ["PRENOTATO", "ATTESA", "PRESENTE", "ASSENTE"];
// prenotazioni ancora da fare: quelle del palinsesto (con iscritti e posti) e, dalla lista, personal e classi più avanti
function mieProssime() {
  const out = [], pal = (S.cache.pal || {}).giorni || [], ultimo = pal.length ? pal[pal.length - 1].data : "";
  pal.forEach((g) => g.classi.forEach((c) => { if (c.mia && TUA.includes(c.mia.stato) && !finita(c)) out.push({ ...c, id: c.mia.id, stato: c.mia.stato, posizione: c.mia.posizione }); }));
  (S.cache.mie || []).forEach((p) => {
    if (!["PRENOTATO", "ATTESA"].includes(p.stato) || p.data < oggi() || finita(p)) return;
    if (p.personal || !ultimo || p.data > ultimo) out.push({ ...p, soloLista: true });
  });
  return out.sort((a, b) => (`${a.data} ${a.ora}` < `${b.data} ${b.ora}` ? -1 : 1));
}
// "passata" arriva dal server: se l'app resta aperta per ore conta anche l'orologio
const iniziata = (c) => c.passata || minutiA(c) <= 0;
const prenotabile = (c) => !iniziata(c) && !c.mia && c.aperta && !c.bloccata && !(c.prenotati >= c.posti && c.postiAttesa != null && c.attesa >= c.postiAttesa);
const guidata = (c) => !/open\s*gym/i.test(c.tipo);
// giorno mostrato: quello toccato, altrimenti la prossima prenotazione, altrimenti il primo giorno con una classe da prenotare
function giornoHome() {
  if (S.cache.hGiorno && S.cache.hVai === numeroVai() && S.cache.hGiorno >= oggi()) return S.cache.hGiorno;
  const p = mieProssime()[0];
  if (p && (p.data === oggi() || p.data <= addGiorni(oggi(), 7))) return p.data;
  const pal = (S.cache.pal || {}).giorni || [];
  const g = pal.find((x) => !x.chiusura && x.classi.some((c) => guidata(c) && prenotabile(c))) || pal.find((x) => !x.chiusura && x.classi.some(prenotabile));
  return g ? g.data : oggi();
}
async function caricaWod(data) {
  const l = lunedi(data);
  const r = await leggi("wodSoci", { dal: l });
  if (r && Array.isArray(r.blocchi)) (S.cache.hWod = S.cache.hWod || {})[l] = r;
}

// ── pezzi della Home ──
function htmlSettimana(scelto) {
  // questa settimana e, scorrendo di lato, la prossima (fin dove arriva il palinsesto)
  const o = oggi(), l = lunedi(o), mie = S.cache.mie || [], pross = mieProssime();
  const giorno = (d) => {
    const fatta = d <= o && (mie.some((p) => p.data === d && ["PRENOTATO", "PRESENTE", "ASSENTE"].includes(p.stato) && finita(p)));
    const pren = pross.some((p) => p.data === d);
    const vista = d >= o && giornoPal(d);
    const eti = `${maiusc(giornoLungo(d))}${d === o ? ", oggi" : ""}${pren ? ", prenotata" : fatta ? ", fatta" : ""}`;
    return `<button type="button" class="${d === scelto ? "si" : ""}${fatta && !pren && d !== scelto ? " fatta" : ""}${pren ? " pren" : ""}${d === o ? " ora" : ""}" ${vista ? `data-act="nhGiorno" data-d="${d}"` : fatta ? 'data-act="vai" data-to="prenotazioni"' : "disabled"} aria-label="${h(eti)}" ${vista ? `aria-pressed="${d === scelto}"` : ""}><small>${h(giornoBreve(d).charAt(0))}</small><b>${fatta && !pren && d !== scelto ? svg(I_OK, 20) : numGiorno(d)}</b></button>`;
  };
  const sett = (dal, nome) => `<div role="group" aria-label="${nome}">${[0, 1, 2, 3, 4, 5, 6].map((i) => giorno(addGiorni(dal, i))).join("")}</div>`;
  return `<section class="nhSett" data-noswipe data-g="${scelto}" data-p="${lunedi(scelto) > l ? 1 : 0}" aria-label="La tua settimana">${sett(l, "Questa settimana")}${sett(addGiorni(l, 7), "La prossima settimana")}</section>`;
}
const sigla = (n) => String(n || "").replace(/[^\p{L}\p{N}\s]/gu, " ").trim().split(/\s+/).map((x) => [...x][0] || "").join("").slice(0, 2).toUpperCase() || "?";
const vicina = (c) => { const m = minutiA(c); return m <= 45 && !finita(c); };
function htmlPrenotata(c, poi) {
  const attesa = c.stato === "ATTESA", posti = Number(c.posti) || 0, n = Number(c.prenotati) || 0, L = 477.5;
  const quota = posti ? Math.min(1, n / posti) : 0;
  const gente = (c.iscritti || []).filter((p) => !p.a && !p.io && p.n), dentro = gente.slice(0, 3), altri = n - dentro.length;
  const anello = posti ? `<svg class="nhAnello" role="img" aria-label="${n} iscritti su ${posti} posti" width="188" height="188" viewBox="0 0 188 188"><circle cx="94" cy="94" r="94" fill="#111" fill-opacity=".82"/><circle cx="94" cy="94" r="92.5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/><circle cx="94" cy="94" r="76" fill="none" stroke="#333" stroke-width="11"/>${quota ? `<circle class="giro" cx="94" cy="94" r="76" fill="none" stroke="#f4f4f2" stroke-width="11" stroke-linecap="round" stroke-dasharray="${(quota * L).toFixed(1)} ${L}" style="--l:${(quota * L).toFixed(1)}" transform="rotate(-90 94 94)"/>` : ""}<circle cx="94" cy="94" r="50" fill="none" stroke="#2e2e2e" stroke-width="2"/><text x="88" y="98" text-anchor="middle" fill="#f4f4f2" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="32">${n}/${posti}</text><text x="88" y="116" text-anchor="middle" fill="#c9c9c5" font-family="Barlow, sans-serif" font-weight="600" font-size="13">${n === 1 ? "iscritto" : "iscritti"}</text></svg>` : "";
  const facce = [...dentro.map((p) => sigla(p.n)), ...(altri > 0 ? [dentro.length ? `+${altri}` : String(altri)] : [])];
  const chi = c.soloLista || !n ? "<span></span>" : `<button type="button" class="nhChi" data-act="vediIscritti" data-slot="${h(c.slotId)}" data-data="${h(c.data)}" aria-label="Vedi chi è iscritto">${facce.map((f) => `<i>${h(f)}</i>`).join("")}<span>Chi c'è</span></button>`;
  const via = c.personal ? "" : `<button type="button" class="nhVia" data-act="disdici" data-id="${h(c.id)}" data-quando="${h(giornoLungo(c.data))} ${h(c.ora)}">${attesa ? "Esci dalla lista" : "Disdici"}</button>`;
  const porta = !attesa && vicina(c);
  return `<section class="nhPosto nhPren" data-k="pren" aria-label="${attesa ? "Lista d'attesa" : "Prossima classe"}">${anello}
    <div class="nhPrenT"><span class="nhQuando">${attesa ? `In lista d'attesa${c.posizione ? `: sei ${h(c.posizione)}°` : ""}` : h(quando(c))}</span>
      <span class="nhOra">${h(c.ora)}</span><span class="nhTipo"><b>${h(c.tipo)}</b>${c.coach ? ` con ${h(String(c.coach).split(" ")[0])}` : ""}${poi ? `<br>Poi alle ${h(poi.ora)}: ${h(poi.tipo)}` : ""}</span></div>
    ${porta ? `<button type="button" class="nhApri" data-act="nhPorta">${svg(I_PORTA)}<span>Apri la porta</span></button>` : `<div class="nhPrenB">${chi}${via}</div>`}</section>`;
}
function htmlScelta(data) {
  const g = giornoPal(data);
  const quale = data === oggi() ? "Oggi" : data === addGiorni(oggi(), 1) ? "Domani" : maiusc(giornoLungo(data).split(" ")[0]);
  const guscio = (dentro) => `<section class="nhPosto nhC nhScelta" data-k="scelta" aria-label="Prenota una classe">${dentro}</section>`;
  const tutto = '<button type="button" class="nhTutto" data-act="tab" data-to="palinsesto">Tutto il palinsesto</button>';
  if (!g) return guscio(`<h2>Prenota</h2><p>Non riesco a leggere il palinsesto: controlla la connessione.</p><button type="button" class="nhPri" data-act="ricarica">Riprova</button>`);
  if (g.chiusura) return guscio(`<h2>${h(quale)} box chiuso</h2><p>${h(g.chiusura)}</p>${tutto}`);
  const restano = g.classi.filter((c) => !iniziata(c) && !c.mia), guidate = restano.filter(guidata), libere = restano.filter((c) => !guidata(c));
  if (!restano.length) return guscio(`<h2>${h(quale)} non ci sono altre classi</h2>${tutto}`);
  let modo = S.cache.hModo && S.cache.hModoG === data ? S.cache.hModo : guidate.length ? "classi" : "open";
  if (modo === "classi" && !guidate.length) modo = "open";
  if (modo === "open" && !libere.length) modo = "classi";
  const lista = modo === "open" ? libere : guidate;
  const sel = lista.find((c) => c.slotId === S.cache.hSlot) || lista.find((c) => prenotabile(c) && c.prenotati < c.posti) || lista.find(prenotabile) || lista[0];
  const liberi = Math.max(0, sel.posti - sel.prenotati);
  const posti = (c) => { const l = Math.max(0, c.posti - c.prenotati); return !c.aperta ? "non aperta" : l ? `${l} ${l === 1 ? "posto" : "posti"}` : "completa"; };
  const dopo = sel.bloccata ? "Prenotazioni chiuse" : !sel.aperta ? "Prenotazioni non ancora aperte" : !prenotabile(sel) ? "Classe completa" : "";
  const tipi = new Set(lista.map((c) => c.tipo)).size > 1 || modo === "classi";
  return guscio(`<div class="nhSceltaT"><h2>${h(quale)} a che ora?</h2>${guidate.length && libere.length ? `<div class="nhModo" role="group" aria-label="Tipo di allenamento">${[["classi", "Classi"], ["open", "Open"]].map(([k, t]) => `<button type="button" data-act="nhModo" data-k="${k}" data-d="${data}" aria-pressed="${modo === k}">${t}</button>`).join("")}</div>` : ""}</div>
    <div class="nhOre${lista.length <= 3 ? " poche" : ""}" data-noswipe data-g="${data}${modo}">${lista.map((c) => `<button type="button" data-act="nhOra" data-slot="${h(c.slotId)}" aria-pressed="${c === sel}" class="${prenotabile(c) ? "" : "no"}"><b>${h(c.ora)}</b>${tipi ? `<span>${h(c.tipo)}</span>` : ""}<small>${posti(c)}</small></button>`).join("")}</div>
    ${dopo ? `<button type="button" class="nhPri" disabled>${dopo}</button>` : `<button type="button" class="nhPri" data-act="prenota" data-slot="${h(sel.slotId)}" data-data="${h(sel.data)}">${liberi ? `Prenota alle ${h(sel.ora)}` : `Lista d'attesa alle ${h(sel.ora)}`}</button>`}`);
}
// "Rinnova" e "Carica": salgono sopra la scelta dell'ora solo quando serve
function htmlSistema() {
  const av = S.avvisi || {}, u = S.utente || {}, a = av.abbonamento, v = [];
  const giorni = a && a.fine ? Math.round((ms(a.fine, "12:00") - ms(oggi(), "12:00")) / 864e5) : null;
  if (!av.daApprovare && !av.masterKey) {
    if (av.abbonamentoScaduto && !av.prossimoAbbonamento) v.push(["giallo", "Rinnova", av.ultimoAbbonamento ? "L'abbonamento è scaduto" : "Non hai un abbonamento", "apriRinnovo"]);
    else if (av.abbonamentoInScadenza) v.push(["giallo", "Rinnova", giorni === null ? "L'abbonamento sta per scadere" : giorni <= 0 ? "L'abbonamento scade oggi" : giorni === 1 ? "L'abbonamento scade domani" : `L'abbonamento scade tra ${giorni} giorni`, "apriRinnovo"]);
  }
  if (av.certificatoScaduto && !av.certificatoInVerifica) v.push(["rosso", "Carica", av.certificatoRifiutato ? "Il certificato non è stato accettato" : u.certScadenza ? "Il certificato medico è scaduto" : "Manca il certificato medico", "tab"]);
  else if (av.certificatoInScadenza && !av.certificatoInVerifica) v.push(["giallo", "Certificato", "Il certificato medico sta per scadere", "tab"]);
  return v.length ? `<section class="nhSis" aria-label="Da sistemare">${v.map(([c, t, s, act]) => `<button type="button" class="${c}" data-act="${act}" data-to="profilo"><b>${t}</b><span>${s}</span></button>`).join("")}</section>` : "";
}
function htmlFondo() {
  const b = S.cache.mioBadge, av = S.avvisi || {}, a = av.abbonamento;
  let uno = "", due = "";
  if (b && b.livelli) {
    const prec = b.livelloAnno > 0 ? b.livelli[b.livelloAnno - 1].soglia : 0, L = 150.8;
    const q = b.prossimo ? Math.max(0, Math.min(1, (b.n - prec) / (b.prossimo.soglia - prec))) : 1;
    uno = `<button type="button" class="nhC" data-act="tab" data-to="profilo"><svg aria-hidden="true" width="46" height="46" viewBox="0 0 58 58"><circle cx="29" cy="29" r="24" fill="none" stroke="#333" stroke-width="8"/>${q ? `<circle class="giro" cx="29" cy="29" r="24" fill="none" stroke="#fd7205" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(q * L).toFixed(1)} ${L}" style="--l:${(q * L).toFixed(1)}" transform="rotate(-90 29 29)"/>` : ""}<text x="29" y="36" text-anchor="middle" fill="#f4f4f2" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="21">${b.n}</text></svg><span><b>${h(b.prossimo ? b.prossimo.nome : "Legend")}</b><br>${b.prossimo ? `tra ${b.prossimo.mancano} ${b.prossimo.mancano === 1 ? "classe" : "classi"}` : "livello massimo"}</span></button>`;
  }
  if (a && a.fine) {
    const g = Math.max(0, Math.round((ms(a.fine, "12:00") - ms(oggi(), "12:00")) / 864e5)), ing = a.ingressiTot ? a.ingressiTot - (a.ingressiUsati || 0) : null;
    due = `<button type="button" class="nhC" data-act="vai" data-to="abbonamento"><b class="grande">${ing === null ? g : ing}</b><span><b>${ing === null ? (g === 1 ? "giorno" : "giorni") : ing === 1 ? "ingresso" : "ingressi"}</b><br><em>${h(a.pianoNome)}</em></span></button>`;
  }
  return uno || due ? `<section class="nhFondoR" aria-label="Badge e abbonamento">${uno}${due}</section>` : "";
}

schermi.homeSocio = {
  titolo: "Home", tab: "homeSocio",
  pronto: () => !!(S.cache.pal && S.cache.palDal === oggi() && S.cache.mie && S.cache.hWod && S.cache.ritmo !== undefined && S.cache.mioBadge !== undefined),
  carica: async () => {
    const o = oggi();
    S.offlineIl = 0; caricataIl = Date.now();
    const [pal, mie, rit, bad, news] = await Promise.all([leggi("palinsesto", { dal: o, giorni: 8 }), leggi("miePrenotazioni"), leggi("mioRitmo"), leggi("mioBadge"), leggi("news"), caricaWod(o)]);
    S.cache.pal = pal; S.cache.palDal = o;
    S.cache.mie = mie ? mie.prenotazioni || [] : [];
    S.cache.ritmo = rit ? rit.ritmo || null : null;
    S.cache.mioBadge = bad || null;
    S.cache.hWod = S.cache.hWod || {};
    if (news) S.cache.news = news.news || [];
    const g = giornoHome();
    if (lunedi(g) !== lunedi(o)) await caricaWod(g);
  },
  html: () => {
    const g = giornoHome(), del = mieProssime().filter((p) => p.data === g);
    // un riquadro con dati sbagliati non deve far sparire tutta la Home
    const pezzo = (fn) => { try { return fn(); } catch (e) { console.error(e); return ""; } };
    return `<div class="nh">${pezzo(() => htmlSettimana(g))}${pezzo(htmlContagiri)}${S.offlineIl ? '<p class="nhC nhRete">Sei senza connessione: vedi gli ultimi dati salvati sul telefono.</p>' : ""}${pezzo(htmlSistema)}${pezzo(() => htmlAvvisiSocio(true))}${pezzo(() => (del.length ? htmlPrenotata(del[0], del[1]) : htmlScelta(g)))}${pezzo(() => htmlWod(g))}${pezzo(htmlFondo)}</div>`;
  },
};
azioni.nhGiorno = (el) => {
  S.cache.hGiorno = el.dataset.d; S.cache.hVai = numeroVai(); S.cache.hSlot = "";
  vibra(); ridisegna();
  if (!(S.cache.hWod || {})[lunedi(el.dataset.d)]) caricaWod(el.dataset.d).then(() => { if (S.schermo === "homeSocio" && !document.getElementById("velo")) ridisegna(); }).catch(() => { /* già gestito */ });
};
azioni.nhOra = (el) => { S.cache.hSlot = el.dataset.slot; S.cache.hGiorno = giornoHome(); S.cache.hVai = numeroVai(); vibra(); ridisegna(); };
azioni.nhModo = (el) => { S.cache.hModo = el.dataset.k; S.cache.hModoG = el.dataset.d; S.cache.hSlot = ""; vibra(); ridisegna(); };
// ogni minuto si aggiornano "tra 15 minuti" e il pulsante della porta (solo se è cambiato qualcosa)
let ultimoHtml = "", caricataIl = 0, dataInAlto = "";
const ferma = () => !attiva() || S.schermo !== "homeSocio" || document.visibilityState !== "visible" || !!document.getElementById("velo") || !document.querySelector("#app .nh");
const seCambiata = () => {
  if (ferma()) return;
  if (dataInAlto !== oggi()) ridisegnaChrome(); // app rimasta aperta oltre la mezzanotte
  let x; try { x = schermi.homeSocio.html(); } catch (e) { return; }
  if (x !== ultimoHtml) ridisegna();
};
// tornando nell'app dopo un po' si riprendono posti e prenotazioni aggiornati
document.addEventListener("visibilitychange", () => {
  if (ferma() || Date.now() - caricataIl < 60000) return;
  const v = numeroVai();
  schermi.homeSocio.carica().then(() => { if (numeroVai() === v) seCambiata(); }).catch(() => { /* resta quello che si vede */ });
});
setInterval(seCambiata, 30000);

// ── porta: il pulsante tondo in basso; arancione quando sta per iniziare la tua classe, verde solo quando la porta risponde ──
const finto = document.createElement("button"); finto.innerHTML = "<span></span>";
azioni.nhPorta = () => azioni.apriPorta(finto);
let statoPorta = "";
function porta(stato) {
  statoPorta = stato === "fine" ? "" : stato;
  segnaPorta();
  if (stato !== "aperta") return false;
  const p = document.createElement("div");
  p.className = "nhAperta"; p.setAttribute("role", "status"); p.innerHTML = `${svg(I_OK)}<span>Porta aperta</span>`;
  document.body.appendChild(p); setTimeout(() => p.classList.add("via"), 2300); setTimeout(() => p.remove(), 2700);
  return true;
}
function segnaPorta() {
  const b = document.querySelector("#nav .nhPorta");
  const c = attiva() ? mieProssime()[0] : null;
  if (b) {
    b.classList.toggle("vicino", !!(c && c.stato !== "ATTESA" && vicina(c)));
    b.classList.toggle("va", statoPorta === "posizione" || statoPorta === "apro");
    b.classList.toggle("ok", statoPorta === "aperta");
    b.querySelector("em").textContent = statoPorta === "posizione" ? "Dove sei…" : statoPorta === "apro" ? "Apro…" : statoPorta === "aperta" ? "Aperta" : "Porta";
    b.querySelector("i").innerHTML = svg(statoPorta === "aperta" ? I_OK : I_PORTA, 28);
  }
  const s = document.querySelector("#app .nhApri span");
  if (s) s.textContent = statoPorta === "posizione" ? "Controllo la posizione…" : statoPorta === "apro" ? "Apro la porta…" : statoPorta === "aperta" ? "Porta aperta" : "Apri la porta";
}

// ── news da leggere (ultime due settimane, su questo telefono) ──
const CH_NEWS = "gbNewsViste";
const viste = () => { try { return JSON.parse(localStorage.getItem(CH_NEWS) || "[]") || []; } catch (e) { return []; } };
const daLeggere = () => { const v = viste(), dal = addGiorni(oggi(), -14); return (S.cache.news || []).filter((n) => String(n.data || "").slice(0, 10) >= dal && !v.includes(n._id)).length; };
const segnaLette = () => { try { localStorage.setItem(CH_NEWS, JSON.stringify((S.cache.news || []).slice(0, 60).map((n) => n._id))); } catch (e) { /* niente */ } };

// ── barra in alto e menu in basso ──
const FONDO = `<svg aria-hidden="true" viewBox="0 0 390 896" preserveAspectRatio="xMidYMid slice"><g transform="translate(362 150)"><circle r="150" fill="#f06a00"/><circle r="120" fill="none" stroke="#9a3a00" stroke-width="11"/><circle r="63" fill="#9a3a00"/><circle r="24" fill="#101012"/></g><g transform="translate(20 470)"><circle r="190" fill="#5b5c63"/><circle r="152" fill="none" stroke="#34353a" stroke-width="13"/><circle r="80" fill="#34353a"/><circle r="30" fill="#101012"/></g><g transform="translate(330 860)"><circle r="150" fill="#a64700"/><circle r="120" fill="none" stroke="#642a00" stroke-width="11"/><circle r="63" fill="#642a00"/><circle r="24" fill="#101012"/></g></svg>`;
function chrome(def, voci, top, nav) {
  if (def.nav === false || !voci.length) { spegni(); return false; }
  const b = document.body, casa = S.schermo === "homeSocio", u = S.utente, av = S.avvisi || {};
  stile();
  b.classList.add("nuova"); b.classList.toggle("nhLite", LEGGERO); b.classList.toggle("nhCasa", casa); b.classList.remove("no-nav");
  let f = document.getElementById("nhFondo");
  if (!f) { f = document.createElement("div"); f.id = "nhFondo"; f.innerHTML = FONDO; b.insertBefore(f, b.firstChild); }
  dataInAlto = oggi();
  const n = daLeggere(), pal = av.certificatoScaduto || av.tesseramentoScaduto;
  top.innerHTML = `${def.indietro ? `<button type="button" class="nhTondo" data-act="vai" data-to="${h(def.indietro)}" aria-label="Indietro">${icona("back")}</button>` : `<img src="${LOGO_PICCOLO}" alt="GrossBox" width="58" height="36">`}
    <div class="nhTit"><b>${casa ? `Ciao ${h(u.alias || u.nome)}` : h(def.titolo || "")}</b>${casa ? `<span>${h(maiusc(giornoLungo(oggi())))}</span>` : ""}</div>
    <button type="button" class="nhTondo nhVetro" data-act="tab" data-to="news" aria-label="News${n ? `, ${n} da leggere` : ""}">${svg(I_CAMPANA, 22)}${n ? "<i></i>" : ""}</button>
    <button type="button" class="nhTondo nhIo" data-act="tab" data-to="profilo" aria-label="Profilo${pal ? ", c'è qualcosa da sistemare" : ""}">${imgSicura(u.foto) ? `<img src="${imgSicura(u.foto)}" alt="">` : h(iniziali(u))}${pal ? "<i></i>" : ""}</button>`;
  nav.hidden = false; nav.classList.remove("fitta");
  // il menu si costruisce una volta sola: così l'indicatore scorre da una voce all'altra
  if (!nav.querySelector(".nhInd")) {
    nav.innerHTML = `<div class="nhInd"></div>${VOCI.map((v) => (v.id === "porta" ? `<button type="button" class="nhPorta" data-act="nhPorta" aria-label="Apri la porta"><i>${svg(I_PORTA, 28)}</i><em>Porta</em></button>` : `<button type="button" data-act="tab" data-to="${v.id}">${v.icona ? icona(v.icona) : svg(I_CASA)}<span class="pallino" hidden></span><span>${v.nome}</span></button>`)).join("")}`;
  }
  const qui = VOCI.findIndex((v) => v.id === def.tab), ind = nav.querySelector(".nhInd");
  ind.classList.toggle("no", qui < 0);
  if (qui >= 0) ind.style.transform = `translateX(${qui * 100}%)`;
  nav.querySelectorAll("button[data-to]").forEach((x) => {
    x.dataset.to === def.tab ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current");
    const v = voci.find((y) => y.id === x.dataset.to);
    x.querySelector(".pallino").hidden = !(v && v.pallino);
  });
  segnaPorta(); scorsa();
  return true;
}
function spegni() {
  const b = document.body;
  if (!b.classList.contains("nuova")) return;
  b.classList.remove("nuova", "nhLite", "nhCasa", "nhScorsa");
  const f = document.getElementById("nhFondo"); if (f) f.remove();
  const s = document.getElementById("nhScia"); if (s) s.remove();
}
const scorsa = () => document.body.classList.toggle("nhScorsa", window.scrollY > 6);
window.addEventListener("scroll", () => { if (document.body.classList.contains("nuova")) scorsa(); }, { passive: true });

// ── cambio schermata: quella vecchia esce, quella nuova entra dal lato giusto ──
let settX = null, vaiVisto = -1, entra = 0, daSchermo = "", daPosto = null;
const posto = (s) => { const d = schermi[s] || {}; const i = VOCI.findIndex((v) => v.id === (d.tab || s)); return (i < 0 ? 5 : i) + (d.indietro ? 0.5 : 0); };
function prima(main) {
  const o = main.querySelector(".nhOre"); if (o) S.cache.hOreX = `${o.dataset.g}|${o.scrollLeft}`;
  const w = main.querySelector(".nhSett"); if (w) settX = { g: w.dataset.g, x: w.scrollLeft };
  const k = main.querySelector(".nhPosto"); daPosto = k ? { k: k.dataset.k, r: (k.querySelector(".nhPri") || k).getBoundingClientRect() } : null;
  if (numeroVai() === vaiVisto) return;
  vaiVisto = numeroVai();
  const verso = daSchermo ? Math.sign(posto(S.schermo) - posto(daSchermo)) : 0;
  entra = verso || 2;
  daSchermo = S.schermo; daPosto = null;
  if (!attiva() || fermo() || LEGGERO || !main.firstElementChild || main.querySelector(".carica")) return;
  const vecchia = document.getElementById("nhScia"); if (vecchia) vecchia.remove();
  const r = main.getBoundingClientRect(), s = document.createElement("div");
  s.id = "nhScia"; s.inert = true; s.setAttribute("aria-hidden", "true"); s.className = main.className;
  s.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;z-index:1`;
  // spostando gli elementi le animazioni ripartirebbero e le strisce tornerebbero all'inizio: si tengono come sono
  main.querySelectorAll(".anima").forEach((x) => x.classList.remove("anima"));
  const strisce = [...main.querySelectorAll(".nhOre, .nhSett, .giorni")].map((x) => [x, x.scrollLeft]);
  while (main.firstChild) s.appendChild(main.firstChild);
  document.body.appendChild(s);
  strisce.forEach(([x, sx]) => { x.scrollLeft = sx; });
  const a = s.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${verso * -36}px)` }], { duration: 170, easing: "ease-in", fill: "forwards" });
  a.onfinish = () => s.remove(); setTimeout(() => s.remove(), 400);
}
function dopo(main) {
  if (S.schermo === "homeSocio") { try { ultimoHtml = schermi.homeSocio.html(); } catch (e) { ultimoHtml = ""; } }
  if (!attiva()) { entra = 0; return; }
  const o = main.querySelector(".nhOre"); if (o && S.cache.hOreX) { const [g, x] = S.cache.hOreX.split("|"); if (g === o.dataset.g) o.scrollLeft = Number(x); }
  const w = main.querySelector(".nhSett"); if (w) w.scrollLeft = !entra && settX && settX.g === w.dataset.g ? settX.x : Number(w.dataset.p) * (w.clientWidth + 6);
  segnaPorta();
  if (S.schermo === "news") segnaLette();
  if (S.schermo === "homeSocio" || S.schermo === "news") { const c = document.querySelector("#top .nhVetro"), n = daLeggere(); if (c) { const i = c.querySelector("i"); if (i && !n) i.remove(); if (!i && n) c.insertAdjacentHTML("beforeend", "<i></i>"); c.setAttribute("aria-label", `News${n ? `, ${n} da leggere` : ""}`); } }
  const calma = fermo();
  if (entra) {
    const v = entra === 2 ? 0 : entra; entra = 0;
    if (calma) return;
    main.animate([{ opacity: 0, transform: v ? `translateX(${v * 36}px)` : "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "cubic-bezier(.2,.8,.2,1)" });
    const nh = main.querySelector(".nh"); if (nh) { nh.classList.add("anima"); contaRitmo(nh); }
    if (S.schermo === "altroSocio") main.querySelectorAll(".lista > *").forEach((x, i) => x.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 250, delay: 40 + i * 35, easing: "ease-out", fill: "backwards" }));
    return;
  }
  // il pulsante "Prenota" diventa la scheda della classe (si ridisegna solo dopo la conferma del server)
  const k = main.querySelector(".nhPosto");
  if (!k || !daPosto || daPosto.k === k.dataset.k) return;
  if (k.dataset.k === "pren") vibra("MEDIUM");
  if (calma) return;
  const r = k.getBoundingClientRect(), p = daPosto.r;
  if (k.dataset.k === "pren") {
    k.animate([{ transform: `translate(${p.left - r.left}px, ${p.top - r.top}px) scale(${p.width / r.width}, ${p.height / r.height})`, opacity: .7 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" }).id = "nasce";
    k.style.transformOrigin = "0 0"; k.classList.add("anima");
  } else k.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "ease-out" });
}
function contaRitmo(nh) {
  const t = nh.querySelector(".nhNum"), fine = t ? Number(t.dataset.v) : 0;
  if (!t || !fine) return;
  const via = performance.now(), dura = 650;
  const passo = (ora) => {
    if (!t.isConnected) return;
    const q = Math.min(1, Math.max(0, (ora - via) / dura));
    t.textContent = q >= 1 ? numRitmo(fine) : (fine * (1 - (1 - q) ** 2)).toFixed(1).replace(".", ",");
    if (q < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// ── righe in Altro: area staff (nel menu nuovo non c'è più il pulsante) e interruttore della prova ──
function righe() {
  if (!permesso()) return "";
  const on = attiva();
  return `${on && isStaff(S.utente) ? `<button class="el" data-act="cambiaArea" data-area="staff"><span class="elIco">${icona("cambioArea")}</span><div class="cosa"><b>Area staff</b><span class="small muted">Passa agli strumenti dello staff</span></div>${icona("chev", "chev")}</button>` : ""}
    <button class="el" role="switch" aria-checked="${on}" data-act="nhInterruttore"><span class="elIco">${icona("cellulare")}</span><div class="cosa"><b>Nuova Home (prova)</b><span class="small muted">La vedi solo tu, su questo telefono</span></div><span class="badge ${on ? "ok" : ""}">${on ? "Accesa" : "Spenta"}</span></button>`;
}
azioni.nhInterruttore = () => {
  try { localStorage.setItem(CHIAVE, accesa() ? "0" : "1"); } catch (e) { toast("Non riesco a salvare la scelta su questo telefono", true); return; }
  if (S.rifaiNav) S.rifaiNav();
  if (!attiva()) spegni();
  vai("altroSocio");
};

let messo = false;
function stile() {
  if (messo) return; messo = true;
  const s = document.createElement("style"); s.id = "nhStile"; s.textContent = CSS_NUOVA; document.head.appendChild(s);
}
const VETRO = "box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 1px 0 0 rgba(255,255,255,.16),inset -1px 0 0 rgba(255,255,255,.08),inset 0 -1px 0 rgba(255,255,255,.2),0 10px 26px rgba(0,0,0,.38)";
const CSS_NUOVA = `
html:has(body.nuova){background:#101012}
body.nuova{background:transparent;--bg:#101012;--surface:#1a1a1d;--r:22px}
#nhFondo{position:fixed;inset:0;z-index:-1;background:#101012;pointer-events:none;overflow:hidden}
#nhFondo svg{width:100%;height:100%;opacity:.2;transition:opacity .25s}
body.nhCasa #nhFondo svg{opacity:1}
body.nuova .top{background:transparent;border:0;-webkit-backdrop-filter:none;backdrop-filter:none;padding:calc(var(--sat) + 10px) 16px 8px;max-width:720px;margin:0 auto;min-height:60px}
body.nuova .top::before{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(#101012 78%,rgba(16,16,18,0));opacity:0;transition:opacity .2s}
body.nhScorsa .top::before{opacity:1}
.nhTit{flex:1;min-width:0;line-height:1.15;display:flex;flex-direction:column}
.nhTit b{font:700 25px/1.05 var(--display);text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nhTit span{font-size:14px;color:#c4c4c0}
.nhTondo{position:relative;flex:none;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:#1a1a1d;color:#f4f4f2;display:flex;align-items:center;justify-content:center;cursor:pointer;font-weight:700}
.nhTondo svg{width:22px;height:22px}
.nhTondo>i{position:absolute;top:8px;right:9px;width:11px;height:11px;border-radius:50%;background:#fd7205;border:2px solid #202020}
.nhVetro{background:linear-gradient(150deg,rgba(255,255,255,.17),rgba(22,22,24,.48) 42%,rgba(22,22,24,.54) 72%,rgba(255,255,255,.12));-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%);${VETRO}}
.nhIo{background:rgba(255,255,255,.94);color:#111;box-shadow:0 6px 18px rgba(0,0,0,.35)}
.top .nhIo img{width:44px;height:44px;border-radius:50%;object-fit:cover}
.nhIo>i{top:-1px;right:-1px;background:#ff5d52}
body.nuova main{padding-top:6px;padding-bottom:calc(118px + var(--sab))}
.nh{display:flex;flex-direction:column;gap:10px}
.nh button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.nh button:active{transform:scale(.98)}
.nh button:focus-visible,.top button:focus-visible,body.nuova .nav button:focus-visible{outline:3px solid #f4f4f2;outline-offset:2px}
.nhC{background:#1a1a1d;box-shadow:inset 0 1px 0 rgba(255,255,255,.09);border:0;border-radius:26px;color:#f4f4f2;text-align:left}
.nhSett{display:flex;gap:6px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;border-radius:16px}.nhSett::-webkit-scrollbar{display:none}
.nhSett>div{flex:0 0 100%;display:flex;gap:6px;scroll-snap-align:start}
.nhSett button{flex:1;min-width:0;height:48px;padding:0;border:0;border-radius:16px;background:#1a1a1d;box-shadow:inset 0 1px 0 rgba(255,255,255,.09);color:#b4b4b0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.15;transition:background .2s,color .2s}
.nhSett small{font-size:12px;font-weight:600}
.nhSett b{font:700 18px/19px var(--display);height:19px;display:flex;align-items:center}
.nhSett .ora{color:#f4f4f2}.nhSett .ora small{color:#fd7205}
.nhSett .fatta{color:#3ccf74}
.nhSett .pren{border:2px solid #ffa04d;color:#f4f4f2}
.nhSett .si{background:rgba(255,255,255,.94);color:#111;box-shadow:0 6px 18px rgba(0,0,0,.35)}.nhSett .si small{color:#111}
.nhRitmo{width:100%;padding:12px 16px;display:flex;flex-direction:column;gap:8px}
.nhRitmo svg{display:block}
.nhRitmoT{display:flex;align-items:baseline;justify-content:space-between;gap:10px;line-height:1.15}
.nhRitmoT b{font:700 22px/1.05 var(--display);text-transform:uppercase}
.nhRitmoT span{font-size:14px;color:#d0d0cc;text-align:right;flex:none}
.nhRete{padding:12px 18px;font-size:14px}
.nhSis{display:flex;gap:10px}
.nhSis button{flex:1;min-width:0;min-height:62px;padding:8px 14px;border:0;border-radius:26px;color:#111;text-align:left;font-size:14px;line-height:1.3;box-shadow:0 10px 26px rgba(0,0,0,.38)}
.nhSis b{display:block;font-size:17px}.nhSis .giallo{background:#f5c453}.nhSis .rosso{background:#ff9288}
.nhScelta{padding:16px 18px;display:flex;flex-direction:column;gap:14px}
.nhScelta h2{font-size:34px;line-height:1}
.nhScelta p{color:#c4c4c0}
.nhSceltaT h2{white-space:nowrap}.nhSceltaT h2:not(:last-child){font-size:27px}
.nhSceltaT{display:flex;align-items:center;justify-content:space-between;gap:10px}
.nhModo{flex:none;display:flex;background:#101012;border-radius:999px;padding:3px}
.nhModo button{min-height:38px;padding:0 12px;border:0;border-radius:999px;background:none;color:#b4b4b0;font-size:14px;font-weight:700}
.nhModo button[aria-pressed="true"]{background:#36363b;color:#f4f4f2}
.nhOre{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -18px;padding:0 18px}
.nhOre::-webkit-scrollbar{display:none}
.nhOre button{flex:0 0 98px;min-width:0;min-height:84px;padding:8px 6px;border:0;border-radius:22px;background:#2b2b2f;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#f4f4f2;font-size:14px;line-height:1.25;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:background .2s,color .2s}
.nhOre.poche button{flex:1 1 0}
.nhOre b{font:700 34px/1 var(--display)}
.nhOre span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px;font-weight:600}
.nhOre small{font-size:13px;color:#c4c4c0}
.nhOre button.no{color:#a3a3a0}
.nhOre button[aria-pressed="true"]{background:rgba(255,255,255,.94);color:#111}.nhOre button[aria-pressed="true"] small{color:#333}
.nhPri{width:100%;min-height:56px;border:0;border-radius:999px;background:#fd7205;color:#111;font-weight:700!important;font-size:18px!important}
.nhPri:disabled{background:#36363b;color:#c4c4c0;cursor:default}
.nhTutto{align-self:flex-start;min-height:44px;padding:0;border:0;background:none;color:#fd7205;font-weight:700!important}
.nhPren{position:relative;overflow:hidden;border-radius:28px;padding:14px 18px;color:#111;display:flex;flex-direction:column;gap:12px;background:linear-gradient(150deg,rgba(255,166,92,.94),rgba(253,114,5,.86) 45%,rgba(253,114,5,.9));-webkit-backdrop-filter:blur(18px) saturate(180%);backdrop-filter:blur(18px) saturate(180%);${VETRO}}
.nhAnello{position:absolute;top:-22px;right:-46px}
.nhPrenT{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding-right:118px}
.nhQuando{font-weight:700}
.nhOra{font:700 92px/.76 var(--display);letter-spacing:-.02em;padding:4px 0}
.nhTipo{line-height:1.25}.nhTipo b{font-size:20px}
.nhPrenB{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px}
.nhChi{min-height:48px;padding:0;border:0;background:none;color:#111;display:flex;align-items:center}
.nhChi i{width:34px;height:34px;margin-left:-10px;border:2px solid #fd7205;border-radius:50%;background:#111;color:#f4f4f2;font:700 12px/1 var(--body);display:flex;align-items:center;justify-content:center}
.nhChi i:first-child{margin-left:0}.nhChi i:nth-child(even){background:#f4f4f2;color:#111}
.nhChi span{margin-left:8px;font-weight:700;font-size:15px}
.nhVia{min-height:48px;padding:0 18px;border:2px solid #111;border-radius:999px;background:none;color:#111;font-weight:700!important}
.nhApri{min-height:56px;border:0;border-radius:999px;background:#111;color:#f4f4f2;font-weight:700!important;font-size:18px!important;display:flex;align-items:center;justify-content:center;gap:10px;position:relative}
.nhWod{padding:10px 18px 14px;display:flex;flex-direction:column;gap:6px;font-size:15px;line-height:1.3}
.nhWodT{display:flex;align-items:center;justify-content:space-between;gap:12px}
.nhWodT h2{font-size:28px;line-height:1.05;overflow-wrap:anywhere;min-width:0}.nhWodT h2.media{font-size:23px}.nhWodT h2.lunga{font-size:19px}
.nhWodT button{flex:none;min-height:44px;padding:0;border:0;background:none;color:#fd7205;font-weight:700}
.nhRighe{display:flex;flex-direction:column;gap:3px}.nhRighe.due{display:grid;grid-template-columns:1fr 1fr;gap:3px 12px}
.nhRighe span{overflow-wrap:anywhere}.nhRighe b{color:#fd7205}
.nhAltre{color:#b4b4b0;font-size:14px}
.nhAnche{border-top:1px solid #333;margin-top:4px;padding-top:8px;display:flex;flex-direction:column;gap:2px;min-width:0}
.nhAnche span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nhWodNo{padding:14px 18px;display:flex;justify-content:space-between;gap:10px;font-size:15px!important}.nhWodNo span{color:#b4b4b0}
.nhFondoR{display:flex;gap:10px}
.nhFondoR button{flex:1;min-width:0;min-height:62px;padding:8px 14px;display:flex;align-items:center;gap:12px;font-size:14px;line-height:1.25}
.nhFondoR svg{flex:none}.nhFondoR span{min-width:0}.nhFondoR span b{font-size:16px}
.nhFondoR em{font-style:normal}
.nhFondoR .grande{font:700 42px/1 var(--display)}
body.nuova .nav{left:14px;right:14px;bottom:calc(var(--sab) + 12px);max-width:520px;margin:0 auto;height:68px;padding:6px;border:0;border-radius:34px;align-items:center;justify-content:stretch;background:linear-gradient(150deg,rgba(255,255,255,.17),rgba(22,22,24,.6) 42%,rgba(22,22,24,.66) 72%,rgba(255,255,255,.12));-webkit-backdrop-filter:blur(24px) saturate(180%);backdrop-filter:blur(24px) saturate(180%);${VETRO}}
body.nuova .nav button{position:relative;flex:1 1 0;min-width:0;max-width:none;min-height:54px;padding:4px 0;border-radius:28px;color:#e2e2de;font-size:12px;gap:3px;transition:color .25s;justify-content:center}
body.nuova .nav button[aria-current="page"]{color:#ffb06b}
.nhInd{position:absolute;left:6px;top:7px;width:calc((100% - 12px)/5);height:54px;border-radius:28px;background:rgba(255,255,255,.17);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 -1px 0 rgba(255,255,255,.15);transition:transform .25s cubic-bezier(.3,.8,.3,1),opacity .2s}
.nhInd.no{opacity:0}
body.nuova .nav .pallino{top:6px;left:50%;margin:0 0 0 8px}
body.nuova .nav .nhPorta{justify-content:flex-start;padding:0;gap:4px;color:#f4f4f2;font-weight:700}
.nhPorta em{font-style:normal;white-space:nowrap}
.nhPorta i{width:64px;height:64px;margin-top:-34px;border-radius:50%;border:1px solid rgba(255,255,255,.8);background:rgba(255,255,255,.92);color:#111;box-shadow:inset 0 2px 0 #fff,0 10px 24px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;transition:background .25s,box-shadow .25s}
body.nuova .nhPorta i svg{width:28px;height:28px}
.nhPorta.vicino i{background:rgba(253,114,5,.94);border-color:rgba(255,220,190,.9);box-shadow:inset 0 2px 0 rgba(255,255,255,.75),0 0 0 6px rgba(253,114,5,.28),0 10px 28px rgba(253,114,5,.55)}
.nhPorta.va i{animation:nhBatte .8s ease-in-out infinite alternate}
.nhPorta.ok i{background:#3ccf74;border-color:#c9f5da;box-shadow:0 0 0 6px rgba(60,207,116,.3),0 10px 28px rgba(60,207,116,.5)}
.nhAperta{position:fixed;left:50%;bottom:calc(var(--sab) + 118px);transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:#3ccf74;color:#06210f;font:700 26px/1 var(--display);text-transform:uppercase;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.5);animation:nhSu .25s ease-out;transition:opacity .3s}
.nhAperta.via{opacity:0}
body.nuova #gbNuova,body.nuova #gbStore{bottom:calc(var(--sab) + 116px)!important}
body.nuova .velo{animation:nhVelo .2s ease-out}body.nuova .velo .pop{animation:nhSale .25s cubic-bezier(.2,.8,.2,1)}
.anima .nhRitmo .on,.nh.anima .on{animation:nhBarra .16s ease-out backwards}
.anima .giro{animation:nhGiro .6s cubic-bezier(.3,.7,.2,1) .1s backwards}
@keyframes nhBarra{from{opacity:0}}
@keyframes nhGiro{from{stroke-dashoffset:var(--l)}to{stroke-dashoffset:0}}
@keyframes nhBatte{to{transform:scale(1.07)}}
@keyframes nhSu{from{opacity:0;transform:translate(-50%,16px)}}
@keyframes nhVelo{from{opacity:0}}
@keyframes nhSale{from{transform:translateY(28px)}}
body.nhLite .nhVetro,body.nhLite.nuova .nav,body.nhLite .nhPren{-webkit-backdrop-filter:none;backdrop-filter:none}
body.nhLite .nhVetro{background:#2b2b2f}body.nhLite.nuova .nav{background:#232327}body.nhLite .nhPren{background:#fd7205}
@media (max-width:359px){.nhOra{font-size:76px}.nhTit b{font-size:21px}.nhScelta h2{font-size:26px}.nhSceltaT h2:not(:last-child){font-size:21px}.nhModo button{padding:0 9px}.nhPrenT{padding-right:96px}.nhWodT h2{font-size:24px}}
@media (max-width:319px){.nhSceltaT{flex-wrap:wrap}.nhOre b{font-size:28px}}
@media (prefers-reduced-motion:reduce){body.nuova *,body.nuova *::before,#nhFondo svg{animation:none!important;transition:none!important}}
`;

S.nuova = { attiva, voci: () => VOCI.map((v) => ({ ...v })), chrome, spegni, prima, dopo, porta, righe };
