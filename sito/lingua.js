// GrossBox App – lingua. L'app è scritta in italiano; in inglese i testi si traducono mentre le schermate compaiono,
// con l'elenco di en.js. Si segue la lingua del telefono, oppure quella scelta dalla persona (Home o Profilo).
// Restano in italiano: l'area staff, le news, i WOD, il regolamento e gli altri documenti da firmare.
import { S, azioni } from "/core.js?v=20261224i";

const leggi = () => { try { return localStorage.getItem("gbLingua"); } catch (e) { return null; } };
export const LINGUA = (() => {
  const scelta = leggi();
  if (scelta === "it" || scelta === "en") return scelta;
  const t = String((navigator.languages && navigator.languages[0]) || navigator.language || "it").toLowerCase();
  return t.startsWith("it") ? "it" : "en";
})();
export function cambiaLingua(l) {
  try { localStorage.setItem("gbLingua", l === "en" ? "en" : "it"); } catch (e) { /* vale solo fino alla chiusura */ }
  location.reload();
}

azioni.cambiaLingua = (el) => { if (el.dataset.l !== LINGUA) cambiaLingua(el.dataset.l); };
export const htmlLingua = () => `<div class="card" translate="no"><h3>Lingua / Language</h3><div class="seg" role="group" aria-label="Lingua / Language">${[["it", "🇮🇹 Italiano"], ["en", "🇬🇧 English"]].map(([k, t]) => `<button class="btn sm ${LINGUA === k ? "pri" : ""}" data-act="cambiaLingua" data-l="${k}" aria-pressed="${LINGUA === k}">${t}</button>`).join("")}</div></div>`;

let testi = null, modelli = [];
const memoria = new Map();
const ESCLUSI = "script,style,textarea,pre,.testoNews,.news b,.estratto,.doc,.sez,[translate=no]";
const GIORNI = { domenica: "Sunday", "lunedì": "Monday", "martedì": "Tuesday", "mercoledì": "Wednesday", "giovedì": "Thursday", "venerdì": "Friday", sabato: "Saturday", dom: "Sun", lun: "Mon", mer: "Wed", gio: "Thu", ven: "Fri", sab: "Sat" };
const MESI = { gennaio: "January", febbraio: "February", marzo: "March", aprile: "April", maggio: "May", giugno: "June", luglio: "July", agosto: "August", settembre: "September", ottobre: "October", novembre: "November", dicembre: "December", gen: "Jan", feb: "Feb", mar: "Mar", apr: "Apr", mag: "May", giu: "Jun", lug: "Jul", ago: "Aug", set: "Sep", ott: "Oct", nov: "Nov", dic: "Dec" };
const NUMERI = /^[\d\s.,:;/€%+\-−–—()°′×x#·]*$/;
const lettere = (t) => (t.match(/[a-zà-ù]/gi) || []).length;

// date scritte a parole: "lunedì 29 dic", "Mar 30 dicembre alle 18:30"
function data(t) {
  const parole = t.match(/[a-zà-ù]+/gi);
  if (!parole || parole.length > 5 || !/\d/.test(t) && parole.length > 1) return null;
  let ok = true, visto = false, dopoNumero = false;
  const r = t.replace(/\d+|[a-zà-ù]+/gi, (w) => {
    if (/^\d/.test(w)) { dopoNumero = true; return w; }
    const k = w.toLowerCase();
    if (k === "alle" || k === "ore") return "at";
    if (k === "e") return "and";
    const x = k === "mar" && !dopoNumero ? "Tue" : GIORNI[k] || MESI[k];
    if (!x) { ok = false; return w; }
    visto = true;
    return x;
  });
  return ok && visto ? r : null;
}
const breve = (t) => testi[t] !== undefined || NUMERI.test(t) || data(t) !== null;
// null = non c'è una traduzione
function cerca(t, liv = 0) {
  if (testi[t] !== undefined) return testi[t];
  if (NUMERI.test(t)) return null;
  const d = data(t);
  if (d !== null) return d;
  const nato = /^(\d\d\/\d\d\/\d{4}) a (.{2,60})$/.exec(t);   // "01/02/1990 a Padova"
  if (nato) return `${nato[1]} in ${nato[2]}`;
  if (t.length > 600) return null;
  for (const m of modelli) {
    if (t.length < m.min) continue;
    const x = m.re.exec(t);
    if (!x) continue;
    const pezzi = x.slice(1);
    // modelli con poco testo fisso ("¤ il ¤"): solo se le parti variabili sono numeri, date o parole note
    if (m.corto && !pezzi.every((p) => breve(p.trim()))) continue;
    if (m.nomi && pezzi.some((p) => p.length > 45)) continue;
    let i = 0;   // ¤ = la parte variabile successiva, ¤1 ¤2… = quella con quel numero
    return m.en.replace(/¤(\d?)/g, (_, n) => { const p = pezzi[n ? n - 1 : i++] || ""; return liv < 3 ? parte(p, liv + 1) : p; });
  }
  // numero più parola ("3 iscritti") e segni o emoji intorno al testo ("(per la prova)", "📈 Buono", "Avanti ›")
  const num = /^([\d.,]+) (.+)$/.exec(t);
  if (num && testi[num[2]] !== undefined) return `${num[1]} ${testi[num[2]]}`;
  const bordi = /^([^a-zà-ù\d]*)(.*?)([^a-zà-ù\d.!?]*)$/i.exec(t);
  if (bordi && (bordi[1] || bordi[3]) && bordi[2] && liv < 3) { const y = cerca(bordi[2], liv + 1); if (y !== null) return bordi[1] + y + bordi[3]; }
  // più testi in fila ("Lun 29 · Prenotato")
  for (const sep of [" · ", " – ", " + ", ", "]) {
    if (liv > 2 || !t.includes(sep)) continue;
    let cambiato = false;
    const r = t.split(sep).map((p) => { const y = p.trim() ? cerca(p.trim(), liv + 1) : null; if (y === null) return p; cambiato = true; return p.replace(p.trim(), () => y); });
    if (cambiato) return r.join(sep);
  }
  return null;
}
function parte(p, liv) {
  const s = p.trim();
  if (!s) return p;
  const y = cerca(s, liv);
  return y === null ? p : p.replace(s, () => y);
}
export function tr(testo) {
  const t0 = String(testo == null ? "" : testo);
  if (!testi || !/[a-zà-ù]{2}/i.test(t0)) return t0;
  let r = memoria.get(t0);
  if (r === undefined) {
    const s = t0.trim(), y = cerca(s.replace(/\s+/g, " "));
    r = y === null ? t0 : t0.replace(s, () => y);
    if (memoria.size > 4000) memoria.clear();
    memoria.set(t0, r);
  }
  return r;
}

// stessa parola, significato diverso secondo il pulsante
const CONTESTO = { esci: { Esci: "Log out" } };
const attiva = () => !!testi && !(S.area === "staff" && S.utente);
const ATTR = ["placeholder", "title", "aria-label", "alt", "label"];
function testoNodo(n) {
  const v = n.nodeValue, p = n.parentElement;
  if (!v || !p || v.length < 2 || p.closest(ESCLUSI)) return;
  const act = p.closest("[data-act]"), c = act && CONTESTO[act.dataset.act];
  const f = v.trim() === "Nome" && p.closest("form");   // "Nome" di un esercizio o di una squadra, non di una persona
  const r = (c && c[v.trim()]) || (f && !f.querySelector("[name=cognome],[name=gCognome]") ? v.replace("Nome", "Name") : tr(v));
  if (r === v) return;
  // <option> senza value: il valore mandato al server resta quello italiano
  if (p.tagName === "OPTION" && !p.hasAttribute("value")) p.setAttribute("value", v.trim());
  n.nodeValue = r;
}
function attributi(el) {
  if (el.closest("[translate=no]")) return;
  for (const a of ATTR) { const v = el.getAttribute(a); if (v) { const r = tr(v); if (r !== v) el.setAttribute(a, r); } }
}
function albero(n) {
  if (n.nodeType === 3) return testoNodo(n);
  if (n.nodeType !== 1) return;
  attributi(n);
  n.querySelectorAll("[placeholder],[title],[aria-label],[alt],[label]").forEach(attributi);
  const w = document.createTreeWalker(n, 4), l = [];
  while (w.nextNode()) l.push(w.currentNode);
  l.forEach(testoNodo);
  const doc = n.matches(".doc") ? [n] : [...n.querySelectorAll(".doc")];
  doc.forEach((d) => {
    if (d.previousElementSibling && d.previousElementSibling.classList.contains("notaLingua")) return;
    const p = document.createElement("p");
    p.className = "small muted notaLingua";
    p.textContent = "This document is only available in Italian, which is the legally valid version. If anything isn't clear, ask the staff before signing.";
    d.before(p);
  });
}
function avviaTraduzione(m) {
  testi = Object.assign(Object.create(null), m.TESTI);
  // "· 3 in attesa" vale anche senza il puntino, quando il testo si divide in pezzi
  for (const k of Object.keys(testi)) if (k.startsWith("· ") && testi[k.slice(2)] === undefined) testi[k.slice(2)] = testi[k].replace(/^· /, "");
  // modelli in cui la parte variabile può essere un nome
  const NOMI = /^(Ciao¤|Foto di ¤|¤ attivo|come ¤|Sei ¤!|Badge ¤|Il tuo badge ¤|Verso ¤|Squadra ¤\.|Storico di ¤|Classe di ¤\.|Iscriviti¤|Accedi¤|Iscrizione ¤+|¤ · capitano ¤|Togliere ¤ dalla squadra\?|¤ è esaurito\.|Rata ¤ · ¤|¤ Prenotato|In attesa ¤|Completa¤|Box chiuso: ¤|Massimale ¤RM|Paga ¤|Ricarica¤|Giro ¤|dalle ¤+|Eliminare «¤»\?)$/;
  modelli = m.MODELLI.concat(m.MODELLI.filter((x) => x[0].startsWith("· ")).map((x) => x.map((y) => y.replace(/^· /, "")))).map(([it, en]) => {
    const fisso = lettere(it), nomi = NOMI.test(it);
    return { re: new RegExp(`^${it.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/¤/g, "([\\s\\S]*?)")}$`), en, min: it.replace(/¤/g, "").length, corto: fisso < 9 && !nomi, nomi };
  });
  document.documentElement.lang = "en";
  if (attiva()) albero(document.body);
  new MutationObserver((lista) => {
    if (!attiva()) return;
    for (const x of lista) {
      if (x.type === "childList") x.addedNodes.forEach(albero);
      else if (x.type === "characterData") testoNodo(x.target);
      else attributi(x.target);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });
}
// se l'elenco non si scarica l'app resta in italiano
if (LINGUA === "en") import("/en.js?v=20261224i").then(avviaTraduzione).catch(() => {});
