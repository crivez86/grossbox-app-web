// GrossBox App – grafica 2.0: Home del socio, area staff, menu a vetro e animazioni. Dal 29/12/2026 è per tutti.
// Se questo file non si carica (es. senza rete) l'app resta quella di prima.
import { VERSIONE_WEB, conferma, S, h, schermi, azioni, vai, ridisegna, ridisegnaChrome, icona, LOGO, imgSicura, iniziali, isStaff, oggi, addGiorni, giornoBreve, giornoLungo, numGiorno, apiVeloce, apiOffline, numeroVai, vibra, toast, htmlNews, api, htmlMedaglia, popup, htmlRateBarre, TIPI_ABB, bloccaSelezione, dataIt } from "/core.js?v=20261224i";
import { htmlDispoScheda, inRampa } from "/onramp.js?v=20261224i";
import { aggiornaMe } from "/app.js?v=20261224i";
import { htmlAvvisiSocio, messaggioRitmo, messaggioRaccolta, raccolta, numRitmo, htmlClasse } from "/socio.js?v=20261224i";

// "v2" (la 2.0 è per tutti) arriva solo con la risposta "me", come "beta"
let due20 = false;
const due = () => { if (S.utente && typeof S.utente.v2 === "boolean") { due20 = S.utente.v2; delete S.utente.v2; } return due20; };
const soloGare = () => !!(S.utente && S.utente.soloGare);   // iscritti da fuori con GrossCompetition: menu e Home delle gare
const permesso = () => !!(S.utente && S.perProva && S.perProva(S.utente));
const staff = () => S.area === "staff" && isStaff(S.utente);
const attiva = () => (S.area === "socio" || staff()) && permesso();

const VOCI_SOCIO = [
  { id: "homeSocio", nome: "Home", icona: "" },
  { id: "palinsesto", nome: "Palinsesto", icona: "cal" },
  { id: "porta", nome: "Porta", icona: "porta" },
  { id: "wodSoci", nome: "WOD", icona: "wod" },
  { id: "altroSocio", nome: "Altro", icona: "more" },
];
const VOCI_GARE = [{ id: "gare", nome: "Gare", icona: "coppa" }, { id: "news", nome: "News", icona: "campana" }, { id: "profilo", nome: "Profilo", icona: "io" }];
const VOCI_STAFF = [
  { id: "cockpit", nome: "Cockpit", icona: "cockpit" },
  { id: "oggi", nome: "Palinsesto", icona: "cal" },
  { id: "wod", nome: "WOD", icona: "wod" },
  { id: "wodtv", nome: "WOD TV", icona: "tv" },
  { id: "pt", nome: "PT", icona: "pt" },
  { id: "soci", nome: "Utenti", icona: "users" },
  { id: "altro", nome: "Altro", icona: "more" },
];
// Porta c'è solo a ridosso di una classe prenotata (o mentre sta aprendo)
// allo staff le voci secondo gli accessi decisi dall'admin, con le stesse regole del menu di sempre (app.js, navStaff)
const ACCESSO = { cockpit: ["cockpit", true], wod: ["wod", false], wodtv: ["wod", false], pt: ["pt", true], soci: ["utenti", true] };
const vociStaff = () => { const u = S.utente, p = u.permessi || {}; return VOCI_STAFF.filter((v) => { const a = ACCESSO[v.id]; return !a || u.ruolo === "admin" || (typeof p[a[0]] === "boolean" ? p[a[0]] : a[1] || u.ruolo !== "segreteria"); }); };
const vociOra = () => (staff() ? vociStaff() : soloGare() ? VOCI_GARE : portaOra() || statoPorta ? VOCI_SOCIO : VOCI_SOCIO.filter((v) => v.id !== "porta"));
// le schermate che non hanno una voce loro (Cassa…) accendono Altro
const tabOra = (def) => (def.tab && staff() && !vociStaff().some((v) => v.id === def.tab) ? "altro" : def.tab);
const svg = (d, l = 24) => `<svg aria-hidden="true" width="${l}" height="${l}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const BARRA = {
  casa: '<path class="f" d="M4 11l8-7 8 7v8.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19.4z"/><path d="M4 11l8-7 8 7v8.4a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19.4z"/><path class="v" d="M9.6 21v-5.2a2.4 2.4 0 0 1 4.8 0V21"/>',
  cockpit: '<path class="f" d="M3 17.5a9 9 0 1 1 18 0z"/><path d="M3 17.5a9 9 0 1 1 18 0z"/><path class="v" d="M12 17.5l4-6"/><path class="v" d="M6.6 13.4h.01M9.4 11h.01"/>',
  cal: '<rect class="f" x="3.5" y="5" width="17" height="16" rx="3.2"/><rect x="3.5" y="5" width="17" height="16" rx="3.2"/><path d="M8 2.8v4M16 2.8v4"/><path class="v" d="M3.8 10.4h16.4M8 14.6h.01M12 14.6h.01M16 14.6h.01"/>',
  wod: '<path class="f" d="M5 6.5h3.2v11H5zM15.8 6.5H19v11h-3.2z"/><path d="M5 6.5h3.2v11H5zM15.8 6.5H19v11h-3.2zM8.2 12h7.6M2.4 9.6v4.8M21.6 9.6v4.8"/>',
  pt: '<path class="f" d="M7.6 10.6h8.8c1.9 1.7 2.8 3.6 2.8 5.5 0 1.8-.8 3.3-2 4.4H6.8c-1.200-1.100-2-2.600-2-4.400 0-1.900.900-3.800 2.800-5.500z"/><path d="M7.600 10.600h8.800c1.900 1.700 2.800 3.600 2.800 5.500 0 1.800-.800 3.300-2 4.400H6.800c-1.200-1.100-2-2.600-2-4.400 0-1.900.900-3.800 2.800-5.500z"/><path d="M7.600 10.600L6.600 6.400A3 3 0 0 1 9.500 2.800h5a3 3 0 0 1 2.900 3.600l-1 4.200"/>',
  users: '<path class="f" d="M9 11.200a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20.500a7 7 0 0 1 14 0z"/><path d="M9 11.200a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 20.500a7 7 0 0 1 14 0z"/><path d="M16 3.700a4 4 0 0 1 0 7M18.600 14.300a7 7 0 0 1 3.400 6.200"/>',
  more: '<path class="f" d="M5.500 4h4A1.500 1.500 0 0 1 11 5.500v4A1.500 1.500 0 0 1 9.500 11h-4A1.500 1.500 0 0 1 4 9.500v-4A1.500 1.500 0 0 1 5.500 4zM14.500 13h4a1.500 1.500 0 0 1 1.500 1.500v4a1.500 1.500 0 0 1-1.500 1.500h-4a1.500 1.500 0 0 1-1.500-1.500v-4a1.500 1.500 0 0 1 1.500-1.500z"/><rect x="4" y="4" width="7" height="7" rx="1.800"/><rect x="13" y="4" width="7" height="7" rx="1.800"/><rect x="4" y="13" width="7" height="7" rx="1.800"/><rect x="13" y="13" width="7" height="7" rx="1.800"/>',
  cambioArea: '<circle class="f" cx="12" cy="9.800" r="2.600"/><path class="f" d="M7.600 16.200a4.600 4.600 0 0 1 8.800 0z"/><path d="M20.500 10.500A8.700 8.700 0 0 0 5 6.300M4 2.800v4h4M3.500 13.500A8.700 8.700 0 0 0 19 17.700M20 21.200v-4h-4"/><circle cx="12" cy="9.800" r="2.600"/><path d="M7.600 16.200a4.600 4.600 0 0 1 8.800 0"/>',
};
Object.assign(BARRA, {
  coppa: '<path class="f" d="M7 4h10v6a5 5 0 0 1-10 0z"/><path d="M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.600v1.400A3.600 3.600 0 0 0 7.200 11M17 6h3.400v1.400A3.600 3.600 0 0 1 16.800 11M12 15v3.500M8 21h8"/>',
  campana: '<path class="f" d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  io: '<circle class="f" cx="12" cy="8" r="4.200"/><path class="f" d="M4 20.500a8 8 0 0 1 16 0z"/><circle cx="12" cy="8" r="4.200"/><path d="M4 20.500a8 8 0 0 1 16 0z"/>',
});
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
// fino a TUTTO righe il WOD si vede intero; più lungo: le prime RIGHE e "+ altre N righe" (mai per una riga sola)
const LUNGA = 42, CORTA = 21, RIGHE = 6, TUTTO = 8;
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
  const alte = (r) => Math.ceil(r.length / LUNGA) || 1, colonne = corpo.length > 4 && corpo.every((r) => r.length <= CORTA) ? 2 : 1;
  let mostra = [], usate = 0;
  if (colonne === 2) mostra = corpo.length <= 10 ? corpo : corpo.slice(0, 8);
  else if (corpo.reduce((n, r) => n + alte(r), 0) <= TUTTO) mostra = corpo;
  else for (const r of corpo) { const k = alte(r); if (mostra.length && usate + k > RIGHE) break; mostra.push(r); usate += k; }
  if (corpo.length - mostra.length === 1) mostra = corpo;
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
    if (media != null && v <= media) { col = c; accese += `<path d="${d}" fill="${c}"/>`; }
  }
  const xt = x0 + Math.min(1, obiettivo / tot) * N * passo, fine = xt > 235;
  return `<div class="nhGiri" aria-hidden="true"><svg width="100%" viewBox="0 0 326 80"><text class="nhNum" data-v="${media == null ? "" : media}" x="8" y="66" transform="skewX(-9) translate(9 0)" fill="${col}" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="84" letter-spacing="-3">${numRitmo(media)}</text>${spente}<path d="M${xt.toFixed(1)} 70v9" stroke="#f4f4f2" stroke-width="2"/><text x="${(fine ? xt - 6 : xt + 6).toFixed(1)}" y="79" text-anchor="${fine ? "end" : "start"}" fill="#d0d0cc" font-family="Barlow, sans-serif" font-weight="600" font-size="12">obiettivo ${numRitmo(obiettivo)}</text></svg>${accese ? `<div class="nhScopri"><div><svg width="100%" viewBox="0 0 326 80">${accese}</svg></div></div>` : ""}</div>`;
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
// ── compleanno: pacco regalo in Home (solo quel giorno), con gli auguri di GrossBox ──
const svgPacco = (aperto) => `<svg viewBox="0 0 172 166" aria-hidden="true">
  <ellipse cx="86" cy="156" rx="66" ry="8" fill="rgba(0,0,0,.45)"/>
  ${aperto ? '<path class="augLuce" d="M30 72 L-26 -60 H198 L142 72 Z" fill="url(#augG)"/><defs><linearGradient id="augG" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ffd27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffb02e" stop-opacity="0"/></linearGradient></defs>' : ""}
  <path d="M26 74H146V146a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8Z" fill="#fd7205"/><path d="M110 74H146V146a8 8 0 0 1-8 8H110Z" fill="#d95c00"/>
  ${aperto ? '<path d="M26 74H146V86H26Z" fill="#7a3300"/>' : ""}<path d="M74 ${aperto ? 86 : 74}H98V154H74Z" fill="#f4f4f2"/><path d="M90 ${aperto ? 86 : 74}H98V154H90Z" fill="#d5d5d0"/>
  <g class="augCop"><path d="M18 52a6 6 0 0 1 6-6H148a6 6 0 0 1 6 6V74a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4Z" fill="#ff8a2a"/><path d="M112 46H148a6 6 0 0 1 6 6V74a4 4 0 0 1-4 4H112Z" fill="#e96a07"/><path d="M72 46H100V78H72Z" fill="#fff"/><path d="M91 46H100V78H91Z" fill="#dcdcd7"/>
    <path d="M86 46C66 46 38 38 40 20 42 4 70 8 86 46Z" fill="#f4f4f2"/><path d="M86 46C106 46 134 38 132 20 130 4 102 8 86 46Z" fill="#f4f4f2"/><path d="M82 42C68 40 50 34 51 23 53 15 70 20 82 42Z" fill="#c9c9c4"/><path d="M90 42C104 40 122 34 121 23 119 15 102 20 90 42Z" fill="#c9c9c4"/><circle cx="86" cy="43" r="9" fill="#fff"/></g></svg>`;
const corAuguri = () => { let s = ""; const col = ["#fd7205", "#ffc23d", "#f4f4f2", "#ff5d52", "#5fc77e"]; for (let i = 0; i < 46; i++) { const a = -Math.PI * (0.06 + 0.88 * ((i * 0.618) % 1)), r = 90 + ((i * 53) % 120); s += `<i style="--x:${Math.round(Math.cos(a) * r)}px;--y:${Math.round(Math.sin(a) * r * 0.85)}px;--g:${(i * 97) % 540}deg;width:${6 + (i % 3) * 2}px;height:${9 + (i % 4) * 2}px;background:${col[i % 5]};animation-delay:${(0.2 + (i % 6) * 0.03).toFixed(2)}s"></i>`; } return `<span class="augCor" aria-hidden="true">${s}</span>`; };
const htmlAuguri = (nome, aperto, ferma, dopo) => (aperto
  ? `<section class="aug aperto${ferma ? " ferma" : ""}" aria-label="Auguri di buon compleanno">${ferma ? "" : corAuguri()}<div class="augScena"><div class="augPacco">${svgPacco(true)}</div><img class="augLogo" src="${LOGO}" alt="GrossBox"></div>
      <b class="augT">Tanti auguri ${h(nome)}!</b><span class="augS">Oggi l'unico carico da alzare è una fetta di torta. Buon compleanno da tutta la famiglia GrossBox.</span></section>`
  : `<button type="button" class="aug" data-act="apriAuguri"><span class="augPacco">${svgPacco(false)}</span><b class="augT">${dopo ? `${h(nome)}, c'è un pacco per te!` : `Oggi è la tua festa, ${h(nome)}!`}</b><span class="augS">${dopo ? "È il regalo di GrossBox per il tuo compleanno." : "GrossBox ti ha lasciato un pacco."}</span><span class="augTocca">Aprilo</span></button>`);
// il giorno arriva dal server: così una copia salvata ieri sul telefono non mostra gli auguri in ritardo
const nomeAuguri = () => String((S.utente && S.utente.nome) || "").trim().split(/\s+/)[0];
const auguriAperti = () => { try { return localStorage.getItem("gbAuguri") === `${S.utente._id}|${oggi()}`; } catch (e) { return S.cache.auguriAperti === oggi(); } };
// estrazione del regalo di compleanno: il premio lo sceglie il server (regaloApri), qui c'è solo la scena. Finché non è attivo per tutti lo vede solo l'admin, in prova.
const REGALI = {
  amico: ["#fd7205", "Ingresso per un amico", "Hai vinto un ingresso per un amico", "Mandagli il codice: il suo drop-in è gratis.", '<circle cx="26" cy="24" r="11" fill="#141414"/><path d="M6 62c0-15 9-22 20-22s20 7 20 22Z" fill="#141414"/><circle cx="52" cy="28" r="9" fill="#fd7205"/><path d="M36 62c1-13 7-19 16-19s16 6 16 19Z" fill="#fd7205"/>'],
  credito: ["#2f9e5b", "2 € al distributore", "Hai vinto 2 € al distributore", "Li trovi già nel tuo credito.", '<rect x="14" y="6" width="46" height="62" rx="6" fill="#141414"/><rect x="20" y="12" width="25" height="40" rx="3" fill="#2f9e5b"/><rect x="24" y="17" width="7" height="13" rx="2" fill="#f4f4f2"/><rect x="34" y="17" width="7" height="13" rx="2" fill="#f4f4f2"/><rect x="24" y="35" width="7" height="13" rx="2" fill="#f4f4f2"/><rect x="34" y="35" width="7" height="13" rx="2" fill="#f4f4f2"/><circle cx="53" cy="20" r="3.5" fill="#ffc23d"/><rect x="20" y="57" width="25" height="6" rx="2" fill="#555"/>'],
  sconto: ["#d62839", "Sconto 5% sul rinnovo", "Hai vinto il 5% di sconto", "Si applica da solo al prossimo rinnovo.", '<path d="M8 20h58a4 4 0 0 1 4 4v8a6 6 0 0 0 0 12v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-8a6 6 0 0 0 0-12v-8a4 4 0 0 1 4-4Z" fill="#d62839"/><text x="37" y="48" font-family="Barlow Condensed" font-weight="800" font-size="29" fill="#fff" text-anchor="middle">-5%</text>'],
  paracalli: ["#7a4fd0", "Paracalli Velites", "Hai vinto un paio di paracalli Velites", "Passa al box: scegliamo insieme la taglia.", '<g fill="#141414"><path d="M9 26c0-9 5-17 13-17s13 8 13 17v22H9Z"/><path d="M39 26c0-9 5-17 13-17s13 8 13 17v22H39Z"/></g><g fill="#f4f4f2"><circle cx="16" cy="21" r="3"/><circle cx="22" cy="17" r="3"/><circle cx="28" cy="21" r="3"/><circle cx="46" cy="21" r="3"/><circle cx="52" cy="17" r="3"/><circle cx="58" cy="21" r="3"/></g><g fill="#7a4fd0"><rect x="6" y="50" width="32" height="14" rx="4"/><rect x="36" y="50" width="32" height="14" rx="4"/></g><path d="M37 49v16" stroke="#f4f4f2" stroke-width="3"/>'],
  occhiali: ["#1f8fb5", "Occhiali Velites", "Hai vinto un paio di occhiali Velites", "Passa al box a ritirarli.", '<path d="M3 24h68l-2 9c-2 13-8 19-17 19-8 0-12-5-15-12-3 7-7 12-15 12-9 0-15-6-17-19Z" fill="#141414"/><path d="M9 29h23c-1 10-4 17-11 17-6 0-10-5-12-17ZM42 29h23c-2 12-6 17-12 17-7 0-10-7-11-17Z" fill="#1f8fb5"/><path d="m14 32 9 0-7 9ZM47 32h9l-7 9Z" fill="#fff" opacity=".55"/>'],
  ingresso: ["#e0a100", "Un ingresso omaggio", "Hai vinto un ingresso omaggio", "È già sul tuo profilo: una classe in più, offerta da noi.", '<rect x="4" y="33" width="66" height="8" rx="3" fill="#141414"/><rect x="14" y="17" width="10" height="40" rx="4" fill="#e0a100"/><rect x="50" y="17" width="10" height="40" rx="4" fill="#e0a100"/><rect x="8" y="24" width="6" height="26" rx="3" fill="#141414"/><rect x="60" y="24" width="6" height="26" rx="3" fill="#141414"/>'],
};
// chi non ha un abbonamento da più di un mese non partecipa all'estrazione: nel pacco trova sempre un drop-in gratuito
const REGALO_EX = { dropin: ["#fd7205", "Un drop-in gratuito", "Il tuo regalo è un drop-in gratuito", "Ci manchi! Torna ad allenarti con noi.", REGALI.amico[4].replace(/<circle cx="52".*$/, "").replace('cx="26"', 'cx="37"').replace("M6 62c0-15 9-22 20-22s20 7 20 22Z", "M13 62c0-15 10-22 24-22s24 7 24 22Z")] };
const regaloDi = (k) => REGALI[k] || REGALO_EX[k];
const cartaRegalo = (k, vince) => `<div class="regCarta${vince ? " vince" : ""}" style="--k:${regaloDi(k)[0]}"><svg viewBox="0 0 74 74">${regaloDi(k)[4]}</svg><b>${regaloDi(k)[1]}</b></div>`;
const dataRegalo = (al) => new Date(`${al}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "long", ...(al.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: "numeric" }) });
// che cosa si fa col premio: il pulsante cambia da premio a premio
const htmlUsaRegalo = (k, cod) => (k === "amico" && cod ? `<b class="regCod">${h(cod)}</b><button type="button" class="augTocca" data-act="regaloInvia" data-cod="${h(cod)}">Manda il codice</button>`
  : k === "ingresso" || k === "dropin" ? '<button type="button" class="augTocca" data-act="vai" data-to="palinsesto">Prenota una classe</button>' : "");
function htmlRegalo(nome, r, ferma) {
  const k = r.k, al = r.al, giro = Object.keys(REGALI), v = giro.indexOf(k), uno = v < 0, g = regaloDi(k);
  // 20 carte, la diciottesima è quella estratta; le altre girano in ordine, così due vicine non sono mai uguali
  const nastro = uno ? cartaRegalo(k, true) : Array.from({ length: 20 }, (_, i) => cartaRegalo(giro[(v + i - 17 + 20 * giro.length) % giro.length], i === 17)).join("");
  return `<section class="aug premio aperto${uno ? " uno" : ""}${ferma ? " ferma" : ""}" aria-label="${h(g[2])}">${ferma ? "" : corAuguri()}<b class="augT">Tanti auguri ${h(nome)}!</b>
    <div class="regEst" aria-hidden="true"><i class="regFreccia"></i><div class="regEntra"><div class="regNastro">${nastro}</div></div></div><div class="regScatola" aria-hidden="true">${svgPacco(true)}</div>
    <div class="regDopo"><b class="augT">${h(g[2])}</b><span class="augS">${h(g[3])}${al ? ` Hai tempo fino al ${h(dataRegalo(al))}.` : ""}</span>${r.prova
    ? `<button type="button" class="augTocca" data-act="regaloAncora" data-caso="socio">${uno ? "Prova l'estrazione" : "Riprova l'estrazione"}</button><button type="button" class="regAltro" data-act="regaloAncora" data-caso="ex">${uno ? "Rivedi il pacco di chi è senza abbonamento" : "Vedi il pacco di chi è senza abbonamento"}</button><span class="regProva">Prova visibile solo a te: nessun premio viene assegnato.</span>`
    : htmlUsaRegalo(k, r.cod)}<span class="regPrima" aria-hidden="true">Che cosa ci sarà dentro?</span></div></section>`;
}
const regaloInProva = () => !!(S.avvisi && S.avvisi.regalo === "prova");
const regaloDaAprire = () => !!(S.avvisi && (S.avvisi.regalo === "prova" || S.avvisi.regalo === "attivo"));
// dopo il giorno dell'apertura il premio ancora da usare resta in una scheda piccola (Home per una settimana, pagina Abbonamento finché vale)
export function htmlMieiRegali(soloRecenti) {
  return ((S.avvisi && S.avvisi.regali) || []).filter((r) => r.al && regaloDi(r.k) && (!r.usato || ["ingresso", "dropin"].includes(r.k)) && (!soloRecenti || r.il >= addGiorni(oggi(), -7))).map((r) => `<div class="card regMio" style="--k:${regaloDi(r.k)[0]}"><svg viewBox="0 0 74 74" aria-hidden="true">${regaloDi(r.k)[4]}</svg><div><b>${h(regaloDi(r.k)[1])}</b><span class="small muted">${h(regaloDi(r.k)[3])} Vale fino al ${h(dataRegalo(r.al))}.</span>${r.k === "amico" && r.cod ? `<span class="regCod">${h(r.cod)}</span><button type="button" class="btn sm" data-act="regaloInvia" data-cod="${h(r.cod)}">Manda il codice</button>` : ""}</div></div>`).join("");
}
const htmlCompleanno = () => {
  const r = S.cache.regaloMio;   // appena aperto: resta com'è finché non si chiude l'app
  if (r && r.uid === (S.utente && S.utente._id) && r.giorno === oggi()) return htmlRegalo(nomeAuguri(), r, Date.now() - r.il > 5500);
  if (regaloDaAprire()) return htmlAuguri(nomeAuguri(), false, true, !regaloInProva() && S.avvisi.compleanno !== oggi());
  const mio = ((S.avvisi && S.avvisi.regali) || []).find((x) => x.il === oggi() && regaloDi(x.k));
  if (mio) return htmlRegalo(nomeAuguri(), mio, true);
  return htmlMieiRegali(true) || (S.avvisi && S.avvisi.compleanno === oggi() ? htmlAuguri(nomeAuguri(), auguriAperti(), true) : "");
};
azioni.apriAuguri = async (el) => {
  if (regaloDaAprire()) {
    if (el.dataset.apro) return;
    el.dataset.apro = "1"; vibra();
    try {
      const r = await api("regaloApri", { caso: S.cache.regaloCaso || "socio" });
      if (!regaloDi(r.premio)) throw new Error("Aggiorna l'app per aprire il pacco.");
      const mio = S.cache.regaloMio = { k: r.premio, al: r.al || "", cod: r.cod || "", prova: !!r.prova, uid: S.utente._id, giorno: oggi(), il: Date.now() };
      if (!r.prova) { S.avvisi.regalo = ""; S.cache.mioCredito = undefined; aggiornaMe().catch(() => {}); }
      const qui = el.isConnected ? el : document.querySelector(".nh .aug");
      if (qui) qui.outerHTML = htmlRegalo(nomeAuguri(), mio, false);
    } catch (e) { delete el.dataset.apro; toast(e.message, true); }
    return;
  }
  S.cache.auguriAperti = oggi();
  try { localStorage.setItem("gbAuguri", `${S.utente._id}|${oggi()}`); } catch (e) { /* si riapre la prossima volta */ }
  vibra(); el.outerHTML = htmlAuguri(nomeAuguri(), true, false);
};
azioni.regaloAncora = (el) => { S.cache.regaloMio = null; S.cache.regaloCaso = el.dataset.caso; const c = el.closest(".aug"); if (c) c.outerHTML = htmlAuguri(nomeAuguri(), false, true); };
azioni.regaloInvia = async (el) => {
  const cod = el.dataset.cod, testo = `Ti regalo un ingresso da GrossBox! Come si usa:\n1. Registrati su https://grossbox.app\n2. Quando lo staff ti approva, apri Altro → Abbonamento → Acquista abbonamento\n3. Scegli Drop-in e scrivi il codice ${cod}\nL'ingresso è gratis: poi fissiamo il giorno e ci alleniamo insieme 💪`;
  if (typeof navigator.share === "function") { try { await navigator.share({ text: testo }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  window.open(`https://wa.me/?text=${encodeURIComponent(testo)}`, "_blank");
};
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
const vicina = (c) => { const m = minutiA(c); return m <= 30 && !finita(c); };
// da 30 minuti prima dell'inizio a 30 minuti dopo la fine di una classe (o personal) prenotata; la lista d'attesa non conta
const VALE = ["PRENOTATO", "PRESENTE"];
const inOrario = (c) => { const m = minutiA(c); return m <= 30 && m + (Number(c.durata) || 60) + 30 >= 0; };
const portaOra = () => ((S.cache.pal || {}).giorni || []).some((g) => g.classi.some((c) => c.mia && VALE.includes(c.mia.stato) && inOrario(c))) || (S.cache.mie || []).some((p) => VALE.includes(p.stato) && inOrario(p));
// l'arco sta tutto nella parte del cerchio che si vede (il resto esce dalla scheda): anche un solo iscritto si nota
function svgAnello(n, posti) {
  const GIRO = 477.5, ARCO = GIRO * 236 / 360, quota = posti ? Math.min(1, n / posti) : 0;
  return posti ? `<svg class="nhAnello" role="img" aria-label="${n} iscritti su ${posti} posti" width="188" height="188" viewBox="0 0 188 188"><circle cx="94" cy="94" r="94" fill="#111" fill-opacity=".82"/><circle cx="94" cy="94" r="92.5" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/><g fill="none" stroke-width="13" stroke-linecap="round" transform="rotate(62 94 94)"><circle cx="94" cy="94" r="76" stroke="#4a4a4a" stroke-dasharray="${ARCO.toFixed(1)} ${GIRO}"/>${quota ? `<circle class="giro" cx="94" cy="94" r="76" stroke="#fff" stroke-dasharray="${(Math.max(quota, .035) * ARCO).toFixed(1)} ${GIRO}" style="--l:${(Math.max(quota, .035) * ARCO).toFixed(1)}"/>` : ""}</g><circle cx="94" cy="94" r="50" fill="none" stroke="#2e2e2e" stroke-width="2"/><text x="88" y="98" text-anchor="middle" fill="#f4f4f2" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="32">${n}/${posti}</text><text x="88" y="116" text-anchor="middle" fill="#c9c9c5" font-family="Barlow, sans-serif" font-weight="600" font-size="13">${n === 1 ? "iscritto" : "iscritti"}</text></svg>` : "";
}
function htmlPrenotata(c, poi) {
  const attesa = c.stato === "ATTESA", posti = Number(c.posti) || 0, n = Number(c.prenotati) || 0;
  const gente = (c.iscritti || []).filter((p) => !p.a && !p.io && p.n), dentro = gente.slice(0, 3), altri = n - dentro.length;
  const anello = svgAnello(n, posti);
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
    if (av.abbonamentoScaduto && !av.prossimoAbbonamento && !inRampa()) v.push(["giallo", "Rinnova", av.ultimoAbbonamento ? "L'abbonamento è scaduto" : "Non hai un abbonamento", "apriRinnovo"]);
    else if (av.abbonamentoInScadenza) v.push(["giallo", "Rinnova", giorni === null ? "L'abbonamento sta per scadere" : giorni <= 0 ? "L'abbonamento scade oggi" : giorni === 1 ? "L'abbonamento scade domani" : `L'abbonamento scade tra ${giorni} giorni`, "apriRinnovo"]);
  }
  if (av.certificatoScaduto && !av.certificatoInVerifica) v.push(["rosso", "Carica", av.certificatoRifiutato ? "Il certificato non è stato accettato" : u.certScadenza ? "Il certificato medico è scaduto" : "Manca il certificato medico", "tab"]);
  else if (av.certificatoInScadenza && !av.certificatoInVerifica) v.push(["giallo", "Certificato", "Il certificato medico sta per scadere", "tab"]);
  return v.length ? `<section class="nhSis" aria-label="Da sistemare">${v.map(([c, t, s, act]) => `<button type="button" class="${c}" data-act="${act}" data-to="profilo"><b>${t}</b><span>${s}</span></button>`).join("")}</section>` : "";
}
// badge dell'anno: la medaglia, quante classi, e il percorso dei livelli (una tacca inclinata ogni gradino, come nei contagiri)
const LUCE = { bronze: "#e08a4a", silver: "#cfd8e0", gold: "#ffcc33", beast: "#ff7a00", legend: "#ff6a00" };
function svgPercorso(liv, fatti, q) {
  const N = liv.length, P = 6, W = 320, g = W / N, p = (g - 8) / P;
  let x = "";
  liv.forEach((l, i) => {
    for (let k = 0; k < P; k++) {
      const quota = i < fatti ? 1 : i === fatti ? q : 0, si = (k + (i === fatti ? .999 : .5)) / P <= quota || (i === fatti && k === 0 && q > 0), a = 13 + ((i * P + k) / (N * P - 1)) * 13, x0 = i * g + k * p;
      x += `<path d="M${x0.toFixed(1)} 28L${(x0 + a * .28).toFixed(1)} ${(28 - a).toFixed(1)}h${(p - 2.6).toFixed(1)}L${(x0 + p - 2.6).toFixed(1)} 28z" fill="${si ? LUCE[l.k] || "#fd7205" : "#37373b"}"/>`;
    }
    x += `<text x="${(i * g + (g - 8) / 2).toFixed(1)}" y="45" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="600" font-size="12.5" fill="${i < fatti ? "#f4f4f2" : i === fatti ? LUCE[l.k] || "#fd7205" : "#a8a8a4"}">${h(String(l.soglia))}</text>`;
  });
  return `<svg class="nhPerc" aria-hidden="true" width="100%" viewBox="0 0 ${W} 48">${x}</svg>`;
}
function htmlMedagliere(b) {
  const liv = b.livelli, fatti = Math.max(0, Math.min(liv.length, b.livelloAnno || 0)), pr = b.prossimo || null, n = Number(b.n) || 0;
  const prec = fatti ? liv[fatti - 1].soglia : 0, q = pr ? Math.max(0, Math.min(1, (n - prec) / Math.max(1, pr.soglia - prec))) : 1;
  const mio = b.badge && LUCE[b.badge.k] ? b.badge : null, k = mio ? mio.k : liv[0].k, manca = pr ? Number(pr.mancano) || Math.max(0, pr.soglia - n) : 0, quasi = pr && manca <= 3;
  const cl = (x) => (x === 1 ? "classe" : "classi");
  const verso = !pr ? "Livello massimo raggiunto: sei <b>Legend</b>" : quasi ? `Ci sei quasi: ancora <b>${manca} ${cl(manca)}</b> e sei <b>${h(pr.nome)}</b>` : b.daAnnoPrec || !mio ? `Ancora <b>${manca} ${cl(manca)}</b> per il <b>${h(pr.nome)} ${h(String(b.anno))}</b>` : `Ancora <b>${manca} ${cl(manca)}</b> per diventare <b>${h(pr.nome)}</b>`;
  return `<button type="button" class="nhC nhMeda${quasi ? " quasi" : ""}" style="--luce:${LUCE[k]};--poi:${LUCE[pr ? pr.k : k] || "#fd7205"}" data-act="tab" data-to="profilo" aria-label="Badge ${h(String(b.anno))}: ${mio ? h(mio.nome) : "nessuno ancora"}, ${n} ${cl(n)}. ${verso.replace(/<[^>]+>/g, "")}. Apri il profilo">
    <span class="nhMedaI">${htmlMedaglia(k, { size: 104, spento: !mio })}</span>
    <span class="nhMedaT"><small>Badge ${h(String(b.anno))}</small><b class="nome">${mio ? h(mio.nome) : "Si parte"}</b><span class="n"><b>${n}</b> ${cl(n)}${b.daAnnoPrec && mio ? ` · badge del ${h(String(b.anno - 1))}` : ""}</span></span>
    <span class="nhMedaP"><span>${verso}</span>${svgPercorso(liv, fatti, q)}</span></button>`;
}
// ── abbonamento attivo: quanto ne resta, dal primo all'ultimo giorno (o ingresso per ingresso) ──
const giornoMese = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC", ...(iso.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: "numeric" }) });
const giorniTra = (da, a) => Math.round((ms(a, "12:00") - ms(da, "12:00")) / 864e5);
function coloreTacca(q) {
  const C = [[244, 244, 242], [255, 194, 61], [253, 114, 5]], k = q < .5 ? 0 : 1, f = q * 2 - k;
  return `rgb(${C[k].map((v, i) => Math.round(v + (C[k + 1][i] - v) * f)).join(",")})`;
}
function htmlAbbo(casa) {
  const av = S.avvisi || {}, a = av.abbonamento;
  if (!a || !a.fine) return "";
  const so = av.abbonamentoSospeso, ra = av.rata, rata = so && so.rata ? so : ra && ra.bloccato ? { rata: `${ra.n}/${ra.tot}`, dal: ra.bloccoDal } : null, pausa = so && !so.rata ? so : null, pr = av.prossimoAbbonamento;
  const ing = a.ingressiTot > 0 ? Math.max(0, a.ingressiTot - (a.ingressiUsati || 0)) : null, g = Math.max(0, giorniTra(oggi(), a.fine));
  const scade = av.abbonamentoInScadenza && !pr, cl = rata ? "male" : pausa ? "pausa" : scade ? (g <= 2 || ing === 0 ? "male" : "presto") : "";
  const volte = Number(a.settimana) || (/2\s*x\s*week/i.test(a.pianoNome || "") ? 2 : 0);   // i 2xWeek di prima dell'app possono non avere il limite scritto
  const stato = rata ? "Bloccato" : pausa ? "Sospeso" : pr ? "Rinnovato" : scade ? "In scadenza" : "Attivo";
  // tacche: a sinistra quello già usato, a destra (accese) quello che resta
  const tot = ing === null ? Math.max(1, a.inizio ? giorniTra(a.inizio, a.fine) + 1 : g + 1) : a.ingressiTot, resta = Math.min(tot, ing === null ? g + 1 : ing);
  const N = Math.min(tot, 26), accese = resta <= 0 ? 0 : Math.min(N, Math.max(1, Math.round((resta / tot) * N))), usate = N - accese;
  const tacche = Array.from({ length: N }, (_, i) => `<i${i < usate ? "" : ` class="si" style="--i:${i - usate};--c:${coloreTacca(N > 1 ? i / (N - 1) : 1)}"`}></i>`).join("");
  const aperta = pausa && pausa.aperta, mai = aperta && ing === null;
  const numero = mai ? '<b class="nhAbN testo">In pausa</b>' : ing === null && g === 0 ? '<b class="nhAbN testo">Oggi</b>' : `<b class="nhAbN">${ing === null ? g : ing}</b>`;
  const cosa = mai ? "" : ing === null ? (g === 0 ? "è l'ultimo giorno" : g === 1 ? "giorno rimasto" : "giorni rimasti") : `${ing === 1 ? "ingresso rimasto" : "ingressi rimasti"} su ${a.ingressiTot}`;
  const nota = rata ? `Rata ${rata.rata} non pagata: ${rata.dal ? `dal ${giornoMese(rata.dal)} ` : ""}non puoi prenotare` : pausa ? (aperta ? `Sospeso dal ${giornoMese(pausa.dal)}, fino a nuova comunicazione` : `Sospeso fino al ${giornoMese(pausa.al)}`)
    : pr ? `Rinnovo già pagato: parte il ${giornoMese(pr.inizio)}` : "";
  const sotto = ing === null ? [a.inizio ? `dal ${giornoMese(a.inizio)}` : "", mai ? "la scadenza si allunga" : `${g === 0 ? "scade oggi" : `scade il ${giornoMese(a.fine)}`}`]
    : [`${a.ingressiUsati || 0} ${a.ingressiUsati === 1 ? "usato" : "usati"}`, aperta ? "la scadenza si allunga" : g === 0 ? "scade oggi" : `scade il ${giornoMese(a.fine)}`];
  const dentro = `<span class="nhAbT"><b>${h(a.pianoNome)}</b><em><i></i>${stato}</em></span>
    <span class="nhAbM">${numero}<span>${cosa}</span></span>
    ${ing !== null && a.ingressiTot <= 20 ? htmlBiglietti(a.ingressiTot, ing) : `<span class="nhAbG" aria-hidden="true">${tacche}</span>`}
    <span class="nhAbF"><span>${sotto[0]}</span><span>${sotto[1]}</span></span>${nota ? `<span class="nhAbR">${h(nota)}</span>` : ""}${volte > 0 && volte <= 4 && !rata && !pausa ? htmlBilanciere(volte) : ""}`;
  return casa ? `<button type="button" class="nhC nhAbbo ${cl}" data-act="vai" data-to="abbonamento">${dentro}</button>` : `<section class="nhC nhAbbo ${cl}" aria-label="Il tuo abbonamento">${dentro}</section>`;
}
// ingressi: un biglietto per ingresso, quelli usati sono forati
const htmlBiglietti = (tot, resta) => `<span class="nhBig${tot > 5 ? "" : " pochi"}" style="--n:${tot > 5 ? 5 : tot}" aria-hidden="true">${Array.from({ length: tot }, (_, i) => { const u = i < tot - resta; return `<i class="${u ? "" : "si"}" style="--i:${u ? 0 : i - (tot - resta)};--c:${coloreTacca(tot > 1 ? i / (tot - 1) : 1)}">${u ? "" : `<b>${i + 1}</b>`}</i>`; }).join("")}</span>`;
// 2 volte a settimana: ogni allenamento è una coppia di dischi sul bilanciere. Contano le stesse prenotazioni del limite
// (da lunedì a domenica, anche in lista d'attesa, senza i personal); ogni lunedì il bilanciere torna scarico
const DISCHI = ["#fd7205", "#ffc23d", "#f4f4f2", "#ff5d52"];
function settimanaMia() {
  const l = lunedi(oggi()), d = addGiorni(l, 6);
  const mie = (S.cache.mie || []).filter((p) => !p.personal && p.data >= l && p.data <= d && ["PRENOTATO", "PRESENTE", "ATTESA"].includes(p.stato)).sort((a, b) => (`${a.data} ${a.ora}` < `${b.data} ${b.ora}` ? -1 : 1));
  const fatti = mie.filter((p) => p.stato !== "ATTESA" && (p.passata || finita(p)));
  return { l, d, fatti: fatti.length, prossimi: mie.filter((p) => !fatti.includes(p) && !p.passata) };
}
function htmlBilanciere(n) {
  if (!Array.isArray(S.cache.mie)) return "";
  const s = settimanaMia(), f = Math.min(n, s.fatti), p = Math.min(n - f, s.prossimi.length), manca = n - f - p;
  let d = "";
  for (let i = 0; i < n; i++) {
    const st = i < f ? "si" : i < f + p ? "pre" : "", alt = 78 - i * 8, y = 44 - alt / 2, c = DISCHI[i];
    for (const lato of [-1, 1]) {
      const x = lato < 0 ? 92 - i * 19 - 15 : 234 + i * 19;
      d += `<g class="nhDi ${st}" style="--i:${i};--da:${lato * 70}px"><rect x="${x}" y="${y}" width="15" height="${alt}" rx="4"${st ? ` style="fill:${c}"` : ""}/>${st === "si" ? `<rect x="${x + 3}" y="${y + 6}" width="2.5" height="${alt - 12}" rx="1.2" fill="#111" opacity=".28"/>` : ""}</g>`;
    }
  }
  const pr = s.prossimi[0], quandoE = pr ? `${maiusc(giornoLungo(pr.data))} alle ${h(pr.ora)}` : "";
  const testo = f >= n ? "Bilanciere carico: settimana completata!" : p && !manca ? `Tutto prenotato: ${quandoE.charAt(0).toLowerCase()}${quandoE.slice(1)}` : p ? `${quandoE}. Te ne resta ${manca === 1 ? "1" : manca} da prenotare` : f ? `Te ne ${manca === 1 ? "resta 1" : `restano ${manca}`} da prenotare` : `Carica il bilanciere: ${n} ${n === 1 ? "allenamento" : "allenamenti"} fino a domenica`;
  return `<span class="nhBil${f >= n ? " pieno" : ""}"><span class="nhBilT"><b>Questa settimana</b><span><b>${f}</b> su ${n}</span></span>
    <svg viewBox="0 0 326 88" width="100%" aria-hidden="true"><g class="nhBar"><rect x="${70 - n * 19}" y="40" width="${186 + n * 38}" height="8" rx="4" fill="#77777c"/><rect x="112" y="41" width="102" height="6" fill="#9a9aa0"/><path d="M120 41v6M126 41v6M132 41v6M138 41v6M188 41v6M194 41v6M200 41v6M206 41v6" stroke="#55555a" stroke-width="1.5"/><rect x="93" y="33" width="6" height="22" rx="2" fill="#c9c9cc"/><rect x="227" y="33" width="6" height="22" rx="2" fill="#c9c9cc"/>${d}</g></svg>
    <span class="nhBilF">${testo}</span></span>`;
}
// ── On-Ramp e personal: pacchetti con i dettagli dal server (personal.dettagli) ──
const COCCARDA = (size) => { let o = ""; for (let i = 0; i < 20; i++) o += `<path d="M60 60 52 8Q60 0 68 8Z" transform="rotate(${i * 18} 60 60)" fill="${i % 2 ? "#ffc23d" : "#fd7205"}"/>`; return `<span class="nhCoc" style="width:${size}px" aria-hidden="true"><svg viewBox="0 0 120 164"><g class="nhNas"><path d="M38 92 22 160 40 148 52 162 62 100Z" fill="#d85c00"/><path d="M82 92 98 160 80 148 68 162 58 100Z" fill="#fd7205"/></g><g class="nhRag">${o}</g><circle cx="60" cy="60" r="41" fill="#111113"/><circle cx="60" cy="60" r="41" fill="none" stroke="#ffe3a1" stroke-width="2.5"/></svg><img src="${LOGO}" alt=""></span>`; };
function htmlRampa(x) {
  const n = x.tot || 3, f = Math.min(n, x.fatte || 0), nome = `${S.utente.nome || ""} ${S.utente.cognome || ""}`.trim();
  if (f >= n) return `<section class="nhC nhDip" aria-label="Diploma On-Ramp"><span class="nhDipB" aria-hidden="true">${Array.from({ length: 22 }, (_, i) => `<i style="--i:${i};--x:${(i * 37) % 100}%;--c:${DISCHI[i % 4]};--r:${(i * 53) % 360}deg"></i>`).join("")}</span>
    ${COCCARDA(104)}<span class="nhDipT"><small>Diploma</small><b>On-Ramp</b><em>${h(nome)}</em><span>${n} lezioni su ${n}: corso superato!</span></span>
    ${(S.avvisi || {}).abbonamento || (S.avvisi || {}).prossimoAbbonamento ? "" : '<span class="nhDipG">Adesso si parte con le classi.</span><button type="button" class="nhPri" data-act="apriRinnovo">Scegli il tuo abbonamento</button>'}</section>`;
  const C = ["#f4f4f2", "#ffc23d", "#fd7205"], w = 326 / n;
  let g = "";
  for (let i = 0; i < n; i++) {
    const al = 34 + i * (62 / Math.max(1, n - 1)), y = 108 - al, si = i < f, c = C[Math.min(2, Math.round((i / Math.max(1, n - 1)) * 2))], qui = i === f;
    g += `<g class="nhGr ${si ? "si" : qui ? "qui" : ""}" style="--i:${i}"><path d="M${i * w + 9} ${y}h${w - 10}l-9 ${al}h-${w - 10}z" fill="${si ? c : "#2c2c30"}"${qui ? ' stroke="#fd7205" stroke-width="2"' : ""}/><text x="${i * w + w / 2}" y="${y + 26}" text-anchor="middle" fill="${si ? "#111" : qui ? "#f4f4f2" : "#8d8d90"}" font-family="Barlow Condensed, sans-serif" font-weight="700" font-size="26">${i + 1}</text>${si ? `<path class="nhSpu" pathLength="1" d="M${i * w + w / 2 - 9} ${y - 14}l6 6 12-13" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` : ""}</g>`;
  }
  const pr = x.prossima, manca = n - f;
  return `<section class="nhC nhRamp" aria-label="On-Ramp: ${f} lezioni su ${n}"><span class="nhAbT"><b>On-Ramp</b><span class="nhRampN"><b>${f}</b> su ${n}</span></span>
    <svg viewBox="0 0 326 118" width="100%" aria-hidden="true">${g}</svg>
    <span class="nhAbF"><span>${pr ? `Lezione ${f + 1}: ${h(giornoLungo(pr.data))} alle ${h(pr.ora)}` : x.dispoAttiva ? `Lezione ${f + 1}: da fissare` : `Lezione ${f + 1}: scegli il giorno con lo staff`}</span></span>
    <span class="nhAbR">${manca === 1 ? "Ultima lezione, poi arriva il diploma" : `Ancora ${manca} lezioni e arriva il diploma`}${x.fine ? ` · entro il ${giornoMese(x.fine)}` : ""}</span>${htmlDispoScheda(x)}</section>`;
}
function htmlPersonal(x) {
  const tot = x.tot || 0, resta = Math.max(0, tot - (x.usati || 0)), pr = x.prossima;
  const ghiria = (si, i) => `<svg class="${si ? "si" : ""}" style="--i:${i}" viewBox="0 0 40 46"><path d="M12 17C8 6 12 3 20 3s12 3 8 14" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M20 13c10 0 17 7 17 16 0 6-3 11-6 14H9c-3-3-6-8-6-14 0-9 7-16 17-16z" fill="currentColor"/></svg>`;
  return `<section class="nhC nhAbbo nhPers${resta ? "" : " finito"}" aria-label="Personal training"><span class="nhAbT"><b>${h(x.nome || "Personal training")}</b><em><i></i>${resta ? "Attivo" : "Finito"}</em></span>
    <span class="nhAbM"><b class="nhAbN">${resta}</b><span>${resta === 1 ? "personal rimasto" : "personal rimasti"} su ${tot}</span></span>
    ${tot <= 10 ? `<span class="nhGhi" style="--n:${tot > 5 ? 5 : tot}" aria-hidden="true">${Array.from({ length: tot }, (_, i) => ghiria(i >= tot - resta, Math.max(0, i - (tot - resta)))).join("")}</span>` : ""}
    <span class="nhAbF"><span>${x.usati || 0} ${x.usati === 1 ? "usato o prenotato" : "usati o prenotati"}</span><span>${x.fine ? `validi fino al ${giornoMese(x.fine)}` : ""}</span></span>
    ${pr ? `<span class="nhAbR">Il prossimo: ${h(giornoLungo(pr.data))} alle ${h(pr.ora)}</span>` : ""}</section>`;
}
function htmlPacchetti() {
  const d = ((S.avvisi || {}).personal || {}).dettagli;
  if (!Array.isArray(d)) return "";
  const ramp = d.filter((x) => x.onramp), pt = d.filter((x) => !x.onramp), vivi = pt.filter((x) => (x.usati || 0) < x.tot || x.prossima);
  return ramp.slice(0, 1).map(htmlRampa).join("") + (vivi.length ? vivi : pt.slice(0, 1)).slice(0, 3).map(htmlPersonal).join("");
}
// ── rate: un riquadro per mese, si accende quando la rata è pagata ──
function htmlMesi(x, male, date) {
  if (!(x.tot > 1 && x.tot <= 12)) return htmlRateBarre(x.pagate, x.tot, { scaduta: male });
  const nomi = Array.from({ length: x.tot }, (_, i) => { const d = date && date[i]; return d ? new Date(`${d}T12:00:00Z`).toLocaleDateString("it-IT", { month: "short", timeZone: "UTC" }).replace(".", "") : ""; });
  return `<span class="nhRata" role="img" aria-label="${x.pagate} rate pagate su ${x.tot}">${nomi.map((m, i) => `<i class="${i < x.pagate ? "si" : i === x.pagate ? (male ? "male" : "qui") : ""}" style="--i:${i}">${i < x.pagate ? '<svg viewBox="0 0 20 16"><path d="M3 8l5 5 9-10" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : `<b>${i + 1}</b>`}${m ? `<small>${m}</small>` : i < x.pagate ? `<small>${i + 1}</small>` : ""}</i>`).join("")}</span><span class="nhRataF"><span><b>${x.pagate}</b> ${x.pagate === 1 ? "pagata" : "pagate"}</span><span>${x.pagate >= x.tot ? "Finite!" : `<b>${x.tot - x.pagate}</b> ${x.tot - x.pagate === 1 ? "mancante" : "mancanti"}`}</span></span>`;
}
// date delle rate: quelle vere del contratto, oppure (addebito automatico) lo stesso giorno di ogni mese
function dateRate(x) {
  const a = (S.avvisi || {}).abbonamento;
  if (a && Array.isArray(a.rate) && a.rate.length === x.tot && a.rate.every((r) => /^\d{4}-\d\d-\d\d/.test(r.scad || ""))) return a.rate.map((r) => r.scad.slice(0, 10));
  if (!x.dal) return null;
  const [y, m] = x.dal.split("-").map(Number);
  return Array.from({ length: x.tot }, (_, i) => new Date(Date.UTC(y, m - 1 + i, 15)).toISOString().slice(0, 10));
}
// pagina Abbonamento: le schede diventano quelle della Home, pagamenti e pulsanti non cambiano
{
  const P = schermi.abbonamento, prima = { html: P.html, carica: P.carica };
  P.carica = async (...a) => {
    if (!attiva()) return prima.carica(...a);
    const [m] = await Promise.all([leggi("miePrenotazioni"), prima.carica(...a)]);
    if (m) S.cache.mie = m.prenotazioni || [];
  };
  P.html = (...a) => {
    let x = prima.html(...a);
    if (!attiva()) return x;
    const av = S.avvisi || {}, prova = (fn) => { try { return fn(); } catch (e) { console.error(e); return ""; } };
    const n = av.abbonamento ? prova(() => htmlAbbo(false)) : "", pac = prova(htmlPacchetti);
    if (n) x = x.replace(/^<div class="card (?:acc)?"><div class="riga tra"><h2>[\s\S]*?<\/dl><\/div>/, () => n);
    if (pac) {
      x = x.replace(/<div class="card" style="gap:6px"><div class="riga tra"><h3 style="margin:0">Personal training<\/h3>[\s\S]*?<\/div>\s*<span class="small muted">[\s\S]*?<\/span><\/div>/, () => (av.abbonamento ? pac : ""));
      // chi sta facendo l'On-Ramp non ha bisogno dell'avviso rosso "Nessun abbonamento attivo"
      if (!av.abbonamento) { if (av.personal.dettagli.some((d) => d.onramp) && !av.ultimoAbbonamento) x = x.replace(/^<div class="avviso bad">[\s\S]*?<\/div><\/div>/, ""); x = pac + x; }
    }
    for (const r of [av.rata, av.rateAuto]) if (r && r.tot > 1) { const male = r === av.rata ? r.scaduta : r.stato === "SOSPESO"; x = x.replace(htmlRateBarre(r.pagate, r.tot, { scaduta: male }), () => prova(() => htmlMesi(r, male, dateRate(r))) || htmlRateBarre(r.pagate, r.tot, { scaduta: male })); }
    return x;
  };
}
// si animano una volta sola, quando arrivano sotto gli occhi
let abOcchio = null;
function animaAbbo(main) {
  if (abOcchio) abOcchio.disconnect();
  abOcchio = null;
  const l = [...main.querySelectorAll(".nhAbbo,.nhRamp,.nhDip,.nhRata")];
  if (!l.length || LEGGERO || typeof IntersectionObserver !== "function") return;
  l.forEach((x) => x.classList.add("aspetta"));
  abOcchio = new IntersectionObserver((e) => e.filter((y) => y.isIntersecting).forEach(({ target: x }) => {
    if (abOcchio) abOcchio.unobserve(x);
    if (!x.isConnected) return;
    x.classList.remove("aspetta"); x.classList.add("corre");
    const n = x.querySelector(".nhAbN:not(.testo)"); if (n) contaSu(n, 700);
  }), { threshold: .3 });
  l.forEach((x) => abOcchio.observe(x));
}
function htmlFondo() {
  const b = S.cache.mioBadge, av = S.avvisi || {}, a = av.abbonamento;
  let uno = "", due = "";
  if (b && Array.isArray(b.livelli) && b.livelli.length) uno = htmlMedagliere(b);
  if (a && a.fine) due = htmlAbbo(true);
  // abbonamento a rate: quante pagate e quante mancano
  const ra = av.rata, au = !ra && av.rateAuto && av.rateAuto.tot > 1 ? av.rateAuto : null;
  let tre = "";
  if (ra || au) {
    const male = ra ? ra.scaduta : au.stato === "SOSPESO", x = ra || au, fine = x.pagate >= x.tot;
    const nota = fine ? "Hai finito di pagarle" : ra ? `${ra.scaduta ? "Scaduta" : "Prossima"} il ${dataIt(ra.scad)}` : male ? "Addebito non riuscito: scrivi allo staff" : au.prossima ? `Prossimo addebito il ${dataIt(au.prossima)}` : "Addebito automatico";
    tre = `<button type="button" class="nhC nhRate${male ? " male" : ""}" data-act="vai" data-to="abbonamento"><span class="nhRateT"><b>Rate</b><span>${nota}</span></span>${htmlMesi(x, male, dateRate(x))}</button>`;
  }
  return `${uno}${due}${tre}${inRampa() ? "" : htmlPacchetti()}`;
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
    return ultimoHtml = `<div class="nh">${pezzo(() => htmlSettimana(g))}${pezzo(htmlCompleanno)}${pezzo(htmlNovita)}${pezzo(htmlContagiri)}${S.offlineIl ? '<p class="nhC nhRete">Sei senza connessione: vedi gli ultimi dati salvati sul telefono.</p>' : ""}${pezzo(htmlSistema)}${inRampa() ? pezzo(htmlPacchetti) : ""}${pezzo(() => htmlAvvisiSocio(true))}${pezzo(() => (del.length ? htmlPrenotata(del[0], del[1]) : htmlScelta(g)))}${pezzo(() => htmlWod(g))}${pezzo(htmlFondo)}</div>`;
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
  const prima = ultimoHtml;
  let x; try { x = schermi.homeSocio.html(); } catch (e) { return; }
  if (x !== prima) ridisegna();
};
// tornando nell'app dopo un po' si riprendono posti e prenotazioni aggiornati
document.addEventListener("visibilitychange", () => {
  if (ferma() || Date.now() - caricataIl < 60000) return;
  const v = numeroVai();
  schermi.homeSocio.carica().then(() => { if (numeroVai() === v) seCambiata(); }).catch(() => { /* resta quello che si vede */ });
});
// Cockpit: a mezzanotte cambia la data in alto, le classi seguono l'orologio, e al rientro si riprendono i numeri
let cockpitIl = 0;
const cockpitVivo = () => attiva() && S.schermo === "cockpit" && document.visibilityState === "visible" && !document.getElementById("velo") && !!document.querySelector("#app .nhCk");
function dataCockpit() {
  if (!cockpitVivo()) return;
  if (dataInAlto !== oggi()) ridisegnaChrome();
  const c = document.querySelector('#app [data-k="staff"]'), t = document.createElement("template");
  try { t.innerHTML = vedeConti() ? "" : htmlRiempimento(); } catch (e) { return; }
  if (c && t.content.firstElementChild && t.content.firstElementChild.innerHTML !== c.innerHTML) c.replaceWith(t.content.firstElementChild);
}
document.addEventListener("visibilitychange", () => {
  if (!cockpitVivo() || Date.now() - cockpitIl < 60000) return;
  const v = numeroVai();
  schermi.cockpit.carica().then(() => { if (numeroVai() === v && cockpitVivo()) { const y = window.scrollY; ridisegna(); window.scrollTo(0, y); } }).catch(() => { /* resta quello che si vede */ });
});
// il pulsante della porta compare e sparisce da solo, su qualsiasi schermata
const portaMenu = () => { const n = document.getElementById("nav"); if (attiva() && !staff() && n && !n.hidden && n.querySelector(".nhInd") && !!n.querySelector(".nhPorta") !== vociOra().some((v) => v.id === "porta")) ridisegnaChrome(); };
setInterval(() => { seCambiata(); dataCockpit(); portaMenu(); }, 30000);
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") portaMenu(); });

// ── porta: il pulsante tondo in basso; arancione quando sta per iniziare la tua classe, verde solo quando la porta risponde ──
const finto = document.createElement("button"); finto.innerHTML = "<span></span>";
azioni.nhPorta = () => azioni.apriPorta(finto);
let statoPorta = "";
function porta(stato) {
  statoPorta = stato === "fine" ? "" : stato;
  portaMenu(); segnaPorta();
  if (stato !== "aperta") return false;
  const p = document.createElement("div");
  p.className = "nhAperta"; p.setAttribute("role", "status"); p.innerHTML = `${svg(I_OK)}<span>Porta aperta</span>`;
  document.body.appendChild(p); setTimeout(() => p.classList.add("via"), 2300); setTimeout(() => p.remove(), 2700);
  return true;
}
function segnaPorta() {
  const b = document.querySelector("#nav .nhPorta");
  if (b) {
    b.classList.toggle("vicino", portaOra());
    b.classList.toggle("va", statoPorta === "posizione" || statoPorta === "apro");
    b.classList.toggle("ok", statoPorta === "aperta");
    b.querySelector("em").textContent = statoPorta === "posizione" ? "Dove sei…" : statoPorta === "apro" ? "Apro…" : statoPorta === "aperta" ? "Aperta" : "Porta";
    b.querySelector("i").innerHTML = svg(statoPorta === "aperta" ? I_OK : I_PORTA, 28);
  }
  const s = document.querySelector('#app .nhApri[data-act="nhPorta"] span');
  if (s) s.textContent = statoPorta === "posizione" ? "Controllo la posizione…" : statoPorta === "apro" ? "Apro la porta…" : statoPorta === "aperta" ? "Porta aperta" : "Apri la porta";
}

// ── news da leggere (ultime due settimane, su questo telefono) ──
const CH_NEWS = "gbNewsViste";
const viste = () => { try { return JSON.parse(localStorage.getItem(CH_NEWS) || "[]") || []; } catch (e) { return []; } };
const daLeggere = () => { const v = viste(), dal = addGiorni(oggi(), -14); return (S.cache.news || []).filter((n) => String(n.data || "").slice(0, 10) >= dal && !v.includes(n._id)).length; };
const segnaLette = () => { try { localStorage.setItem(CH_NEWS, JSON.stringify((S.cache.news || []).slice(0, 60).map((n) => n._id))); } catch (e) { /* niente */ } };

// una riga sola nella Home, solo finché c'è una news da leggere; poi resta la campanella
function htmlNovita() {
  const v = viste(), dal = addGiorni(oggi(), -14), nuove = (S.cache.news || []).filter((n) => String(n.data || "").slice(0, 10) >= dal && !v.includes(n._id));
  if (!nuove.length) return "";
  const n = nuove[0];
  return `<button type="button" class="nhNovita" data-act="nhNews" data-id="${h(n._id)}" aria-label="News: ${h(n.titolo)}"><i></i><span>${h(n.titolo)}</span>${nuove.length > 1 ? `<small>+${nuove.length - 1}</small>` : ""}${icona("chev")}</button>`;
}
azioni.nhNews = (el) => {
  const n = (S.cache.news || []).find((x) => x._id === el.dataset.id);
  if (!n) return vai("news");
  htmlNews([n]); // la registra per la finestra
  azioni.apriNews({ dataset: { id: n._id } });
  try { localStorage.setItem(CH_NEWS, JSON.stringify([...new Set([n._id, ...viste()])].slice(0, 80))); } catch (e) { /* niente */ }
  ridisegna(); ridisegnaChrome();
};

// ── palinsesto: niente settimane, i giorni si allungano da soli scorrendo la striscia (fino a 5 settimane) ──
const MAX_GIORNI = 36;
const ultimoDi = (p) => p.giorni[p.giorni.length - 1].data;
// rilegge dal server tanti giorni quanti se ne vedevano prima
async function allunga(nuovo, vecchio, extra) {
  if (!attiva() || !vecchio || !vecchio.giorni || !nuovo || !(nuovo.giorni || []).length || vecchio.giorni[0].data > nuovo.giorni[0].data) return nuovo;
  const pagine = [];
  for (let d = addGiorni(ultimoDi(nuovo), 1); d <= ultimoDi(vecchio) && pagine.length < 5; d = addGiorni(d, 7)) pagine.push(d);
  const r = await Promise.all(pagine.map((dal) => apiVeloce("palinsesto", { dal, giorni: 7, ...extra }).catch(() => null)));
  const giorni = [...nuovo.giorni];
  for (const p of r) { if (!p || !p.giorni) break; giorni.push(...p.giorni); }
  return { ...nuovo, giorni };
}
const bottoneGiorno = (d, scelto, act) => `<button class="giorno" data-act="${act}" data-d="${d}" aria-pressed="${d === scelto}"><small>${d === oggi() ? "Oggi" : numGiorno(d) === 1 ? h(giornoLungo(d).split(" ").pop()) : giornoBreve(d)}</small><b>${numGiorno(d)}</b></button>`;
let allungando = false;
async function altriGiorni() {
  const st = S.schermo === "oggi", chiave = st ? "sPal" : "pal", pal = S.cache[chiave];
  if (allungando || !attiva() || suPc() || !["oggi", "palinsesto"].includes(S.schermo) || !pal || !pal.giorni.length || pal.giorni.length >= MAX_GIORNI) return;
  allungando = true;
  try {
    const p = await apiVeloce("palinsesto", { dal: addGiorni(ultimoDi(pal), 1), giorni: 7, ...(st ? { staff: 1 } : {}) });
    if (S.cache[chiave] !== pal || !p.giorni || !p.giorni.length || p.giorni[0].data !== addGiorni(ultimoDi(pal), 1)) return;
    pal.giorni.push(...p.giorni);
    const s = document.querySelector("#app .giorni");
    if (s && S.schermo === (st ? "oggi" : "palinsesto")) s.insertAdjacentHTML("beforeend", p.giorni.map((g) => bottoneGiorno(g.data, "", st ? "sGiorno" : "scegliGiorno")).join(""));
  } catch (e) { /* si riprova scorrendo ancora */ } finally { allungando = false; }
}
document.addEventListener("scroll", (e) => {
  const s = e.target;
  if (s && s.classList && s.classList.contains("giorni") && s.scrollLeft + s.clientWidth > s.scrollWidth - 260) altriGiorni();
}, true);
// dopo l'apertura, o scegliendo uno degli ultimi giorni, si preparano già i successivi
function preparaGiorni() {
  const pal = S.cache[S.schermo === "oggi" ? "sPal" : "pal"], sc = S.cache[S.schermo === "oggi" ? "sGiorno" : "giorno"];
  if (!pal || !pal.giorni.length) return;
  if (pal.giorni.length < 15 || sc >= addGiorni(ultimoDi(pal), -3)) setTimeout(altriGiorni, 700);
}
// ── versione PC: sette giorni nella stessa schermata. Righe = orari, colonne = giorni ──
let pcVa = false;
const suPc = () => attiva() && document.body.classList.contains("nhPc");
const lunediOra = () => addGiorni(oggi(), -((new Date(`${oggi()}T12:00:00`).getDay() + 6) % 7));
const dataPc = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "long" });
const eOpen = (c) => /open\s*gym/i.test(c.tipo || "");
const adessoPc = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome", hour12: false }).slice(0, 16);
function statoPc(c) {
  const [o, m] = String(c.ora).split(":").map(Number), f = o * 60 + m + (Number(c.durata) || 60), ora = adessoPc();
  return ora < `${c.data} ${c.ora}` ? "" : ora < `${c.data} ${String(Math.floor(f / 60)).padStart(2, "0")}:${String(f % 60).padStart(2, "0")}` ? "ora" : "fin";
}
function cellaPc(c, st) {
  const pieno = c.prenotati >= c.posti, open = eOpen(c), s = statoPc(c), mia = c.mia && ["PRENOTATO", "ATTESA", "PRESENTE"].includes(c.mia.stato);
  const nome = open ? "Open" : h(String(c.tipo || "").replace(/\s*\/\s*/g, " / ")), coach = open ? "" : c.coach ? h(String(c.coach).split(" ")[0]) : st ? "Senza coach" : "";
  const num = `<span class="pcN${pieno ? " pieno" : ""}">${c.prenotati}/${c.posti}${c.attesa ? ` <small>+${c.attesa}</small>` : ""}</span>`;
  const cl = `pcC ${open ? "open" : ""} ${s} ${c.annullata ? "ann" : ""} ${mia ? "mia" : ""}`, colore = `style="--c:${h(c.colore || "#fd7205")};--q:${Math.min(1, c.posti ? c.prenotati / c.posti : 0)}"`;
  const testo = `<span class="pcT"><b>${nome}</b>${c.annullata ? "<small>Cancellata</small>" : open ? "" : `<small>${num}${c.bloccata ? " Bloccata" : ` ${coach}`}</small>`}</span>`, aLato = open && !c.annullata ? num : "";
  const etichetta = `${h(c.tipo)} ${h(giornoLungo(c.data))} alle ${h(c.ora)}, ${c.prenotati} iscritti su ${c.posti}`;
  if (st) return `<button type="button" class="${cl}" ${colore} data-act="apriClasse" data-slot="${c.slotId}" data-data="${c.data}" aria-label="${etichetta}" title="${etichetta}${c.coach ? ` · ${h(c.coach)}` : ""}">${testo}${aLato}</button>`;
  // soci: gli stessi pulsanti della scheda normale (prenota, lista d'attesa, disdici), solo più piccoli
  const t = document.createElement("template"); t.innerHTML = htmlClasse(c);
  const b = t.content.querySelector(".azione button"), chi = t.content.querySelector('[data-act="vediIscritti"]');
  let az = "";
  if (b) {
    const attesa = b.dataset.act === "prenota" && pieno, dis = b.dataset.act === "disdici";
    b.className = `pcB${dis ? " dis" : attesa ? " att" : ""}`; b.type = "button";
    b.setAttribute("aria-label", `${dis ? "Disdici" : attesa ? "Lista d'attesa" : "Prenota"}: ${c.tipo} ${giornoLungo(c.data)} alle ${c.ora}`); b.title = dis ? "Disdici" : attesa ? "Lista d'attesa" : "Prenota";
    b.textContent = dis ? "×" : "+"; az = b.outerHTML;
  }
  return `<div class="${cl}" ${colore}>${chi ? `<button type="button" class="pcI" data-act="vediIscritti" data-slot="${c.slotId}" data-data="${c.data}" aria-label="${etichetta}: vedi chi c'è">${testo}${aLato}</button>` : `<span class="pcI">${testo}${aLato}</span>`}${az}</div>`;
}
function htmlSettPc(giorni, st) {
  const f = S.cache.pcTipo || "", va = (c) => !f || (f === "og") === eOpen(c), puoi = st && (S.utente.ruolo === "admin" || (S.utente.permessi || {}).modPalinsesto);
  const ore = [...new Set(giorni.flatMap((g) => (g.chiusura ? [] : g.classi.filter(va).map((c) => c.ora))))].sort();
  const dal = giorni[0].data, al = giorni[giorni.length - 1].data, qui = st ? dal === lunediOra() : dal <= oggi();
  const barra = `<div class="pcBarra"><button type="button" class="btn sm" data-act="pcSett" data-dir="-1" ${!st && qui ? "disabled" : ""} aria-label="Sette giorni prima">‹</button><b>${h(dataPc(dal))} – ${h(dataPc(al))}</b><button type="button" class="btn sm" data-act="pcSett" data-dir="1" aria-label="Sette giorni dopo">›</button>${qui ? "" : '<button type="button" class="btn sm ghost" data-act="pcSett" data-dir="0">Oggi</button>'}
    <span class="pcFil" role="group" aria-label="Quali classi vedere">${[["", "Tutte"], ["coach", "Con coach"], ["og", "Open Gym"]].map(([k, n]) => `<button type="button" class="btn sm ${f === k ? "pri" : "ghost"}" data-act="pcTipo" data-f="${k}" aria-pressed="${f === k}">${n}</button>`).join("")}</span></div>`;
  const testa = giorni.map((g) => `<div class="pcG${g.data === oggi() ? " oggi" : ""}"><small>${g.data === oggi() ? "Oggi" : giornoBreve(g.data)}</small><b>${numGiorno(g.data)}</b>${puoi && !g.chiusura && g.data >= oggi() ? `<button type="button" class="pcPiu" data-act="classeUnGiorno" data-data="${g.data}" title="Aggiungi una classe" aria-label="Aggiungi una classe ${h(giornoLungo(g.data))}">+</button>` : ""}${g.chiusura ? `<em title="${h(g.chiusura)}">Chiuso</em>` : ""}</div>`).join("");
  const righe = ore.map((o) => {
    const celle = giorni.map((g) => (g.chiusura ? [] : g.classi.filter((c) => c.ora === o && va(c))));
    return `<span class="pcO${celle.some((l) => l.some((c) => !eOpen(c))) ? " su" : ""}">${h(o)}</span>${celle.map((l, i) => `<div class="pcV${giorni[i].data === oggi() ? " oggi" : ""}">${l.map((c) => cellaPc(c, st)).join("")}</div>`).join("")}`;
  }).join("");
  return `${barra}${ore.length ? `<div class="pcSet"><span></span>${testa}${righe}</div>` : `<div class="pcSet"><span></span>${testa}</div><p class="vuoto">Nessuna classe in questi giorni.</p>`}`;
}
// palinsesto lasciato aperto sul monitor: numeri aggiornati ogni minuto, se non si sta facendo altro
setInterval(async () => {
  if (document.hidden || !suPc() || !["oggi", "palinsesto"].includes(S.schermo) || document.getElementById("velo") || pcVa) return;
  const st = S.schermo === "oggi", v = numeroVai(), chiave = st ? "sPal" : "pal", dal = st ? S.cache.sPalDal : S.cache.palDal;
  if (!dal || !S.cache[chiave]) return;
  try {
    const p = await api("palinsesto", { dal: !st && dal < oggi() ? oggi() : dal, giorni: 7, ...(st ? { staff: 1 } : {}) });
    if (numeroVai() !== v || document.getElementById("velo") || pcVa || (st ? S.cache.sPalDal : S.cache.palDal) !== dal) return;
    S.cache[chiave] = p; if (!st && dal < oggi()) S.cache.palDal = oggi();
    const y = window.scrollY, f = document.activeElement && document.activeElement.dataset ? { ...document.activeElement.dataset } : {};
    ridisegna(); window.scrollTo(0, y);
    if (f.slot) { const b = document.querySelector(`#app [data-act="${f.act}"][data-slot="${f.slot}"][data-data="${f.data}"]`); if (b) b.focus({ preventScroll: true }); }
  } catch (e) { /* restano i numeri di prima */ }
}, 60000);
// tastiera: frecce = settimana prima/dopo, "/" = cerca, Esc = chiude la finestra
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && suPc() && !document.querySelector(".lightbox")) { const x = document.querySelector("#velo .chiudi"); if (x) { e.preventDefault(); x.click(); } return; }
  if (!suPc() || e.ctrlKey || e.metaKey || e.altKey || document.getElementById("velo") || /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || "") || (e.target || {}).isContentEditable) return;
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") { const b = document.querySelector(`#app [data-act="pcSett"][data-dir="${e.key === "ArrowLeft" ? -1 : 1}"]`); if (b && !b.disabled) { e.preventDefault(); azioni.pcSett(b); } }
  else if (e.key === "/") { const c = document.querySelector("#app .cercaBox input"); if (c) { e.preventDefault(); c.focus(); } }
});
const settDi = (p, dal) => { const l = p.giorni.filter((g) => g.data >= dal).slice(0, 7); return l.length ? l : p.giorni.slice(0, 7); };
azioni.pcTipo = (el) => { S.cache.pcTipo = el.dataset.f; const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
azioni.pcSett = async (el) => {
  if (pcVa) return;
  const st = S.schermo === "oggi", dir = Number(el.dataset.dir), base = st ? lunediOra() : oggi(), ora = (st ? S.cache.sPalDal : S.cache.palDal) || base;
  let dal = dir ? addGiorni(ora, dir * 7) : base;
  if (!st && dal < oggi()) dal = oggi();
  pcVa = true; el.disabled = true;
  try {
    const p = await api("palinsesto", { dal, giorni: 7, ...(st ? { staff: 1 } : {}) });
    if (S.schermo !== (st ? "oggi" : "palinsesto")) return;
    if (st) { S.cache.sPal = p; S.cache.sPalDal = dal; S.cache.sGiorno = p.giorni.some((g) => g.data === oggi()) ? oggi() : dal; } else { S.cache.pal = p; S.cache.palDal = dal; S.cache.giorno = dal; }
    ridisegna();
  } catch (e) { el.disabled = false; toast(e.message, true); } finally { pcVa = false; }
};
{
  const P = schermi.palinsesto, prima = { carica: P.carica, html: P.html };
  let aperto = -1;
  P.carica = async (...a) => {
    if (!attiva()) return prima.carica(...a);
    if (suPc() && aperto === numeroVai() && S.cache.palDal > oggi()) { S.cache.pal = await apiVeloce("palinsesto", { dal: S.cache.palDal, giorni: 7 }); return; }
    const vecchio = S.cache.pal && S.cache.palDal === oggi() ? S.cache.pal : null, scelto = S.cache.giorno;
    await prima.carica(...a);
    S.cache.pal = await allunga(S.cache.pal, vecchio, {});
    // dati aggiornati mentre si guarda: si resta sul giorno scelto
    if (aperto === numeroVai() && scelto && S.cache.pal.giorni.some((g) => g.data === scelto)) { S.cache.giorno = scelto; S.cache.scorriPrima = false; }
    aperto = numeroVai();
  };
  P.html = (...a) => {
    if (!attiva()) return prima.html(...a);
    const pal = S.cache.pal.giorni, g = pal.find((x) => x.data === S.cache.giorno) || pal[0], av = S.avvisi || {};
    const avvisi = `${htmlAvvisiSocio()}${av.abbonamentoScaduto && !av.daApprovare && !av.masterKey && !inRampa() ? '<div class="avviso bad"><div>Il tuo abbonamento è scaduto.<br><button class="btn pri sm" data-act="tab" data-to="abbonamento">Rinnova ora</button></div></div>' : ""}`;
    if (suPc()) return `${avvisi}${htmlSettPc(settDi(S.cache.pal, S.cache.palDal || oggi()), false)}`;
    return `${avvisi}
      <div class="giorni" role="group" aria-label="Scegli il giorno">${pal.map((x) => bottoneGiorno(x.data, g.data, "scegliGiorno")).join("")}</div>
      <h3>${h(giornoLungo(g.data))}</h3>
      ${g.chiusura ? `<div class="avviso info">Box chiuso: ${h(g.chiusura)}</div>` : !g.classi.length ? '<p class="vuoto">Nessuna classe in programma.</p>' : `<div class="stack" style="gap:8px">${g.classi.map(htmlClasse).join("")}</div>`}`;
  };
}

// ── area staff: stesse schermate, vestite con il nuovo formato (staff.js si carica solo quando serve) ──
let staffVestito = false;
const puoStaff = (k) => S.utente.ruolo === "admin" || !!(S.utente.permessi && S.utente.permessi[k]);
const scorciatoie = () => [["cassa", "Cassa", "euro", "cassa"], ["contabilita", "Contabilità", "rendiconto", ""], ["statistiche", "Statistiche", "grafico", "statistiche"]].filter((x) => (x[3] ? puoStaff(x[3]) : S.utente.ruolo === "admin"));
const htmlScorciatoie = () => { const v = scorciatoie(); return v.length ? `<div class="nhScorc" role="group" aria-label="Strumenti">${v.map(([to, n, ic]) => `<button type="button" data-act="ckApri" data-to="${to}">${icona(ic)}<span>${n}</span></button>`).join("")}</div>` : ""; };
// chi non vede i conti (Accessi dello staff → Incassi e gestionale) trova quanto sono piene le classi e le presenze, senza il numero dei soci
const vedeConti = () => !!((S.cache.crusc || {}).vede || {}).incassi;
// riempimento delle classi con il coach: domani (o il primo giorno con classi), e con un tocco oggi. Una tacca per posto
const giorniClassi = () => ((S.cache.ckPal || {}).giorni || []).map((g) => ({ data: g.data, chiusura: g.chiusura, classi: g.chiusura ? [] : g.classi.filter((c) => !c.annullata && guidata(c)) }));
function svgPosti(n, posti) {
  const N = Math.max(1, Math.min(24, posti)), pieni = n >= posti ? N : Math.min(N - 1, Math.max(n ? 1 : 0, Math.round((n / Math.max(1, posti)) * N))), p = 240 / N, l = Math.max(4, p - 3.4);
  return `<svg aria-hidden="true" viewBox="0 0 246 22" preserveAspectRatio="none">${Array.from({ length: N }, (_, k) => { const x = k * p, q = (k + 1) / N, d = `M${x.toFixed(1)} 22L${(x + 5).toFixed(1)} 0h${l.toFixed(1)}l-5 22z`; return `<path d="${d}" fill="#38383d"/>${k < pieni ? `<path class="nhTacca" style="--i:${k}" d="${d}" fill="${q <= 1 / 3 ? "#f4f4f2" : q <= 2 / 3 ? "#ffc23d" : "#fd7205"}"/>` : ""}`; }).join("")}</svg>`;
}
function htmlRiempimento() {
  const l = giorniClassi(), o = oggi(), dom = addGiorni(o, 1), prossimo = l.find((g) => g.data > o && g.classi.length), og = l.find((g) => g.data === o);
  if (!l.length) return "";
  const vistaOggi = S.cache.ckGiorno === "oggi" && og && og.classi.length, g = vistaOggi ? og : prossimo;
  if (!g) return "";
  const tot = g.classi.reduce((t, c) => t + (Number(c.prenotati) || 0), 0), posti = g.classi.reduce((t, c) => t + (Number(c.posti) || 0), 0), nome = vistaOggi ? "Oggi" : g.data === dom ? "Domani" : maiusc(giornoLungo(g.data));
  return `<section class="nhC nhRiemp" data-k="staff" aria-label="Riempimento delle classi: ${h(nome)}">
    <div class="nhRiempT"><h2>${h(nome)}${nome === "Oggi" || nome === "Domani" ? `<small>${h(giornoLungo(g.data))}</small>` : ""}</h2>${og && og.classi.length ? `<div class="nhModo" role="group" aria-label="Scegli il giorno">${[["oggi", "Oggi"], ["poi", prossimo && prossimo.data !== dom ? maiusc(giornoBreve(prossimo.data)) : "Domani"]].map(([k, t]) => `<button type="button" data-act="ckGiorno" data-k="${k}" aria-pressed="${(k === "oggi") === !!vistaOggi}">${h(t)}</button>`).join("")}</div>` : ""}</div>
    <p class="nhRiempS"><b class="nhGrosso">${tot}</b><span>${tot === 1 ? "iscritto" : "iscritti"} su ${posti} posti</span></p>
    <div class="nhRiempL">${g.classi.map((c) => { const n = Number(c.prenotati) || 0, p = Number(c.posti) || 0, att = Number(c.attesa) || 0, via = finita(c); return `<button type="button"${via ? ' class="via"' : ""} data-act="apriAppello" data-slot="${h(c.slotId)}" data-data="${h(c.data)}" aria-label="${h(c.ora)} ${h(c.tipo)}, ${n} iscritti su ${p}${att ? `, ${att} in attesa` : ""}: vedi chi c'è">
      <b class="ora">${h(c.ora)}</b><span class="nm"><b>${h(c.tipo)}</b>${c.coach ? ` · ${h(String(c.coach).split(" ")[0])}` : " · coach da assegnare"}</span><span class="n${n >= p && p ? " piena" : ""}"><b>${n}</b>/${p}</span>${svgPosti(n, p)}${n >= p && p ? `<small>Completa${att ? ` · ${att} in attesa` : ""}</small>` : ""}</button>`; }).join("")}</div></section>`;
}
azioni.ckGiorno = (el) => { S.cache.ckGiorno = el.dataset.k; vibra(); ridisegna(); rianima(document.querySelector("#app .nhRiemp")); };
const alBoxN = () => { const b = S.cache.alBox; return b && Array.isArray(b.persone) ? b.persone.length : null; };
async function contaAlBox() {
  try { S.cache.alBox = await api("alBox"); } catch (e) { return; }
  const b = document.querySelector("#app .nhBox"), n = alBoxN();
  if (b && S.schermo === "cockpit" && n !== null) { b.querySelector("b").textContent = n; b.hidden = false; }
}
// ── Cockpit ridisegnato: un colpo d'occhio, poi tutti i dettagli di prima in fondo ──
const migl = (cent) => { const e = Math.round(Number(cent || 0) / 100), a = Math.abs(e); return a >= 1000 ? `${e < 0 ? "−" : ""}${(a >= 10000 ? Math.round(a / 1000) : (Math.round(a / 100) / 10).toFixed(1)).toString().replace(".", ",")}k` : `${e < 0 ? "−" : ""}${a}`; };
const eurI = (cent) => { const e = Math.round(Number(cent || 0) / 100); return `${e < 0 ? "−" : ""}${Math.abs(e).toLocaleString("it-IT")} €`; };
// confronto con il mese scorso: se allora c'era quasi niente la percentuale non dice nulla
const confronto = (a, b) => { if (!b) return ""; const p = Math.round(((a - b) / b) * 100); return Math.abs(p) > 300 ? "" : `<em class="${p >= 0 ? "su" : "giu"}">${p >= 0 ? "▲" : "▼"} ${Math.abs(p)}%</em>`; };
// contagiri delle entrate: barre fino al budget del mese, tacca dove si dovrebbe essere oggi
function svgEntrate(testo, quota, passo) {
  const N = 26, x0 = 4, larg = 322, p = larg / N, tot = 1.15;
  let sp = "", ac = "";
  for (let i = 0; i < N; i++) {
    const v = ((i + 0.5) / N) * tot, c = v > 1 ? "#3ccf74" : v > .66 ? "#fd7205" : v > .33 ? "#ffc23d" : "#f4f4f2", alt = 14 + (i / (N - 1)) ** 1.4 * 44, x = x0 + i * p - i * .35;
    const d = `M${x.toFixed(1)} 60L${(x + alt * .28).toFixed(1)} ${(60 - alt).toFixed(1)}h${(p - 4).toFixed(1)}L${(x + p - 4).toFixed(1)} 60z`;
    sp += `<path d="${d}" fill="${v > 1 ? "#14371f" : "#303030"}"/>`;
    if (v <= quota) ac += `<path d="${d}" fill="${c}"/>`;
  }
  const xt = x0 + Math.min(1, passo / tot) * (larg - 9), fine = passo > .6;
  return `<div class="nhGiri" aria-hidden="true"><svg width="100%" viewBox="0 0 326 76">${sp}<path d="M${xt.toFixed(1)} 63v11" stroke="#f4f4f2" stroke-width="2"/><text x="${(fine ? xt - 6 : xt + 6).toFixed(1)}" y="74" text-anchor="${fine ? "end" : "start"}" fill="#d0d0cc" font-family="Barlow, sans-serif" font-weight="600" font-size="12">${testo}</text></svg>${ac ? `<div class="nhScopri"><div><svg width="100%" viewBox="0 0 326 76">${ac}</svg></div></div>` : ""}</div>`;
}
// entrate del mese, un totale solo: gli incassi dell'app (sempre aggiornati) più tutto il resto scritto nel gestionale
// (Wellhub, quote a mano, eventi). Le ricevute arrivano nel gestionale solo aprendo Contabilità: contandole dall'app il totale non resta indietro
// spese vere: la media delle uscite del gestionale negli ultimi 3 mesi chiusi. Copertura e autonomia si misurano su quelle,
// non sulla stima di affitto, bollette e compensi
function spesaVera(k) {
  const l = ((k && k.margine && k.margine.mesi) || []).filter((x) => !x.inCorso && x.U > 0).slice(-3);
  if (l.length < 3) return;
  k.spesaVera = Math.round(l.reduce((t, x) => t + x.U, 0) / l.length);
  if (k.cassa && k.cassa.totale != null) k.cassa.mesi = k.cassa.totale / k.spesaVera;
}
function unisciEntrate(c, k) {
  spesaVera(k);
  const bu = c && c.budget;
  if (!bu || !bu.ok || typeof bu.entrateAltre !== "number" || typeof c.incassoMeseCent !== "number") return;
  bu.entrateMese = bu.entrateAltre + c.incassoMeseCent;
  const mg = k && k.margine, m = mg && (mg.mesi || []).find((x) => x.inCorso);
  if (m && mg.anno && m.mese === c.oggi.slice(0, 7)) { mg.anno.E += bu.entrateMese - m.E; m.E = bu.entrateMese; }
}
// uscite e saldo stanno nel grafico dell'anno; se quello manca si leggono qui
const conAnno = (k) => ((k && k.margine && k.margine.mesi) || []).filter((x) => x.E > 0 || x.U > 0).length >= 3;
function htmlEntrate(c) {
  if (!(c.vede || {}).incassi) return "";
  const bu = c.budget || {}, o = oggi(), giorni = new Date(Date.UTC(Number(o.slice(0, 4)), Number(o.slice(5, 7)), 0)).getUTCDate(), passo = Number(o.slice(8, 10)) / giorni;
  const conBudget = bu.ok && bu.entrate > 0, val = bu.ok ? bu.entrateMese : c.incassoMeseCent, meta = conBudget ? bu.entrate : c.incassoPrecCent * 4 > val ? c.incassoPrecCent : 0; // senza un vero mese scorso niente confronto
  const q = meta ? val / meta : 0, saldo = bu.ok ? bu.entrateMese - bu.usciteMese : null;
  const admin = S.utente.ruolo === "admin";
  return `<${admin ? 'button type="button" data-act="ckApri" data-to="contabilita"' : "div"} class="nhC nhEntr" aria-label="Entrate del mese ${eurI(val)}${meta ? `, ${Math.round(q * 100)}% ${conBudget ? "del budget" : "del mese scorso"}` : ""}">
    <span class="nhEntrT"><span>Entrate del mese${bu.ok ? "" : " (solo app)"}</span>${meta ? `<span class="nhPill ${q >= passo ? "ok" : q >= passo * .8 ? "warn" : "bad"}">${Math.round(q * 100)}% ${conBudget ? "del budget" : "del mese scorso"}</span>` : ""}</span>
    <b class="nhGrosso" style="--n:${eurI(val).length}">${eurI(val)}</b>${meta ? svgEntrate(conBudget ? "ritmo di oggi" : "oggi", q, conBudget ? passo : 1) : ""}
    ${conAnno(S.cache.kpi) ? "" : `<span class="nhEntrB"><span><small>Uscite</small><b>${bu.ok ? eurI(bu.usciteMese) : "—"}</b></span><span><small>Saldo</small><b class="${saldo === null ? "" : saldo < 0 ? "giu" : "su"}">${saldo === null ? "—" : eurI(saldo)}</b></span></span>`}</${admin ? "button" : "div"}>`;
}
// un anno in un colpo d'occhio: tacche delle entrate, linea delle uscite; toccando un mese si leggono i suoi numeri
const meseNome = (m, lungo) => new Date(`${m}-15T12:00:00`).toLocaleDateString("it-IT", { month: lungo ? "long" : "short" });
function htmlAnno(k) {
  const l = ((k && k.margine && k.margine.mesi) || []).filter((x) => x.E > 0 || x.U > 0).slice(-12);
  if (l.length < 3) return "";
  const i = Math.max(0, l.findIndex((x) => x.mese === S.cache.ckMese)), sel = S.cache.ckMese && l[i].mese === S.cache.ckMese ? i : l.length - 1, m = l[sel], d = m.E - m.U;
  const max = Math.max(...l.map((x) => Math.max(x.E, x.U))), W = 322, H = 104, g = W / l.length, larg = g - 7, Y = (v) => H - (v / max) * (H - 8);
  const barre = l.map((x, j) => { const y = Y(x.E), sk = Math.min(7, (H - y) * .1), x0 = j * g; return `<path class="nhAB${j === sel ? " qui" : ""}" style="--i:${j}" d="M${x0.toFixed(1)} ${H}L${(x0 + sk).toFixed(1)} ${y.toFixed(1)}h${(larg - 1).toFixed(1)}L${(x0 + larg - 1).toFixed(1)} ${H}z" fill="${j === sel ? "#fd7205" : x.inCorso ? "#6b4526" : "#4a3323"}"/>`; }).join("");
  const pt = l.map((x, j) => `${(j * g + larg / 2 + 2).toFixed(1)} ${Y(x.U).toFixed(1)}`);
  return `<section class="nhC nhAnno" aria-label="Entrate e uscite degli ultimi 12 mesi"><div class="nhAnnoT"><h2>${maiusc(meseNome(m.mese, true))}${m.inCorso ? " <small>in corso</small>" : ""}</h2><span class="${d < 0 ? "giu" : "su"}">${d < 0 ? "" : "+"}${eurI(d)}</span></div>
    <div class="nhAnnoN"><span><i style="background:#fd7205"></i>Entrate <b>${eurI(m.E)}</b></span><span><i class="lin"></i>Uscite <b>${eurI(m.U)}</b></span></div>
    <div class="nhAnnoG"><svg aria-hidden="true" width="100%" viewBox="0 0 ${W} ${H + 2}">${barre}<path class="nhLinea" pathLength="1" d="M${pt.join("L")}" fill="none" stroke="#f4f4f2" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/><circle class="nhPunto" cx="${pt[sel].split(" ")[0]}" cy="${pt[sel].split(" ")[1]}" r="4.5" fill="#f4f4f2" stroke="#1a1a1d" stroke-width="2"/></svg>
      <div class="nhMesi" role="group" aria-label="Scegli il mese">${l.map((x, j) => `<button type="button" data-act="nhMese" data-m="${x.mese}" aria-pressed="${j === sel}" aria-label="${h(meseNome(x.mese, true))}: entrate ${eurI(x.E)}, uscite ${eurI(x.U)}"><span>${h(meseNome(x.mese).charAt(0).toUpperCase())}</span></button>`).join("")}</div></div></section>`;
}
azioni.nhMese = (el) => { S.cache.ckMese = el.dataset.m; vibra(); const v = document.querySelector("#app .nhAnno"); if (!v) return; const t = document.createElement("template"); t.innerHTML = htmlAnno(S.cache.kpi); const n = t.content.firstElementChild; v.replaceWith(n); if (!fermo() && !LEGGERO) { n.classList.add("cambia"); n.querySelectorAll(".nhAnnoT>span,.nhAnnoN b").forEach((x) => contaSu(x, 380)); } const b = n.querySelector('[aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); };
// chi è arrivato e chi non ha ancora rinnovato, sullo stesso asse
function htmlFlusso(k) {
  const o = ((k && k.serie) || []).find((x) => x.inCorso); if (!o || !o.attivi) return "";
  const max = Math.max(o.nuovi, o.persi, 1), q = (n) => Math.max(n ? 4 : 0, (n / max) * 100);
  return `<section class="nhC nhFlusso" aria-label="Soci di ${h(meseNome(o.mese, true))}"><h2>Soci a ${h(meseNome(o.mese, true))}</h2>
    <div class="nhFl"><b class="su">+${o.nuovi}</b><span class="tr"><i style="width:${q(o.nuovi).toFixed(1)}%;background:#3ccf74"></i></span><span>${o.nuovi === 1 ? "nuovo" : "nuovi"}</span></div>
    <div class="nhFl"><b class="giu">−${o.persi}</b><span class="tr"><i style="width:${q(o.persi).toFixed(1)}%;background:#ff5d52"></i></span><span>non ${o.persi === 1 ? "ha" : "hanno"} ancora rinnovato</span></div></section>`;
}
// andamento: linea con area, l'ultimo punto (settimana in corso) è vuoto
function svgAndamento(sett, col) {
  const picco = Math.max(1, ...sett.map((x) => x.n)), da = sett.findIndex((x) => x.n >= picco * .25), s = da > 0 ? sett.slice(da) : sett;
  if (s.length < 2) return "";
  const min = Math.min(...s.map((x) => x.n)) * .8, X = (i) => 4 + (i / (s.length - 1)) * 132, Y = (n) => 40 - ((n - min) / Math.max(1, picco - min)) * 32;
  const pt = s.map((x, i) => [X(i).toFixed(1), Y(x.n).toFixed(1)]), id = `nhg${col.slice(1)}`, inC = s[s.length - 1].inCorso, piene = inC ? pt.slice(0, -1) : pt, u = pt[pt.length - 1], pu = piene[piene.length - 1];
  return `<svg class="nhAnd" aria-hidden="true" width="100%" viewBox="0 0 140 46"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".4"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs><path d="M${piene.map((x) => x.join(" ")).join("L")}L${pu[0]} 46L4 46z" class="nhArea2" fill="url(#${id})"/><path class="nhLinea" pathLength="1" d="M${piene.map((x) => x.join(" ")).join("L")}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>${inC ? `<path d="M${pu.join(" ")}L${u.join(" ")}" stroke="${col}" stroke-width="2" stroke-dasharray="3 4" opacity=".7" class="nhArea2"/>` : ""}<circle class="nhPunto" cx="${u[0]}" cy="${u[1]}" r="3.6" fill="${inC ? "#1a1a1d" : col}" stroke="${col}" stroke-width="2"/></svg>`;
}
function htmlNumeri(c) {
  if (!(c.vede || {}).soci) return "";
  const apri = puoStaff("statistiche"), soci = typeof c.soci === "number", conf = confronto(c.presenzeMese, c.presenzePrec), gg = Number(String(c.oggi || oggi()).slice(8, 10));
  const pres = `<div class="nhC nhNumero"><span>Presenze del mese</span><b class="nhGrosso">${c.presenzeMese}</b>${svgAndamento(c.settimane || [], "#ffc23d")}<small>${conf ? `${conf} sul mese scorso` : `in media ${Math.round(c.presenzeMese / Math.max(1, gg))} al giorno`}</small></div>`;
  if (!vedeConti()) return `<div class="nhDue nhUno">${pres}</div>`;
  return `<div class="nhDue"><${apri ? 'button type="button" data-act="ckApri" data-to="statistiche"' : "div"} class="nhC nhNumero"><span>Soci abbonati</span><b class="nhGrosso">${soci ? c.soci : c.attivi}</b>${svgAndamento((soci ? c.sociSett : c.attiviSett) || [], "#fd7205")}<small>${soci ? c.sociScadenze7 : c.scadenze7} in scadenza in 7 giorni</small></${apri ? "button" : "div"}>
    ${pres}</div>`;
}
// quadranti della salute del box: arco colorato, verde / giallo / rosso con le stesse soglie delle schede sotto
function svgQuadrante(q, col) {
  const L = 141.4; return `<svg aria-hidden="true" viewBox="0 0 110 62"><path d="M10 56A45 45 0 0 1 100 56" fill="none" stroke="#333" stroke-width="10" stroke-linecap="round"/>${q > 0 ? `<path class="giro" d="M10 56A45 45 0 0 1 100 56" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(Math.min(1, q) * L).toFixed(1)} ${L * 2}" style="--l:${(Math.min(1, q) * L).toFixed(1)}"/>` : ""}</svg>`;
}
function htmlSalute(k) {
  if (!k || !k.mrr) return "";
  const V = "#3ccf74", G = "#ffc23d", R = "#ff5d52", v = [], pc = (x) => `${(Math.round(x * 1000) / 10).toString().replace(".", ",")}%`;
  const mg = k.margine && k.margine.anno && k.margine.anno.E ? (k.margine.anno.E - k.margine.anno.U) / k.margine.anno.E : null, ch = k.churnMedio, ca = k.cassa && k.cassa.mesi != null ? k.cassa.mesi : null;
  const uscita = k.spesaVera || (k.cassa && k.cassa.uscitaMese), spese = uscita ? k.mrr.cent / uscita : null;
  const mese = (m) => new Date(`${m}-15T12:00:00`).toLocaleDateString("it-IT", { month: "long" }), chiusi = k.mesiChurn || [];
  v.push(["Ricorrente", `${migl(k.mrr.cent)} €`, spese === null ? "al mese" : `copre il ${Math.round(spese * 100)}% delle spese`, spese === null ? 1 : spese / 1.5, spese === null ? "#fd7205" : spese >= 1 ? V : spese >= .8 ? G : R]);
  if (ch != null) v.push(["Abbandoni", pc(ch), chiusi.length === 1 ? `soci persi a ${mese(chiusi[0])}` : "soci persi al mese", ch / .12, ch > .08 ? R : ch > .05 ? G : V]);
  if (mg !== null) v.push(["Margine", pc(mg), `nel ${k.oggi.slice(0, 4)}`, Math.max(.02, mg / .4), mg < 0 ? R : mg < .1 ? G : V]);
  if (ca !== null) v.push(["Cassa", (Math.round(ca * 10) / 10).toString().replace(".", ","), "mesi di autonomia", ca / 6, ca < 2 ? R : ca < 4 ? G : V]);
  return `<section class="nhC nhSalute" aria-label="Salute del box"><h2>Salute del box</h2><div>${v.map(([n, x, s, q, col]) => `<div class="nhQuad">${svgQuadrante(q, col)}<b>${x}</b><span>${n}</span><small>${s}</small></div>`).join("")}</div></section>`;
}
// la pillola apre l'elenco con gli stessi 30 giorni del suo numero
azioni.nhRicontatta = (el) => { S.cache.ricGiorni = 30; S.cache.ric = null; azioni.ckApri(el); };
function htmlDaFare(c) {
  const v = c.vede || {}, p = [], rate = (c.rateScadute || 0) + (((S.cache.rateAp || {}).lista) || []).length, cassa = puoStaff("cassa");
  const n = alBoxN();
  p.push(`<button type="button" class="nhBox" data-act="vai" data-to="alBox"${n === null ? " hidden" : ""}><i></i><b>${n === null ? "" : n}</b> al box</button>`);
  if (puoStaff("modUtenti") && S.daApprovare) p.push(`<button type="button" class="warn" data-act="vai" data-to="daApprovare"><b>${S.daApprovare}</b> da approvare</button>`);
  if (puoStaff("certificati") && S.certDaVerificare) p.push(`<button type="button" class="warn" data-act="vai" data-to="certVerifica"><b>${S.certDaVerificare}</b> ${S.certDaVerificare === 1 ? "certificato" : "certificati"}</button>`);
  if (S.richiesteNuove) p.push(`<button type="button" class="warn" data-act="vai" data-to="richiesteSito"><b>${S.richiesteNuove}</b> dal sito</button>`);
  if (v.rate && rate) p.push(`<button type="button" class="bad" ${cassa ? 'data-act="ckApri" data-to="rate"' : "disabled"}><b>${rate}</b> ${rate === 1 ? "rata scaduta" : "rate scadute"}</button>`);
  if (v.rate && c.contrattiFermi) p.push(`<button type="button" class="bad" ${cassa ? 'data-act="ckApri" data-to="rate"' : "disabled"}><b>${c.contrattiFermi}</b> ${c.contrattiFermi === 1 ? "addebito fermo" : "addebiti fermi"}</button>`);
  if (v.ricontatti && c.scaduti30) p.push(`<button type="button" class="warn" ${cassa ? 'data-act="nhRicontatta" data-to="ricontatti"' : "disabled"}><b>${c.scaduti30}</b> da ricontattare</button>`);
  return `<div class="nhFare" role="group" aria-label="Da fare oggi">${p.join("")}</div>`;
}
// nei dettagli via il riquadro dei soli incassi dell'app (le entrate sono già tutte nel totale) e autonomia di cassa sulle spese vere
function senzaIncassiApp(html) {
  const t = document.createElement("template"); t.innerHTML = html;
  const k = S.cache.kpi;
  if (k && k.spesaVera) t.content.querySelectorAll(".stack.small .riga").forEach((x) => {
    const sp = x.querySelector("span"); if (!sp || sp.textContent !== "Uscite di un mese") return;
    sp.textContent = "Spese fisse stimate";
    x.insertAdjacentHTML("afterend", `<div class="riga tra"><span>Uscite vere, media ultimi 3 mesi</span><b>${eurI(k.spesaVera)}</b></div>`);
    const info = x.closest(".card").querySelector(".infoTesto"); if (info) info.textContent = "Per quanti mesi il box pagherebbe le sue spese se da domani non entrasse più niente: cassa disponibile diviso la media delle uscite vere del gestionale negli ultimi 3 mesi chiusi. Sopra, per confronto, le spese fisse stimate.";
  });
  t.content.querySelectorAll(".kpi > div").forEach((x) => { const l = x.querySelector(".small.muted"); if (!l) return;
    if (/^(Incassi del mese|Presenze del mese|Da ricontattare|Gestionale)/.test(l.textContent)) { x.remove(); return; }
    // il totale è già in alto: qui di chi si tratta
    const rip = (S.cache.crusc || {}).ripartizione;
    if (/^(Soci abbonati|Abbonati attivi)$/.test(l.textContent) && rip) {
      const riga = (n, t) => `<span style="display:flex;justify-content:space-between"><span>${t}</span><b style="font-size:inherit">${n}</b></span>`;
      l.textContent = "Chi sono i soci abbonati"; x.querySelector("b").textContent = rip.soci;
      [...x.children].slice(2).forEach((y) => y.remove());
      x.insertAdjacentHTML("beforeend", `<span class="tiny muted" style="display:flex;flex-direction:column;gap:3px;margin-top:4px">${TIPI_ABB.filter((y) => rip[y[0]]).map((y) => riga(rip[y[0]], y[1])).join("")}${rip.sospesi ? riga(rip.sospesi, "Sospesi, non contati") : ""}</span>`);
      return;
    }
    // se un mese fa non c'era quasi niente il confronto non dice nulla
    const q = x.querySelector(".tiny.muted"), pc = q && /^[▲▼] (\d+)% sullo stesso periodo/.exec(q.textContent);
    if (pc && Number(pc[1]) > 300) q.textContent = "un mese fa l'app era appena partita";
  });
  // già in alto anche gli iscritti da approvare: qui restano le spiegazioni e le tabelle
  const kp = t.content.querySelector(".kpi");
  const tit = t.content.querySelector(".infoBlocco > h2"); if (tit && tit.firstChild) tit.firstChild.textContent = "Nel dettaglio";
  if (kp) while (kp.previousElementSibling) kp.previousElementSibling.remove();
  return `<div class="nhDett">${t.innerHTML}</div>`;
}
function htmlCockpitNuovo(vecchio) {
  const c = S.cache.crusc || {}, pz = (fn) => { try { return fn(); } catch (e) { console.error(e); return ""; } };
  const ora = new Date(S.cache.cruscIl || Date.now()).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  if (!vedeConti()) return `<div class="nh nhCk">${pz(() => htmlDaFare(c))}${pz(htmlRiempimento)}${pz(htmlScorciatoie)}${pz(() => htmlNumeri(c))}</div>`;
  return `<div class="nh nhCk">${pz(() => htmlDaFare(c))}${pz(htmlScorciatoie)}${pz(() => htmlEntrate(c))}${pz(() => ((c.vede || {}).incassi ? htmlAnno(S.cache.kpi) : ""))}${pz(() => htmlNumeri(c))}${pz(() => htmlFlusso(S.cache.kpi))}${pz(() => htmlSalute(S.cache.kpi))}
    <button type="button" class="nhC nhTuttiDett" data-act="nhDettagli" aria-expanded="${!!S.cache.ckDett}"><span><b>Tutti i dettagli</b><br>Grafici, tabelle e spiegazioni · aggiornato alle ${ora}</span>${icona("chev")}</button></div>
    ${S.cache.ckDett ? senzaIncassiApp(vecchio) : ""}`;
}
azioni.nhDettagli = () => { S.cache.ckDett = !S.cache.ckDett; vibra(); ridisegna(); const d = document.querySelector("#app .nhDett"); if (d && !fermo() && !LEGGERO) d.animate([{ opacity: 0, transform: "translateY(-14px)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: "cubic-bezier(.2,.8,.2,1)" }); };
function vestiStaff() {
  if (staffVestito || !staff() || !schermi.cockpit || !schermi.oggi || !schermi.altro) return;
  staffVestito = true;
  const vesti = (nome, f) => { const d = schermi[nome], o = { carica: d.carica, html: d.html }; f(d, o); };
  const sicuro = (fn, se) => { try { return fn(); } catch (e) { console.error(e); return se; } };
  vesti("cockpit", (d, o) => {
    d.carica = async (...a) => {
      if (!attiva()) return o.carica(...a);
      await o.carica(...a);
      if (!vedeConti()) S.cache.ckPal = await leggi("palinsesto", { dal: oggi(), giorni: 8 }) || S.cache.ckPal;
      unisciEntrate(S.cache.crusc, S.cache.kpi);
      cockpitIl = Date.now();
      contaAlBox();
    };
    d.html = (...a) => (attiva() ? sicuro(() => htmlCockpitNuovo(o.html(...a)), o.html(...a)) : o.html(...a));
  });
  vesti("oggi", (d, o) => {
    d.carica = async (...a) => { if (suPc() && !S.cache.sPalDal) { S.cache.sPalDal = lunediOra(); S.cache.sPal = null; } return o.carica(...a); };
    d.html = (...a) => {
      const html = o.html(...a);
      if (!attiva()) return html;
      return sicuro(() => {
        const t = document.createElement("template"); t.innerHTML = html;
        if (suPc()) {
          const su = []; for (const x of t.content.children) { if (x.matches(".giorni") || x.querySelector('[data-act="sPalSettimana"]')) break; su.push(x.outerHTML); }
          return `<div class="pcSu">${su.join("")}</div>${htmlSettPc(settDi(S.cache.sPal, S.cache.sPalDal || lunediOra()), true)}`;
        }
        // via la riga delle settimane; il calendario per le date lontane (anche passate) va accanto al giorno
        const freccia = t.content.querySelector('[data-act="sPalSettimana"]'), riga = freccia && freccia.parentElement;
        const titolo = t.content.querySelector(".giorni + .riga");
        if (riga && titolo) {
          const cal = riga.querySelector("label"), torna = riga.querySelector('[data-act="sPalOggi"]');
          const lato = document.createElement("div"); lato.className = "riga"; lato.style.gap = "8px";
          if (torna) { torna.removeAttribute("style"); torna.className = "btn sm ghost"; lato.appendChild(torna); }
          [...titolo.children].slice(1).forEach((x) => lato.appendChild(x));
          if (cal) lato.appendChild(cal);
          titolo.appendChild(lato); riga.remove();
        }
        t.content.querySelectorAll(".giorno").forEach((b) => { if (numGiorno(b.dataset.d) === 1) b.querySelector("small").textContent = giornoLungo(b.dataset.d).split(" ").pop(); });
        return t.innerHTML;
      }, html);
    };
  });
  vesti("altro", (d, o) => {
    d.html = (...a) => {
      if (!permesso()) return o.html(...a);
      return `<div class="lista">${righe()}</div>${o.html(...a)}`;
    };
  });
}

// ── barra in alto e menu in basso ──
// dischi da bilanciere con la scritta incisa tra il bordo e il centro, come sui bumper veri
const disco = (id, x, y, R, c, scuro, giro) => { const t = R * .575, corpo = R * .235; return `<g transform="translate(${x} ${y})"><circle r="${R}" fill="${c}"/><circle r="${R * .8}" fill="none" stroke="${scuro}" stroke-width="${R * .072}"/><g transform="rotate(${giro})" fill="#fff" fill-opacity=".3" font-family="Barlow Condensed, sans-serif" font-weight="800" font-size="${corpo}" letter-spacing="${corpo * .1}" text-anchor="middle"><path id="${id}" d="M${-t} 0A${t} ${t} 0 0 1 ${t} 0A${t} ${t} 0 0 1 ${-t} 0" fill="none"/><text><textPath href="#${id}" startOffset="25%">GROSSBOX</textPath></text><text><textPath href="#${id}" startOffset="75%">GROSSBOX</textPath></text></g><circle r="${R * .42}" fill="${scuro}"/><circle r="${R * .16}" fill="#101012"/></g>`; };
const FONDO = `<svg aria-hidden="true" viewBox="0 0 390 896" preserveAspectRatio="xMidYMid slice">${disco("nhD1", 362, 150, 150, "#f06a00", "#9a3a00", -72)}${disco("nhD2", 20, 470, 190, "#5b5c63", "#34353a", 78)}${disco("nhD3", 330, 860, 150, "#a64700", "#642a00", -38)}</svg>`;
let pezzi = {};
const metti = (top, sel, html) => { if (pezzi[sel] !== html) { pezzi[sel] = html; top.querySelector(sel).innerHTML = html; } };
// i titoli lunghi si rimpiccioliscono quanto basta per leggersi interi accanto al logo
function stringiTitolo(top) {
  const b = top.querySelector(".nhTit b"); if (!b) return;
  b.style.fontSize = "";
  let px = parseFloat(getComputedStyle(b).fontSize) || 25;
  b.style.whiteSpace = "";
  while (b.scrollWidth > b.clientWidth && px > 16) b.style.fontSize = `${--px}px`;
  if (b.scrollWidth > b.clientWidth) b.style.whiteSpace = "normal";
}
window.addEventListener("resize", () => { const t = document.getElementById("top"); if (t && document.body.classList.contains("nuova")) stringiTitolo(t); });
function chrome(def, voci, top, nav) {
  if (def.nav === false || !voci.length) { spegni(); return false; }
  const b = document.body, st = staff(), casa = S.schermo === (st ? "cockpit" : soloGare() ? "gare" : "homeSocio"), VOCI = vociOra(), tab = tabOra(def), u = S.utente, av = S.avvisi || {};
  stile();
  b.classList.add("nuova"); segnaPc(); b.classList.toggle("nhLite", LEGGERO); b.classList.toggle("nhCasa", casa); b.classList.toggle("nhStaff", st); b.classList.remove("no-nav");
  let f = document.getElementById("nhFondo");
  if (!f) { f = document.createElement("div"); f.id = "nhFondo"; f.innerHTML = FONDO; b.insertBefore(f, b.firstChild); }
  dataInAlto = oggi();
  const n = daLeggere(), pal = !st && (av.certificatoScaduto || av.tesseramentoScaduto);
  const sin = def.indietro ? `<button type="button" class="nhTondo" data-act="vai" data-to="${h(def.indietro)}" aria-label="Indietro">${icona("back")}</button>` : `<img src="${LOGO}" alt="GrossBox" width="90" height="56">`;
  const tit = `<b>${casa ? `Ciao ${h(u.alias || u.nome)}` : h(def.titolo || "")}</b>${casa ? `<span>${st ? "Staff · " : ""}${h(maiusc(giornoLungo(oggi())))}</span>` : ""}`;
  const io = `${imgSicura(u.foto) ? `<img src="${imgSicura(u.foto)}" alt="">` : h(iniziali(u))}${pal ? "<i></i>" : ""}`;
  if (!top.querySelector(".nhSin")) {
    top.innerHTML = `<div class="nhSin"></div><div class="nhTit"></div><button type="button" class="nhTondo nhVetro" data-act="tab" data-to="news"></button><button type="button" class="nhTondo nhIo" data-act="tab" data-to="profilo"></button>`;
    pezzi = {};
  }
  const camp = top.querySelector(".nhVetro"), mio = top.querySelector(".nhIo");
  camp.style.display = st || soloGare() ? "none" : ""; mio.style.display = soloGare() ? "none" : "";   // la campanella serve solo ai soci
  metti(top, ".nhSin", sin); metti(top, ".nhTit", tit); stringiTitolo(top); metti(top, ".nhIo", io);
  // staff: le iniziali aprono Altro; all'area utente si passa tenendo premuto Altro
  if (st) { mio.dataset.to = "altro"; mio.setAttribute("aria-label", "Altro"); }
  else { mio.dataset.to = "profilo"; metti(top, ".nhVetro", `${svg(I_CAMPANA, 22)}${n ? "<i></i>" : ""}`);
  top.querySelector(".nhIo").setAttribute("aria-label", `Profilo${pal ? ", c'è qualcosa da sistemare" : ""}`);
  top.querySelector(".nhVetro").setAttribute("aria-label", `News${n ? `, ${n} da leggere` : ""}`); }
  nav.hidden = false; nav.classList.remove("fitta");
  // il menu si costruisce una volta sola: così l'indicatore scorre da una voce all'altra
  if (!nav.querySelector(".nhInd") || nav.dataset.voci !== VOCI.map((v) => v.id).join()) {
    nav.dataset.voci = VOCI.map((v) => v.id).join();
    nav.style.setProperty("--nhN", VOCI.length); nav.style.maxWidth = VOCI.length < 4 ? "340px" : ""; nav.classList.toggle("nhTante", VOCI.length > 5);
    nav.innerHTML = `<div class="nhInd"></div>${VOCI.map((v) => (v.id === "porta" ? `<button type="button" class="nhPorta" data-act="nhPorta" aria-label="Apri la porta"><i>${svg(I_PORTA, 28)}</i><em>Porta</em></button>` : v.id === "wodtv" ? `<button type="button" class="nhTv" data-act="tab" data-to="wodtv"><i>${icona("tv")}</i><span class="pallino" hidden></span><em>${v.nome}</em></button>` : `<button type="button" data-act="tab" data-to="${v.id}">${svg(BARRA[v.id.startsWith("altro") && isStaff(u) && !u.soloGare ? "cambioArea" : v.icona || "casa"] || "", 25)}<span class="pallino" hidden></span><span>${v.nome}</span></button>`)).join("")}`;
  }
  const qui = VOCI.findIndex((v) => v.id === tab), ind = nav.querySelector(".nhInd");
  ind.classList.toggle("no", qui < 0 || tab === "wodtv"); // il pulsante tondo si accende da solo
  if (qui >= 0) ind.style.transform = `translateX(${qui * 100}%)`;
  nav.querySelectorAll("button[data-to]").forEach((x) => {
    x.dataset.to === tab ? x.setAttribute("aria-current", "page") : x.removeAttribute("aria-current");
    const v = voci.find((y) => y.id === x.dataset.to);
    x.querySelector(".pallino").hidden = !(v && v.pallino);
  });
  segnaPorta(); scorsa();
  return true;
}
// staff: tenendo premuto Altro si sceglie tra area staff e area utente (un tocco breve apre Altro come sempre)
function scegliArea() {
  const st = staff();
  const voce = (area, qui, ic, nome, sotto) => `<button type="button" class="nhArea${qui ? " qui" : ""}" data-act="${qui ? "chiudiPopup" : "cambiaArea"}" data-area="${area}" ${qui ? 'aria-current="true"' : ""}><i>${icona(ic)}</i><span><b>${nome}</b><small>${sotto}</small></span>${qui ? "<em>Sei qui</em>" : icona("chev")}</button>`;
  popup({ titolo: "Dove vuoi andare?", corpo: `<div class="nhAree">${voce("staff", st, "cockpit", "Staff", "Cockpit, classi, utenti e cassa")}${voce("socio", !st, "user", "Utente", "Le tue classi, il WOD e il badge")}</div>` });
}
const TIENI = 480;
let tieni = null, inghiotti = 0;
const voceCambio = (t) => (attiva() && isStaff(S.utente) && !S.utente.soloGare && t && t.closest ? t.closest('#nav [data-to="altro"], #nav [data-to="altroSocio"]') : null);
const lascia = () => { if (!tieni) return; clearTimeout(tieni.t); tieni.b.classList.remove("nhTieni"); tieni = null; };
document.addEventListener("pointerdown", (e) => {
  lascia(); inghiotti = 0;
  const b = voceCambio(e.target);
  if (!b || e.button > 0 || e.isPrimary === false) return;
  b.classList.add("nhTieni"); bloccaSelezione();
  tieni = { b, x: e.clientX, y: e.clientY, t: setTimeout(() => {
    lascia(); inghiotti = Infinity; vibra("MEDIUM");
    scegliArea();
  }, TIENI) };
});
// il tocco che finisce quando la finestra è già aperta non deve premere altro
["pointerup", "pointercancel"].forEach((t) => document.addEventListener(t, () => { lascia(); if (inghiotti === Infinity) inghiotti = performance.now() + 450; }));
document.addEventListener("pointermove", (e) => { if (tieni && Math.hypot(e.clientX - tieni.x, e.clientY - tieni.y) > 12) lascia(); }, { passive: true });
document.addEventListener("click", (e) => { if (inghiotti && performance.now() < inghiotti) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
document.addEventListener("contextmenu", (e) => { if (voceCambio(e.target)) e.preventDefault(); });
function spegni() {
  const b = document.body;
  if (!b.classList.contains("nuova")) return;
  b.classList.remove("nuova", "nhLite", "nhCasa", "nhScorsa", "nhStaff");
  const f = document.getElementById("nhFondo"); if (f) f.remove();
  const s = document.getElementById("nhScia"); if (s) s.remove();
}
const scorsa = () => document.body.classList.toggle("nhScorsa", window.scrollY > 6);
window.addEventListener("scroll", () => { if (document.body.classList.contains("nuova")) scorsa(); }, { passive: true });

// ── cambio schermata: quella vecchia esce, quella nuova entra dal lato giusto ──
// mentre una schermata sta entrando i dati nuovi aspettano: ridisegnare a metà interromperebbe l'animazione
let finoA = 0;
const quieto = () => { const m = attiva() ? finoA - performance.now() : 0; return m > 0 ? new Promise((ok) => setTimeout(ok, m)) : undefined; };
let settX = null, vaiVisto = -1, entra = 0, daSchermo = "", daPosto = null;
const posto = (s) => { const d = schermi[s] || {}; const V = vociOra(), i = V.findIndex((v) => v.id === (tabOra(d) || s)); return (i < 0 ? V.length : i) + (d.indietro ? 0.5 : 0); };
function prima(main) {
  vestiStaff();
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
  s.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${Math.max(0, window.innerHeight - r.top)}px;overflow:hidden;z-index:1;will-change:transform,opacity`;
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
  if (!attiva()) { entra = 0; return; }
  const o = main.querySelector(".nhOre"); if (o && S.cache.hOreX) { const [g, x] = S.cache.hOreX.split("|"); if (g === o.dataset.g) o.scrollLeft = Number(x); }
  const w = main.querySelector(".nhSett"); if (w) w.scrollLeft = !entra && settX && settX.g === w.dataset.g ? settX.x : Number(w.dataset.p) * (w.clientWidth + 6);
  portaMenu(); segnaPorta();
  if (S.schermo === "news") segnaLette();
  if (S.schermo === "homeSocio" || S.schermo === "news") { const c = document.querySelector("#top .nhVetro"), n = daLeggere(); if (c && c.isConnected && document.querySelector("#top .nhSin")) { metti(document.getElementById("top"), ".nhVetro", `${svg(I_CAMPANA, 22)}${n ? "<i></i>" : ""}`); c.setAttribute("aria-label", `News${n ? `, ${n} da leggere` : ""}`); } }
  if (S.schermo === "palinsesto" || S.schermo === "oggi") preparaGiorni();
  const calma = fermo();
  if (entra) {
    const v = entra === 2 ? 0 : entra; entra = 0;
    if (calma) return;
    main.animate([{ opacity: 0, transform: v ? `translateX(${v * 36}px)` : "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 260, delay: 40, fill: "backwards", easing: "cubic-bezier(.2,.8,.2,1)" });
    const nh = main.querySelector(".nh"); finoA = performance.now() + (nh ? (nh.classList.contains("nhCk") ? 1500 : 950) : 420); if (nh && nh.classList.contains("nhCk")) { ckViste = new Set(); if (LEGGERO) return; animaCockpit(nh, true); } else if (nh) { nh.classList.add("anima"); contaRitmo(nh); }
    if (S.schermo === "homeSocio" || S.schermo === "abbonamento") animaAbbo(main);
    if (S.schermo === "altroSocio" || S.schermo === "altro") [...main.querySelectorAll(".lista > *")].slice(0, 12).forEach((x, i) => x.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 250, delay: 70 + Math.min(i, 9) * 30, easing: "ease-out", fill: "backwards" }));
    return;
  }
  // numeri aggiornati mentre si guarda il Cockpit: le schede già viste restano ferme, quelle più in basso si animeranno arrivandoci
  const ck = S.schermo === "cockpit" && !calma && !LEGGERO && main.querySelector(".nhCk"); if (ck) animaCockpit(ck, false);
  // il pulsante "Prenota" diventa la scheda della classe (si ridisegna solo dopo la conferma del server)
  const k = main.querySelector(".nhPosto");
  if (!k || !daPosto || daPosto.k === k.dataset.k) return;
  if (k.dataset.k === "pren") vibra("MEDIUM");
  if (calma) return;
  const r = k.getBoundingClientRect(), p = daPosto.r;
  if (k.dataset.k === "pren") {
    k.animate([{ transform: `translate(${p.left - r.left}px, ${p.top - r.top}px) scale(${p.width / r.width}, ${p.height / r.height})`, opacity: .7 }, { transform: "none", opacity: 1 }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)" }).id = "nasce";
    k.style.transformOrigin = "0 0"; k.classList.add("anima"); finoA = performance.now() + 800;
  } else k.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 250, easing: "ease-out" });
}
// ── animazioni del Cockpit: solo trasformazioni e opacità, una volta per visita, scheda per scheda ──
let ckViste = new Set(), ckOcchio = null;
const chiaveScheda = (x) => (x.className.match(/\bnh(?!C\b)\w+/) || ["x"])[0];
const NUMERI_CK = ".nhEntr .nhGrosso,.nhNumero .nhGrosso,.nhRiempS .nhGrosso,.nhAnnoT>span,.nhAnnoN b,.nhFl>b,.nhQuad>b";
function contaSu(el, dura = 750) {
  const fine = el.textContent, m = /^([−+-]?)([\d.]+)(,\d+)?(.*)$/.exec(fine);
  if (!m) return;
  const dec = m[3] ? m[3].length - 1 : 0, v = Number(m[2].replace(/\./g, "") + (m[3] || "").replace(",", ".")), via = performance.now();
  if (!(v > 1)) return;
  let scritto = "";
  const passo = (ora) => {
    if (!el.isConnected) return;
    const q = Math.min(1, Math.max(0, (ora - via) / dura)), x = q >= 1 ? fine : `${m[1]}${(v * (1 - (1 - q) ** 3)).toLocaleString("it-IT", { minimumFractionDigits: dec, maximumFractionDigits: dec })}${m[4]}`;
    if (x !== scritto) el.textContent = scritto = x;
    if (q < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
function svela(x) {
  if (!x.isConnected || !x.classList.contains("attende")) return;   // intanto si è cambiata schermata
  ckViste.add(chiaveScheda(x)); x.classList.remove("attende"); x.classList.add("anima");
  x.parentElement.querySelectorAll(NUMERI_CK).forEach((n) => { if (x.contains(n)) contaSu(n); });
}
function animaCockpit(nh, primo) {
  if (ckOcchio) ckOcchio.disconnect();
  ckOcchio = null;
  if (typeof IntersectionObserver !== "function") return;
  const giu = window.innerHeight, schede = [...nh.children].filter((x) => !ckViste.has(chiaveScheda(x)) && (primo || x.getBoundingClientRect().top > giu));
  if (!schede.length) return;
  schede.forEach((x) => x.classList.add("attende"));
  let coda = 0;
  ckOcchio = new IntersectionObserver((l) => l.filter((e) => e.isIntersecting).forEach((e) => {
    ckOcchio && ckOcchio.unobserve(e.target);
    const ora = performance.now(), t = Math.max(0, coda - ora); coda = ora + t + 70;
    t ? setTimeout(() => svela(e.target), t) : svela(e.target);
  }), { threshold: .12, rootMargin: "0px 0px -7% 0px" });
  schede.forEach((x) => ckOcchio.observe(x));
}
// la scheda appena cambiata con un tocco (altro mese, altro giorno) si rianima da sola
const rianima = (x, numeri = 380) => { if (!x || !x.parentElement || fermo() || LEGGERO) return; x.classList.add("anima", "tocco"); x.parentElement.querySelectorAll(NUMERI_CK).forEach((n) => { if (x.contains(n)) contaSu(n, numeri); }); };
function contaRitmo(nh) {
  const t = nh.querySelector(".nhNum"), fine = t ? Number(t.dataset.v) : 0;
  if (!t || !fine) return;
  const via = performance.now() + 240, dura = 600;
  let scritto = "";
  const passo = (ora) => {
    if (!t.isConnected) return;
    const q = Math.min(1, Math.max(0, (ora - via) / dura));
    const x = q >= 1 ? numRitmo(fine) : (fine * (1 - (1 - q) ** 2)).toFixed(1).replace(".", ",");
    if (x !== scritto) t.textContent = scritto = x;
    if (q < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}

// ── righe in Altro: area staff (nel menu nuovo non c'è più il pulsante) e interruttore della prova ──
function righe() {
  if (!permesso()) return "";
  const on = attiva();
  return `${on && isStaff(S.utente) && !staff() ? `<button class="el" data-act="cambiaArea" data-area="staff"><span class="elIco">${icona("cambioArea")}</span><div class="cosa"><b>Area staff</b><span class="small muted">Passa agli strumenti dello staff</span></div>${icona("chev", "chev")}</button>` : ""}
    ${on && staff() ? `
    <button class="el" data-act="nhNovita2"><span class="elIco">${icona("news")}</span><div class="cosa"><b>Novità della versione 2.0</b><span class="small muted">GrossBox 2.0${VERSIONE_WEB ? ` · ${h(VERSIONE_WEB)}` : ""}</span></div>${icona("chev", "chev")}</button>` : ""}`;
}
// ── versione 2.0: le novità sono solo per lo staff (31/12/2026): si aprono da sole una volta, poi si ritrovano in Altro ──
const VISTA_20 = "gbNovita20", vista20 = () => { try { return localStorage.getItem(VISTA_20) || ""; } catch (e) { return "tutto"; } };
const NOVITA_20 = {
  socio: [["casa", "La Home dice tutto", "La tua settimana, il ritmo degli allenamenti e la prossima classe appena apri l'app."], ["cal", "Prenoti in un tocco", "Scegli l'ora direttamente dalla Home, senza cercarla nel palinsesto."], ["porta", "La porta quando serve", "Se hai un posto prenotato, il pulsante arancione compare da 30 minuti prima dell'orario."], ["wod", "Il tuo badge in vista", "Classi fatte nell'anno e quante ne mancano al livello dopo."]],
  staff: [["cockpit", "Un Cockpit nuovo", "I numeri importanti subito, il resto scorrendo."], ["cal", "Quanto sono piene le classi", "Oggi e domani, posto per posto: sai subito dove invitare qualcuno."], ["tv", "WOD TV al centro", "Il comando della TV è il pulsante grande della barra."], ["cambioArea", "Staff o utente", "Tieni premuto Altro per passare da un'area all'altra."]],
};
azioni.nhNovita2 = () => {
  const area = staff() ? "staff" : "socio", ic = (k) => (k === "porta" ? svg(I_PORTA, 26) : k === "tv" ? icona("tv") : svg(BARRA[k], 26));
  try { localStorage.setItem(VISTA_20, `${vista20()} ${area}`.trim()); } catch (e) { /* si riaprirà */ }
  popup({ titolo: "Novità", corpo: `<div class="nhN20"><p class="nhN20T" aria-label="GrossBox 2.0"><span aria-hidden="true">GrossBox</span><b aria-hidden="true">2.0</b></p><div class="nhN20G" aria-hidden="true">${Array.from({ length: 20 }, (_, i) => `<i style="--i:${i};background:${i < 7 ? "#f4f4f2" : i < 14 ? "#ffc23d" : "#fd7205"}"></i>`).join("")}</div>
    <ul>${NOVITA_20[area].map((x) => (area === "staff" && x[0] === "cal" && vedeConti() ? ["cal", "L'anno in un grafico", "Entrate e uscite mese per mese: tocca un mese per vedere i numeri."] : x)).map(([k, t, d], i) => `<li style="--i:${i}"><i>${ic(k)}</i><span><b>${t}</b>${d}</span></li>`).join("")}</ul>
    <button type="button" class="nhPri" data-act="chiudiPopup">Iniziamo</button></div>` });
};
// solo a schermata ferma, sulla Home e senza altre finestre aperte
function forseNovita20() {
  if (!S.utente || !staff() || !due() || !attiva() || vista20().split(" ").includes("tutto") || vista20().split(" ").includes(staff() ? "staff" : "socio") || S.schermo !== S.home || S.utente.passwordTemporanea || (S.avvisi || {}).daFirmare) return;
  if (document.getElementById("velo") || document.visibilityState !== "visible") return;
  azioni.nhNovita2();
}
setInterval(forseNovita20, 3500);
// PC = schermo largo e mouse (non tablet né telefoni girati): si aggiorna da solo se si ridimensiona la finestra
const mqPc = window.matchMedia("(min-width:1024px) and (hover:hover) and (pointer:fine)");
// per ora solo per l'admin (prova)
const segnaPc = () => document.body.classList.toggle("nhPc", mqPc.matches && document.body.classList.contains("nuova") && (S.utente || {}).ruolo === "admin");
if (mqPc.addEventListener) mqPc.addEventListener("change", () => { segnaPc(); if (attiva() && ["oggi", "palinsesto"].includes(S.schermo)) ridisegna(); });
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
#nhFondo svg{width:100%;height:100%;opacity:.2;transition:opacity .25s;will-change:opacity}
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
.nhVetro{background:linear-gradient(150deg,rgba(255,255,255,.17),rgba(22,22,24,.62) 42%,rgba(22,22,24,.68) 72%,rgba(255,255,255,.12));${VETRO}}
.nhIo{background:rgba(255,255,255,.94);color:#111;box-shadow:0 6px 18px rgba(0,0,0,.35)}
.top .nhIo img{width:44px;height:44px;border-radius:50%;object-fit:cover}
.nhIo>i{top:-1px;right:-1px;background:#ff5d52}
body.nuova main{padding-top:6px;padding-bottom:calc(118px + var(--sab))}
.nh{display:flex;flex-direction:column;gap:10px}
.nh button{font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.nh button{transition:transform .12s ease-out}.nh button:active{transform:scale(.97)}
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
.nhRitmo svg{display:block}.nhGiri{position:relative;overflow:hidden}.nhScopri{position:absolute;inset:0;overflow:hidden}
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
.nhPren{position:relative;overflow:hidden;border-radius:28px;padding:14px 18px;color:#111;display:flex;flex-direction:column;gap:12px;background:linear-gradient(150deg,#f6a05b,#ec6c08 45%,#ef7010);${VETRO}}
.nhAnello{position:absolute;top:-22px;right:-46px;transform:translateZ(0)}
.nhSin{flex:none}
body.nuova .top .nhSin img{width:clamp(70px,23vw,92px);height:auto;aspect-ratio:1.55;object-fit:cover;max-width:none;margin:-4px 0 -4px -4px;border-radius:0}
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
.nhMeda{position:relative;overflow:hidden;width:100%;text-align:left;padding:16px 18px 12px;display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:18px;row-gap:12px;align-items:center;cursor:pointer;background:#1a1a1d;background:radial-gradient(circle at 70px 72px,color-mix(in srgb,var(--luce) 34%,transparent),transparent 150px),#1a1a1d}
.nhMedaI{position:relative;display:block;line-height:0;filter:drop-shadow(0 10px 18px rgba(0,0,0,.55))}
.nhMedaI .mdl.spento{opacity:.55}
.nhMedaI::after{content:"";position:absolute;inset:0;clip-path:polygon(50% 2%,95% 23%,95% 69%,50% 91%,5% 69%,5% 23%);background:linear-gradient(115deg,transparent 42%,rgba(255,255,255,.75) 50%,transparent 58%) no-repeat;background-size:300% 100%;background-position:130% 0;pointer-events:none}
.nhMedaT{min-width:0;display:flex;flex-direction:column;gap:3px}.nhMedaT small{font-size:14px;font-weight:600;color:#c4c4c0}
.nhMedaT .nome{font:700 50px/.92 var(--display);text-transform:uppercase;color:var(--luce);overflow-wrap:anywhere}.nhMedaT .nome:not(:empty){letter-spacing:.01em}
.nhMedaT .n{font-size:15px;color:#d0d0cc}.nhMedaT .n b{font:700 24px/1 var(--display);color:#f4f4f2}
.nhMedaP{grid-column:1/-1;display:flex;flex-direction:column;gap:9px;font-size:15px;line-height:1.3;color:#d0d0cc}.nhMedaP b{color:#f4f4f2}
.nhMeda.quasi{box-shadow:inset 0 0 0 1.5px var(--poi),inset 0 1px 0 rgba(255,255,255,.09)}.nhMeda.quasi .nhMedaP b{color:var(--poi)}
.nhPerc{display:block;height:auto}
.anima .nhMedaI{animation:nhMedaE .6s cubic-bezier(.2,1.3,.4,1) .2s backwards}.anima .nhMedaI::after{animation:nhMedaL .9s ease-in-out .75s}
@keyframes nhMedaE{from{opacity:0;transform:scale(.6) rotate(-14deg)}}@keyframes nhMedaL{to{background-position:-30% 0}}
.nhRate{width:100%;text-align:left;padding:14px 18px;display:flex;flex-direction:column;gap:12px;cursor:pointer}.nhRateT{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:14px;color:#d0d0cc}.nhRateT b{font:700 24px/1 var(--display);text-transform:uppercase;color:#f4f4f2}.nhRate.male .nhRateT span{color:#ff8a80}
.nhAree{display:flex;flex-direction:column;gap:12px}
.nhArea{width:100%;min-height:84px;padding:14px 18px;border:0;border-radius:24px;background:#2b2b2f;box-shadow:inset 0 1px 0 rgba(255,255,255,.14);color:#f4f4f2;display:flex;align-items:center;gap:16px;text-align:left;cursor:pointer;font-family:var(--body)}
.nhArea i{flex:none;width:52px;height:52px;border-radius:50%;background:#fd7205;color:#111;display:flex;align-items:center;justify-content:center}.nhArea i svg{width:27px;height:27px}
.nhArea span{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.nhArea b{font:700 28px/1 var(--display);text-transform:uppercase}.nhArea small{font-size:14px;line-height:1.3;color:#c4c4c0}.nhArea>svg{flex:none;width:22px;height:22px;color:#c4c4c0}
.nhArea.qui{background:transparent;box-shadow:inset 0 0 0 1.5px #45454a}.nhArea.qui i{background:#3a3a3f;color:#f4f4f2}.nhArea em{flex:none;font-style:normal;font-size:14px;font-weight:600;color:#ffb06b}
.nhAbbo{--ab:#fd7205;width:100%;display:flex;flex-direction:column;gap:10px;padding:16px 18px 14px;position:relative;overflow:hidden;background:radial-gradient(120% 130% at 100% 100%,rgba(253,114,5,.2),transparent 60%),#1a1a1d}
.nhAbbo.presto{--ab:#ffc23d;background:radial-gradient(120% 130% at 100% 100%,rgba(255,194,61,.2),transparent 60%),#1a1a1d}.nhAbbo.male{--ab:#ff5d52;background:radial-gradient(120% 130% at 100% 100%,rgba(255,93,82,.24),transparent 60%),#1a1a1d}.nhAbbo.pausa{--ab:#9fb4d0;background:radial-gradient(120% 130% at 100% 100%,rgba(159,180,208,.16),transparent 60%),#1a1a1d}
.nhAbT{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}.nhAbT>b{font:700 24px/1.05 var(--display);text-transform:uppercase;min-width:0;overflow-wrap:anywhere}
.nhAbT em{flex:none;font-style:normal;font-weight:600;font-size:14px;line-height:24px;color:#f4f4f2;display:flex;align-items:center;gap:7px}.nhAbT em i{width:9px;height:9px;border-radius:50%;background:#3ccf74}.nhAbbo.presto em i,.nhAbbo.male em i,.nhAbbo.pausa em i{background:var(--ab)}
.nhAbM{display:flex;align-items:flex-end;gap:16px;min-width:0}.nhAbM>span{font-weight:600;font-size:16px;line-height:1.25;color:#d0d0cc;padding-bottom:7px;min-width:0}
.nhAbN{font:700 78px/.82 var(--display);letter-spacing:-2px;color:var(--ab);transform:skewX(-9deg);transform-origin:0 100%;padding:4px 0 3px 2px;flex:none;font-variant-numeric:tabular-nums}.nhAbN.testo{font-size:50px;line-height:.95;letter-spacing:-.5px;text-transform:uppercase}
.nhAbG{display:flex;gap:3px;height:30px;padding:0 5px;position:relative}.nhAbG i{flex:1;min-width:0;background:#38383b;transform:skewX(-14deg);border-radius:1px}.nhAbG i.si{background:var(--c)}.nhAbbo.presto i.si,.nhAbbo.male i.si,.nhAbbo.pausa i.si{background:var(--ab)}
.nhAbF{display:flex;justify-content:space-between;gap:12px;font-size:14px;line-height:1.2;color:#b4b4b0}.nhAbF span+span{color:#f4f4f2;font-weight:600;text-align:right}
.nhAbR{border-top:1px solid rgba(255,255,255,.1);padding-top:10px;font-size:14px;line-height:1.3;color:#d0d0cc}.nhAbbo.male .nhAbR{color:#ff8a80}
.nhAbbo.aspetta i.si{opacity:0}.nhAbbo.corre i.si{animation:nhTacca .26s ease-out calc(.1s + var(--i)*.024s) backwards}
.nhAbbo.corre .nhAbG::after{content:"";position:absolute;inset:0;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.55) 50%,transparent 60%);mix-blend-mode:overlay;transform:translateX(-100%);animation:nhAbL .8s ease-in-out .85s}@keyframes nhAbL{from{transform:translateX(-100%)}to{transform:translateX(100%)}}
.nhAbbo.finito{--ab:#a3a3a0}.nhAbbo.finito em i{background:#77777c}.nhAbbo.corre em i{animation:nhPunto .5s cubic-bezier(.2,1.8,.4,1) .3s backwards}
.nhBig{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:7px}.nhBig i{height:34px;border-radius:5px;background:#38383b;display:flex;align-items:center;justify-content:center;font-style:normal;-webkit-mask:radial-gradient(circle 5px at 0 50%,transparent 96%,#000) left/51% 100% no-repeat,radial-gradient(circle 5px at 100% 50%,transparent 96%,#000) right/51% 100% no-repeat;mask:radial-gradient(circle 5px at 0 50%,transparent 96%,#000) left/51% 100% no-repeat,radial-gradient(circle 5px at 100% 50%,transparent 96%,#000) right/51% 100% no-repeat}
.nhBig i:not(.si)::after{content:"";width:12px;height:12px;border-radius:50%;background:#19191b}.nhBig i.si{background:var(--c)}.nhBig b{font:700 19px/1 var(--display);color:#111}.nhAbbo.presto .nhBig i.si,.nhAbbo.male .nhBig i.si,.nhAbbo.pausa .nhBig i.si{background:var(--ab)}
.nhBig.pochi i{height:44px}.aspetta .nhBig i.si{opacity:0}.nhAbbo.corre .nhBig i.si{animation:nhPop .4s cubic-bezier(.2,1.6,.4,1) calc(.12s + var(--i)*.06s) backwards}
.nhBil{border-top:1px solid rgba(255,255,255,.1);padding-top:12px;display:flex;flex-direction:column;gap:6px}.nhBilT{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:15px;color:#d0d0cc}.nhBilT>b{font:700 22px/1 var(--display);text-transform:uppercase;color:#f4f4f2}.nhBilT>span>b{font:700 28px/1 var(--display);color:#fd7205}
.nhBil svg{display:block;overflow:visible}.nhDi rect:first-child{fill:none;stroke:#55555a;stroke-width:1.6;stroke-dasharray:4 4}.nhDi.si rect:first-child{stroke:none}.nhDi.pre rect:first-child{fill-opacity:.38;stroke:#f4f4f2;stroke-dasharray:none}.nhBilF{font-size:15px;line-height:1.3;font-weight:600;color:#f4f4f2}.nhBil.pieno .nhBilF{color:#ffc23d}
.aspetta .nhDi.si,.aspetta .nhDi.pre{opacity:0}.corre .nhDi.si,.corre .nhDi.pre{animation:nhCarica .5s cubic-bezier(.2,1.2,.4,1) calc(.45s + var(--i)*.22s) backwards}@keyframes nhCarica{from{opacity:0;transform:translateX(var(--da))}}
.corre .pieno .nhBar{animation:nhSolleva 1.1s cubic-bezier(.3,.1,.3,1) 1.25s}@keyframes nhSolleva{0%{transform:none}12%{transform:translateY(3px)}40%,62%{transform:translateY(-13px)}86%{transform:translateY(2px)}100%{transform:none}}
.nhRamp,.nhDip{width:100%;display:flex;flex-direction:column;gap:12px;padding:16px 18px 14px;position:relative;overflow:hidden;background:radial-gradient(120% 130% at 100% 0,rgba(253,114,5,.2),transparent 60%),#1a1a1d}.nhRamp svg{display:block;overflow:visible}.nhRampN{flex:none;font-size:15px;color:#d0d0cc}.nhRampN b{font:700 28px/.9 var(--display);color:#fd7205}.nhRamp .nhAbF span:first-child{color:#f4f4f2;font-weight:600;font-size:15px}
.aspetta .nhGr.si{opacity:0}.corre .nhGr{animation:nhGrad .45s cubic-bezier(.2,1.3,.4,1) calc(.1s + var(--i)*.16s) backwards}@keyframes nhGrad{from{opacity:0;transform:translateY(34px)}}.nhSpu{stroke-dasharray:1}.corre .nhSpu{animation:nhTraccia .35s ease-out calc(.55s + var(--i)*.16s) backwards}
.nhDip{display:grid;grid-template-columns:104px minmax(0,1fr);gap:8px 18px;align-items:center;padding:20px 18px 18px;border:2px solid #ffc23d;background:radial-gradient(90% 120% at 20% 30%,rgba(255,194,61,.26),transparent 65%),#1a1a1d}.nhDip>.nhPri,.nhDipG{grid-column:1/3}.nhDipG{font-size:15px;color:#d0d0cc;margin-top:4px}
.nhCoc{position:relative;display:block}.nhCoc svg{display:block;width:100%;overflow:visible}.nhCoc img{position:absolute;left:21%;top:25%;width:58%;height:24%;object-fit:contain}.nhRag,.nhNas{transform-box:view-box;transform-origin:60px 60px}
.nhDipT{display:flex;flex-direction:column;gap:4px;min-width:0}.nhDipT small{font-size:15px;font-weight:600;color:#ffc23d}.nhDipT>b{font:700 44px/.9 var(--display);text-transform:uppercase}.nhDipT em{font-style:normal;font-weight:600;font-size:18px;line-height:1.2;overflow-wrap:anywhere}.nhDipT>span{font-size:14px;line-height:1.3;color:#d0d0cc}
.aspetta .nhCoc{opacity:0}.corre .nhCoc{animation:nhTimbro .55s cubic-bezier(.2,1.5,.4,1) .15s backwards}@keyframes nhTimbro{from{opacity:0;transform:scale(2.1) rotate(-24deg)}}.corre .nhRag{animation:nhRuota 1.2s cubic-bezier(.2,.8,.2,1) .2s backwards}@keyframes nhRuota{from{transform:rotate(-140deg)}}.corre .nhDipT>*{animation:nhEntra .4s cubic-bezier(.2,.85,.25,1) .5s backwards}.corre .nhDipT>:nth-child(2){animation-delay:.58s}.corre .nhDipT>:nth-child(3){animation-delay:.66s}.corre .nhDipT>:nth-child(4){animation-delay:.74s}
.nhDipB{position:absolute;inset:0;pointer-events:none}.nhDipB i{position:absolute;left:var(--x);top:-14px;width:8px;height:14px;border-radius:1px;background:var(--c);opacity:0}.corre .nhDipB i{animation:nhCoriandoli 2.1s cubic-bezier(.3,.3,.6,1) calc(.4s + var(--i)*.035s)}@keyframes nhCoriandoli{0%{opacity:1;transform:rotate(var(--r))}80%{opacity:1}100%{opacity:0;transform:translateY(300px) rotate(calc(var(--r) + 420deg))}}
.nhGhi{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px 6px;justify-items:center}.nhGhi svg{height:44px;color:#38383b}.nhGhi svg.si{color:#fd7205}.nhGhi svg.si:nth-child(3n+1){color:#ffc23d}.nhGhi svg.si:nth-child(3n+2){color:#f4f4f2}.aspetta .nhGhi svg.si{opacity:0}.corre .nhGhi svg.si{animation:nhDondolo .55s cubic-bezier(.2,1.4,.4,1) calc(.12s + var(--i)*.07s) backwards;transform-origin:50% 0}@keyframes nhDondolo{from{opacity:0;transform:translateY(-16px) rotate(24deg)}}
.nhRata{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}.nhRata i{font-style:normal;height:50px;border-radius:11px;background:#2a2a2e;color:#8d8d90;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}.nhRata i b{font:700 20px/1 var(--display)}.nhRata i svg{width:20px;height:16px;margin:2px 0}.nhRata small{font-size:12px;font-weight:600;line-height:1}.nhRata .si{background:#3ccf74;color:#06210f}.nhRata .qui{color:#f4f4f2;box-shadow:inset 0 0 0 2px #fd7205}.nhRata .male{background:#ff5d52;color:#26060a}
.nhRataF{display:flex;justify-content:space-between;font-size:14px;color:#d0d0cc}.nhRataF b{font:700 22px/1 var(--display);color:#f4f4f2}.nhRataF span:first-child b{color:#3ccf74}.nhRata.aspetta .si{opacity:0}.nhRata.corre .si{animation:nhPop .38s cubic-bezier(.2,1.6,.4,1) calc(.08s + var(--i)*.07s) backwards}
body.nuova .nav{left:14px;right:14px;bottom:calc(var(--sab) + 12px);max-width:520px;margin:0 auto;height:68px;padding:6px;border:0;border-radius:34px;align-items:center;justify-content:stretch;background:linear-gradient(150deg,rgba(255,255,255,.17),rgba(22,22,24,.6) 42%,rgba(22,22,24,.66) 72%,rgba(255,255,255,.12));-webkit-backdrop-filter:blur(14px) saturate(160%);backdrop-filter:blur(14px) saturate(160%);${VETRO}}
body.nuova .nav button{position:relative;flex:1 1 0;min-width:0;max-width:none;min-height:54px;padding:4px 0;border-radius:28px;color:#e2e2de;font-size:12px;gap:3px;transition:color .25s;justify-content:center}
body.nuova .nav button[aria-current="page"]{color:#111;font-weight:700}
body.nuova .nav button>svg{width:25px;height:25px;overflow:visible;stroke-width:1.9;transition:transform .3s cubic-bezier(.3,1.6,.5,1)}
.nav .f{fill:#fd7205;fill-opacity:.42;stroke:none}
body.nuova .nav button[aria-current="page"]>svg{transform:translateY(-1px) scale(1.1)}
.nav button[aria-current="page"] .f{fill:#111;fill-opacity:1}.nav button[aria-current="page"] .v{stroke:#fd8a2c}
body.nuova .nav button:active>svg,body.nuova .nav button:active>i{transform:scale(.88)}
.nhInd{position:absolute;left:6px;top:7px;z-index:0;width:calc((100% - 12px)/var(--nhN,5));height:54px;border-radius:22px;background:linear-gradient(160deg,#ff9a45,#fd7205 55%,#ee6500);box-shadow:inset 0 1px 0 rgba(255,255,255,.55),0 6px 16px rgba(253,114,5,.38);transition:transform .25s cubic-bezier(.3,.8,.3,1),opacity .2s}
.nhInd.no{opacity:0}
body.nhStaff #app .btn[data-to="wodtv"]{display:none}
body.nuova .classe.passata{opacity:.7}
body.nuova .nav button{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;touch-action:manipulation}
body.nuova .nav button::before{content:"";position:absolute;inset:0;border-radius:22px;background:rgba(255,255,255,.4);opacity:0;transform:scale(.3);z-index:-1}
body.nuova .nav button.nhTieni::before{opacity:.75;transform:none;transition:transform .36s ease-out .12s,opacity .3s linear .12s}
body.nuova .nav.nhTante button{font-size:clamp(8.6px,2.75vw,12px);letter-spacing:-.01em}
body.nuova .nav .pallino{top:6px;left:50%;margin:0 0 0 8px}
body.nuova .nav :is(.nhPorta,.nhTv){justify-content:flex-start;padding:0;gap:4px;color:#f4f4f2;font-weight:700}
.nhPorta em,.nhTv em{font-style:normal;white-space:nowrap}
.nhPorta i,.nhTv i{width:64px;height:64px;margin-top:-34px;border-radius:50%;border:1px solid rgba(255,255,255,.8);background:rgba(255,255,255,.92);color:#111;box-shadow:inset 0 2px 0 #fff,0 10px 24px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;transition:background .25s,box-shadow .25s}
body.nuova :is(.nhPorta,.nhTv) i svg{width:28px;height:28px}
body.nuova .nav .nhTv[aria-current="page"]{color:#ffb06b}.nhTv[aria-current="page"] i{background:linear-gradient(160deg,#ff9a45,#fd7205 55%,#ee6500);border-color:rgba(255,220,190,.9)}
.nhPorta.vicino i{background:rgba(253,114,5,.94);border-color:rgba(255,220,190,.9);box-shadow:inset 0 2px 0 rgba(255,255,255,.75),0 0 0 6px rgba(253,114,5,.28),0 10px 28px rgba(253,114,5,.55)}
.nhPorta.va i{animation:nhBatte .8s ease-in-out infinite alternate}
.nhPorta.ok i{background:#3ccf74;border-color:#c9f5da;box-shadow:0 0 0 6px rgba(60,207,116,.3),0 10px 28px rgba(60,207,116,.5)}
.nhAperta{position:fixed;left:50%;bottom:calc(var(--sab) + 118px);transform:translateX(-50%);z-index:40;display:flex;align-items:center;gap:10px;padding:12px 24px;border-radius:999px;background:#3ccf74;color:#06210f;font:700 26px/1 var(--display);text-transform:uppercase;white-space:nowrap;box-shadow:0 10px 30px rgba(0,0,0,.5);animation:nhSu .25s ease-out;transition:opacity .3s}
.nhAperta.via{opacity:0}
body.nuova #gbStore{bottom:calc(var(--sab) + 116px)!important}
body.nuova .velo{animation:nhVelo .2s ease-out}body.nuova .velo .pop{animation:nhSale .25s cubic-bezier(.2,.8,.2,1)}
.anima .nhScopri{animation:nhDa .6s cubic-bezier(.3,.7,.3,1) .24s backwards}.anima .nhScopri>div{animation:nhA .6s cubic-bezier(.3,.7,.3,1) .24s backwards}
.anima .giro{animation:nhGiro .65s cubic-bezier(.3,.7,.2,1) .26s backwards}
@keyframes nhDa{from{transform:translateX(-68%)}}@keyframes nhA{from{transform:translateX(68%)}}
@keyframes nhGiro{from{stroke-dashoffset:var(--l)}to{stroke-dashoffset:0}}
@keyframes nhBatte{to{transform:scale(1.07)}}
@keyframes nhSu{from{opacity:0;transform:translate(-50%,16px)}}
@keyframes nhVelo{from{opacity:0}}
@keyframes nhSale{from{transform:translateY(28px)}}
body.nhLite .nhVetro,body.nhLite.nuova .nav,body.nhLite .nhPren{-webkit-backdrop-filter:none;backdrop-filter:none}
body.nhLite .nhVetro{background:#2b2b2f}body.nhLite.nuova .nav{background:#232327}body.nhLite .nhPren{background:#fd7205}
.nhNovita{display:flex;align-items:center;gap:8px;width:100%;min-height:44px;margin:-4px 0;padding:0 6px;border:0;background:none;color:#d0d0cc;text-align:left;font-size:14px!important}
.nhNovita i{flex:none;width:7px;height:7px;border-radius:50%;background:#fd7205}.nhNovita span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px #000}.nhNovita small{color:#b4b4b0}.nhNovita svg{width:16px;height:16px;flex:none}
body.nuova .giorni{gap:6px;scroll-snap-type:none;background:linear-gradient(#101012 82%,rgba(16,16,18,0));box-shadow:none;padding-bottom:14px;margin-top:-8px}
body.nuova .giorno{width:auto;min-width:52px;min-height:56px;padding:6px 8px;border:0;border-radius:16px;background:#1a1a1d;box-shadow:inset 0 1px 0 rgba(255,255,255,.09);transition:background .2s,color .2s}
body.nuova .giorno[aria-pressed="true"]{background:rgba(255,255,255,.94);color:#111}body.nuova .giorno[aria-pressed="true"] small{color:#333}
body.nuova .giorno small{letter-spacing:-.01em}
body.nuova .btn{border-radius:14px}body.nuova .btn.full{border-radius:18px}body.nuova .btn.sm{border-radius:12px}
body.nuova button.avviso{display:block;border:0;font:inherit;font-size:15px}body.nuova .avviso{border-radius:18px}
body.nuova .livRiep .el{background:#1a1a1d;border:1px solid rgba(255,255,255,.07);border-radius:18px;color:#f4f4f2;font:inherit}
body.nuova .kpi>div{border-radius:20px;border-color:transparent;padding:14px}
body.nuova .card,body.nuova .lista,body.nuova .classe{border-color:rgba(255,255,255,.07)}
body.nuova .classe.inCorso{border-color:var(--acc)}
body.nhStaff #nhFondo svg{filter:saturate(.25) brightness(.8);opacity:.28}body.nhStaff.nhCasa #nhFondo svg{opacity:.55}
.nhScorc{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px}
.nhScorc button{min-width:0;min-height:72px;padding:8px 4px;border:0;border-radius:20px;background:#1a1a1d;box-shadow:inset 0 1px 0 rgba(255,255,255,.09);color:#f4f4f2;font:600 13px/1.1 var(--body);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;cursor:pointer}
.nhScorc svg{width:24px;height:24px;color:#fd7205}
/* ferma: le pillole vanno a capo invece di scorrere sotto il dito */
.nhFare{display:flex;flex-wrap:wrap;gap:8px}
.nhFare button{flex:1 1 auto;justify-content:center;max-width:100%;min-width:0;overflow:hidden;min-height:44px;padding:0 14px;border:0;border-radius:999px;background:#1a1a1d;box-shadow:inset 0 1px 0 rgba(255,255,255,.12);color:#f4f4f2;font-size:14px!important;display:flex;align-items:center;gap:6px;white-space:nowrap}
.nhFare button[hidden]{display:none}.nhFare b{font:700 20px/1 var(--display)}.nhFare .nhCompl b{font:700 14px/1 var(--body)}
.nhFare .warn{background:#f5c453;color:#111}.nhFare .bad{background:#ff7a70;color:#111}
.nhFare .nhBox i{width:9px;height:9px;border-radius:50%;background:#3ccf74;animation:nhVivo 2s ease-in-out infinite}
@keyframes nhVivo{50%{opacity:.35}}
.nhGrosso{font:700 50px/.95 var(--display);letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.nhEntr{width:100%;padding:16px 18px;display:flex;flex-direction:column;gap:8px}
.nhEntrT{display:flex;align-items:center;justify-content:space-between;gap:10px;color:#d0d0cc;font-weight:600;font-size:15px}
.nhEntr .nhGrosso{font-size:min(66px,calc((100vw - 76px)/(var(--n,6)*.44)));white-space:nowrap;transform:skewX(-9deg);transform-origin:0 100%;color:#fd7205}
.nhPill{border-radius:999px;padding:5px 11px;font-size:13px;font-weight:700;white-space:nowrap}.nhPill.ok{background:#10301c;color:#3ccf74}.nhPill.warn{background:#3a2d0b;color:#ffc23d}.nhPill.bad{background:#3a1412;color:#ff8a80}
.nhEntrB{display:grid;grid-template-columns:1fr 1fr;gap:10px;border-top:1px solid #333;padding-top:10px}
.nhAnno,.nhFlusso{padding:16px 18px}.nhAnno h2,.nhFlusso h2{font-size:22px;margin:0}.nhAnno h2 small{font:600 14px/1 var(--body);text-transform:none;color:#b4b4b0;letter-spacing:0}
.nhAnnoT{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.nhAnnoT>span{font:700 26px/1 var(--display)}
.nhAnnoN{display:flex;flex-wrap:wrap;gap:4px 18px;margin:8px 0 14px;font-size:14px;color:#c4c4c0}.nhAnnoN b{font:700 18px/1 var(--display);color:#f4f4f2}.nhAnnoN i{display:inline-block;width:9px;height:12px;margin-right:6px;transform:skewX(-14deg)}.nhAnnoN i.lin{width:14px;height:3px;border-radius:2px;background:#f4f4f2;transform:none;vertical-align:middle}
.nhAnnoG{position:relative}.nhAnnoG svg{display:block;height:auto}
.nhMesi{position:absolute;inset:0;display:flex}.nhMesi button{flex:1;min-width:0;padding:0;border:0;background:none;color:#a8a8a4;display:flex;align-items:flex-end;justify-content:center;cursor:pointer;font:600 12.5px/1 var(--body)}.nhMesi span{padding:5px 5px 4px;transform:translate(-3px,24px);border-radius:8px}.nhMesi [aria-pressed="true"]{color:#ffb06b}.nhAnnoG{margin-bottom:22px}
.anima .nhAB{transform-origin:50% 104px;animation:nhCresce .5s cubic-bezier(.2,.8,.2,1) calc(.2s + var(--i)*.03s) backwards}@keyframes nhCresce{from{transform:scaleY(0)}}
.nhFl{display:grid;grid-template-columns:minmax(52px,max-content) minmax(0,1fr);column-gap:12px;row-gap:3px;align-items:center;margin-top:14px;font-size:14px;color:#c4c4c0}.nhFl>b{font:700 34px/1 var(--display);grid-row:1/3}.nhFl .tr{height:12px;display:block}.nhFl .tr i{display:block;height:100%;transform:skewX(-14deg);transform-origin:0 100%;border-radius:2px}
.anima .nhFl .tr i,.anima.nhFl .tr i{animation:nhLarga .6s cubic-bezier(.2,.8,.2,1) .2s backwards}@keyframes nhLarga{from{transform:skewX(-14deg) scaleX(0)}}
/* novità della 2.0 */
.nhN20{display:flex;flex-direction:column;gap:16px}.nhN20T{margin:0;display:flex;align-items:baseline;justify-content:center;gap:12px;font:700 46px/1 var(--display);text-transform:uppercase}.nhN20T b{font-size:84px;color:#fd7205;transform:skewX(-9deg);display:inline-block}
.nhN20G{display:flex;gap:4px;height:26px;padding:0 6px}.nhN20G i{flex:1;transform:skewX(-14deg);border-radius:1px;animation:nhTacca .24s ease-out calc(.25s + var(--i)*.03s) backwards}
.nhN20 ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px}.nhN20 li{display:flex;gap:14px;align-items:center;font-size:15px;line-height:1.35;color:#c8c8c4;animation:nhEntra .42s cubic-bezier(.2,.85,.25,1) calc(.35s + var(--i)*.09s) backwards}.nhN20 li b{display:block;color:#f4f4f2;font-size:16px}.nhN20 li>i{flex:none;width:52px;height:52px;border-radius:16px;background:#2b2b2f;color:#fd7205;display:flex;align-items:center;justify-content:center}.nhN20 li svg{width:26px;height:26px}
@media (max-width:359px){.nhN20T{font-size:36px}.nhN20T b{font-size:68px}}
/* animazioni del Cockpit */
.nhCk>.attende{opacity:0;transform:translateY(24px)}.nhCk>.anima:not(.tocco){animation:nhEntra .46s cubic-bezier(.2,.85,.25,1) backwards}@keyframes nhEntra{from{opacity:0;transform:translateY(24px)}}
.nhGrosso,.nhQuad>b,.nhAnnoN b,.nhAnnoT>span{font-variant-numeric:tabular-nums}
.nhFare.anima button,.nhScorc.anima button{animation:nhPop .42s cubic-bezier(.2,1.5,.4,1) backwards}@keyframes nhPop{from{opacity:0;transform:scale(.82)}}
.nhFare.anima button:nth-child(2),.nhScorc.anima button:nth-child(2){animation-delay:.06s}.nhFare.anima button:nth-child(3),.nhScorc.anima button:nth-child(3){animation-delay:.12s}.nhFare.anima button:nth-child(n+4){animation-delay:.18s}
.nhScorc.anima svg{animation:nhDondola .6s ease-in-out .3s backwards}@keyframes nhDondola{30%{transform:rotate(-12deg) scale(1.12)}65%{transform:rotate(8deg) scale(1.06)}}
.anima .nhLinea{stroke-dasharray:1;animation:nhTraccia .85s cubic-bezier(.4,.1,.2,1) .3s backwards}@keyframes nhTraccia{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.anima .nhArea2{animation:nhSfuma .5s ease-out .75s backwards}@keyframes nhSfuma{from{opacity:0}}
.nhPunto{transform-box:fill-box;transform-origin:center}.anima .nhPunto{animation:nhPunto .5s cubic-bezier(.2,1.8,.4,1) 1.05s backwards}@keyframes nhPunto{from{transform:scale(0)}}
.anima .nhPill{animation:nhPop .45s cubic-bezier(.2,1.6,.4,1) .75s backwards}
.anima .nhTacca{animation:nhTacca .24s ease-out calc(.14s + var(--i)*.028s) backwards}@keyframes nhTacca{from{opacity:0;transform:translateY(7px)}}.anima .nhRiempL small{animation:nhPop .4s cubic-bezier(.2,1.6,.4,1) .7s backwards}
.cambia .nhAB.qui{transform-origin:50% 104px;animation:nhCresce .34s cubic-bezier(.2,.9,.25,1)}.cambia .nhPunto{animation:nhPunto .34s cubic-bezier(.2,1.8,.4,1)}.cambia h2{animation:nhSfuma .25s ease-out}
.nhTuttiDett>svg{transition:transform .28s cubic-bezier(.2,.9,.25,1)}
.nhDett{display:flex;flex-direction:column;gap:10px}.nhDett>.kpi{margin:0}.nhDett .card h3{font-size:22px;color:#f4f4f2;letter-spacing:0}.nhDett>.infoBlocco h2{font-size:22px}
.nhEntrB small{display:block;font-size:12px;color:#b4b4b0}.nhEntrB b{font:700 22px/1.15 var(--display);white-space:nowrap}
.nh .su,.nh em.su{color:#3ccf74}.nh .giu,.nh em.giu{color:#ff8a80}.nhCk em{font-style:normal;font-weight:700}
.nhGiri svg{display:block}
.nhDue{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}.nhDue.nhUno{grid-template-columns:minmax(0,1fr)}.nhUno .nhNumero{display:grid;grid-template-columns:minmax(0,1fr) 170px;align-items:center;column-gap:14px}.nhUno .nhNumero svg{grid-column:2;grid-row:1/4}
.nhNumero{padding:14px 16px 12px;display:flex;flex-direction:column;gap:6px;color:#d0d0cc;font-size:14px!important;min-width:0}.nhNumero>span{font-weight:600}.nhNumero .nhGrosso{color:#f4f4f2}.nhNumero small{font-size:13px;color:#b4b4b0;line-height:1.25}
.nhAnd{display:block;margin:0 -4px}
.nhSalute{padding:16px 18px}.nhSalute h2{font-size:22px;margin-bottom:12px}
.nhSalute>div{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px 14px}
.nhQuad{display:flex;flex-direction:column;align-items:center;text-align:center;line-height:1.2}.nhQuad svg{width:118px;display:block}
.nhQuad b{font:700 27px/1 var(--display);margin-top:-24px;white-space:nowrap}.nhQuad span{font-weight:700;font-size:14px;margin-top:8px}.nhQuad small{font-size:12px;color:#b4b4b0}
.nhRiemp{padding:16px 14px 8px}.nhRiempT{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:0 4px}.nhRiempT h2{margin:0;font-size:28px;line-height:1.05}.nhRiempT h2 small{display:block;font:600 14px/1.3 var(--body);text-transform:none;letter-spacing:0;color:#b4b4b0}
.nhRiempS{display:flex;align-items:baseline;gap:9px;margin:8px 4px 6px;color:#c4c4c0;font-size:15px}.nhRiempS .nhGrosso{font-size:50px;color:#fd7205;transform:skewX(-9deg)}
.nhRiempL button{width:100%;min-height:62px;padding:11px 4px;border:0;border-top:1px solid #303035;background:none;color:#f4f4f2;text-align:left;display:grid;grid-template-columns:66px minmax(0,1fr) auto;column-gap:10px;row-gap:7px;align-items:center}
.nhRiempL .ora{font:700 28px/1 var(--display);grid-row:1/3;align-self:center}.nhRiempL .nm{font-size:14px;line-height:1.3;color:#c4c4c0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.nhRiempL .nm b{color:#f4f4f2;font-weight:700}
.nhRiempL .n{font:700 17px/1 var(--display);color:#b4b4b0}.nhRiempL .n b{font-size:25px;color:#f4f4f2}.nhRiempL .n.piena b{color:#fd7205}.nhRiempL svg{grid-column:2/4;width:100%;height:18px;display:block}.nhRiempL small{grid-column:2/4;font-size:13px;color:#ffb06b;font-weight:600}.nhRiempL .via{opacity:.55}
.nhTuttiDett{width:100%;min-height:62px;padding:10px 18px;display:flex;align-items:center;gap:12px;font-size:13px!important;line-height:1.35!important;color:#c4c4c0}.nhTuttiDett span{flex:1}.nhTuttiDett b{font-size:16px;color:#f4f4f2}.nhTuttiDett svg{width:20px;height:20px;transition:transform .2s;transform:rotate(90deg)}.nhTuttiDett[aria-expanded="true"] svg{transform:rotate(-90deg)}
body.nhStaff .nhApri svg{width:24px;height:24px}
/* ── versione PC: schermo largo + mouse. Menu a sinistra, contenuti su più colonne ── */
body.nuova.nhPc{padding-left:236px}
.nhPc .top,.nhPc main{max-width:1280px!important;padding-left:32px!important;padding-right:32px!important}
.nhPc main{padding-bottom:28px!important}
.nhPc .top .nhSin img{display:none}
.nhPc .nhTit b{font-size:32px}
body.nuova.nhPc .nav{left:16px;right:auto;top:16px;bottom:16px;width:204px;max-width:none;height:auto;margin:0;padding:140px 12px 12px;border-radius:26px;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:4px;overflow-y:auto}
.nhPc .nav::before{content:"";position:absolute;left:14px;right:14px;top:18px;height:102px;background:url("${LOGO}") 50% -53px/168px auto no-repeat}
.nhPc .nhInd{display:none}
body.nuova.nhPc .nav button,body.nuova.nhPc .nav.nhTante button,body.nuova.nhPc .nav :is(.nhPorta,.nhTv){flex:none;flex-direction:row;justify-content:flex-start;gap:14px;min-height:50px;padding:0 14px;border-radius:16px;font-size:16px;letter-spacing:0;font-weight:600;color:#e2e2de;cursor:pointer}
body.nuova.nhPc .nav button:hover{background:rgba(255,255,255,.08)}
body.nuova.nhPc .nav button[aria-current="page"]{background:linear-gradient(160deg,#ff9a45,#fd7205 55%,#ee6500);color:#111;font-weight:700}
body.nuova.nhPc .nav :is(.nhPorta,.nhTv) i{width:25px;height:25px;margin:0;border:0;background:none;box-shadow:none;color:inherit}
body.nuova.nhPc .nav :is(.nhPorta,.nhTv) i svg{width:25px;height:25px}
body.nuova.nhPc .nav .pallino{position:static;order:9;margin:0 0 0 auto}
.nhPc .nhC,.nhPc .el,.nhPc .classe,.nhPc .btn{transition:filter .15s}
.nhPc button.nhC:hover,.nhPc button.el:hover,.nhPc .classe:hover,.nhPc .btn:hover{filter:brightness(1.18)}
.nhPc .pop{max-width:680px}
/* finestre a tutto schermo (iscritti, schede): pannello a destra, sotto si continua a vedere il palinsesto */
.nhPc .velo:has(>.pop.full){align-items:stretch;justify-content:flex-end;background:rgba(0,0,0,.45)}
.nhPc .pop.full{width:min(560px,94vw);max-width:none;height:100vh;max-height:100vh;border-radius:26px 0 0 26px;animation:pcPan .22s cubic-bezier(.2,.8,.2,1)}
@keyframes pcPan{from{transform:translateX(60px);opacity:0}}
/* schermate con tante schede: due colonne, nello stesso ordine */
.nhPc main:not(:has(>.wodgiorno)):has(>.card~.card~.card){display:block;columns:2;column-gap:18px}
.nhPc main:not(:has(>.wodgiorno)):has(>.card~.card~.card)>*{break-inside:avoid;margin:0 0 16px}
.nhPc main:not(:has(>.wodgiorno)):has(>.card~.card~.card)>h3{break-after:avoid}
.nhPc main:not(:has(>.wodgiorno)):has(>.card~.card~.card)>:is(.avviso,.seg,.tiles,.cercaBox,.giorni,.nh,.pcSu,.pcBarra,.pcSet){column-span:all}
.nhPc .cnt:has(>.card~.card~.card){display:block;columns:2;column-gap:18px}.nhPc .cnt:has(>.card~.card~.card)>*{break-inside:avoid;margin:0 0 16px}.nhPc .cnt:has(>.card~.card~.card)>:is(.riga,.filtri,.sel,.tiles){column-span:all}
.nhPc .cnt>.tiles:has(>:nth-child(4)){grid-template-columns:repeat(4,minmax(0,1fr))!important}
.nhPc main:has(>.card+.card):not(:has(>.card~.card~.card)):not(:has(>.wodgiorno)){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.nhPc main:has(>.card+.card):not(:has(>.card~.card~.card)):not(:has(>.wodgiorno))>:not(.card){grid-column:1/-1}
.nhPc main>.btn.full{max-width:460px}
.nhPc main>.lista:has(>.el:nth-child(7)):not(:has(>.lista)){display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:0 1px}
.nhPc .nh{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:18px;align-items:start}
.nhPc .nh>*{grid-column:1/-1;margin:0!important}
.nhPc .nhCk>.nhEntr,.nhPc .nhCk>.nhAnno{grid-column:span 6;height:100%}
.nhPc .nhCk>.nhDue,.nhPc .nhCk>.nhFlusso,.nhPc .nhCk>.nhSalute{grid-column:span 4;height:100%}
.nhPc .nh>.nhRitmo,.nhPc .nh>.nhMeda{grid-column:span 6;height:100%}
.nhPc .nh>.nhPosto,.nhPc .nh>.nhAbbo{grid-column:span 6;height:100%}
.nhPc main>.stack:has(>.classe){display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));gap:14px}
.nhPc #elencoSoci>.lista,.nhPc #listaAltro{display:grid;grid-template-columns:repeat(auto-fill,minmax(400px,1fr));gap:0 1px}
.nhPc .giorni{justify-content:flex-start}
.nhPc:has(main>.pcSet) .top{max-width:none!important}
.nhPc main:has(>.pcSet){max-width:none!important;gap:8px;padding-top:6px;padding-bottom:12px!important}
.pcSu{display:flex;flex-wrap:wrap;gap:12px;align-items:stretch}.pcSu>*{flex:1 1 300px;margin:0!important}.pcSu>.card{padding:4px 14px!important}.pcSu>.card svg.chev,.pcSu .avatar{max-height:32px}.pcSu>.card .small{display:none}.pcSu>.card b::before{content:"Al box: "}.pcSu .btn{min-height:40px}
.pcBarra{display:flex;align-items:center;gap:10px}.pcBarra>b{font:700 26px/1 var(--display);text-transform:uppercase;min-width:280px;text-align:center}.pcFil{display:flex;gap:6px;margin-left:auto}
.pcSet{display:grid;grid-template-columns:52px repeat(7,minmax(0,1fr));gap:0 8px}
.pcG{position:sticky;top:60px;z-index:3;display:flex;align-items:center;gap:8px;padding:4px 10px;margin-bottom:4px;border-radius:12px;background:#1f1f22}
.pcG small{font-size:14px;color:#c4c4c0;text-transform:capitalize}.pcG b{font:700 26px/1 var(--display)}.pcG em{margin-left:auto;font-style:normal;font-size:13px;color:#ff8a7a}
.pcG.oggi{background:#f4f4f2;color:#111}.pcG.oggi small{color:#333}
.pcPiu{margin-left:auto;width:28px;height:28px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:inherit;font-size:19px;line-height:1;cursor:pointer}.pcG.oggi .pcPiu{background:rgba(0,0,0,.12)}.pcPiu:hover{background:#fd7205;color:#111}
.pcO{font:600 14px/1 var(--body,inherit);color:#8d8d90;text-align:right;padding-top:4px}.pcO.su{color:#f4f4f2}
.pcV{padding:1px 0;display:flex;flex-direction:column;gap:2px;border-top:1px solid rgba(255,255,255,.06)}.pcV.oggi{background:linear-gradient(rgba(255,255,255,.05),rgba(255,255,255,.05))}
.pcC{position:relative;flex:1;display:flex;align-items:center;gap:6px;width:100%;min-width:0;padding:2px 6px 3px 12px;border:0;border-radius:9px;background:#29292d;color:#f4f4f2;text-align:left;font:inherit;overflow:hidden;min-height:38px}
button.pcC{cursor:pointer}.pcC:hover{background:#36363b}
.pcC::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c)}
.pcC::after{content:"";position:absolute;left:4px;bottom:0;height:3px;width:calc((100% - 4px)*var(--q));background:var(--c);opacity:.75}
.pcC.open{min-height:21px;padding:0 6px 0 12px;border-radius:7px;background:#19191c;color:#b4b4b0}.pcC.open::before{opacity:.45}.pcC.open::after{display:none}
.pcI{flex:1;min-width:0;display:flex;align-items:center;gap:6px;border:0;padding:0;background:none;color:inherit;font:inherit;text-align:left}button.pcI{cursor:pointer}
.pcT{flex:1;min-width:0;display:flex;flex-direction:column}.pcT b{font-size:14.5px;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pcC.open .pcT b{font-weight:500;font-size:13px}.pcT small{font-size:12.5px;color:#b4b4b0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pcN{flex:none;font:700 15px/1 var(--display);color:#f4f4f2}.pcC.open .pcN{font-size:13px;font-weight:600;color:inherit}.pcN.pieno{color:#ffc23d}.pcN small{font-size:12px;color:#ffc23d}
.pcC.fin{opacity:.45}.pcC.ora{box-shadow:inset 0 0 0 2px #fd7205}.pcC.ann{opacity:.45}.pcC.ann b{text-decoration:line-through}
.pcC.mia{background:linear-gradient(160deg,#ff9a45,#fd7205 60%);color:#111}.pcC.mia .pcT small,.pcC.mia .pcN,.pcC.mia .pcN small{color:#111}.pcC.mia::before,.pcC.mia::after{display:none}
.pcB{flex:none;width:30px;height:30px;border-radius:9px;border:0;background:#fd7205;color:#111;font:700 21px/1 var(--display);cursor:pointer}.pcB:hover{filter:brightness(1.15)}.pcB.att{background:#ffc23d}.pcB.dis{background:rgba(0,0,0,.22);color:#111}.pcC.open .pcB{width:24px;height:19px;font-size:16px;border-radius:6px;background:rgba(253,114,5,.22);color:#ffb06b}
@media (min-height:1000px){.nhPc .pcC{min-height:46px}.nhPc .pcC.open{min-height:26px}.nhPc .pcO{padding-top:7px}}
@media (min-width:1700px){.pcT b{font-size:16px}.pcT small{font-size:14px}.pcC.open .pcT b{font-size:14px}}
@media (max-width:1240px){.pcSet{gap:0 5px;grid-template-columns:44px repeat(7,minmax(0,1fr))}.pcT b{font-size:13px}.pcN{font-size:15px}.pcC{padding-left:9px;padding-right:5px}.pcBarra>b{min-width:0;font-size:22px}}
.nhPc main:has(>.wodgiorno){columns:auto!important;display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));align-items:start}.nhPc main:has(>.wodgiorno)>*{grid-column:1/-1}.nhPc main:has(>.wodgiorno)>.wodgiorno{grid-column:auto}
@media (max-width:359px){body.nuova .top .nhSin img{width:62px}.nhOra{font-size:76px}.nhTit b{font-size:19px}.nhScelta h2{font-size:26px}.nhSceltaT h2:not(:last-child){font-size:21px}.nhModo button{padding:0 9px}.nhPrenT{padding-right:96px}.nhMeda{column-gap:12px;padding:14px 14px 10px}.nhMedaT .nome{font-size:40px}.nhWodT h2{font-size:24px}}
@media (max-width:319px){.nhSceltaT{flex-wrap:wrap}.nhOre b{font-size:28px}}
@media (prefers-reduced-motion:reduce){body.nuova *,body.nuova *::before,#nhFondo svg{animation:none!important;transition:none!important}}
`;

S.nuova = { attiva, voci: () => (soloGare() ? VOCI_GARE : VOCI_SOCIO).map((v) => ({ ...v })), chrome, spegni, prima, dopo, porta, righe, quieto, allunga, regali: () => htmlMieiRegali(false) };
