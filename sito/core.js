// GrossBox App – nucleo: stato, chiamate al server, utilità di interfaccia.
export const API = "https://www.asdgrossbox.com/_functions/gbapp";
// Logo e icone: il server rimanda all'immagine scelta dall'admin (o all'originale)
export const ICONE = "https://www.asdgrossbox.com/_functions/gbappIcona";
let verAspetto = "";
try { verAspetto = localStorage.getItem("gb_aspetto_v") || ""; } catch (e) { /* niente */ }
const vA = verAspetto ? `&v=${encodeURIComponent(verAspetto)}` : "";
// indirizzo diretto del logo salvato sul telefono: evita il passaggio dal server a ogni apertura
let logoSalvato = {};
try { logoSalvato = JSON.parse(localStorage.getItem("gb_logo_url") || "{}") || {}; } catch (e) { logoSalvato = {}; }
export const LOGO = logoSalvato.logo || `${ICONE}?tipo=logo${vA}`;
export const LOGO_PICCOLO = logoSalvato.logoPiccolo || `${ICONE}?tipo=logoPiccolo${vA}`;

export const S = {
  token: null, utente: null, avvisi: null, info: null,
  area: "socio", tab: null, schermo: "carica", params: {}, cache: {},
};
try { S.token = localStorage.getItem("gbapp-token"); S.area = localStorage.getItem("gbapp-area") || "socio"; } catch (e) {}

export function salvaToken(t) {
  if (t !== S.token) svuotaCache();
  S.token = t;
  try { t ? localStorage.setItem("gbapp-token", t) : localStorage.removeItem("gbapp-token"); } catch (e) {}
  tokenWidget();
  salvaMemoriaSicura();
}
// ── Copia dell'accesso nel Portachiavi (iPhone) / Keystore (Android), con il plugin NativeBiometric ──
// La prossima versione dell'app ha i file dentro: la sua memoria interna riparte vuota, e da questa copia
// recupera accesso, area, Face ID e preferenze senza far rientrare nessuno. Senza il plugin non fa nulla.
const MEM_SERVER = "grossbox.app.memoria";
const MEM_CHIAVI = ["gbapp-token", "gbapp-area", "gbBio", "gb_push", "gbTimer", "gb_aspetto_v"];
let memUltima = null;
export function salvaMemoriaSicura() {
  try {
    if (!bioPresente()) return;
    const v = {};
    MEM_CHIAVI.forEach((k) => { const x = localStorage.getItem(k); if (x != null) v[k] = x; });
    const s = JSON.stringify(v);
    if (s === memUltima) return;
    memUltima = s;
    const p = bioNativo("deleteCredentials", { server: MEM_SERVER }).catch(() => {});
    if (Object.keys(v).length) p.then(() => bioNativo("setCredentials", { username: "memoria", password: s, server: MEM_SERVER })).catch(() => { memUltima = null; });
  } catch (e) { /* niente */ }
}
// all'apertura, se la memoria interna è vuota: si rimettono i dati salvati (solo se c'è qualcosa)
export async function recuperaMemoriaSicura() {
  try {
    if (S.token || !bioPresente()) return false;
    const c = await bioNativo("getCredentials", { server: MEM_SERVER });
    const v = JSON.parse((c && c.password) || "{}");
    if (!v || !v["gbapp-token"]) return false;
    Object.keys(v).forEach((k) => { if (MEM_CHIAVI.includes(k)) localStorage.setItem(k, v[k]); });
    S.token = v["gbapp-token"]; S.area = v["gbapp-area"] || "socio";
    memUltima = JSON.stringify(v);
    return true;
  } catch (e) { return false; }
}
// Widget della schermata Home (app iPhone/Android): passa il token al plugin nativo GrossBoxWidget,
// così i widget leggono prossima classe e WOD. Nel browser o nelle versioni dell'app senza widget non fa nulla.
export function tokenWidget() {
  try {
    const C = window.Capacitor;
    if (!C || typeof C.nativePromise !== "function" || !(C.isPluginAvailable && C.isPluginAvailable("GrossBoxWidget"))) return;
    const p = S.token ? C.nativePromise("GrossBoxWidget", "salva", { token: S.token }) : C.nativePromise("GrossBoxWidget", "cancella", {});
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* nessun widget */ }
}
// ── Accesso con Face ID / impronta (app iPhone/Android con il plugin NativeBiometric; nel browser non compare) ──
// Attivandolo, il server dà al telefono una chiave lunga e casuale che resta nel Portachiavi/Keystore protetta dalla
// biometria: all'apertura l'app chiede Face ID/impronta e, dopo l'uscita, si rientra senza password.
const BIO_SERVER = "grossbox.app";
// ── orientamento dello schermo nell'app (plugin ScreenOrientation, dalla versione iPhone 1.0.11):
// sempre in verticale, libero solo dove serve (timer avviato). Senza il plugin non fa niente. ──
let orientLibero = null;
export function orientamentoLibero(libero) {
  try {
    const C = window.Capacitor;
    if (!C || typeof C.nativePromise !== "function" || !C.isPluginAvailable || !C.isPluginAvailable("ScreenOrientation")) return;
    if (orientLibero === !!libero) return;
    orientLibero = !!libero;
    (libero ? C.nativePromise("ScreenOrientation", "unlock", {}) : C.nativePromise("ScreenOrientation", "lock", { orientation: "portrait" })).catch(() => { orientLibero = null; });
  } catch (e) { /* niente */ }
}
orientamentoLibero(false);
const bioNativo = (metodo, args) => window.Capacitor.nativePromise("NativeBiometric", metodo, args || {});
export const bioPresente = () => { try { const C = window.Capacitor; return !!(C && typeof C.nativePromise === "function" && C.isPluginAvailable && C.isPluginAvailable("NativeBiometric")); } catch (e) { return false; } };
export const bioInfo = () => { try { return JSON.parse(localStorage.getItem("gbBio") || "null"); } catch (e) { return null; } };
const salvaBioInfo = (v) => { try { if (v) localStorage.setItem("gbBio", JSON.stringify(v)); else localStorage.removeItem("gbBio"); } catch (e) { /* niente */ } salvaMemoriaSicura(); };
export const bioNome = (t) => (t === 2 ? "Face ID" : t === 1 ? "Touch ID" : t === 4 ? "il volto" : "l'impronta");
export async function bioTipo() {
  if (!bioPresente()) return null;
  try { const r = await bioNativo("isAvailable", { useFallback: false }); return r && r.isAvailable ? (r.biometryType || 3) : null; } catch (e) { return null; }
}
export async function bioVerifica(motivo) {
  await bioNativo("verifyIdentity", { reason: motivo, title: "GrossBox", subtitle: motivo, description: "", negativeButtonText: "Annulla", useFallback: true, maxAttempts: 3 });
}
export async function bioAttiva() {
  const t = await bioTipo();
  if (!t) throw new Error("Face ID o impronta non sono attivi su questo telefono: attivali nelle impostazioni del telefono.");
  await bioVerifica("Attiva l'accesso rapido a GrossBox");
  const r = await api("attivaBiometrico", { dispositivo: bioNome(t) });
  await bioNativo("setCredentials", { username: r.id, password: r.chiave, server: BIO_SERVER });
  salvaBioInfo({ id: r.id, uid: S.utente && S.utente._id, nome: S.utente && S.utente.nome, tipo: t });
  S.bioSbloccato = true;
}
export async function bioDisattiva() {
  const i = bioInfo();
  salvaBioInfo(null);
  try { await bioNativo("deleteCredentials", { server: BIO_SERVER }); } catch (e) { /* già tolte */ }
  if (i && S.token) { try { await api("disattivaBiometrico", { id: i.id }); } catch (e) { /* resta revocabile */ } }
}
export async function bioAccedi() {
  await bioVerifica("Accedi a GrossBox");
  const c = await bioNativo("getCredentials", { server: BIO_SERVER });
  try {
    return await api("loginBiometrico", { chiave: c.password });
  } catch (e) {
    if (e && e.codice === "BIO") await bioDisattiva(); // chiave revocata o account cambiato: si torna alla password
    throw e;
  }
}
// riquadro per il Profilo (utenti) e per Altro (staff)
export function htmlBio() {
  if (!bioPresente()) return "";
  const i = bioInfo(), attivo = !!(i && S.utente && i.uid === S.utente._id);
  return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Accesso rapido</h3>${attivo ? `<span class="badge ok">${h(bioNome(i.tipo))} attivo</span>` : ""}</div>
    <p class="small muted" style="margin:0">${attivo ? "All'apertura l'app ti chiede Face ID o impronta; dopo l'uscita rientri senza password." : "Entra con Face ID o con l'impronta invece della password: l'app te lo chiede anche ogni volta che la apri."}</p>
    <button class="btn full" data-act="${attivo ? "disattivaBio" : "attivaBio"}">${attivo ? "Disattiva l'accesso rapido" : "Attiva Face ID / impronta"}</button></div>`;
}
export function salvaArea(a) {
  S.area = a;
  try { localStorage.setItem("gbapp-area", a); } catch (e) {}
}

export class ErroreApi extends Error { constructor(m, c) { super(m); this.codice = c; } }

// ── risposte salvate sul telefono: le schermate si aprono subito con gli ultimi dati e si aggiornano da sole ──
const VELOCI = new Set(["me", "info", "palinsesto", "news", "wodSoci", "miePrenotazioni", "wodSettimana", "soci", "scadenze", "newsStaff", "mioBadge", "mioCredito", "mioRitmo",
  "cruscotto", "kpiBox", "utentiDaApprovare", "certificatiDaVerificare", "rateApScadute", "portaStato", "vendingCatalogo", "vendingVendite"]);
// 25/12/2026: per quanti secondi una risposta salvata vale senza richiederla al server (riaprendo una schermata o l'app).
// Dopo ogni modifica le risposte salvate si cancellano comunque; trascinando giù si riprende sempre dal server.
const FRESCO = { info: 600, palinsesto: 20, miePrenotazioni: 20, news: 300, newsStaff: 120, wodSoci: 120, wodSettimana: 120, soci: 60, scadenze: 300,
  mioBadge: 300, mioCredito: 60, mioRitmo: 600, cruscotto: 60, kpiBox: 120, utentiDaApprovare: 30, certificatiDaVerificare: 30, rateApScadute: 120, portaStato: 15 };
// letture: non cambiano nulla, quindi non cancellano le risposte salvate (ogni altra azione sì, perché può cambiare i dati)
const LETTURE = new Set(["occupazione", "tessElenco", "alBox", "widget", "fotoStaff", "regole", "appello", "aspetto", "certificatoSocio", "documenti", "documentoFirmato", "gestionePalinsesto", "impostazioni", "mieiPagamenti", "mioCertificato", "piani", "ptAgenda", "ricevuta", "shellyStato", "ricevute", "socio", "statistiche", "statoNexi", "totaliMesi", "tvStato",
  "accessiPorta", "apriPortaStato", "boilerAccensione", "certificatiDaVerificare", "classifica", "clima", "creditoStato", "elencoCertificati", "esercizioMassimale", "fileQualifica",
  "ergStato", "vendingVendite", "vendingCrediti", "vendingCreditoUtente", "fipeStato", "garaCercaAtleti", "garaCercaUtenti", "garaDettaglio", "garaScorecard", "gareAperte", "gareElenco", "iscrittiClasse", "massimali", "minorenniKids", "mioBadge", "mioCredito",
  "notificheStaff", "notificheUtenti", "permessiStaff", "portaStato", "premiDaConsegnare", "qualifiche", "qualificheStaff", "rendicontoClasse", "rendicontoStaff", "shellyGiorno",
  "spazioDati", "storicoPrenotazioni", "usoApp", "utentiDaApprovare", "rateApScadute", "utentiGare", "vendingCatalogo", "vendingGestione", "vendingGiacenze", "vendingStato", "wellhubStato",
  // 26/12/2026: anche queste leggono soltanto (prima svuotavano le risposte salvate a ogni apertura)
  "contaDati", "logImpianti", "musicaStato", "ritmoSoci", "ritmoSocio", "ricontatti", "rateStaff", "versioniApp", "domoticaUtenti", "tvImmagini", "diagRisultato"]);
// la luce del distributore si legge ogni 30 secondi con la stessa azione che la comanda: senza dati (o solo "forza") è una lettura
const soloLettura = (azione, dati) => LETTURE.has(azione) || (azione === "luceVending" && !Object.keys(dati || {}).some((k) => k !== "forza"));
const PREF_CACHE = "gbc1:";
const chiaveCache = (azione, dati) => `${PREF_CACHE}${S.token ? S.token.slice(-10) : "-"}:${azione}:${JSON.stringify(dati || {})}`;
function leggiCache(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
function scriviCache(k, r) {
  const v = JSON.stringify({ t: Date.now(), r });
  try { localStorage.setItem(k, v); } catch (e) { svuotaCache(); try { localStorage.setItem(k, v); } catch (e2) { /* spazio esaurito */ } }
}
export function svuotaCache() {
  try { Object.keys(localStorage).filter((k) => k.startsWith(PREF_CACHE)).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* niente */ }
}
export const ultimaRisposta = (azione, dati = {}, giorni = 7) => { const c = leggiCache(chiaveCache(azione, dati)); return c && Date.now() - c.t < giorni * 864e5 ? c.r : null; };
// quando è stata salvata l'ultima risposta (per dire "dati del …" quando si è senza rete)
export const quandoRisposta = (azione, dati = {}) => { const c = leggiCache(chiaveCache(azione, dati)); return c ? c.t : 0; };
// senza rete: l'ultima risposta salvata sul telefono (fino a 60 giorni), se c'è; altrimenti l'errore di connessione
export async function apiOffline(azione, dati = {}) {
  try { return await api(azione, dati); } catch (e) {
    const c = e && e.codice === "RETE" ? ultimaRisposta(azione, dati, 60) : null;
    if (c) { S.offlineIl = quandoRisposta(azione, dati); return c; }
    throw e;
  }
}
let silenzioso = false;
let forzaRete = false; // trascina giù per aggiornare: niente risposte "fresche" saltate
// come api(), ma se c'è una risposta salvata la restituisce subito e aggiorna la schermata quando arriva quella nuova
export async function apiVeloce(azione, dati = {}) {
  const c = leggiCache(chiaveCache(azione, dati));
  if (silenzioso && c) return c.r;
  if (!c || Date.now() - c.t > 12 * 3600e3) return api(azione, dati);
  if (!forzaRete && Date.now() - c.t < (FRESCO[azione] || 0) * 1000) return c.r;
  const schermo = S.schermo, rid = renderId;
  api(azione, dati).then((r) => {
    if (JSON.stringify(r) === JSON.stringify(c.r) || S.schermo !== schermo || renderId !== rid) return;
    aggiornaSilenzioso();
  }).catch(() => { /* resta la versione salvata */ });
  return c.r;
}
async function aggiornaSilenzioso() {
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (document.getElementById("velo")) return;
  const def = schermi[S.schermo];
  if (!def || !def.carica) return;
  const rid = renderId;
  silenzioso = true;
  try { await def.carica(S.params); } catch (e) { return; } finally { silenzioso = false; }
  await nuova("quieto");
  if (rid !== renderId) return;
  const y = window.scrollY;
  ridisegna();
  window.scrollTo(0, y);
}

// dispositivo da cui si usa l'app (per la sezione staff "Chi usa l'app"): "ios", "android" o "web" (browser)
const dispositivo = () => {
  try {
    const C = window.Capacitor;
    if (C && typeof C.nativePromise === "function") {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bridge) return "ios";
      if (window.androidBridge) return "android";
    }
  } catch (e) { /* niente */ }
  return "web";
};
// versione dei file dell'app in uso (es. 20261224f) e, su iPhone/Android, dell'app installata dallo store
// (es. "1.0.10 (16)"): arrivano al server con ogni richiesta e lo staff le vede in "Chi usa l'app"
export const VERSIONE_WEB = (() => { let v = window.GB_LOCALE || ""; try { v = v || new URL(import.meta.url).searchParams.get("v") || ""; } catch (e) { /* niente */ } return v; })();
let versioneNativa = "";
try { versioneNativa = localStorage.getItem("gbVerApp") || ""; } catch (e) { /* niente */ }
(async () => {
  try {
    const C = window.Capacitor;
    if (!C || typeof C.nativePromise !== "function" || !(C.isNativePlatform && C.isNativePlatform())) return;
    const i = await C.nativePromise("App", "getInfo");
    if (i && i.version) { versioneNativa = `${i.version}${i.build ? ` (${i.build})` : ""}`; localStorage.setItem("gbVerApp", versioneNativa); }
  } catch (e) { /* niente */ }
})();
// versione di Android (es. "13"), per capire i problemi che capitano solo su alcuni telefoni. I browser recenti nel testo
// scrivono sempre "Android 10; K": lì vale solo la versione chiesta a parte. Si manda il numero, non il modello del telefono
let versioneSo = "";
try { versioneSo = localStorage.getItem("gbVerSo") || ""; } catch (e) { /* niente */ }
(async () => {
  try {
    const ua = navigator.userAgent || "", m = /Android (\d{1,2}(?:\.\d{1,2}){0,2})/.exec(ua);
    if (!m) { versioneSo = ""; return; }
    let v = /Android 10; K\)/.test(ua) ? "" : m[1];
    const d = navigator.userAgentData;
    if (d && typeof d.getHighEntropyValues === "function") {
      const x = await d.getHighEntropyValues(["platformVersion"]).catch(() => null);
      if (x && /^[1-9]\d?(\.\d{1,2}){0,2}$/.test(x.platformVersion || "")) v = x.platformVersion;
    }
    v = v.replace(/(\.0)+$/, "");
    if (v) { versioneSo = v; localStorage.setItem("gbVerSo", v); }
  } catch (e) { /* niente */ }
})();
// 25/12/2026, prestazioni: le letture che partono nello stesso istante (apertura dell'app, cockpit, schermate con più
// riquadri) vanno al server in una sola richiesta "multi". Se il server non la conosce si manda una richiesta per volta.
// kpiBox e statistiche restano fuori: sono lente la prima volta e farebbero aspettare le altre
const LOTTO = new Set(["me", "info", "cruscotto", "utentiDaApprovare", "certificatiDaVerificare", "rateApScadute", "palinsesto",
  "alBox", "fotoStaff", "soci", "portaStato", "widget", "regole", "appello", "aspetto", "documenti", "impostazioni", "mieiPagamenti", "piani",
  "news", "newsStaff", "wodSettimana", "miePrenotazioni", "classifica", "scadenze", "notificheStaff", "richiesteSito"]);
const MAX_LOTTO = 12;
let codaLotto = null;
let lottoNo = false; // il server non ha "multi": niente lotti fino al prossimo avvio
async function chiamaUna(corpo) {
  const res = await fetch(API, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(corpo) });
  return res.json();
}
function chiama(azione, dati) {
  const corpo = { ...dati, azione, token: S.token, dev: dispositivo(), ver: VERSIONE_WEB, app: versioneNativa, so: versioneSo };
  if (lottoNo || !S.token || !LOTTO.has(azione)) return chiamaUna(corpo);
  return new Promise((ok, ko) => {
    if (!codaLotto) { codaLotto = []; setTimeout(inviaLotto, 0); }
    codaLotto.push({ corpo, ok, ko });
  });
}
function inviaLotto() {
  const lista = codaLotto || [];
  codaLotto = null;
  for (let i = 0; i < lista.length; i += MAX_LOTTO) inviaPezzo(lista.slice(i, i + MAX_LOTTO));
}
async function inviaPezzo(pezzo) {
  const una = (x) => chiamaUna(x.corpo).then(x.ok, x.ko);
  if (pezzo.length === 1) return una(pezzo[0]);
  const c = pezzo[0].corpo;
  let r;
  try {
    r = await chiamaUna({ azione: "multi", token: c.token, dev: c.dev, ver: c.ver, app: c.app, so: c.so,
      richieste: pezzo.map(({ corpo }) => { const { token, dev, ver, app, so, ...resto } = corpo; return resto; }) });
  } catch (e) { pezzo.forEach((x) => x.ko(e)); return; }
  if (r && r.ok && Array.isArray(r.risultati) && r.risultati.length === pezzo.length) {
    pezzo.forEach((x, i) => (r.risultati[i] && r.risultati[i].codice === "LOTTO" ? una(x) : x.ok(r.risultati[i] || { ok: false, errore: "Errore" })));
    return;
  }
  if (r && r.codice === "LOGIN") { pezzo.forEach((x) => x.ok(r)); return; }
  if (r && r.codice === "AGGIORNA") { pezzo.forEach((x) => x.ok(r)); return; }
  lottoNo = true; // server vecchio o risposta inattesa: si torna alle richieste singole
  pezzo.forEach(una);
}export async function api(azione, dati = {}) {
  let r;
  try {
    r = await chiama(azione, dati);
  } catch (e) {
    throw new ErroreApi("Connessione non riuscita. Controlla la rete e riprova.", "RETE");
  }
  if (!r.ok) {
    if (r.codice === "LOGIN" && S.token) { salvaToken(null); S.utente = null; vai("home"); }
    if (r.codice === "AGGIORNA" && typeof S.mostraAggiorna === "function") setTimeout(() => S.mostraAggiorna(), 0);
    throw new ErroreApi(r.errore || "Errore", r.codice);
  }
  if (VELOCI.has(azione)) {
    // risposte incomplete (portale del distributore non raggiungibile) non si salvano
    if (r.disponibile === false) { try { localStorage.removeItem(chiaveCache(azione, dati)); } catch (e) { /* niente */ } } else if (!r.errore) scriviCache(chiaveCache(azione, dati), r);
  } else if (!soloLettura(azione, dati)) svuotaCache(); // dopo una modifica le risposte salvate non valgono più
  return r;
}

// ── formattazione ──
// indirizzo di un'immagine da mettere in src="…": passa solo una foto incorporata pulita, un blob o un https; altrimenti "" (nessuna foto).
// Ogni <img> con una foto che arriva dal server o da un file usa SEMPRE imgSicura().
export const imgSicura = (u) => {
  const s = typeof u === "string" ? u : "";
  return /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(s) || /^(?:blob:|https:\/\/)/.test(s) ? h(s) : "";
};
export const h = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const euro = (cent) => {
  const s = (Number(cent || 0) / 100).toFixed(2).replace(".", ",");
  return (s.endsWith(",00") ? s.slice(0, -3) : s) + " €";
};
export const euro2 = (cent) => (Number(cent || 0) / 100).toFixed(2).replace(".", ",") + " €";
// sesso: M uomo, F donna (dal codice fiscale se non indicato: per le donne il giorno di nascita è +40)
export const SESSI = { M: "Uomo", F: "Donna" };
export const sessoDaCf = (cf) => {
  const s = String(cf || "").toUpperCase().trim();
  if (!/^[A-Z0-9]{16}$/.test(s)) return "";
  const gg = Number(s.slice(9, 11).replace(/[LMNPQRSTUV]/g, (c) => String("LMNPQRSTUV".indexOf(c))));
  return gg >= 1 && gg <= 31 ? "M" : gg >= 41 && gg <= 71 ? "F" : "";
};
export const htmlSesso = (s) => (s === "M" || s === "F" ? ` <span class="sessoB" title="${SESSI[s]}" aria-label="${SESSI[s]}">${s === "M" ? "U" : "D"}</span>` : "");
export const htmlSceltaSesso = (val, vuoto = "Scegli…", req = true) => `<label class="campo">Sesso<select name="sesso"${req ? " required" : ""}><option value="">${vuoto}</option><option value="M"${val === "M" ? " selected" : ""}>Uomo</option><option value="F"${val === "F" ? " selected" : ""}>Donna</option></select></label>`;
// fascia del tesseramento FIPE (stesso prezzo in app; agonista solo con certificato agonistico accettato)
export const FASCE_FIPE = { NA: "Non agonista", AG: "Agonista" };
export const htmlSceltaFascia = (val, nome = "fipeFascia", nota = true) => `<div class="campo"><span>Tesseramento FIPE</span><div class="riga" style="gap:8px;flex-wrap:wrap">${Object.entries(FASCE_FIPE).map(([k, n]) => `<label class="check" style="flex:1;min-width:130px"><input type="radio" name="${nome}" value="${k}" ${(val || "NA") === k ? "checked" : ""}><span>${n}</span></label>`).join("")}</div>${nota ? '<small>Il prezzo è lo stesso. Da agonista serve il certificato medico agonistico, accettato dallo staff.</small>' : ""}</div>`;
export const descrSessoCat = (c) => (c.sesso === "M" ? "Solo uomini" : c.sesso === "F" ? "Solo donne" : c.sesso === "MISTO" ? `Mista: ${c.uomini} ${c.uomini === 1 ? "uomo" : "uomini"} + ${c.donne} ${c.donne === 1 ? "donna" : "donne"}` : "");
export const dataIt = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const GG = ["Dom", "Lun", "Mar", "Mer", "Gio", "Ven", "Sab"];
const GGL = ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"];
const MM = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const dt = (iso) => new Date(`${iso}T12:00:00Z`);
export const giornoBreve = (iso) => GG[dt(iso).getUTCDay()];
export const giornoLungo = (iso) => `${GGL[dt(iso).getUTCDay()]} ${dt(iso).getUTCDate()} ${MM[dt(iso).getUTCMonth()]}`;
export const numGiorno = (iso) => dt(iso).getUTCDate();
export const oggi = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
export function addGiorni(iso, n) { const d = dt(iso); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
export const iniziali = (u) => ((u && u.nome ? u.nome[0] : "") + (u && u.cognome ? u.cognome[0] : "")).toUpperCase() || "?";
export const RUOLI = { admin: "Admin", segreteria: "Segreteria", coach: "Coach", socio: "Utente" };
export const isStaff = (u) => !!u && ["admin", "segreteria", "coach"].includes(u.ruolo);

// ── icone ──
const P = {
  cal: '<path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
  riciclo: '<path d="M7 19H4.8a1.8 1.8 0 0 1-1.6-2.7l4-6.8"/><path d="M11 19h8.2a1.8 1.8 0 0 0 1.6-2.7l-1.3-2.1"/><path d="m14 16-3 3 3 3"/><path d="M8.3 13.6 7.2 9.5l-4.1 1.1"/><path d="m9.3 5.8 1.1-1.9a1.8 1.8 0 0 1 3.1 0l4 6.8"/><path d="m13.4 9.6 4.1 1.1 1.1-4.1"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  card: '<path d="M3 7h18v11H3zM3 11h18M7 15h3"/>',
  user: '<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"/>',
  cambioArea: '<path d="M20 11a8 8 0 0 0-14.6-4.5M4 4v3h3M4 13a8 8 0 0 0 14.6 4.5M20 20v-3h-3"/><circle cx="12" cy="10.5" r="2"/><path d="M8.8 15.6a3.6 3.6 0 0 1 6.4 0"/>',
  users: '<path d="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a6 6 0 0 1 4 7"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  euro: '<path d="M17 6a7 7 0 1 0 0 12M4 10h9M4 14h9"/>',
  erg: '<circle cx="6" cy="14" r="3.5"/><path d="M9.5 14H21M14 14l-2.5-4H8.5M18 14v3.5M2.5 19.5h19"/>',
  tv: '<path d="M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM9 21h6M12 18v3M8 2l4 4 4-4"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>',
  clip: '<path d="M9 5h6M9 3h6v4H9zM6 5h-1a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1M8 13l3 3 5-5"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  news: '<path d="M5 4h11a1 1 0 0 1 1 1v14a1 1 0 0 0 1 1H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM17 8h2a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2M8 8h6M8 12h6M8 16h4"/>',
  wod: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  pt: '<path d="M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M9.5 2h5M12 2v3"/>',
  occhio: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  occhioNo: '<path d="M17.9 17.9A10.4 10.4 0 0 1 12 19c-6.4 0-10-7-10-7a18 18 0 0 1 5.1-5.9M9.9 5.2A9.6 9.6 0 0 1 12 5c6.4 0 10 7 10 7a18 18 0 0 1-2.2 3.2M14.1 14.1a3 3 0 1 1-4.2-4.2M3 3l18 18"/>',
  porta: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h8l3 2v16M14 12h.01M18 5v16"/>',
  wallet: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18M16 14h2"/>',
  regalo: '<path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7C9 7 7 6 7 4.5S9.500 2.500 12 7c2.500-4.500 5-4 5-2.500S15 7 12 7"/>',
  medaglia: '<circle cx="12" cy="15" r="5"/><path d="M8.5 11.5L6 3h4l2 5 2-5h4l-2.5 8.5"/>',
  trofeo: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  certOk: '<path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7l-4-4zM14 3v4h4M9 14l2 2 4-4"/>',
  sveglia: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3"/>',
  campana: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0"/>',
  cellulare: '<rect x="6.5" y="2" width="11" height="20" rx="2.5"/><path d="M11 18h2"/>',
  rendiconto: '<path d="M14 3H7a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7l-4-4zM14 3v4h4M9 12h6M9 16h3M14.5 16h.5"/>',
  distributore: '<path d="M5 9h11l-1.4 11H6.4L5 9zM16 11h1.5a2.5 2.5 0 0 1 0 5H15.4M8 2.5c0 1.5 1.2 1.5 1.2 3M12 2.5c0 1.5 1.2 1.5 1.2 3"/>',
  lampadina: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  grafico: '<path d="M4 20h16M7 16v-4M12 16V8M17 16V5"/>',
  cockpit: '<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4.5-5.5M6.5 13.5l1 .6M12 8.5v1.2M17.5 13.5l-1 .6"/><circle cx="12" cy="17" r="1.6"/>',
  pass: '<path d="M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V6zM14 6v12"/>',
  database: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  immagine: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  scudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4"/>',
  regola: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  chiave: '<circle cx="8" cy="15" r="4"/><path d="M10.8 12.2L20 3M16 7l3 3M13.5 9.5l2 2"/>',
  userPiu: '<path d="M10 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  aggiorna: '<path d="M21 12a9 9 0 0 1-15.5 6.2"/><path d="M3 12A9 9 0 0 1 18.5 5.8"/><path d="M18 2v4h-4"/><path d="M6 22v-4h4"/>',
};
// feedback aptico: nell'app con il modulo Haptics di Capacitor, altrimenti la vibrazione del browser (Android)
export function vibra(stile = "LIGHT") {
  const H = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Haptics;
  if (H && typeof H.impact === "function") { H.impact({ style: stile }).catch(() => {}); return; }
  if (navigator.vibrate) { try { navigator.vibrate(stile === "LIGHT" ? 10 : 15); } catch (e) { /* niente */ } }
}
export const icona = (n, cls = "") => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ""}</svg>`;

// ── schermi e navigazione ──
export const schermi = {};
export const azioni = {};
// accesso rapido con Face ID / impronta (vedi htmlBio)
azioni.attivaBio = async (el) => {
  try { el.disabled = true; await bioAttiva(); toast("Accesso rapido attivo"); } catch (e) { if (e && e.message && !/cancel|annull/i.test(e.message)) toast(e.message); } finally { el.disabled = false; render(); }
};
azioni.disattivaBio = async () => { await bioDisattiva(); toast("Accesso rapido disattivato"); render(); };
export const moduli = {};
let nVai = 0; // quante volte si è cambiata schermata (per fare una cosa solo all'apertura, non ai ridisegni)
export const numeroVai = () => nVai;
// porta in alto, sotto la barra, l'elemento indicato (es. il giorno di oggi nel WOD), solo all'apertura della schermata
const scrollFatto = {};
export function scorriAllApertura(chiave, sel) {
  if (scrollFatto[chiave] === nVai) return;
  scrollFatto[chiave] = nVai;
  requestAnimationFrame(() => setTimeout(() => {
    const el = document.querySelector(sel);
    if (!el) return;
    const top = document.getElementById("top"), alto = top ? top.offsetHeight : 0;
    window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - alto - 10), behavior: "auto" });
  }, 0));
}
export function vai(schermo, params = {}) {
  nVai++;
  chiudiPopup();
  S.schermo = schermo; S.params = params;
  render();
  window.scrollTo(0, 0);
}
let renderId = 0;
// La striscia dei giorni resta dov'era quando la schermata si ridisegna (altrimenti torna all'inizio
// e poi "scorre" tutta la settimana): si sposta solo quanto serve per mostrare il giorno scelto.
let scrollGiorni = null, schermoInApp = null;   // schermoInApp: la schermata che è disegnata adesso
const salvaGiorni = () => { const g = document.querySelector("#app .giorni"); scrollGiorni = g ? { schermo: schermoInApp, left: g.scrollLeft } : null; };
function ripristinaGiorni() {
  schermoInApp = S.schermo;
  const g = document.querySelector("#app .giorni");
  if (!g) return;
  if (scrollGiorni && scrollGiorni.schermo === S.schermo) g.scrollLeft = scrollGiorni.left;
  const sel = g.querySelector('.giorno[aria-pressed="true"]');
  if (!sel) return;
  const r = sel.getBoundingClientRect(), rg = g.getBoundingClientRect();
  const vicino = scrollGiorni && scrollGiorni.schermo === S.schermo;
  if (!vicino) { const prec = sel.previousElementSibling; g.scrollLeft = Math.max(0, (prec || sel).offsetLeft - g.offsetLeft - 16); return; }   // prima apertura: il giorno scelto, con quello prima accanto
  // giorno appena fuori dal bordo: la striscia scorre solo di quel giorno
  if (r.right > rg.right - 8) g.scrollTo({ left: g.scrollLeft + (r.right - rg.right) + 16, behavior: "smooth" });
  else if (r.left < rg.left + 8) g.scrollTo({ left: Math.max(0, g.scrollLeft - (rg.left - r.left) - 16), behavior: "smooth" });
}
// foto incorporate nelle schermate (data:image… base64, anche 40 KB l'una): convertite una volta sola in un
// indirizzo blob: corto, così l'HTML resta leggero e il telefono non decodifica di nuovo le foto a ogni ridisegno
const FOTO_BLOB = new Map();
export function leggero(html) {
  if (!html || typeof html !== "string" || html.indexOf("data:image/") < 0) return html;
  return html.replace(/(["'(])(data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]{2000,})(?=["')])/g, (x, q, u) => {
    let b = FOTO_BLOB.get(u);
    if (!b) {
      try {
        const bin = atob(u.slice(u.indexOf(",") + 1)), a = new Uint8Array(bin.length);
        for (let k = 0; k < bin.length; k++) a[k] = bin.charCodeAt(k);
        b = URL.createObjectURL(new Blob([a], { type: u.slice(5, u.indexOf(";")) }));
        if (FOTO_BLOB.size > 400) FOTO_BLOB.clear();
        FOTO_BLOB.set(u, b);
      } catch (e) { return x; }
    }
    return q + b;
  });
}
// nuova grafica in prova (nuova.js): S.nuova c'è solo per chi è abilitato; per tutti gli altri queste chiamate non fanno nulla
const nuova = (cosa, ...a) => { try { return S.nuova ? S.nuova[cosa](...a) : undefined; } catch (e) { console.error(e); return undefined; } };
export async function render() {
  const id = ++renderId;
  if (S.schermo !== "timer") orientamentoLibero(false);
  const def = schermi[S.schermo] || schermi.home;
  const main = document.getElementById("app");
  salvaGiorni();
  nuova("prima", main);
  disegnaChrome(def);
  // schermata già aperta prima (def.pronto: i suoi dati sono in memoria): si disegna subito con quelli
  // e si aggiorna in sottofondo; si ridisegna solo se qualcosa è cambiato (e non mentre si scrive)
  let pronto = false;
  if (def.carica && def.pronto && !silenzioso) { try { pronto = !!def.pronto(S.params); } catch (e) { pronto = false; } }
  if (pronto) {
    let h0 = "";
    try { h0 = def.html(S.params); } catch (e) { pronto = false; }
    if (pronto) {
      main.innerHTML = leggero(h0);
      aggiornaAltezzaTop();
      ripristinaGiorni();
      nuova("dopo", main);
      if (def.dopo) def.dopo(S.params);
      Promise.resolve().then(() => def.carica(S.params)).then(() => nuova("quieto")).then(() => {
        if (id !== renderId) return;
        let h1;
        try { h1 = def.html(S.params); } catch (e) { return; }
        if (h1 === h0) return;
        const a = document.activeElement;
        if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
        if (document.getElementById("velo")) return;
        const y = window.scrollY;
        ridisegna();
        window.scrollTo(0, y);
      }).catch(() => { /* resta quello che si vede */ });
      return;
    }
  }
  if (def.carica) {
    main.innerHTML = '<div class="carica"><div class="spinner" role="status" aria-label="Caricamento"></div></div>';
    try { await def.carica(S.params); } catch (e) {
      if (id !== renderId) return;
      main.innerHTML = `<div class="card"><p class="errore">${h(e.message)}</p><button class="btn" data-act="ricarica">Riprova</button></div>`;
      return;
    }
  }
  if (id !== renderId) return;
  let html;
  try { html = def.html(S.params); } catch (e) {
    // dati arrivati incompleti o diversi dal previsto: messaggio con "Riprova" invece della rotellina che gira per sempre
    console.error(e);
    main.innerHTML = '<div class="card"><p class="errore">Non è stato possibile mostrare questa pagina.</p><button class="btn" data-act="ricarica">Riprova</button></div>';
    return;
  }
  main.innerHTML = leggero(html);
  aggiornaAltezzaTop();
  ripristinaGiorni();
  nuova("dopo", main);
  if (def.dopo) def.dopo(S.params);
}
// altezza della barra in alto: serve alla striscia dei giorni per restare fissata subito sotto
function aggiornaAltezzaTop() { const t = document.getElementById("top"); if (t && t.offsetHeight) document.documentElement.style.setProperty("--hTop", `${t.offsetHeight}px`); }
window.addEventListener("resize", aggiornaAltezzaTop);
export function ridisegnaChrome() { const def = schermi[S.schermo]; if (def) disegnaChrome(def); }
export function ridisegna() {
  const def = schermi[S.schermo];
  if (!def) return;
  let html;
  try { html = def.html(S.params); } catch (e) { console.error(e); return; } // resta quello che si vede
  salvaGiorni();
  const main = document.getElementById("app");
  nuova("prima", main);
  main.innerHTML = leggero(html);
  ripristinaGiorni();
  nuova("dopo", main);
  if (def.dopo) def.dopo(S.params);
}
azioni.ricarica = () => render();
// ── trascina giù per aggiornare: in cima alla pagina, un dito che tira verso il basso ricarica i dati della schermata ──
let ptr = null, ptrInCorso = false;
const PTR_SOGLIA = 72, PTR_MAX = 110;
function ptrEl() {
  let el = document.getElementById("ptr");
  if (!el) {
    el = document.createElement("div");
    el.id = "ptr"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 4v11m0 0l-5-5m5 5l5-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    document.body.appendChild(el);
  }
  return el;
}
// un elemento con la sua barra di scorrimento non ancora in cima: lì il dito scorre quello, non aggiorna
function scorreDentro(t) {
  for (let n = t; n && n !== document.body; n = n.parentElement) {
    if (n.scrollTop > 0) { const o = getComputedStyle(n).overflowY; if (o === "auto" || o === "scroll") return true; }
  }
  return false;
}
document.addEventListener("touchstart", (e) => {
  ptr = null;
  if (ptrInCorso || e.touches.length !== 1 || window.scrollY > 0 || document.getElementById("velo") || document.getElementById("visore")) return;
  const def = schermi[S.schermo];
  if (!def || def.noAggiorna) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
  if (e.target.closest("input, textarea, select, canvas, .firma-box, [data-noswipe], .gr24") || scorreDentro(e.target)) return;
  ptr = { y: e.touches[0].clientY, x: e.touches[0].clientX, d: 0, attivo: false };
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (!ptr) return;
  const p = e.touches[0], dy = p.clientY - ptr.y, dx = p.clientX - ptr.x;
  if (!ptr.attivo) {
    if (dy < 10 || Math.abs(dx) > dy || window.scrollY > 0) { if (dy < -4 || Math.abs(dx) > 10) ptr = null; return; }
    ptr.attivo = true;
  }
  if (e.cancelable) e.preventDefault();     // il dito tira l'aggiornamento, non la pagina
  ptr.d = Math.min(PTR_MAX, Math.max(0, (dy - 10) * 0.55));
  const el = ptrEl(), pronto = ptr.d >= PTR_SOGLIA;
  el.classList.add("vis"); el.classList.toggle("pronto", pronto);
  el.style.transform = `translate(-50%, ${ptr.d}px) rotate(${pronto ? 180 : Math.round((ptr.d / PTR_SOGLIA) * 150)}deg)`;
  el.style.opacity = String(Math.min(1, ptr.d / 40));
}, { passive: false });
document.addEventListener("touchend", async () => {
  const t = ptr; ptr = null;
  if (!t || !t.attivo) return;
  const el = ptrEl();
  if (t.d < PTR_SOGLIA) { el.classList.remove("vis", "pronto"); el.style.transform = ""; el.style.opacity = ""; return; }
  ptrInCorso = true;
  el.classList.add("gira"); el.classList.remove("pronto");
  el.style.transform = `translate(-50%, ${PTR_SOGLIA * 0.8}px)`; el.style.opacity = "1";
  try {
    // si riprendono dal server i dati della schermata; restano gli indirizzi (es. quale gara è aperta, quale scheda)
    const resta = {};
    for (const [k, v] of Object.entries(S.cache)) if (v === null || ["string", "number", "boolean"].includes(typeof v) || /^f[A-Z]/.test(k)) resta[k] = v;   // fCassa, fRend…: filtri scelti
    S.cache = resta;
    forzaRete = true;
    try { await render(); } finally { forzaRete = false; }
  } catch (e) { /* render mostra già l'errore con "Riprova" */ }
  ptrInCorso = false;
  el.classList.remove("vis", "gira"); el.style.transform = ""; el.style.opacity = "";
}, { passive: true });
document.addEventListener("touchcancel", () => { ptr = null; const el = document.getElementById("ptr"); if (el && !ptrInCorso) { el.classList.remove("vis", "pronto"); el.style.transform = ""; el.style.opacity = ""; } }, { passive: true });
azioni.vai = (el) => vai(el.dataset.to, { ...el.dataset });
azioni.indietro = () => history.length > 1 && S.prec ? vai(S.prec.schermo, S.prec.params) : vai(S.home || "home");

let navCorrente = [];
export function impostaNav(voci) { navCorrente = voci || []; }
function disegnaChrome(def) {
  const top = document.getElementById("top");
  const nav = document.getElementById("nav");
  const u = S.utente;
  if (nuova("attiva")) { if (nuova("chrome", def, navCorrente, top, nav)) return; } else nuova("spegni");
  top.innerHTML = `${def.indietro ? `<button class="chiudi" data-act="vai" data-to="${h(def.indietro)}" aria-label="Indietro">${icona("back")}</button>` : `<img src="${LOGO_PICCOLO}" alt="GrossBox" width="58" height="36">`}
    <div class="titolo">${h(def.titolo || "")}</div>
    ${u ? `<div class="chi">${h(u.nome)}<br><span class="tiny">${h(S.area === "staff" ? RUOLI[u.ruolo] : "Utente")}</span></div>` : ""}`;
  const voci = def.nav === false ? [] : navCorrente;
  document.body.classList.toggle("no-nav", !voci.length);
  nav.hidden = !voci.length;
  // staff: ultima voce in basso a destra per passare tra area utente e area staff
  const cambio = u && isStaff(u) && !u.soloGare ? `<button class="cambioArea" data-area="${S.area === "staff" ? "socio" : "staff"}" aria-label="${S.area === "staff" ? "Passa all'area utente" : "Passa all'area staff"}">${icona("cambioArea")}<span>${S.area === "staff" ? "Utente" : "Staff"}</span></button>` : "";
  nav.innerHTML = voci.map((v) => `<button data-act="tab" data-to="${v.id}" ${def.tab === v.id ? 'aria-current="page"' : ""}>${icona(v.icona)}${v.pallino ? '<span class="pallino"></span>' : ""}<span>${h(v.nome)}</span></button>`).join("") + (voci.length ? cambio : "");
  nav.classList.toggle("fitta", voci.length + (voci.length && cambio ? 1 : 0) > 7);
}
azioni.tab = (el) => vai(el.dataset.to);

// ── messaggi ──
export function toast(msg, err) {
  const d = document.createElement("div");
  d.textContent = msg;
  if (err) d.className = "err";
  document.getElementById("toast").appendChild(d);
  setTimeout(() => d.remove(), err ? 5200 : 3200);
}
// Con un popup aperto la pagina sotto non deve scorrere (su iPhone il dito "trascina" anche lo sfondo)
let scrollBloccato = null;
function bloccaScroll() {
  if (scrollBloccato !== null) return;
  scrollBloccato = window.scrollY || 0;
  const b = document.body.style;
  b.position = "fixed"; b.top = `-${scrollBloccato}px`; b.left = "0"; b.right = "0";
}
function sbloccaScroll() {
  if (scrollBloccato === null) return;
  const y = scrollBloccato;
  scrollBloccato = null;
  const b = document.body.style;
  b.position = ""; b.top = ""; b.left = ""; b.right = "";
  window.scrollTo(0, y);
}
// iPhone: chiusa la tastiera dentro un popup, la pagina può restare spostata e il popup smette di scorrere.
// Quando nessun campo è più attivo si riporta la pagina a posto e si ricrea lo scorrimento del popup.
function sistemaDopoTastiera() {
  if (!document.getElementById("velo")) return;
  const sistema = (rifaiScorrimento) => {
    if (!document.getElementById("velo")) return;
    const a = document.activeElement;
    if (a && a.matches && a.matches("input:not([type=checkbox]):not([type=radio]), textarea, select")) return;
    // l'iPhone lascia la vista spostata verso l'alto anche quando la pagina risulta "a zero": si riporta giù sempre
    window.scrollTo(0, 0);
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (!rifaiScorrimento) return;
    document.querySelectorAll("#velo .corpo").forEach((c) => {
      const y = c.scrollTop;
      c.style.overflow = "hidden";
      void c.offsetHeight; // forza il ricalcolo
      c.style.overflow = "";
      c.scrollTop = y;
    });
  };
  // subito e di nuovo a tastiera chiusa del tutto (l'animazione dura circa un terzo di secondo)
  setTimeout(() => sistema(false), 60);
  setTimeout(() => sistema(true), 420);
}
document.addEventListener("focusout", sistemaDopoTastiera);

// ── Apri la porta dall'app: funziona solo davanti al box (controlla la posizione del telefono) ──
// pressione lunga: finché il dito è giù il telefono non deve selezionare il testo né aprire il menu "Copia",
// nemmeno quello della finestra che compare sotto il dito
let selTimer = null;
const selFerma = () => document.body.classList.contains("noSel");
const selRiparti = (ms) => { clearTimeout(selTimer); selTimer = setTimeout(() => document.body.classList.remove("noSel"), ms); };
export function bloccaSelezione() {
  document.body.classList.add("noSel");
  try { getSelection().removeAllRanges(); } catch (e) {}
  selRiparti(6000);
}
["pointerup", "touchend", "touchcancel"].forEach((t) => document.addEventListener(t, () => { if (selFerma()) selRiparti(700); }, { passive: true }));
["selectstart", "contextmenu"].forEach((t) => document.addEventListener(t, (e) => { if (selFerma()) e.preventDefault(); }, true));
// chi compone il numero dei soci abbonati (Cockpit e Statistiche): chiave del server, nome, nome dentro una frase
export const TIPI_ABB = [["base", "Con abbonamento", "con abbonamento"], ["staff", "Staff", "dello staff"], ["wellhub", "Wellhub", "Wellhub"], ["dropin", "Drop-in", "drop-in"], ["onramp", "On-Ramp", "On-Ramp"], ["personal", "Solo personal", "solo personal"]];
// ── rate di un abbonamento: una tacca per rata; verdi quelle pagate, arancione la prossima (rossa se scaduta), grigie le altre ──
export function htmlRateBarre(pagate, tot, { scaduta = false } = {}) {
  const T = Math.max(1, Math.min(36, Math.round(Number(tot) || 1))), P = Math.max(0, Math.min(T, Math.round(Number(pagate) || 0))), M = T - P;
  const W = 320, g = W / T, l = Math.max(3, g - Math.min(6, g * .24)), s = Math.min(7, l * .35);
  let b = "";
  for (let i = 0; i < T; i++) {
    const x = i * g, d = `M${x.toFixed(1)} 30L${(x + s).toFixed(1)} 4h${(l - s).toFixed(1)}L${(x + l - s).toFixed(1)} 30z`;
    b += `<path d="${d}" fill="${i < P ? "#3ccf74" : i === P ? (scaduta ? "#ff5d52" : "#fd7205") : "#3a3a3f"}"${i === P && !scaduta ? ' fill-opacity=".95"' : ""}/>`;
  }
  return `<div class="rateB" role="img" aria-label="${P} ${P === 1 ? "rata pagata" : "rate pagate"} su ${T}, ${M ? `${M === 1 ? "ne manca 1" : `ne mancano ${M}`}` : "tutte pagate"}"><svg aria-hidden="true" width="100%" viewBox="0 0 ${W} 34">${b}</svg>
    <div aria-hidden="true"><span class="pag"><b>${P}</b> ${P === 1 ? "pagata" : "pagate"}</span><span>${M ? `<b>${M}</b> ${M === 1 ? "mancante" : "mancanti"}` : ""}</span></div></div>`;
}
export const htmlApriPorta = () => (S.utente ? `<button class="btn pri full apriPorta" data-act="apriPorta">${icona("porta")}<span>Apri la porta</span></button>` : "");
const nativa = () => !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
function erroreGps(e) {
  const c = e && (e.code !== undefined ? e.code : e.message);
  if (c === 1 || /denied|permission|negat/i.test(String(c))) return new Error("Per aprire la porta l'app deve sapere che sei al box: consenti l'uso della posizione nelle impostazioni del telefono e riprova.");
  if (c === 3 || /timeout|time out/i.test(String(c))) return new Error("Non riesco a trovare la tua posizione: attiva il GPS e riprova.");
  return new Error("Posizione non disponibile: attiva la localizzazione del telefono e riprova.");
}
export async function posizioneTelefono() {
  const opz = { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 };
  const G = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Geolocation;
  if (nativa()) {
    if (!G) throw new Error("Aggiorna l'app GrossBox dallo store per aprire la porta dal telefono.");
    try {
      const perm = await G.checkPermissions();
      if (perm.location !== "granted" && perm.coarseLocation !== "granted") {
        const r = await G.requestPermissions();
        if (r.location !== "granted" && r.coarseLocation !== "granted") throw { code: 1 };
      }
      const p = await G.getCurrentPosition(opz);
      return { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy };
    } catch (e) { throw erroreGps(e); }
  }
  if (!navigator.geolocation) throw new Error("Questo browser non sa dare la posizione: apri la porta dall'app GrossBox.");
  return new Promise((ok, ko) => navigator.geolocation.getCurrentPosition(
    (p) => ok({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }), (e) => ko(erroreGps(e)), opz));
}
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
azioni.apriPorta = async (el) => {
  if (el.classList.contains("inCorso")) return;
  const testo = el.querySelector("span");
  const metti = (t) => { if (testo && document.body.contains(el)) testo.textContent = t; };
  el.classList.add("inCorso"); vibra("LIGHT");
  try {
    metti("Controllo la posizione…"); nuova("porta", "posizione");
    let pos = await posizioneTelefono();
    if (pos.acc > 100) { try { const p2 = await posizioneTelefono(); if (p2.acc < pos.acc) pos = p2; } catch (e) { /* tengo la prima */ } }
    metti("Apro la porta…"); nuova("porta", "apro");
    const { id } = await api("apriPorta", pos);
    const fine = Date.now() + 15000;
    let stato = "ATTESA", errore = "";
    while (Date.now() < fine) {
      await attendi(1000);
      const r = await api("apriPortaStato", { id }).catch(() => null);
      if (!r) continue;
      stato = r.stato; errore = r.errore || "";
      if (!["ATTESA", "INVIATO"].includes(stato)) break;
    }
    if (stato === "APERTA") { vibra("HEAVY"); metti("Porta aperta"); if (!nuova("porta", "aperta")) toast("Porta aperta: entra pure!"); await attendi(2500); }
    else if (stato === "ERRORE") throw new Error(`La porta non si è aperta${errore ? ` (${errore})` : ""}: entra con il codice o il QR.`);
    else throw new Error("La porta non ha risposto: entra con il codice o il QR.");
  } catch (e) {
    toast(e.message, true);
  } finally {
    el.classList.remove("inCorso"); metti("Apri la porta"); nuova("porta", "fine");
  }
};

// ── Cambio password: i campi compaiono solo dopo aver toccato "Cambia password" ──
azioni.mostraCambioPw = (el) => {
  const card = el.closest(".card"), f = card && card.querySelector('form[data-form="password"]');
  if (!f) return;
  f.hidden = false; el.hidden = true;
  const i = f.querySelector("input"); if (i) i.focus();
};
export function chiudiCambioPw(f) {
  f.reset(); f.hidden = true;
  const err = f.querySelector(".errore"); if (err) err.textContent = "";
  f.querySelectorAll("input[data-occhio]").forEach((i) => { i.type = "password"; });
  f.querySelectorAll(".occhio").forEach((o) => { o.innerHTML = icona("occhioNo"); o.setAttribute("aria-pressed", "false"); o.setAttribute("aria-label", "Mostra la password"); });
  const b = f.closest(".card") && f.closest(".card").querySelector('[data-act="mostraCambioPw"]'); if (b) b.hidden = false;
}
azioni.annullaCambioPw = (el) => { const f = el.closest("form"); if (f) chiudiCambioPw(f); };

// ── Mostra/nascondi password: un occhio dentro ogni campo password (barrato quando è nascosta) ──
function aggiungiOcchi() {
  document.querySelectorAll('input[type="password"]:not([data-occhio])').forEach((inp) => {
    inp.dataset.occhio = "1";
    const box = document.createElement("span");
    box.className = "campoPw";
    inp.parentNode.insertBefore(box, inp);
    box.appendChild(inp);
    const b = document.createElement("button");
    b.type = "button";
    b.className = "occhio";
    const segna = (visibile) => {
      b.innerHTML = icona(visibile ? "occhio" : "occhioNo");
      b.setAttribute("aria-label", visibile ? "Nascondi la password" : "Mostra la password");
      b.setAttribute("aria-pressed", visibile ? "true" : "false");
    };
    segna(false);
    b.addEventListener("click", (e) => {
      e.preventDefault(); e.stopPropagation();
      const visibile = inp.type === "password";
      inp.type = visibile ? "text" : "password";
      segna(visibile);
    });
    // il dito sull'occhio non deve far perdere il fuoco al campo (sul telefono la tastiera resta aperta)
    b.addEventListener("mousedown", (e) => e.preventDefault());
    box.appendChild(b);
  });
}
new MutationObserver(aggiungiOcchi).observe(document.documentElement, { childList: true, subtree: true });
aggiungiOcchi();
if (window.visualViewport) window.visualViewport.addEventListener("resize", sistemaDopoTastiera);
export function popup({ titolo = "", corpo = "", piede = "", full = false, chiudibile = true, onClose, classe = "" }) {
  chiudiPopup();
  bloccaScroll();
  const v = document.createElement("div");
  v.className = "velo";
  v.id = "velo";
  v.innerHTML = `<div class="pop ${full ? "full" : ""} ${classe}" role="dialog" aria-modal="true" aria-label="${h(titolo)}">
    <div class="testa"><h2>${h(titolo)}</h2>${chiudibile ? '<button class="chiudi" data-act="chiudiPopup" aria-label="Chiudi">×</button>' : ""}</div>
    <div class="corpo">${leggero(corpo)}</div>${piede ? `<div class="piede">${piede}</div>` : ""}</div>`;
  v._onClose = onClose;
  if (chiudibile) v.addEventListener("click", (e) => { if (e.target === v) chiudiPopup(); });
  document.body.appendChild(v);
  return v.querySelector(".pop");
}
export function chiudiPopup() {
  const v = document.getElementById("velo");
  if (v) { const f = v._onClose; v.remove(); sbloccaScroll(); if (f) f(); }
}
azioni.chiudiPopup = () => chiudiPopup();
export function conferma(titolo, testo, etichetta = "Conferma", pericolo = false) {
  return new Promise((ok) => {
    let scelto = false;
    popup({
      titolo, corpo: `<p>${h(testo)}</p>`,
      piede: `<button class="btn ${pericolo ? "bad" : "pri"} full" data-act="confermaSi">${h(etichetta)}</button><button class="btn ghost full" data-act="chiudiPopup">Annulla</button>`,
      onClose: () => ok(scelto),
    });
    azioni.confermaSi = () => { scelto = true; chiudiPopup(); };
  });
}

// ── eventi: un solo gestore per click e invio moduli ──
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const fn = azioni[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
// ── barra di ricerca con la X per cancellare il testo ──
export const htmlCerca = (id, ph, val = "", stile = "") => `<div class="cercaBox${val ? " pieno" : ""}"${stile ? ` style="${stile}"` : ""}><input type="search" id="${id}" placeholder="${h(ph)}" value="${h(val || "")}" autocomplete="off" enterkeyhint="search"><button type="button" class="cercaX" data-act="pulisciCerca" aria-label="Cancella la ricerca">${icona("x", "")}</button></div>`;
document.addEventListener("input", (e) => {
  const b = e.target && e.target.closest ? e.target.closest(".cercaBox") : null;
  if (b) b.classList.toggle("pieno", !!e.target.value);
});
azioni.pulisciCerca = (el) => {
  const i = el.parentElement && el.parentElement.querySelector("input");
  if (!i) return;
  i.value = "";
  i.dispatchEvent(new Event("input", { bubbles: true }));
  i.focus();
};
// ── coach delle classi con la foto (palinsesto): le foto dello staff restano sul telefono e si aggiornano ogni 30 minuti ──
const CHIAVE_FOTO_STAFF = "gbapp-fotoStaff";
let fotoStaffIn = null;
try { const c = JSON.parse(localStorage.getItem(CHIAVE_FOTO_STAFF) || "null"); if (c && c.foto) S.fotoStaff = c.foto; } catch (e) { /* niente */ }
export function caricaFotoStaff() {
  if (!S.token || fotoStaffIn) return;
  let c = null;
  try { c = JSON.parse(localStorage.getItem(CHIAVE_FOTO_STAFF) || "null"); } catch (e) { /* niente */ }
  if (c && Date.now() - c.t < 30 * 60000) return;
  // 25/12/2026: si manda l'impronta delle foto che ci sono già; se non sono cambiate il server risponde senza foto
  fotoStaffIn = api("fotoStaff", { hash: (c && c.hash) || "" }).then((r) => {
    if (!r.stessa || !S.fotoStaff) S.fotoStaff = r.foto || S.fotoStaff || {};
    try { localStorage.setItem(CHIAVE_FOTO_STAFF, JSON.stringify({ t: Date.now(), foto: S.fotoStaff, hash: r.hash || "" })); } catch (e) { /* spazio esaurito */ }
    // foto arrivate dopo il disegno: si mettono al loro posto senza ridisegnare la schermata
    document.querySelectorAll(".avC[data-c]").forEach((el) => {
      const f = S.fotoStaff[el.dataset.c];
      if (imgSicura(f) && !el.querySelector("img")) el.innerHTML = `<img src="${imgSicura(f)}" alt="" loading="lazy">`;
    });
  }).catch(() => { /* resta con le iniziali */ }).finally(() => { fotoStaffIn = null; });
}
export function htmlCoach(c, vuoto = "") {
  if (!c.coach) return vuoto ? `<span class="coachC vuoto">${h(vuoto)}</span>` : "";
  const f = c.coachId && S.fotoStaff ? S.fotoStaff[c.coachId] : "";
  const ini = String(c.coach).trim().split(/\s+/).map((x) => x[0] || "").join("").slice(0, 2).toUpperCase();
  return `<span class="coachC"><span class="avC" data-c="${h(c.coachId || "")}" aria-hidden="true">${imgSicura(f) ? `<img src="${imgSicura(f)}" alt="" loading="lazy">` : h(ini)}</span><span class="coachN">${h(c.coach)}</span></span>`;
}
// ── palinsesto: swipe a destra o a sinistra per passare al giorno dopo o prima ──
// Le classi seguono il dito mentre si scorre; lasciando oltre la soglia escono di lato ed entra il giorno nuovo.
let tocco = null;
const pezziDopo = (striscia) => { const v = []; for (let n = striscia.nextElementSibling; n; n = n.nextElementSibling) v.push(n); return v; };
function spostaPezzi(pezzi, dx, durata = 0) {
  const op = dx ? Math.max(0.8, 1 - Math.abs(dx) / (window.innerWidth * 2.5)) : "";
  pezzi.forEach((p) => {
    p.style.transition = durata ? `transform ${durata}ms ease-out, opacity ${durata}ms ease-out` : "none";
    p.style.transform = dx ? `translateX(${dx}px)` : "";
    p.style.opacity = op === "" ? "" : String(op);
  });
}
function pulisciPezzi(pezzi) { pezzi.forEach((p) => { p.style.transition = ""; p.style.transform = ""; p.style.opacity = ""; }); }
// Anteprima del giorno accanto: mentre si trascina si vedono tutti e due i giorni, affiancati.
// La schermata dice in quale chiave di S.cache tiene il giorno scelto (chiaveGiorno).
function creaAnteprima(tc, verso) {
  const def = schermi[S.schermo], j = tc.i - verso;   // verso -1: si va al giorno dopo
  if (!def || !def.chiaveGiorno || j < 0 || j >= tc.giorni.length || !tc.pezzi.length) return null;
  const chiave = def.chiaveGiorno, prima = S.cache[chiave];
  let html = "";
  try { S.cache[chiave] = tc.giorni[j].dataset.d; html = def.html(S.params); } catch (e) { html = ""; } finally { S.cache[chiave] = prima; }
  if (!html) return null;
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  const g = tpl.content.querySelector(".giorni");
  if (!g) return null;
  const app = document.getElementById("app"), cs = getComputedStyle(app), p0 = tc.pezzi[0];
  const el = document.createElement("div");
  el.className = "swipeAnteprima"; el.setAttribute("aria-hidden", "true");
  el.style.cssText = `top:${p0.offsetTop}px;left:${p0.offsetLeft}px;width:${p0.offsetWidth}px;gap:${cs.rowGap || cs.gap || "16px"}`;
  for (let n = g.nextElementSibling; n; n = n.nextElementSibling) el.appendChild(n.cloneNode(true));
  app.appendChild(el);
  return { verso, el, j };
}
function spostaAnteprima(tc, dx, durata = 0, curva = "ease-out") {
  const a = tc.anteprima;
  if (!a) return;
  const larg = document.getElementById("app").clientWidth || window.innerWidth;
  a.el.style.transition = durata ? `transform ${durata}ms ${curva}` : "none";
  a.el.style.transform = `translateX(${dx - a.verso * larg}px)`;
}
function togliAnteprima(tc) { if (tc && tc.anteprima) { tc.anteprima.el.remove(); tc.anteprima = null; } }
document.addEventListener("touchstart", (e) => {
  tocco = null;
  if (e.touches.length !== 1 || document.getElementById("velo")) return;
  if (e.target.closest("input, textarea, select, canvas, .giorni, [data-noswipe]")) return;
  const strisce = [...document.querySelectorAll(".giorni")].filter((g) => g.offsetParent);
  if (strisce.length !== 1) return;
  const giorni = [...strisce[0].querySelectorAll(".giorno")];
  const i = giorni.findIndex((g) => g.getAttribute("aria-pressed") === "true");
  if (i < 0) return;
  tocco = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), dir: null, striscia: strisce[0], giorni, i, dx: 0, pezzi: [] };
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (!tocco) return;
  const p = e.touches[0];
  const dx = p.clientX - tocco.x, dy = p.clientY - tocco.y;
  if (!tocco.dir) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    tocco.dir = Math.abs(dx) > Math.abs(dy) * 1.2 ? "h" : "v";
    if (tocco.dir === "v") { tocco = null; return; }
    tocco.pezzi = pezziDopo(tocco.striscia);
  }
  if (e.cancelable) e.preventDefault();
  // ai bordi (primo o ultimo giorno) si sposta poco, come un elastico
  const bordo = (dx < 0 && tocco.i >= tocco.giorni.length - 1) || (dx > 0 && tocco.i <= 0);
  tocco.dx = dx;
  spostaPezzi(tocco.pezzi, bordo ? dx * 0.25 : dx);
  // il giorno accanto entra dal lato verso cui si trascina
  const verso = dx < 0 ? 1 : -1;   // 1: entra da destra (giorno dopo)
  if (!bordo && dx !== 0 && (!tocco.anteprima || tocco.anteprima.verso !== -verso)) {
    togliAnteprima(tocco);
    tocco.anteprima = creaAnteprima(tocco, -verso);
  }
  if (bordo) togliAnteprima(tocco);
  spostaAnteprima(tocco, dx);
}, { passive: false });
function fineTocco(e, annullato) {
  const tc = tocco;
  tocco = null;
  if (!tc || tc.dir !== "h") return;
  const dx = tc.dx, veloce = Math.abs(dx) / Math.max(1, Date.now() - tc.t) > 0.5;
  const j = tc.i + (dx < 0 ? 1 : -1);
  const vai = !annullato && j >= 0 && j < tc.giorni.length && (Math.abs(dx) > 70 || (veloce && Math.abs(dx) > 30));
  if (!vai) {
    spostaPezzi(tc.pezzi, 0, 260); spostaAnteprima(tc, 0, 260);
    setTimeout(() => { pulisciPezzi(tc.pezzi); togliAnteprima(tc); }, 280);
    return;
  }
  scorriAlGiorno(tc, j, dx < 0 ? -1 : 1, veloce);
}
// Il giorno che esce e quello che entra scorrono insieme, affiancati, come pagine
const ATTESA_MAX_RIDISEGNO = 1500;
function scorriAlGiorno(tc, j, verso, veloce) {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) { togliAnteprima(tc); pulisciPezzi(tc.pezzi); tc.giorni[j].click(); return; }
  const app = document.getElementById("app");
  const ra = app.getBoundingClientRect(), larg = app.clientWidth || window.innerWidth;
  const dx = tc.dx;
  // "fotografia" del giorno che esce, con le stesse posizioni di adesso
  const uscita = document.createElement("div");
  uscita.className = "swipeUscita"; uscita.setAttribute("aria-hidden", "true");
  tc.pezzi.forEach((p) => {
    const r = p.getBoundingClientRect(), c = p.cloneNode(true);
    c.removeAttribute("id");
    c.style.cssText += `;position:absolute;margin:0;left:${r.left - ra.left - dx}px;top:${r.top - ra.top}px;width:${r.width}px;transform:none;opacity:1;transition:none`;
    uscita.appendChild(c);
  });
  vibra("LIGHT");
  tc.giorni[j].click();
  const t0 = Date.now();
  const quandoPronto = () => {
    if (tc.striscia.isConnected && Date.now() - t0 < ATTESA_MAX_RIDISEGNO) return setTimeout(quandoPronto, 16);   // aspetto il ridisegno (alcune schermate caricano dati)
    if (tc.striscia.isConnected) { togliAnteprima(tc); pulisciPezzi(tc.pezzi); return; }
    const nuova = [...document.querySelectorAll(".giorni")].find((g) => g.offsetParent);
    if (!nuova) return;
    const entrano = pezziDopo(nuova);
    // i due giorni continuano a scorrere affiancati, come pagine
    const resto = (larg - Math.abs(dx)) / larg;
    const dur = Math.round(Math.max(veloce ? 480 : 560, Math.min(720, resto * 720)));
    const curva = "cubic-bezier(.25,.85,.3,1)";
    uscita.style.transform = `translateX(${dx}px)`;
    app.appendChild(uscita);
    entrano.forEach((p) => { p.style.transition = "none"; p.style.transform = `translateX(${dx - verso * larg}px)`; });
    togliAnteprima(tc);   // al suo posto c'è già il contenuto vero, nella stessa posizione
    void app.offsetWidth;   // fa partire la transizione dalla posizione iniziale
    uscita.style.transition = `transform ${dur}ms ${curva}, opacity ${dur}ms ease-out`;
    uscita.style.transform = `translateX(${dx + verso * (larg - Math.abs(dx))}px)`;
    uscita.style.opacity = "0.4";
    entrano.forEach((p) => { p.style.transition = `transform ${dur}ms ${curva}`; p.style.transform = "translateX(0)"; });
    setTimeout(() => { uscita.remove(); pulisciPezzi(entrano); }, dur + 40);
  };
  quandoPronto();
}
document.addEventListener("touchend", (e) => fineTocco(e, false), { passive: true });
document.addEventListener("touchcancel", (e) => fineTocco(e, true), { passive: true });

export const moduliInvio = {};
document.addEventListener("submit", async (e) => {
  const f = e.target.closest("form[data-form]");
  if (!f) return;
  e.preventDefault();
  const fn = moduliInvio[f.dataset.form];
  if (!fn) return;
  const btn = f.querySelector('[type="submit"]');
  const err = f.querySelector(".errore");
  if (err) err.textContent = "";
  if (btn) btn.disabled = true;
  const dati = Object.fromEntries(new FormData(f));
  // importi in euro: si scrive con la virgola (tastiera italiana), al server arrivano col punto
  f.querySelectorAll("[data-decimale]").forEach((i) => { if (typeof dati[i.name] === "string") dati[i.name] = dati[i.name].trim().replace(",", "."); });
  try { await fn(f, dati); } catch (x) {
    if (err) err.textContent = x.message; else toast(x.message, true);
  } finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
});
// codice fiscale e CAP: maiuscole e solo cifre mentre si scrive
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.classList && t.classList.contains("maiusc")) { const p = t.selectionStart; t.value = t.value.toUpperCase().replace(/\s/g, ""); try { t.setSelectionRange(p, p); } catch (x) {} }
});

// Nati all'estero senza codice fiscale italiano: con la casella spuntata il campo si spegne e non è più obbligatorio
export const htmlSenzaCf = (campo, casella, on) => `<label class="check"><input type="checkbox" name="${casella}" data-senza-cf="${campo}" ${on ? "checked" : ""}><span>Sono nato/a all'estero e non ho il codice fiscale italiano</span></label>`;
document.addEventListener("change", (e) => {
  const campo = e.target.dataset && e.target.dataset.senzaCf, f = campo && e.target.form, i = f && f.elements[campo];
  if (!i) return;
  const senza = e.target.checked;
  if (senza) { i.dataset.prima = i.value; i.value = ""; } else if (i.dataset.prima) i.value = i.dataset.prima;
  i.disabled = senza; i.required = !senza; i.placeholder = senza ? "Non richiesto" : "";
  i.dispatchEvent(new Event("input", { bubbles: true }));
});

/** Esegue un'azione del server con il pulsante disattivato e i messaggi di errore. */
export async function esegui(el, fn) {
  if (el) el.disabled = true;
  try { return await fn(); } catch (e) { toast(e.message, true); return null; } finally { if (el && document.body.contains(el)) el.disabled = false; }
}

// ── file: foto compresse e PDF ──
// maxCar: lunghezza massima del risultato in base64 (Wix accetta al massimo 512 KB per riga)
export function leggiFile(file, { maxLato = 1600, qualita = 0.72, maxPdf = 350000, maxCar = 470000 } = {}) {
  return new Promise((ok, ko) => {
    if (!file) return ko(new Error("Nessun file scelto."));
    const r = new FileReader();
    r.onerror = () => ko(new Error("File non leggibile."));
    if (file.type === "application/pdf") {
      if (file.size > maxPdf) return ko(new Error("PDF troppo grande (max circa 350 KB): fai una foto al certificato."));
      r.onload = () => ok(r.result);
      return r.readAsDataURL(file);
    }
    if (!/^image\//.test(file.type)) return ko(new Error("Carica una foto o un PDF."));
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        // se il risultato è troppo pesante riduce qualità e dimensioni finché ci sta
        let lato = maxLato, q = qualita, out = "";
        for (let i = 0; i < 8; i++) {
          const k = Math.min(1, lato / Math.max(img.width, img.height));
          const c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          const g = c.getContext("2d");
          g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
          g.drawImage(img, 0, 0, c.width, c.height);
          out = c.toDataURL("image/jpeg", q);
          if (out.length <= maxCar) return ok(out);
          if (q > 0.5) q -= 0.1; else lato = Math.round(lato * 0.8);
        }
        ko(new Error("Immagine troppo pesante: prova con una foto più piccola."));
      };
      img.onerror = () => ko(new Error("Immagine non leggibile."));
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
// tipo di certificato medico: scelta obbligatoria (nessuna risposta preselezionata)
export const htmlTipoCert = (val) => `<div class="campo"><span>Tipo di certificato</span><div class="riga" style="gap:8px;flex-wrap:wrap">${[["NA", "Non agonistico"], ["AG", "Agonistico"]].map(([k, n]) => `<label class="check" style="flex:1;min-width:130px"><input type="radio" name="tipoCert" value="${k}" required ${val === k ? "checked" : ""}><span>${n}</span></label>`).join("")}</div><small>Agonistico = certificato di idoneità sportiva agonistica: serve per il tesseramento FIPE da agonista.</small></div>`;

// visualizzatore a tutto schermo (sopra le finestre): foto con zoom, PDF disegnato pagina per pagina.
// Nell'app iPhone/Android un file "blob" aperto in una nuova scheda non si vede: per questo si mostra qui dentro.
function chiudiVisore() { const v = document.getElementById("visore"); if (v) v.remove(); }
azioni.chiudiVisore = () => chiudiVisore();
function apriVisore(titolo) {
  chiudiVisore();
  const v = document.createElement("div");
  v.id = "visore";
  v.innerHTML = `<div class="vis-testa"><b>${h(titolo)}</b><button class="chiudi" data-act="chiudiVisore" aria-label="Chiudi">×</button></div><div class="vis-corpo"><p class="small muted center">Caricamento…</p></div>`;
  document.body.appendChild(v);
  return v.querySelector(".vis-corpo");
}
async function disegnaPdf(box, arr) {
  const pdfjs = await import("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: arr }).promise;
  box.innerHTML = "";
  const larg = Math.min(box.clientWidth || window.innerWidth, 900) - 16;
  for (let n = 1; n <= Math.min(doc.numPages, 20); n++) {
    const pag = await doc.getPage(n);
    const base = pag.getViewport({ scale: 1 });
    const k = window.devicePixelRatio || 1, scala = larg / base.width;
    const vp = pag.getViewport({ scale: scala * k });
    const c = document.createElement("canvas");
    c.width = vp.width; c.height = vp.height; c.style.width = `${larg}px`;
    box.appendChild(c);
    await pag.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
  }
}
export function apriFile(dataUrl, nome = "documento") {
  const parti = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/]+={0,2})$/.exec(String(dataUrl || ""));
  if (!parti) { toast("File non valido: chiedi di caricarlo di nuovo.", true); return; }
  const mime = parti[1], b64 = parti[2];
  if (/^image\//.test(mime)) {
    const box = apriVisore(nome.replace(/-/g, " "));
    box.innerHTML = `<img src="${imgSicura(dataUrl)}" alt="${h(nome)}" class="vis-img">`;
    const img = box.querySelector("img");
    img.addEventListener("click", () => img.classList.toggle("zoom"));
    return;
  }
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const nativa = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === "function" && window.Capacitor.isNativePlatform());
  if (mime === "application/pdf" && nativa) {
    const box = apriVisore(nome.replace(/-/g, " "));
    disegnaPdf(box, arr).catch(() => { box.innerHTML = '<p class="small center">Non riesco a mostrare il PDF qui: aprilo dal sito su un computer.</p>'; });
    return;
  }
  const url = URL.createObjectURL(new Blob([arr], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.target = "_blank"; a.rel = "noopener";
  if (mime === "application/pdf") a.download = `${nome}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ── firma col dito ──
export function padFirma(box) {
  const c = box.querySelector("canvas");
  const g = c.getContext("2d");
  let disegnato = false, giu = false, ultimo = null;
  function adatta() {
    const r = c.getBoundingClientRect(), k = window.devicePixelRatio || 1;
    c.width = r.width * k; c.height = r.height * k;
    g.setTransform(k, 0, 0, k, 0, 0); g.lineWidth = 2.6; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#111";
    disegnato = false;
  }
  adatta();
  const pos = (e) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  c.addEventListener("pointerdown", (e) => { giu = true; ultimo = pos(e); c.setPointerCapture(e.pointerId); g.beginPath(); g.arc(ultimo.x, ultimo.y, 1.2, 0, 7); g.fillStyle = "#111"; g.fill(); });
  c.addEventListener("pointermove", (e) => { if (!giu) return; const p = pos(e); g.beginPath(); g.moveTo(ultimo.x, ultimo.y); g.lineTo(p.x, p.y); g.stroke(); ultimo = p; disegnato = true; });
  const su = () => { giu = false; };
  c.addEventListener("pointerup", su); c.addEventListener("pointercancel", su);
  return {
    vuota: () => !disegnato,
    pulisci: () => { g.clearRect(0, 0, c.width, c.height); disegnato = false; },
    png: () => {
      // esporta ridotta su sfondo bianco per contenere il peso
      const o = document.createElement("canvas"); o.width = 600; o.height = Math.round(600 * c.height / c.width);
      const og = o.getContext("2d"); og.fillStyle = "#fff"; og.fillRect(0, 0, o.width, o.height); og.drawImage(c, 0, 0, o.width, o.height);
      return o.toDataURL("image/png");
    },
  };
}

// ── documenti con i campi del socio (regolamento, scarico di responsabilità, tesseramento) ──
// Nel testo: [[nome]], [[cognome]], [[codice_fiscale]] … diventano i dati del socio; [[firma]] riporta la sua firma.
// Formattazione: "# titolo", "## sottotitolo", "- punto elenco", "---" linea, **grassetto**.
export const CAMPI_DOC = {
  nome: { etichetta: "nome", k: "nome" },
  cognome: { etichetta: "cognome", k: "cognome" },
  codice_fiscale: { etichetta: "codice fiscale", k: "codiceFiscale" },
  data_nascita: { etichetta: "data di nascita", k: "dataNascita", data: true },
  luogo_nascita: { etichetta: "luogo di nascita", k: "luogoNascita" },
  via: { etichetta: "via e numero", k: "via" },
  citta: { etichetta: "città", k: "citta" },
  cap: { etichetta: "CAP", k: "cap" },
  provincia: { etichetta: "provincia", k: "provincia" },
  telefono: { etichetta: "telefono", k: "telefono" },
  email: { etichetta: "email", k: "email" },
  data_odierna: { etichetta: "data" },
  // minorenni: dati del genitore/tutore che firma lo scarico (nel modulo diventano i campi g…)
  genitore_nome: { etichetta: "nome del genitore", k: "gNome" },
  genitore_cognome: { etichetta: "cognome del genitore", k: "gCognome" },
  genitore_codice_fiscale: { etichetta: "codice fiscale del genitore", k: "gCodiceFiscale" },
  genitore_data_nascita: { etichetta: "data di nascita", k: "gDataNascita", data: true },
  genitore_luogo_nascita: { etichetta: "luogo di nascita", k: "gLuogoNascita" },
  genitore_via: { etichetta: "via e numero", k: "gVia" },
  genitore_citta: { etichetta: "città", k: "gCitta" },
  genitore_cap: { etichetta: "CAP", k: "gCap" },
  genitore_provincia: { etichetta: "provincia", k: "gProvincia" },
  genitore_telefono: { etichetta: "cellulare", k: "gTelefono" },
  genitore_email: { etichetta: "email", k: "gEmail" },
  genitore_qualita: { etichetta: "genitore / tutore", k: "gQualita" },
  genitore_documento: { etichetta: "numero documento", k: "gDocumento" },
  genitore_rilascio: { etichetta: "ente di rilascio", k: "gRilascio" },
  immagini_minore: { etichetta: "autorizzo / non autorizzo", k: "immaginiMinore" },
};
// età compiuta a oggi (null se la data manca)
export function etaDa(dataNascita, giorno = oggi()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dataNascita || ""))) return null;
  const [a, m, g] = String(dataNascita).split("-").map(Number), [A, M, G] = giorno.split("-").map(Number);
  return A - a - (M < m || (M === m && G < g) ? 1 : 0);
}
export const eMinorenne = (dataNascita) => { const e = etaDa(dataNascita); return e !== null && e < 18; };
// unisce ai dati del minore quelli del genitore (campi g…) e la scelta sulle immagini, per riempire lo scarico
export function conGenitore(u, g, immagini) {
  g = g || {};
  const o = { ...(u || {}) };
  const mappa = { gNome: "nome", gCognome: "cognome", gCodiceFiscale: "codiceFiscale", gDataNascita: "dataNascita", gLuogoNascita: "luogoNascita", gVia: "via", gCitta: "citta", gCap: "cap", gProvincia: "provincia", gTelefono: "telefono", gEmail: "email", gQualita: "qualita", gDocumento: "documento", gRilascio: "documentoRilascio" };
  Object.entries(mappa).forEach(([k, src]) => { if (g[src]) o[k] = g[src]; });
  if (g.senzaCf && !g.codiceFiscale) o.gSenzaCf = true;
  if (typeof immagini === "boolean") o.immaginiMinore = immagini ? "AUTORIZZO" : "NON AUTORIZZO";
  return o;
}
// i campi g… di un modulo diventano l'oggetto genitore che si manda al server
export function genitoreDaForm(d) {
  return { nome: d.gNome, cognome: d.gCognome, codiceFiscale: String(d.gCodiceFiscale || "").toUpperCase(), ...(d.gSenzaCf ? { senzaCf: true } : {}), dataNascita: d.gDataNascita, luogoNascita: d.gLuogoNascita, via: d.gVia, citta: d.gCitta, cap: d.gCap, provincia: String(d.gProvincia || "").toUpperCase(), telefono: d.gTelefono, email: d.gEmail, qualita: d.gQualita, documento: d.gDocumento, documentoRilascio: d.gRilascio };
}
// campi del genitore (registrazione e nuova firma); g = dati già noti, stessaRes = residenza come il minore
export function htmlCampiGenitore(g = {}, stessaRes = true) {
  const v = (k) => h(g[k] || "");
  const q = g.qualita || "genitore";
  return `<label class="campo">In qualità di<select name="gQualita" required>${["genitore", "tutore", "esercente la responsabilità genitoriale"].map((x) => `<option ${x === q ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label class="campo">Nome<input type="text" name="gNome" autocomplete="off" required value="${v("nome")}"></label>
    <label class="campo">Cognome<input type="text" name="gCognome" autocomplete="off" required value="${v("cognome")}"></label>
    <label class="campo">Data di nascita<input type="date" name="gDataNascita" required value="${v("dataNascita")}" max="${oggi()}"></label>
    <label class="campo">Luogo di nascita<input type="text" name="gLuogoNascita" required value="${v("luogoNascita")}"></label>
    <label class="campo">Codice fiscale<input type="text" name="gCodiceFiscale" class="maiusc" maxlength="16" autocapitalize="characters" autocomplete="off" spellcheck="false" ${g.senzaCf ? 'disabled placeholder="Non richiesto"' : "required"} value="${v("codiceFiscale")}"></label>
    ${htmlSenzaCf("gCodiceFiscale", "gSenzaCf", g.senzaCf)}
    <label class="campo">Cellulare<input type="tel" name="gTelefono" inputmode="tel" required value="${v("telefono")}"></label>
    <label class="campo">Email<input type="email" name="gEmail" inputmode="email" required value="${v("email")}"></label>
    <label class="check"><input type="checkbox" name="gStessaRes" data-stessa-res ${stessaRes ? "checked" : ""}><span>Residenza uguale a quella del minore</span></label>
    <div class="stack" data-res-genitore ${stessaRes ? "hidden" : ""}>
      <label class="campo">Via e numero civico<input type="text" name="gVia" ${stessaRes ? "" : "required"} value="${v("via")}"></label>
      <label class="campo">Città<input type="text" name="gCitta" ${stessaRes ? "" : "required"} value="${v("citta")}"></label>
      <div class="riga" style="gap:10px;align-items:flex-end">
        <label class="campo" style="flex:1">CAP<input type="text" name="gCap" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" ${stessaRes ? "" : "required"} value="${v("cap")}"></label>
        <label class="campo" style="width:96px">Provincia<input type="text" name="gProvincia" class="maiusc" maxlength="2" pattern="[A-Za-z]{2}" placeholder="PD" ${stessaRes ? "" : "required"} value="${v("provincia")}"></label>
      </div>
    </div>
    <label class="campo">Documento d'identità n.<input type="text" name="gDocumento" autocomplete="off" required value="${v("documento")}"></label>
    <label class="campo">Rilasciato da <small>(es. Comune di Padova)</small><input type="text" name="gRilascio" required value="${v("documentoRilascio")}"></label>`;
}
// casella "residenza uguale a quella del minore": nasconde i campi e toglie l'obbligo
export function collegaResidenzaGenitore(form) {
  if (!form) return;
  const c = form.querySelector("[data-stessa-res]"), box = form.querySelector("[data-res-genitore]");
  if (!c || !box) return;
  c.addEventListener("change", () => {
    box.hidden = c.checked;
    box.querySelectorAll("input").forEach((i) => { i.required = !c.checked; });
  });
}
const ALIAS_DOC = {
  nome_cliente: "nome", cognome_cliente: "cognome", cf: "codice_fiscale", nato_a: "luogo_nascita", nato_il: "data_nascita",
  indirizzo: "via", comune: "citta", id_comune: "citta", cap_residenza: "cap", provincia_residenza: "provincia", prov: "provincia",
  cellulare: "telefono", email_contatto: "email", data: "data_odierna", data_firma: "data_odierna", oggi: "data_odierna",
  blocco_firma_obbligatorio: "firma",
};
const nomeCampo = (n) => { n = String(n).trim().toLowerCase(); return ALIAS_DOC[n] || n; };
// campi del socio usati da un testo (per chiedere quelli mancanti prima della firma)
export function campiDocumento(testo) {
  const out = new Set();
  String(testo || "").replace(/\[\[\s*([a-z_]+)\s*\]\]/gi, (m, n) => { const c = CAMPI_DOC[nomeCampo(n)]; if (c && c.k) out.add(c.k); return m; });
  return [...out];
}
export function htmlDocumento(testo, u = {}, opz = {}) {
  u = u || {};
  const valore = (n) => {
    if (n === "data_odierna") return dataIt(opz.data || oggi());
    const c = CAMPI_DOC[n];
    if (!c) return null;
    const v = u[c.k] || ((c.k === "codiceFiscale" && u.senzaCf) || (c.k === "gCodiceFiscale" && u.gSenzaCf) ? "non presente (nato/a all'estero)" : "");
    return v ? (c.data ? dataIt(v) : String(v)) : "";
  };
  const firma = () => (opz.firma ? `<img class="doc-firma" src="${imgSicura(opz.firma)}" alt="Firma">` : '<span class="doc-firma vuota">Firma</span>');
  const riga = (t) => h(t)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[\[\s*([a-z_]+)\s*\]\]/gi, (m, n) => {
      const nome = nomeCampo(n);
      if (nome === "firma") return firma();
      const v = valore(nome);
      if (v === null) return m;
      const k = CAMPI_DOC[nome].k || "";
      return v ? `<span class="doc-campo" data-k="${k}">${h(v)}</span>` : `<span class="doc-campo vuoto" data-k="${k}">${h(CAMPI_DOC[nome].etichetta)}</span>`;
    });
  const out = []; let par = [], lista = [];
  const chiudiPar = () => { if (par.length) { out.push(`<p>${par.join("<br>")}</p>`); par = []; } };
  const chiudiLista = () => { if (lista.length) { out.push(`<ul>${lista.map((x) => `<li>${x}</li>`).join("")}</ul>`); lista = []; } };
  String(testo || "").split(/\r?\n/).forEach((r) => {
    const t = r.trim();
    let m;
    if (!t) { chiudiPar(); chiudiLista(); return; }
    if ((m = t.match(/^(#{1,3})\s+(.*)$/))) { chiudiPar(); chiudiLista(); out.push(`<h${m[1].length + 2}>${riga(m[2])}</h${m[1].length + 2}>`); return; }
    if (/^([-=_])\1{2,}$/.test(t)) { chiudiPar(); chiudiLista(); out.push("<hr>"); return; }
    if (/^\[\[\s*(firma|blocco_firma_obbligatorio)\s*\]\]$/i.test(t)) { chiudiPar(); chiudiLista(); out.push(`<div class="doc-blocco-firma">${firma()}</div>`); return; }
    if ((m = t.match(/^[-•*]\s+(.*)$/))) { chiudiPar(); lista.push(riga(m[1])); return; }
    chiudiLista(); par.push(riga(t));
  });
  chiudiPar(); chiudiLista();
  return out.join("");
}
// aggiorna in diretta i campi del documento mentre il socio completa i dati mancanti
export function collegaCampiDoc(form, doc) {
  if (!form || !doc) return;
  form.addEventListener("input", (e) => {
    const k = e.target.name;
    if (!k) return;
    doc.querySelectorAll(`.doc-campo[data-k="${k}"]`).forEach((el) => {
      const v = e.target.value.trim();
      el.textContent = v ? (e.target.type === "date" ? dataIt(v) : v) : (Object.values(CAMPI_DOC).find((c) => c.k === k) || {}).etichetta || k;
      el.classList.toggle("vuoto", !v);
    });
  });
}

// ── pagamento: invio del modulo firmato a Nexi ──
// App per iPhone: la verifica 3D Secure di molte banche passa da siti della banca che l'app non può aprire
// al suo interno (finirebbero in Safari senza i dati del pagamento). Allora tutto il pagamento si apre in
// Safari dalla pagina ponte paga.html; tornando nell'app l'esito si controlla da solo (app.js, rientroNexi).
export const NEXI_IN_CORSO = "gbNexiInCorso";
export const nexiInSafari = () => { try { const C = window.Capacitor; return !!(C && typeof C.isNativePlatform === "function" && C.isNativePlatform() && typeof C.getPlatform === "function" && C.getPlatform() === "ios"); } catch (e) { return false; } };
export function popupNexiInCorso() {
  popup({
    titolo: "Pagamento in Safari",
    corpo: '<div class="avviso info"><div>Completa il pagamento nella pagina sicura Nexi che si è aperta in Safari, poi torna qui: l\'esito compare da solo.</div></div><p class="small muted" style="margin:10px 0 0">Per tornare tocca «GrossBox» in alto a sinistra, oppure riapri l\'app.</p>',
    piede: '<button class="btn pri full" data-act="nexiControlla">Ho pagato: controlla</button><button class="btn ghost full" data-act="nexiChiudi">Chiudi</button>',
  });
}
let nexiDaAprire = null;
azioni.nexiApri = () => {
  const n = nexiDaAprire; nexiDaAprire = null;
  if (!n) return chiudiPopup();
  try { localStorage.setItem(NEXI_IN_CORSO, JSON.stringify({ codTrans: n.codTrans, t: Date.now() })); } catch (e) { /* senza memoria: si controlla con il pulsante */ }
  window.open(`https://grossbox.app/paga.html#d=${n.d}`, "_blank");
  popupNexiInCorso();
};
export function vaiANexi(action, campi) {
  if (nexiInSafari()) {
    // Safari si apre solo da un tocco: prima un pulsante, poi la pagina sicura
    const d = btoa(unescape(encodeURIComponent(JSON.stringify({ a: action, c: campi })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    nexiDaAprire = { d, codTrans: String(campi.codTrans || "") };
    popup({
      titolo: "Pagamento con carta",
      corpo: '<div class="avviso info"><div>Il pagamento si apre in Safari, sulla pagina sicura Nexi, dove la tua banca può chiederti la conferma. Finito, torna nell\'app GrossBox.</div></div>',
      piede: '<button class="btn pri full" data-act="nexiApri">Vai al pagamento</button><button class="btn ghost full" data-act="chiudiPopup">Annulla</button>',
    });
    return;
  }
  const f = document.createElement("form");
  f.method = "POST"; f.action = action; f.style.display = "none";
  Object.entries(campi).forEach(([k, v]) => { const i = document.createElement("input"); i.type = "hidden"; i.name = k; i.value = v; f.appendChild(i); });
  document.body.appendChild(f);
  f.submit();
}

// ── ricevuta stampabile ──
let ricevutaAperta = null; // l'ultima ricevuta mostrata, per "Scarica PDF / Stampa"
export function htmlRicevuta(r, societa) {
  ricevutaAperta = { r, s: societa || {} };
  preparaLogoPdf();
  const s = societa || {};
  const dic = String(s.dicitura || "").replace(/\{(\w+)\}/g, (m, k) => s[k] || "");
  const i = r.intestatario || {};
  return `<div class="stampa"><div class="ricevuta">
    <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start">
      <div><b>${h(s.denominazione)}</b><br>${h(s.indirizzo)}<br>${h(s.citta)}${s.codiceFiscale ? `<br>C.F. ${h(s.codiceFiscale)}` : ""}${s.partitaIva ? `<br>P.IVA ${h(s.partitaIva)}` : ""}</div>
      <img src="${LOGO}" alt="" style="height:54px">
    </div>
    <h2 style="margin-top:18px">Ricevuta non fiscale n. ${h(r.ricevuta)}</h2>
    <p>Data: ${dataIt(r.data)}</p>
    ${r.stato === "ANNULLATA" ? `<p class="annullata">ANNULLATA${r.notaAnnullo ? ` – ${h(r.notaAnnullo)}` : ""}</p>` : ""}
    <p style="margin-top:12px"><b>Ricevuto da:</b> ${h(i.nome)} ${h(i.cognome)}<br>${h(i.via)}${i.cap || i.citta ? `, ${h(i.cap)} ${h(i.citta)}` : ""}${i.codiceFiscale ? `<br>C.F. ${h(i.codiceFiscale)}` : ""}</p>
    <table class="rtab"><tr><td>${h(r.descrizione)}${r.dal ? `<br><small>dal ${dataIt(r.dal)} al ${dataIt(r.al)}</small>` : ""}</td><td>${euro2(r.importoCent)}</td></tr>
    <tr><td><b>Totale pagato</b> – ${h(r.metodo)}</td><td><b>${euro2(r.importoCent)}</b></td></tr></table>
    <p class="calce">${h(dic)}</p>
  </div></div>`;
}

// ── PDF della ricevuta, senza librerie ──
// Nell'app iPhone/Android la stampa del browser non esiste: si crea un vero PDF e si apre il menu Condividi
// (Stampa, Salva su File, Mail, WhatsApp…). Nel browser resta la stampa classica (con "Salva come PDF").
const appInstallata = () => !!(window.Capacitor && typeof window.Capacitor.nativePromise === "function");
let logoPdf = null; // { b64, w, h } del logo in JPEG
export const logoPerPdf = () => logoPdf;
export function preparaLogoPdf() {
  if (logoPdf) return;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      const k = Math.min(1, 300 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      logoPdf = { b64: c.toDataURL("image/jpeg", 0.9).split(",")[1], w: c.width, h: c.height };
    } catch (e) { /* logo non utilizzabile: il PDF esce senza */ }
  };
  img.src = LOGO;
}
// Helvetica: larghezze (millesimi di em) per i caratteri più comuni; il resto è stimato
const LARGH = { " ": 278, ",": 278, ".": 278, ":": 278, ";": 278, "-": 333, "–": 556, "/": 278, "(": 333, ")": 333, "'": 191, "€": 556, i: 222, l: 222, j: 222, f: 278, t: 278, r: 333, I: 278, m: 833, w: 722, M: 833, W: 944 };
export const largTesto = (t, size, bold) => [...String(t)].reduce((a, ch) => a + (LARGH[ch] || (/[0-9]/.test(ch) ? 556 : /[A-Z]/.test(ch) ? 680 : 520)) * (bold ? 1.05 : 1), 0) * size / 1000;
export function aCapo(testo, size, maxW, bold) {
  const righe = [];
  String(testo || "").split(/\n/).forEach((par) => {
    let riga = "";
    par.split(/\s+/).filter(Boolean).forEach((p) => {
      const prova = riga ? `${riga} ${p}` : p;
      if (riga && largTesto(prova, size, bold) > maxW) { righe.push(riga); riga = p; } else riga = prova;
    });
    righe.push(riga);
  });
  return righe;
}
const WINANSI = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151 };
const winAnsi = (t) => [...String(t)].map((ch) => { const c = ch.charCodeAt(0); return String.fromCharCode(WINANSI[ch] || (c < 256 ? c : 63)); }).join("");
export const escPdf = (t) => winAnsi(t).replace(/[\\()]/g, (m) => `\\${m}`);
// ops: le istruzioni di una pagina (array di stringhe) oppure un array di pagine (array di array)
export function creaPdf(ops, img) {
  const pagine = Array.isArray(ops[0]) ? ops : [ops];
  const base = img ? 6 : 5; // 1 catalogo, 2 pagine, 3-4 font, 5 immagine; poi pagina e contenuto per ogni pagina
  const obj = [];
  obj.push("<< /Type /Catalog /Pages 2 0 R >>");
  obj.push(`<< /Type /Pages /Kids [${pagine.map((_, i) => `${base + 2 * i} 0 R`).join(" ")}] /Count ${pagine.length} >>`);
  obj.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  obj.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  if (img) { const dati = atob(img.b64); obj.push(`<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${dati.length} >>\nstream\n${dati}\nendstream`); }
  pagine.forEach((p, i) => {
    obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${img ? " /XObject << /Im1 5 0 R >>" : ""} >> /Contents ${base + 2 * i + 1} 0 R >>`);
    const flusso = p.join("\n");
    obj.push(`<< /Length ${flusso.length} >>\nstream\n${flusso}\nendstream`);
  });
  let out = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const pos = [];
  obj.forEach((o, i) => { pos.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${pos.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("")}`;
  out += `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const arr = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) arr[i] = out.charCodeAt(i) & 255;
  return new Blob([arr], { type: "application/pdf" });
}
function pdfRicevuta(r, s) {
  const ops = [];
  const X = 56, DX = 539;
  const testo = (x, y, t, size = 11, bold = false, rgb = "0 0 0") => ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${escPdf(t)}) Tj ET`);
  const destra = (y, t, size = 11, bold = false) => testo(DX - largTesto(t, size, bold), y, t, size, bold);
  const linea = (y) => ops.push(`0.8 0.8 0.8 RG 0.7 w ${X} ${y.toFixed(1)} m ${DX} ${y.toFixed(1)} l S`);
  let y = 786;
  const dic = String(s.dicitura || "").replace(/\{(\w+)\}/g, (m, k) => s[k] || "");
  const i = r.intestatario || {};
  testo(X, y, s.denominazione || "", 12, true); y -= 15;
  [s.indirizzo, s.citta, s.codiceFiscale ? `C.F. ${s.codiceFiscale}` : "", s.partitaIva ? `P.IVA ${s.partitaIva}` : ""].filter(Boolean).forEach((t) => { testo(X, y, t, 10); y -= 13; });
  const img = logoPdf;
  if (img) { const hh = 54, ww = hh * img.w / img.h; ops.push(`q ${ww.toFixed(1)} 0 0 ${hh} ${(DX - ww).toFixed(1)} ${786 - hh + 12} cm /Im1 Do Q`); }
  y = Math.min(y, 786 - 54) - 26;
  testo(X, y, `Ricevuta non fiscale n. ${r.ricevuta}`, 18, true); y -= 20;
  testo(X, y, `Data: ${dataIt(r.data)}`, 11); y -= 18;
  if (r.stato === "ANNULLATA") { testo(X, y, `ANNULLATA${r.notaAnnullo ? ` – ${r.notaAnnullo}` : ""}`, 14, true, "0.8 0 0"); y -= 20; }
  y -= 6;
  testo(X, y, "Ricevuto da:", 11, true); testo(X + largTesto("Ricevuto da:", 11, true) + 5, y, `${i.nome || ""} ${i.cognome || ""}`, 11); y -= 14;
  const ind = `${i.via || ""}${i.cap || i.citta ? `, ${i.cap || ""} ${i.citta || ""}` : ""}`.trim();
  if (ind) { testo(X, y, ind, 11); y -= 14; }
  if (i.codiceFiscale) { testo(X, y, `C.F. ${i.codiceFiscale}`, 11); y -= 14; }
  y -= 10; linea(y); y -= 16;
  const importo = euro2(r.importoCent);
  const yRiga = y;
  aCapo(r.descrizione, 11, 360, false).forEach((t) => { testo(X, y, t, 11); y -= 14; });
  if (r.dal) { testo(X, y, `dal ${dataIt(r.dal)} al ${dataIt(r.al)}`, 9, false, "0.35 0.35 0.35"); y -= 13; }
  destra(yRiga, importo, 11);
  y -= 2; linea(y); y -= 16;
  testo(X, y, "Totale pagato", 11, true); testo(X + largTesto("Totale pagato", 11, true) + 5, y, `– ${r.metodo || ""}`, 11);
  destra(y, importo, 11, true);
  y -= 8; linea(y); y -= 22;
  aCapo(dic, 9, DX - X, false).forEach((t) => { testo(X, y, t, 9, false, "0.27 0.27 0.27"); y -= 12; });
  return creaPdf(ops, img);
}
// "Scarica PDF / Stampa" della ricevuta aperta
export async function stampaRicevuta() {
  if (!appInstallata() || !ricevutaAperta) return window.print();
  const { r, s } = ricevutaAperta;
  const nome = `Ricevuta-${String(r.ricevuta || "").replace(/[^\w-]+/g, "-")}.pdf`;
  let blob;
  try { blob = pdfRicevuta(r, s); } catch (e) { toast(`PDF non creato: ${(e && e.message) || e}`, true); return; }
  await condividiPdf(blob, nome);
}
// PDF pronto: nell'app si apre il menu Condividi (Stampa, Salva su File, Mail, WhatsApp…), nel browser si scarica
export async function condividiPdf(blob, nome, tipo = "application/pdf") {
  const file = new File([blob], nome, { type: tipo });
  if (!appInstallata()) return scaricaBlob(blob, nome);
  let motivo = "menu Condividi non disponibile";
  if (typeof navigator.share === "function") {
    try { await navigator.share({ files: [file], title: nome }); return; } catch (e) {
      if (e && e.name === "AbortError") return; // chiuso dall'utente
      motivo = `${(e && e.name) || "errore"}: ${(e && e.message) || ""}`;
    }
  }
  console.warn("PDF:", motivo);
  toast(`Condivisione non riuscita (${motivo}). Provo a scaricare il file…`, true);
  // senza menu Condividi: scarica il PDF (l'app lo propone in "Salva su File")
  scaricaBlob(blob, nome, true);
}
function scaricaBlob(blob, nome, nuovaScheda) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nome; a.rel = "noopener";
  if (nuovaScheda) a.target = "_blank";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
azioni.stampa = () => stampaRicevuta();

// ── QR code (versione 1, correzione M, solo cifre): basta per i 12 numeri del codice porta ──
// Disegna un QR leggibile da qualsiasi lettore, senza librerie. Restituisce la matrice di moduli (true = nero).
function qrMatrice(cifre) {
  const s = String(cifre);
  if (!/^\d{1,34}$/.test(s)) throw new Error("QR: servono da 1 a 34 cifre");
  const N = 21;
  // 1) bit dei dati: modalità numerica (0001), lunghezza su 10 bit, cifre a gruppi di 3
  const bit = [];
  const metti = (v, n) => { for (let i = n - 1; i >= 0; i--) bit.push((v >>> i) & 1); };
  metti(1, 4); metti(s.length, 10);
  for (let i = 0; i < s.length; i += 3) { const g = s.slice(i, i + 3); metti(Number(g), g.length * 3 + 1); }
  const capienza = 16 * 8; // versione 1-M: 16 byte di dati
  metti(0, Math.min(4, capienza - bit.length));
  while (bit.length % 8) bit.push(0);
  const dati = [];
  for (let i = 0; i < bit.length; i += 8) dati.push(bit.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  for (let pad = 0xEC; dati.length < 16; pad ^= 0xEC ^ 0x11) dati.push(pad);
  // 2) correzione d'errore Reed-Solomon (10 byte)
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
  const div = new Array(10).fill(0); div[9] = 1;
  for (let i = 0, rad = 1; i < 10; i++) {
    for (let j = 0; j < 10; j++) { div[j] = mul(div[j], rad); if (j + 1 < 10) div[j] ^= div[j + 1]; }
    rad = mul(rad, 2);
  }
  const ecc = new Array(10).fill(0);
  for (const b of dati) { const f = b ^ ecc.shift(); ecc.push(0); div.forEach((c, i) => { ecc[i] ^= mul(c, f); }); }
  const tutto = dati.concat(ecc);
  // 3) moduli fissi: mirini, separatori, linee di temporizzazione, modulo scuro
  const m = Array.from({ length: N }, () => new Array(N).fill(false));
  const fisso = Array.from({ length: N }, () => new Array(N).fill(false));
  const imposta = (x, y, v) => { m[y][x] = v; fisso[y][x] = true; };
  for (let i = 0; i < N; i++) { imposta(6, i, i % 2 === 0); imposta(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= N || y >= N) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      imposta(x, y, d !== 2 && d !== 4);
    }
  }
  const formato = (maschera) => {
    const dato = (0 << 3) | maschera; // correzione M = 00
    let r = dato;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const bits = ((dato << 10) | r) ^ 0x5412;
    const b = (i) => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) imposta(8, i, b(i));
    imposta(8, 7, b(6)); imposta(8, 8, b(7)); imposta(7, 8, b(8));
    for (let i = 9; i < 15; i++) imposta(14 - i, 8, b(i));
    for (let i = 0; i < 8; i++) imposta(N - 1 - i, 8, b(i));
    for (let i = 8; i < 15; i++) imposta(8, N - 15 + i, b(i));
    imposta(8, N - 8, true);
  };
  formato(0); // riserva le posizioni del formato
  // 4) dati a zig-zag dal basso a destra
  let i = 0;
  for (let destra = N - 1; destra >= 1; destra -= 2) {
    if (destra === 6) destra = 5;
    for (let v = 0; v < N; v++) for (let j = 0; j < 2; j++) {
      const x = destra - j, su = ((destra + 1) & 2) === 0, y = su ? N - 1 - v : v;
      if (!fisso[y][x] && i < tutto.length * 8) { m[y][x] = ((tutto[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
    }
  }
  // 5) maschera: si sceglie quella con la penalità più bassa
  const regole = [
    (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ];
  const applica = (k) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!fisso[y][x] && regole[k](x, y)) m[y][x] = !m[y][x]; };
  const penalita = () => {
    let p = 0, neri = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (m[y][x]) neri++;
      if (x < N - 1 && y < N - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
    }
    for (let a = 0; a < N; a++) for (const riga of [(k) => m[a][k], (k) => m[k][a]]) {
      let corsa = 1;
      for (let k = 1; k <= N; k++) {
        if (k < N && riga(k) === riga(k - 1)) corsa++;
        else { if (corsa >= 5) p += corsa - 2; corsa = 1; }
      }
    }
    return p + Math.floor(Math.abs(neri * 20 - N * N * 10) / (N * N)) * 10;
  };
  let migliore = 0, minimo = Infinity;
  for (let k = 0; k < 8; k++) {
    applica(k); formato(k);
    const p = penalita();
    if (p < minimo) { minimo = p; migliore = k; }
    applica(k); // toglie la maschera
  }
  applica(migliore); formato(migliore);
  return m;
}
// QR in SVG (nero su bianco, con il margine bianco richiesto dai lettori)
export function qrSvg(cifre, lato = 240) {
  const m = qrMatrice(cifre), N = m.length, bordo = 4, tot = N + bordo * 2;
  let d = "";
  m.forEach((riga, y) => riga.forEach((nero, x) => { if (nero) d += `M${x + bordo} ${y + bordo}h1v1h-1z`; }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tot} ${tot}" width="${lato}" height="${lato}" shape-rendering="crispEdges" role="img" aria-label="Codice QR di accesso"><rect width="${tot}" height="${tot}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

// ── news (homepage e sezione News) ──
const newsVista = {};
export function htmlNews(lista, compatta = false) {
  lista.forEach((n) => { newsVista[n._id] = n; });
  return lista.map((n) => `<button class="news ${compatta ? "compatta" : ""}" data-act="apriNews" data-id="${h(n._id)}">${n.immagine ? `<img src="${h(n.immagine)}/v1/fill/w_720,h_${compatta ? 270 : 360},al_c,q_80,enc_auto/news.jpg" alt="" loading="lazy">` : ""}<span class="corpo"><span class="tiny muted">${h(dataIt(n.data))}</span><b>${h(n.titolo)}</b><span class="estratto">${h(n.testo)}</span></span></button>`).join("");
}
azioni.apriNews = (el) => {
  const n = newsVista[el.dataset.id];
  if (!n) return;
  popup({ titolo: "News", full: true, corpo: `${n.immagine ? `<img class="newsImg" src="${h(n.immagine)}/v1/fit/w_1200,h_1200,q_85,enc_auto/news.jpg" alt="">` : ""}
    <p class="tiny muted" style="margin:0">${h(dataIt(n.data))}</p><h2 style="margin:0">${h(n.titolo)}</h2><div class="testoNews">${h(n.testo)}</div>
    ${n.garaId ? `<button class="btn pri full" data-act="garaApri" data-id="${h(n.garaId)}">Vai alla competizione</button>` : ""}
    ${n.link ? `<a class="btn pri full" href="${h(n.link)}" target="_blank" rel="noopener">${h(n.linkTesto || "Apri il link")}</a>` : ""}` });
};

// ── badge annuali (reward): piccolo distintivo colorato; toccandolo si vedono le classi dell'anno ──
export const BADGE_NOMI = { bronze: "Bronze", silver: "Silver", gold: "Gold", beast: "Beast", legend: "Legend" };
// statico = dentro una riga già cliccabile (niente pulsante dentro un pulsante)
// medaglie dei badge con il logo GrossBox: esagono metallico, logo al centro, stelle del livello, nastro col nome
const MEDAGLIE = {
  bronze: { l: 1, c: ["#f6c39b", "#c27a42", "#6f3a17"], luce: "#e08a4a", t: "#fff" },
  silver: { l: 2, c: ["#ffffff", "#bfc6cc", "#666f77"], luce: "#cfd8e0", t: "#16191c" },
  gold: { l: 3, c: ["#fff3b0", "#f3c22c", "#9a6a00"], luce: "#ffcc33", t: "#1d1500" },
  beast: { l: 4, c: ["#ffc27a", "#ff7a00", "#9e3f00"], luce: "#ff7a00", t: "#fff" },
  legend: { l: 5, c: ["#4a4a4a", "#141414", "#000000"], luce: "#ff6a00", t: "#ff8a2a" },
};
const FILTRI_LOGO = {
  bronze: "grayscale(1) sepia(1) saturate(2.2) hue-rotate(-12deg) brightness(.95)",
  silver: "grayscale(1) brightness(1.3) contrast(1.15)",
  gold: "grayscale(1) sepia(1) saturate(4) hue-rotate(8deg) brightness(1.2)",
  beast: "none",
  legend: "drop-shadow(0 0 6px rgba(255,106,0,.75))",
};
export function htmlMedaglia(k, { size = 96, spento = false, logo = LOGO } = {}) {
  const m = MEDAGLIE[k];
  if (!m) return "";
  const id = `gbm-${k}`, nome = (BADGE_NOMI[k] || k).toUpperCase(), [c0, c1, c2] = m.c;
  let stelle = "";
  for (let i = 0; i < m.l; i++) {
    const x = 60 + (i - (m.l - 1) / 2) * 12.5;
    stelle += `<path transform="translate(${x} 22) scale(1.3)" d="M0-4.6 1.35-1.5 4.6-1.3 2.1.9 2.9 4.1 0 2.4-2.9 4.1-2.1.9-4.6-1.3-1.35-1.5Z" fill="${k === "legend" ? m.luce : c0}"/>`;
  }
  const bordoLegend = k === "legend" ? ' stroke="#ff6a00" stroke-width="2.2"' : "";
  return `<span class="mdl mdl-${k}${spento ? " spento" : ""}" style="width:${size}px;height:${Math.round(size * 140 / 120)}px">
  <svg viewBox="0 0 120 140" aria-hidden="true"><defs>
    <linearGradient id="${id}-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset=".42" stop-color="${c1}"/><stop offset=".58" stop-color="${c2}"/><stop offset=".8" stop-color="${c1}"/><stop offset="1" stop-color="${c0}"/></linearGradient>
    <radialGradient id="${id}-i" cx=".5" cy=".42" r=".72"><stop offset="0" stop-color="${m.luce}" stop-opacity=".42"/><stop offset=".55" stop-color="#16191c"/><stop offset="1" stop-color="#08090a"/></radialGradient>
  </defs>
  <polygon points="60,3 114,32 114,96 60,127 6,96 6,32" fill="url(#${id}-r)"${bordoLegend}/>
  <polygon points="60,12 106,37 106,91 60,118 14,91 14,37" fill="url(#${id}-i)"/>
  <polygon points="60,16 102,39 102,89 60,114 18,89 18,39" fill="none" stroke="${m.luce}" stroke-opacity=".35" stroke-width="1"/>
  ${stelle}
  <path d="M4 101 16 97 16 121 4 125 10 113Z" fill="${c2}"/><path d="M116 101 104 97 104 121 116 125 110 113Z" fill="${c2}"/>
  <rect x="13" y="97" width="94" height="23" rx="2.5" fill="url(#${id}-r)"${bordoLegend}/>
  <text x="60" y="114" text-anchor="middle" fill="${m.t}" style="font:800 14.5px var(--display);letter-spacing:.14em">${nome}</text>
  </svg><img src="${logo}" alt="" style="filter:${FILTRI_LOGO[k]}" decoding="async"></span>`;
}
export function htmlBadge(b, grande = false, statico = false) {
  if (!b || !b.k) return "";
  const testo = `${b.nome || BADGE_NOMI[b.k]}${b.n != null ? ` – ${b.n} ${b.n === 1 ? "classe" : "classi"} nel ${b.anno || ""}` : ""}`.trim();
  const etichetta = h((b.nome || BADGE_NOMI[b.k]).toUpperCase());
  if (statico) return `<span class="bdg bdg-${h(b.k)}${grande ? " grande" : ""}" role="img" aria-label="Badge ${h(testo)}" title="${h(testo)}">${etichetta}</span>`;
  return `<button type="button" class="bdg bdg-${h(b.k)}${grande ? " grande" : ""}" data-act="vediBadge" data-k="${h(b.k)}" data-t="${h(testo)}" aria-label="Badge ${h(testo)}">${etichetta}</button>`;
}
// toccando un badge: la medaglia grande con il logo
azioni.vediBadge = (el, e) => {
  if (e && e.stopPropagation) e.stopPropagation();
  if (!MEDAGLIE[el.dataset.k]) { toast(el.dataset.t); return; }
  popup({ titolo: "Badge " + (BADGE_NOMI[el.dataset.k] || ""), corpo: `<div class="mdlGrande">${htmlMedaglia(el.dataset.k, { size: 180 })}<p>${h(el.dataset.t)}</p></div>` });
};
// file da scaricare (CSV, Excel) generato nel telefono o nel computer
export function scaricaTesto(nome, testo, mime) {
  const url = URL.createObjectURL(new Blob([testo], { type: mime }));
  const a = document.createElement("a");
  a.href = url; a.download = nome; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
