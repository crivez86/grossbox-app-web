// GrossBox App – GrossCompetition: gare interne al box, iscrizioni, score dei giudici e classifica (anche per la TV).
import { imgSicura, S, api, h, schermi, azioni, moduliInvio, vai, ridisegna, ridisegnaChrome, toast, popup, chiudiPopup, conferma, esegui, euro, dataIt, giornoLungo, oggi, vaiANexi, leggiFile, htmlSesso, descrSessoCat } from "/core.js?v=20261224i";
import { htmlCasaGare, htmlMioPettorale, htmlTestaGara, htmlSceltaCat } from "/evento.js?v=20261224i";

const staffArea = () => S.area === "staff";
// utenti gare (registrati da "Iscriviti all'evento"): le gare sono la loro scheda principale
const soloGare = () => !staffArea() && !!(S.utente && S.utente.soloGare);
const nuovaG = () => !staffArea() && !!(S.nuova && S.nuova.attiva());   // nuova grafica (evento.js), solo area utente
const tabArea = () => (staffArea() ? "altro" : soloGare() ? "gare" : "altroSocio");
const STATI = { BOZZA: ["Bozza", ""], APERTA: ["Iscrizioni aperte", "ok"], CHIUSA: ["Iscrizioni chiuse", "warn"], IN_CORSO: ["In corso", "acc"], CONCLUSA: ["Conclusa", ""] };
const TIPI = { WOD: "WOD", HYBRID: "Hybrid", ERG: "ERG Marathon" };
// ERG Marathon: attrezzo Concept2 della gara (classifica in tempo reale dal Raspberry GrossErg)
const ATTREZZI = { ROW: ["Row", "🚣"], SKI: ["Ski", "⛷️"], BIKE: ["Bike", "🚴"] };
const nomeTipo = (g) => (g.tipo === "ERG" ? `ERG Marathon · ${(ATTREZZI[g.attrezzo] || ATTREZZI.ROW)[0]}` : TIPI[g.tipo] || g.tipo);
// pulsanti a scelta singola (radio dentro le etichette .btn): evidenzia quello scelto
const segRadio = (nome, voci, scelto, id = "") => `<div class="seg"${id ? ` id="${id}"` : ""} style="flex-wrap:wrap">${voci.map(([k, t]) => `<label class="btn sm ${k === scelto ? "pri" : ""}" style="flex:1;cursor:pointer"><input type="radio" name="${nome}" value="${k}" ${k === scelto ? "checked" : ""} style="position:absolute;opacity:0">${t}</label>`).join("")}</div>`;
const pintaSeg = (box, nome, dopo) => { const tutte = [...box.querySelectorAll(`input[name="${nome}"]`)]; const p = () => { tutte.forEach((r) => r.closest("label").classList.toggle("pri", r.checked)); if (dopo) dopo(); }; tutte.forEach((r) => r.addEventListener("change", p)); p(); };
const segAttrezzo = (scelto) => `<div><span class="small"><b>Attrezzo</b></span>${segRadio("attrezzo", Object.entries(ATTREZZI).map(([k, [t, ic]]) => [k, `${ic} ${t}`]), scelto || "ROW")}</div>`;
const TB = { NESSUNO: "Nessuno", TEMPO: "Tempo (più basso vince)", REPS: "Ripetizioni (più alte vincono)" };
const badgeStato = (s) => `<span class="badge ${STATI[s] ? STATI[s][1] : ""}">${h(STATI[s] ? STATI[s][0] : s)}</span>`;
// periodo di registrazione: con lo stato "Iscrizioni aperte" ci si iscrive solo tra le due date
const iscrAperte = (g) => (g.iscrizioniAperte !== undefined ? !!g.iscrizioniAperte : g.stato === "APERTA");
const prima = (g) => !!(g.iscrizioniDal && oggi() < g.iscrizioniDal);
const badgeGara = (g) => (g.stato === "APERTA" && !iscrAperte(g) ? `<span class="badge warn">${prima(g) ? `Iscrizioni dal ${dataIt(g.iscrizioniDal)}` : "Iscrizioni chiuse"}</span>` : badgeStato(g.stato));
const periodo = (g) => (g.iscrizioniDal && g.iscrizioniFino ? `iscrizioni dal ${dataIt(g.iscrizioniDal)} al ${dataIt(g.iscrizioniFino)}` : g.iscrizioniDal ? `iscrizioni dal ${dataIt(g.iscrizioniDal)}` : g.iscrizioniFino ? `iscrizioni fino al ${dataIt(g.iscrizioniFino)}` : "");
const TV_URL = "https://www.grossbox.app/gc.html";
const nCat = (g, id) => ((g.categorie || []).find((c) => c.id === id) || {}).nome || "";
const descMetodo = (w) => `${h(w.metodoNome || w.metodo)}${w.capMin ? ` · time cap ${w.capMin}′` : ""}${w.metodo === "AMRAP" && w.repsRound ? ` · ${w.repsRound} rep a round` : ""}${w.tiebreak && w.tiebreak.tipo !== "NESSUNO" ? ` · tiebreak ${w.tiebreak.tipo === "TEMPO" ? "a tempo" : "a ripetizioni"}${w.tiebreak.nota ? ` (${h(w.tiebreak.nota)})` : ""}` : ""}`;
// foto della squadra (o iniziali del nome se non c'è)
const avatarSq = (foto, nome, px = 44) => foto
  ? `<img src="${h(foto)}/v1/fill/w_${px * 2},h_${px * 2},al_c,q_80/sq.jpg" alt="" width="${px}" height="${px}" style="width:${px}px;height:${px}px;border-radius:50%;object-fit:cover;flex:none">`
  : `<span style="width:${px}px;height:${px}px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;background:var(--raised,#202020);color:var(--acc);font-weight:700;font-size:${Math.round(px * 0.38)}px">${h((String(nome || "?").match(/[A-Za-zÀ-ú0-9]+/g) || ["?"]).map((x) => x[0]).join("").slice(0, 2).toUpperCase())}</span>`;
const caricaGara = async () => {
  S.cache.gD = await api("garaDettaglio", { id: S.cache.gId });
  // gara vista: si aggiorna il puntino rosso su Altro e su GrossCompetition
  const n = S.cache.gD.gareNuove;
  if (typeof n === "number" && S.avvisi && S.avvisi.gareNuove !== n) { S.avvisi.gareNuove = n; if (S.rifaiNav) S.rifaiNav(); ridisegnaChrome(); }
};
// foto dell'evento (copertina della gara)
const copertina = (foto, alt = 360) => (foto ? `<img src="${h(foto)}/v1/fill/w_1080,h_${alt * 2},al_c,q_80,enc_auto/gara.jpg" alt="" style="width:100%;aspect-ratio:${1080 / (alt * 2)};object-fit:cover;border-radius:12px;display:block">` : "");
const pallinoRosso = '<span aria-label="Nuova" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--bad);flex:none"></span>';
// iPhone: la tastiera copre la parte bassa del popup. Il popup si stringe nella parte visibile e il campo di ricerca
// sale in cima, così i risultati restano sopra la tastiera
function sopraTastiera(pop, campo) {
  const vv = window.visualViewport, velo = pop.parentElement;
  const adatta = () => {
    if (!document.body.contains(pop)) { if (vv) { vv.removeEventListener("resize", adatta); vv.removeEventListener("scroll", adatta); } return; }
    if (!vv) return;
    const tastiera = window.innerHeight - vv.height > 120;
    velo.style.top = tastiera ? `${vv.offsetTop}px` : "";
    velo.style.height = tastiera ? `${vv.height}px` : "";
    velo.style.bottom = tastiera ? "auto" : "";
    pop.style.maxHeight = tastiera ? `${Math.max(200, vv.height - 6)}px` : "";
  };
  if (vv) { vv.addEventListener("resize", adatta); vv.addEventListener("scroll", adatta); }
  const inCima = () => { adatta(); const c = campo.closest(".campo") || campo; const corpo = pop.querySelector(".corpo"); if (corpo) corpo.scrollTop = Math.max(0, c.offsetTop - 8); };
  campo.addEventListener("focus", () => setTimeout(inCima, 350));
  return inCima;
}

// ── elenco ──
schermi.gare = {
  titolo: "GrossCompetition",
  get tab() { return tabArea(); },
  get indietro() { return soloGare() ? "" : tabArea(); },
  carica: async () => {
    const e = await api("gareElenco");
    // chi è iscritto solo alle gare trova in Home la sua prossima gara, con pettorale e stato dell'iscrizione
    let d = null;
    if (soloGare()) {
      const mie = e.gare.filter((g) => g.iscritto && g.stato !== "CONCLUSA").sort((a, b) => String(a.data || "9").localeCompare(String(b.data || "9")));
      const g = mie.find((x) => !x.data || x.data >= oggi()) || mie[mie.length - 1];
      if (g) d = await api("garaDettaglio", { id: g._id }).catch(() => null);
    }
    S.cache.gE = e; S.cache.gMia = d;
  },
  html: () => {
    const e = S.cache.gE;
    if (soloGare() && nuovaG()) return htmlCasaGare(e, S.cache.gMia);
    const lista = e.gare;
    return `<div class="card" style="text-align:center"><h3 style="margin:0">🏆 GrossCompetition</h3><p class="small muted" style="margin:6px 0 0">Le gare interne del box: iscriviti, segui la classifica e gli score in diretta.</p></div>
      ${e.staff ? '<button class="btn pri full" data-act="garaNuova">+ Nuova competizione</button>' : ""}
      ${e.staff && staffArea() ? '<button class="btn full" data-act="vai" data-to="rower">GrossErg</button>' : ""}
      ${e.staff && staffArea() ? '<button class="btn full" data-act="vai" data-to="utentiGare">👥 Utenti Gare</button><p class="tiny muted" style="margin:-4px 0 0">Chi si è registrato da «Iscriviti all\'evento»: dati, gare e spostamento negli utenti.</p>' : ""}
      ${lista.length ? `<div class="lista">${lista.map((g) => `<button class="el" data-act="garaApri" data-id="${h(g._id)}">${g.foto ? `<img src="${h(g.foto)}/v1/fill/w_112,h_112,al_c,q_80/g.jpg" alt="" width="56" height="56" style="width:56px;height:56px;border-radius:10px;object-fit:cover;flex:none">` : ""}<div class="cosa"><b>${g.nuova ? `${pallinoRosso} ` : ""}${h(g.nome)}</b><span class="small muted">${g.data ? dataIt(g.data) + " · " : ""}${nomeTipo(g)}${g.prezzoCent ? ` · ${euro(g.prezzoCent)}` : " · gratuita"}</span><span class="riga" style="gap:6px;margin-top:4px">${badgeGara(g)}${g.nuova ? '<span class="badge bad">Nuova</span>' : ""}${g.iscritto ? '<span class="badge ok">Iscritto</span>' : ""}${g.invito ? '<span class="badge warn">Invito in squadra</span>' : ""}${g.giudice ? '<span class="badge acc">Giudice</span>' : ""}</span></div><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg></button>`).join("")}</div>` : '<p class="vuoto">Nessuna competizione al momento.</p>'}`;
  },
};
azioni.garaApri = (el) => { S.cache.gId = el.dataset.id; S.cache.gTab = ""; chiudiPopup(); vai("gara"); };

// ── dettaglio ──
schermi.gara = {
  get titolo() { return nuovaG() ? "GrossCompetition" : (S.cache.gD && S.cache.gD.gara && S.cache.gD.gara.nome) || "Competizione"; },
  get tab() { return tabArea(); },
  indietro: "gare",
  carica: caricaGara,
  html: () => {
    const d = S.cache.gD, g = d.gara;
    const schede = [["info", "Info"], ["classifica", "Classifica"]];
    if (d.giudice || (d.staff && staffArea())) schede.push(["score", "Score"]);
    if (d.staff && staffArea()) schede.push(["gestione", "Gestione"], ["erg", "GrossErg"], ["tv", "TV"]);
    const tab = schede.some((s) => s[0] === S.cache.gTab) ? S.cache.gTab : d.giudice && g.stato === "IN_CORSO" ? "score" : "info";
    S.cache.gTab = tab;
    const corpo = tab === "classifica" ? htmlClassifica(d) : tab === "score" ? htmlScore(d) : tab === "gestione" ? htmlGestione(d) : tab === "erg" ? htmlErg() : tab === "tv" ? htmlTvGara(d) : htmlInfo(d);
    const griglia = schede.length > 4 ? "display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;" : "";
    return `<div class="seg" role="tablist" style="margin-bottom:12px;${griglia}">${schede.map(([k, t]) => `<button class="btn sm ${k === tab ? "pri" : ""}" style="flex:1;min-width:0" data-act="garaTab" data-t="${k}" aria-pressed="${k === tab}">${t}</button>`).join("")}</div>${corpo}`;
  },
};
azioni.garaTab = (el) => { S.cache.gTab = el.dataset.t; ridisegna(); };

// ── TV del box (WOD TV orizzontale e verticale): mostrano il WOD oppure una leaderboard a tutto schermo ──
const TV_NOMI = { h: "TV orizzontale", v: "TV verticale" };
const tvScelta = { gara: "leaderboard", erg: "leaderboard" };   // voce scelta nel menu (WOD o leaderboard)
let tvLettura = false;
export function descSchermo(x) { return !x ? "WOD" : x.tipo === "gara" ? `Leaderboard ${x.nome || x.slug}` : x.tipo === "erg" ? "Leaderboard GrossErg" : x.tipo === "img" ? `${(x.urls || []).length === 1 ? "1 immagine" : `${(x.urls || []).length} immagini`}` : "WOD"; }
// cosa mostrano adesso le TV (dallo stato del timer): letto una volta, poi aggiornato a ogni pubblicazione
function leggiSchermi() {
  if (S.cache.tvSchermi || tvLettura) return;
  tvLettura = true;
  api("tvStato").then((r) => { S.cache.tvSchermi = (r && r.stato && r.stato.schermi) || {}; }).catch(() => { S.cache.tvSchermi = {}; })
    .then(() => { tvLettura = false; ridisegnaTv(); });
}
function ridisegnaTv() {
  if (S.schermo === "rower" || (S.schermo === "gara" && S.cache.gTab === "erg")) { if (document.getElementById("gErg")) disegnaErg(); else ridisegna(); }
  else if (S.schermo === "gara" && S.cache.gTab === "tv") ridisegna();
}
function htmlPubblicaTv(chi, g) {
  leggiSchermi();
  const sc = S.cache.tvSchermi, scelta = tvScelta[chi];
  const voce = chi === "gara" ? "Leaderboard" : "Leaderboard GrossErg";
  const stato = (k) => { const x = sc && sc[k]; const mia = x && (chi === "gara" ? x.tipo === "gara" && g && x.slug === g.slug : x.tipo === "erg");
    return `<div class="el" style="cursor:default"><div class="cosa"><b>${TV_NOMI[k]}</b><span class="small ${mia ? "" : "muted"}">${sc ? `Ora: ${h(descSchermo(x))}` : "…"}</span></div>${mia ? '<span class="badge acc">in onda</span>' : ""}</div>`; };
  return `<div class="card"><h3 style="margin:0 0 6px">Pubblica sulle TV</h3>
    <p class="small muted" style="margin:0 0 10px">Scegli cosa mostrare e pubblicalo sulla TV del box: la leaderboard va a tutto schermo al posto del WOD e si aggiorna da sola; con «WOD» la TV torna normale.</p>
    <div class="seg" role="radiogroup">${[["wod", "WOD"], ["leaderboard", voce]].map(([k, t]) => `<button class="btn sm ${k === scelta ? "pri" : ""}" style="flex:1" role="radio" aria-checked="${k === scelta}" data-act="tvScelta" data-chi="${chi}" data-v="${k}">${t}</button>`).join("")}</div>
    <div class="riga" style="gap:8px;margin-top:10px;flex-wrap:nowrap">
      <button class="btn pri" style="flex:1;min-width:0" data-act="tvPubblica" data-chi="${chi}" data-tv="h">Pubblica su TV orizzontale</button>
      <button class="btn pri" style="flex:1;min-width:0" data-act="tvPubblica" data-chi="${chi}" data-tv="v">Pubblica su TV verticale</button></div>
    <div class="lista" style="margin-top:10px">${stato("h")}${stato("v")}</div>
    ${chi === "gara" && g && g.stato === "BOZZA" ? '<p class="tiny muted" style="margin:6px 0 0">In bozza la leaderboard non mostra niente: pubblica la gara.</p>' : ""}</div>`;
}
function htmlTvGara(d) {
  const g = d.gara;
  // classifica mandata con il vecchio comando «Mostra sulla WOD TV»: si può ancora spegnere da qui
  const vecchia = d.wodTv ? `<div class="card" style="border:1px solid var(--acc)"><div class="riga tra"><h3 style="margin:0">📺 Classifica sulla WOD TV</h3><span class="badge acc">in onda</span></div>
    <p class="small muted" style="margin:0">La classifica di questa gara è sulla WOD TV con il comando di prima (torna da sola al WOD dopo 8 ore).</p>
    <button class="btn full" data-act="garaWodTv" data-m="0">Torna al WOD</button></div>` : "";
  return `<div style="display:flex;flex-direction:column;gap:16px">${vecchia}${htmlPubblicaTv("gara", g)}
    <p class="tiny muted" style="margin:0 4px">Conto alla rovescia e timer della gara compaiono anche sulla leaderboard e sulla WOD TV.</p></div>`;
}
azioni.tvScelta = (el) => { tvScelta[el.dataset.chi] = el.dataset.v; ridisegnaTv(); };
azioni.tvPubblica = (el) => esegui(el, async () => {
  const chi = el.dataset.chi, tv = el.dataset.tv, cfg = { tv };
  if (tvScelta[chi] === "wod") cfg.tipo = "wod";
  else if (chi === "gara") { const g = S.cache.gD.gara; Object.assign(cfg, { tipo: "gara", slug: g.slug, nome: g.nome }); }
  else cfg.tipo = "erg";
  const r = await api("tvComando", { comando: "schermo", cfg });
  S.cache.tvSchermi = (r.stato && r.stato.schermi) || {};
  if (S.cache.tv && r.stato) S.cache.tv = { ...S.cache.tv, stato: r.stato };
  toast(`${TV_NOMI[tv]}: ${descSchermo(S.cache.tvSchermi[tv])}`);
  ridisegnaTv();
});

// ── partenza della competizione: conto alla rovescia sulle TV della gara ──
const DURATE_AVVIO = [[10, "10 secondi"], [30, "30 secondi"], [60, "1 minuto"], [180, "3 minuti"], [300, "5 minuti"]];
// timer della gara: parte al GO del conto alla rovescia, lo staff lo ferma (resta il tempo finale)
const TIMER_MAX_MS = 12 * 3600e3;
const fmtTimer = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000)), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return hh ? `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
};
function htmlAvvioGara(g) {
  if (g.stato === "BOZZA" || g.stato === "CONCLUSA") return "";
  const a = g.avvio, go = a ? new Date(a.go).getTime() : 0, stop = a && a.stop ? new Date(a.stop).getTime() : 0;
  const ora = Date.now();
  const recente = go && ora - go < TIMER_MAX_MS;
  const attesa = go > ora;                       // conto alla rovescia in corso
  const corre = recente && !attesa && !stop;     // timer della gara in corso
  const tv = g.slug ? `<p class="tiny muted" style="margin:8px 0 0">Conto alla rovescia e timer compaiono anche sulla leaderboard in TV (scheda TV) e sulla WOD TV.</p>` : "";
  const stileT = "font-family:var(--display);font-weight:700;font-size:56px;line-height:1;text-align:center;font-variant-numeric:tabular-nums;margin:6px 0 2px";
  let timer;
  if (attesa) timer = `<div style="${stileT};color:var(--acc)" id="avvioResto" data-go="${go}">–</div><p class="small muted" style="margin:0;text-align:center">Si parte alle <b>${new Date(go).toLocaleTimeString("it-IT")}</b></p>`;
  else if (corre) timer = `<div style="${stileT};color:var(--acc)" id="avvioTimer" data-go="${go}">${fmtTimer(ora - go)}</div><p class="small muted" style="margin:0;text-align:center">Partita alle <b>${new Date(go).toLocaleTimeString("it-IT")}</b></p>`;
  else if (recente && stop) timer = `<div style="${stileT}">${fmtTimer(stop - go)}</div><p class="small muted" style="margin:0;text-align:center">Tempo finale · fermato alle <b>${new Date(stop).toLocaleTimeString("it-IT")}</b></p>`;
  else timer = `<div style="${stileT};color:var(--muted)">00:00</div>`;
  const stato = attesa ? '<span class="badge acc">conto alla rovescia</span>' : corre ? '<span class="badge acc">timer in corso</span>' : recente && stop ? '<span class="badge">fermato</span>' : "";
  let bottoni;
  if (attesa) bottoni = '<div class="riga" style="gap:8px;flex-wrap:nowrap"><button class="btn bad" style="flex:1 1 0;min-width:0" data-act="garaAvvioAnnulla">Ferma il conto alla rovescia</button><button class="btn" style="flex:1 1 0;min-width:0" data-act="garaAvvioApri">Nuova partenza</button></div>';
  else if (corre) bottoni = '<div class="riga" style="gap:8px;flex-wrap:nowrap"><button class="btn bad" style="flex:1 1 0;min-width:0" data-act="garaTimerFerma">⏹ Ferma il timer</button><button class="btn" style="flex:1 1 0;min-width:0" data-act="garaAvvioApri">Nuova partenza</button></div>';
  else bottoni = '<button class="btn pri full" data-act="garaAvvioApri">▶ Avvia la competizione</button>' + (recente && stop ? '<button class="btn full" style="margin-top:8px" data-act="garaAvvioAnnulla" data-azzera="1">Azzera il timer</button>' : "");
  return `<div class="card"${attesa || corre ? ' style="border:1px solid var(--acc)"' : ""}><div class="riga tra"><h3 style="margin:0">🏁 Partenza</h3>${stato}</div>${timer}${bottoni}${tv}</div>`;
}
// la classifica della gara sulla WOD TV del box (/wodtv e /wodtv90), in stile GrossErg
function htmlWodTv(d) {
  const g = d.gara;
  if (!g.slug || g.stato === "BOZZA") return "";
  if (d.wodTv) return `<div class="card" style="border:1px solid var(--acc)"><div class="riga tra"><h3 style="margin:0">📺 WOD TV</h3><span class="badge acc">in onda</span></div>
    <p class="small muted" style="margin:0">Sulla WOD TV del box c'è la classifica di questa competizione (si aggiorna da sola).</p>
    <button class="btn full" data-act="garaWodTv" data-m="0">Torna al WOD</button></div>`;
  return `<div class="card"><h3 style="margin:0">📺 WOD TV</h3><p class="small muted" style="margin:0">Manda la classifica live, con le foto dei team, sulla WOD TV del box (al posto del WOD; dopo 8 ore torna da sola al WOD).</p>
    <button class="btn pri full" data-act="garaWodTv" data-m="1">Mostra sulla WOD TV</button></div>`;
}
azioni.garaWodTv = (el) => esegui(el, async () => {
  const mostra = el.dataset.m === "1";
  await api("garaWodTv", { id: S.cache.gD.gara._id, mostra });
  toast(mostra ? "Classifica inviata alla WOD TV (pochi secondi)" : "La WOD TV torna al WOD");
  await caricaGara(); ridisegna();
});
azioni.garaAvvioApri = () => {
  popup({ titolo: "Avvia la competizione", corpo: `<p class="small muted" style="margin:0 0 10px">Sulle TV della classifica parte il conto alla rovescia a tutto schermo, poi compare <b>GO!</b>${S.cache.gD.gara.stato === "APERTA" ? ". La gara passa a «In corso»" : ""}.</p>
    <div class="lista">${DURATE_AVVIO.map(([s, t]) => `<button class="el" data-act="garaAvvia" data-s="${s}"><div class="cosa"><b>${t}</b></div><span class="badge">▶</span></button>`).join("")}</div>` });
};
azioni.garaAvvia = (el) => esegui(el, async () => {
  await api("garaAvvia", { id: S.cache.gD.gara._id, secondi: Number(el.dataset.s) });
  chiudiPopup(); toast("Conto alla rovescia partito"); await caricaGara(); ridisegna();
});
azioni.garaAvvioAnnulla = async (el) => {
  const azz = el.dataset.azzera === "1";
  if (!(await conferma(azz ? "Azzerare il timer?" : "Fermare il conto alla rovescia?", azz ? "Sulle TV il timer sparisce." : "Sulle TV sparisce subito.", azz ? "Azzera" : "Ferma", true))) return;
  await esegui(el, async () => { await api("garaAvvia", { id: S.cache.gD.gara._id, annulla: true }); toast(azz ? "Timer azzerato" : "Conto alla rovescia fermato"); await caricaGara(); ridisegna(); });
};
azioni.garaTimerFerma = async (el) => {
  if (!(await conferma("Fermare il timer della gara?", "Sulle TV resta il tempo finale.", "Ferma", true))) return;
  await esegui(el, async () => { await api("garaAvvia", { id: S.cache.gD.gara._id, ferma: true }); toast("Timer fermato"); await caricaGara(); ridisegna(); });
};
// nella card il tempo che manca e poi il timer della gara, aggiornati ogni mezzo secondo
let avvioRidisegnato = 0;
setInterval(() => {
  const b = document.getElementById("avvioResto");
  if (b) {
    const ms = Number(b.dataset.go) - Date.now();
    const s = Math.ceil(ms / 1000);
    b.textContent = s > 0 ? (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : String(s)) : "GO!";
    // al GO la card passa al timer
    if (ms < -1500 && avvioRidisegnato !== Number(b.dataset.go)) { avvioRidisegnato = Number(b.dataset.go); try { ridisegna(); } catch (e) { /* niente */ } }
  }
  const t = document.getElementById("avvioTimer");
  if (t) t.textContent = fmtTimer(Date.now() - Number(t.dataset.go));
}, 500);

function htmlInfo(d) {
  const g = d.gara, m = d.mia;
  const wk = g.workouts.length ? g.workouts.map((w, i) => `<div class="card"><div class="riga tra"><h3 style="margin:0">${h(w.nome)}</h3>${d.staff && !w.pubblicato ? '<span class="badge warn">Non pubblicato</span>' : `<span class="badge">${i + 1}</span>`}</div>
      <p class="small muted" style="margin:6px 0">${descMetodo(w)}</p>${w.descrizione ? `<p style="white-space:pre-line;margin:6px 0 0">${h(w.descrizione)}</p>` : ""}
      ${w.stazioni && w.stazioni.length ? `<ol class="small" style="margin:8px 0 0 18px;padding:0">${w.stazioni.map((s) => `<li>${h(s)}</li>`).join("")}</ol>` : ""}</div>`).join("") : '<p class="small muted">I workout saranno pubblicati a breve.</p>';
  let iscr = (d.invitiPerMe || []).map((x) => `<div class="card" style="border:1px solid var(--acc)"><div class="riga" style="gap:12px;flex-wrap:nowrap;align-items:center">${avatarSq(x.foto, x.nome, 52)}<div style="min-width:0"><b>${h(x.capitano)}</b> ti invita nella squadra <b>${h(x.nome)}</b><div class="small muted">${h(x.categoria)}</div></div></div>
    ${m ? '<p class="small muted" style="margin:8px 0 0">Sei già iscritto a questa gara: per entrare in questa squadra annulla prima la tua iscrizione.</p>' : `<div class="riga" style="gap:8px;margin-top:10px;flex-wrap:nowrap"><button class="btn pri" style="flex:1" data-act="garaInvito" data-i="${h(x.iscrizioneId)}" data-a="1">Accetta</button><button class="btn" style="flex:1" data-act="garaInvito" data-i="${h(x.iscrizioneId)}" data-a="">Rifiuta</button></div>`}</div>`).join("");
  if (m) {
    const cat = (g.categorie || []).find((c) => c.id === m.categoriaId) || {};
    const sq = cat.squadra > 1;
    const posti = sq ? cat.squadra - m.membri.length - m.inviti.length : 0;
    iscr += `<div class="card"><h3>${sq ? "La tua squadra" : "La tua iscrizione"}</h3>
      ${sq ? `<div class="riga" style="gap:12px;flex-wrap:nowrap;align-items:center">${avatarSq(m.foto, m.nome, 64)}<div style="min-width:0;flex:1"><b style="font-size:18px">${h(m.nome)}</b><div class="small muted">${h(cat.nome || "")} · capitano ${h(m.capitanoNome)}</div></div>${m.capitano ? '<button class="btn sm" data-act="garaModSquadra">Modifica</button>' : ""}</div>
        <div class="lista" style="margin-top:10px">${m.membri.map((x) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(x.nome)}${htmlSesso(x.sesso)}</b>${x.capitano ? '<span class="small muted">Capitano</span>' : ""}</div>${m.capitano && !x.capitano ? `<button class="btn sm ghost" data-act="garaTogliMembro" data-u="${h(x._id)}" data-n="${h(x.nome)}">Togli</button>` : ""}</div>`).join("")}
        ${m.inviti.map((x) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(x.nome)}${htmlSesso(x.sesso)}</b><span class="small muted">Invito in attesa</span></div><button class="btn sm ghost" data-act="garaTogliInvito" data-u="${h(x._id)}">Annulla</button></div>`).join("")}</div>
        <p class="small muted" style="margin:6px 0 0">${m.membri.length}/${cat.squadra} atleti${cat.sesso === "MISTO" ? ` · uomini ${m.membri.filter((x) => x.sesso === "M").length}/${cat.uomini} · donne ${m.membri.filter((x) => x.sesso === "F").length}/${cat.donne}` : cat.sesso ? ` · ${descrSessoCat(cat).toLowerCase()}` : ""}${m.inviti.length ? ` · ${m.inviti.length} invit${m.inviti.length === 1 ? "o" : "i"} in attesa` : ""}</p>
        ${m.capitano && posti > 0 ? '<button class="btn pri full" style="margin-top:8px" data-act="garaInvitaCompagno">+ Invita un compagno</button>' : ""}` : `<p style="margin:0"><b>${h(m.nome)}</b> · ${h(cat.nome || "")}</p>`}
      ${m.capitano && m.codice && sq && posti > 0 ? `<div class="avviso info" style="margin-top:8px"><div>Oppure dai il codice squadra <b style="font-size:20px;letter-spacing:2px">${h(m.codice)}</b>: i compagni lo inseriscono in <b>Iscriviti → Ho un codice squadra</b>.</div></div>` : ""}
      <p style="margin:8px 0 0">${m.stato === "CONFERMATA" ? '<span class="badge ok">Iscrizione confermata</span>' : `<span class="badge warn">In attesa di pagamento · ${euro(m.importoCent)}</span>`}</p>
      ${m.stato === "ATTESA_PAGAMENTO" && m.capitano ? `${g.pagaOnline ? '<button class="btn pri full" style="margin-top:10px" data-act="garaPagaOnline">Paga online</button>' : ""}${g.pagaCassa ? '<p class="small muted" style="margin:8px 0 0">Puoi pagare anche al box: lo staff segnerà il pagamento.</p>' : ""}` : ""}
      ${m.stato === "ATTESA_PAGAMENTO" || (g.prezzoCent === 0 && g.stato === "APERTA") ? '<button class="btn ghost full" style="margin-top:8px" data-act="garaAnnullaMia">Annulla iscrizione</button>' : ""}</div>`;
  } else if (g.stato === "APERTA" && iscrAperte(g)) {
    iscr += `<button class="btn pri full" data-act="garaIscriviti">Iscriviti${g.prezzoCent ? ` · ${euro(g.prezzoCent)}` : ""}</button>`;
  } else if (g.stato === "APERTA") {
    iscr += `<div class="avviso info"><div>${prima(g) ? `Le iscrizioni aprono il <b>${dataIt(g.iscrizioniDal)}</b>${g.iscrizioniFino ? ` e chiudono il ${dataIt(g.iscrizioniFino)}` : ""}.` : "Le iscrizioni sono chiuse."}</div></div>`;
  }
  // area staff: al posto della propria iscrizione, le squadre e gli atleti iscritti
  if (d.staff && staffArea()) iscr = htmlAvvioGara(g) + `<button class="btn full" data-act="garaTab" data-t="tv">📺 TV del box: pubblica WOD o leaderboard</button>` + htmlIscrittiStaffInfo(d);
  const staffQui = d.staff && staffArea();
  // staff: il tipo di competizione si cambia da qui anche a gara pubblicata
  const cambiaTipo = staffQui ? `<div class="seg" style="margin-top:10px;flex-wrap:wrap" role="radiogroup" aria-label="Tipo di competizione">${Object.entries(TIPI).map(([k, t]) => `<button class="btn sm ${k === g.tipo ? "pri" : ""}" style="flex:1 1 auto" role="radio" aria-checked="${k === g.tipo}" data-act="garaTipo" data-t="${k}">${t}</button>`).join("")}</div>
      ${g.tipo === "ERG" ? `<div class="seg" style="margin-top:6px" role="radiogroup" aria-label="Attrezzo">${Object.entries(ATTREZZI).map(([k, a]) => `<button class="btn sm ${k === (g.attrezzo || "ROW") ? "pri" : ""}" style="flex:1" role="radio" aria-checked="${k === (g.attrezzo || "ROW")}" data-act="garaAttrezzo" data-a="${k}">${a[1]} ${a[0]}</button>`).join("")}</div>` : ""}` : "";
  const bella = nuovaG(), st = g.stato === "APERTA" && !iscrAperte(g) ? [prima(g) ? `Dal ${dataIt(g.iscrizioniDal)}` : "Iscrizioni chiuse", "att"] : [STATI[g.stato][0], g.stato === "APERTA" ? "ok" : ""];
  return `${bella ? htmlTestaGara(g, st) + (m ? htmlMioPettorale(d) : "") : copertina(g.foto)}<div class="card">${bella ? "" : `<div class="riga tra"><span class="badge acc">${nomeTipo(g)}</span>${badgeGara(g)}</div>`}${cambiaTipo}
      ${!bella && g.data ? `<p style="margin:10px 0 0"><b>${h(giornoLungo(g.data))}</b>${g.ora ? ` alle ${h(g.ora)}` : ""}${g.luogo ? ` · ${h(g.luogo)}` : ""}</p>` : ""}
      <p class="small muted" style="margin:6px 0 0">${g.prezzoCent ? `Iscrizione ${euro(g.prezzoCent)}${g.categorie.some((c) => c.squadra > 1) ? " (a squadra per le categorie a squadre)" : ""}` : "Gratuita"}${periodo(g) ? ` · ${periodo(g)}` : ""}${g.maxIscritti ? ` · max ${g.maxIscritti} iscrizioni` : ""}</p>
      ${g.descrizione ? `<p style="white-space:pre-line;margin:10px 0 0">${h(g.descrizione)}</p>` : ""}</div>
    ${iscr}
    <h3 style="margin:16px 0 8px">Categorie</h3>
    <div class="lista">${g.categorie.map((c) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(c.nome)}</b><span class="small muted">${c.squadra > 1 ? `Squadre da ${c.squadra}` : "Individuale"}${c.sesso ? ` · ${descrSessoCat(c)}` : ""}</span></div><span class="badge">${d.conteggi[c.id] || 0} ${(d.conteggi[c.id] || 0) === 1 ? "iscritto" : "iscritti"}</span></div>`).join("") || '<p class="vuoto">Categorie in arrivo.</p>'}</div>
    <h3 style="margin:16px 0 8px">Workout</h3>${wk}`;
}

// iscrizione: categoria, nome squadra o codice, pagamento
azioni.garaIscriviti = () => {
  const g = S.cache.gD.gara;
  const pag = g.prezzoCent ? `<label class="campo">Pagamento<select name="pagamento">${g.pagaOnline ? `<option value="online">Online con carta (${euro(g.prezzoCent)})</option>` : ""}${g.pagaCassa ? `<option value="cassa">Al box</option>` : ""}</select></label>` : "";
  popup({ titolo: "Iscrizione", corpo: `<form class="form" data-form="garaIscriviti">
    ${htmlSceltaCat(g, S.cache.gIscrCat)}
    <label class="campo" id="gIscSq" hidden>Nome della squadra<input type="text" name="nomeSquadra" maxlength="40" placeholder="es. Le Bestie"></label>
    ${pag}
    <p class="small muted" id="gIscNota"></p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Conferma iscrizione</button></form>
    ${g.categorie.some((c) => c.squadra > 1) ? `<form class="form" data-form="garaUnisciti" style="margin-top:16px"><h4 style="margin:0 0 6px">Ho un codice squadra</h4><label class="campo">Codice<input type="text" name="codice" maxlength="8" autocapitalize="characters" class="maiusc" placeholder="es. K7M2P"></label><p class="errore" role="alert"></p><button class="btn full" type="submit">Entra nella squadra</button></form>` : ""}` });
  const mod = document.querySelector('form[data-form="garaIscriviti"]');
  const agg = () => {
    const c = mod.querySelector('[name="categoriaId"]:checked'), sq = !!c && Number(c.dataset.sq) > 1, sx = c ? c.dataset.sx : "";
    document.getElementById("gIscSq").hidden = !sq; mod.elements.nomeSquadra.required = sq;
    document.getElementById("gIscNota").textContent = c ? (sq ? "Diventi capitano: riceverai un codice da dare ai compagni per entrare nella squadra." : "") + (sx && sq ? ` Squadra ${sx.toLowerCase()}.` : "") : "Nessuna categoria adatta a te in questa gara: scrivi allo staff.";
    mod.querySelector('[type="submit"]').disabled = !c;
  };
  mod.addEventListener("change", agg); agg();
};
moduliInvio.garaIscriviti = async (f, d) => {
  const r = await api("garaIscriviti", { id: S.cache.gId, categoriaId: d.categoriaId, nomeSquadra: d.nomeSquadra, pagamento: d.pagamento });
  if (r.action) { toast("Ti porto al pagamento…"); vaiANexi(r.action, r.campi); return; }
  chiudiPopup();
  toast(r.stato === "CONFERMATA" ? "Iscrizione confermata!" : "Iscrizione registrata: paga al box per confermarla");
  await caricaGara(); ridisegna();
};
moduliInvio.garaUnisciti = async (f, d) => {
  const r = await api("garaIscriviti", { id: S.cache.gId, codice: d.codice });
  chiudiPopup(); toast(`Sei nella squadra ${r.squadra}`);
  await caricaGara(); ridisegna();
};
azioni.garaPagaOnline = (el) => esegui(el, async () => {
  const r = await api("garaPaga", { iscrizioneId: S.cache.gD.mia._id });
  if (r.giaPagata) { toast("Iscrizione già pagata"); await caricaGara(); ridisegna(); return; }
  vaiANexi(r.action, r.campi);
});
azioni.garaAnnullaMia = async (el) => {
  if (!(await conferma("Annullare l'iscrizione?", "Potrai iscriverti di nuovo finché le iscrizioni sono aperte.", "Annulla iscrizione", true))) return;
  await esegui(el, async () => { await api("garaAnnullaIscrizione", { iscrizioneId: S.cache.gD.mia._id }); toast("Iscrizione annullata"); await caricaGara(); ridisegna(); });
};

// ── classifica ──
function htmlClassifica(d) {
  if (!d.classifiche) return '<p class="vuoto">La classifica sarà visibile durante la gara.</p>';
  const g = d.gara;
  if (!d.classifiche.length) return '<p class="vuoto">Nessuna categoria.</p>';
  const cat = d.classifiche.find((c) => c.id === S.cache.gCat) || d.classifiche[0];
  S.cache.gCat = cat.id;
  const wk = g.workouts;
  const liveErg = d.ergLive ? '<p class="small" style="margin:0 0 8px"><span class="badge acc">● Live</span> Classifica aggiornata in tempo reale dagli erg durante le batterie.</p>' : "";
  const righe = cat.righe.length ? cat.righe.map((r) => {
    const mia = d.mia && d.mia._id === r.iscrittoId;
    return `<div class="el" style="cursor:default;align-items:flex-start;${mia ? "background:rgba(255,106,0,.12)" : ""}"><b class="num" style="width:34px;flex:none;font-size:22px;color:${r.posizione <= 3 ? "var(--acc)" : "inherit"}">${r.posizione}</b>
      ${r.membri.length > 1 || r.foto ? `<span style="margin-right:2px">${avatarSq(r.foto, r.nome, 40)}</span>` : ""}<div class="cosa"><b>${h(r.nome)}${r.inAttesa && d.staff ? ' <span class="badge warn">da pagare</span>' : ""}</b>${r.membri.length > 1 ? `<span class="small muted">${r.membri.map(h).join(", ")}</span>` : ""}
      <span class="small" style="display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:4px">${wk.map((w) => { const x = r.w[w.id]; return `<span><span class="muted">${h(w.nome)}:</span> ${x ? `<b>${h(x.testo)}</b> <span class="muted">(${x.pos}°)</span>` : '<span class="muted">–</span>'}</span>`; }).join("")}</span></div>
      <div style="text-align:right;flex:none"><b class="num" style="font-size:20px">${r.punti}</b><div class="tiny muted">punti</div></div></div>`;
  }).join("") : '<p class="vuoto" style="padding:14px">Nessun iscritto in questa categoria.</p>';
  return `${liveErg}<div class="filtri">${d.classifiche.map((c) => `<button class="btn sm" data-act="garaCat" data-c="${h(c.id)}" aria-pressed="${c.id === cat.id}">${h(c.nome)}</button>`).join("")}</div>
    <div class="lista" style="margin-top:8px">${righe}</div>
    <p class="tiny muted" style="margin-top:8px">Punti = somma dei piazzamenti nei workout (1° = 1 punto): vince chi ne ha meno. Chi non ha lo score di un workout prende i punti dell'ultimo posto.</p>
    <button class="btn full" data-act="garaAggiorna">Aggiorna</button>`;
}
azioni.garaCat = (el) => { S.cache.gCat = el.dataset.c; ridisegna(); };
azioni.garaAggiorna = (el) => esegui(el, async () => { await caricaGara(); ridisegna(); });

// ── score (giudici e staff) ──
function htmlScore(d) {
  const g = d.gara;
  if (g.stato === "BOZZA") return '<p class="vuoto">La competizione è ancora in bozza: gli score si inseriscono quando è pubblicata.</p>';
  if (!g.workouts.length) return '<p class="vuoto">Nessun workout.</p>';
  const w = g.workouts.find((x) => x.id === S.cache.gW) || g.workouts[0];
  S.cache.gW = w.id;
  const sc = S.cache.gSc && S.cache.gSc.workout.id === w.id ? S.cache.gSc : null;
  return `<div class="filtri">${g.workouts.map((x) => `<button class="btn sm" data-act="garaW" data-w="${h(x.id)}" aria-pressed="${x.id === w.id}">${h(x.nome)}</button>`).join("")}</div>
    <p class="small muted" style="margin:8px 0">${descMetodo(w)}</p>
    <div id="gScore">${sc ? htmlAtletiScore(sc) : '<div class="carica"><div class="spinner"></div></div>'}</div>`;
}
function htmlAtletiScore(sc) {
  const q = (S.cache.gQ || "").toLowerCase();
  const cat = S.cache.gScCat || "";
  const lista = sc.atleti.filter((a) => (!cat || a.categoriaId === cat) && (!q || `${a.nome} ${a.membri.join(" ")}`.toLowerCase().includes(q)));
  const fatti = sc.atleti.filter((a) => a.score).length;
  return `<div class="riga" style="gap:8px;flex-wrap:nowrap"><input type="search" id="gCerca" placeholder="Cerca atleta" value="${h(S.cache.gQ || "")}" style="flex:1"><select id="gScCat" style="max-width:45%"><option value="">Tutte</option>${sc.categorie.map((c) => `<option value="${h(c.id)}" ${c.id === cat ? "selected" : ""}>${h(c.nome)}</option>`).join("")}</select></div>
    <p class="tiny muted" style="margin:6px 0">${fatti} di ${sc.atleti.length} con lo score</p>
    <div class="lista">${lista.map((a) => `<button class="el" data-act="garaScorecard" data-i="${h(a._id)}"><div class="cosa"><b>${h(a.nome)}</b><span class="small muted">${h(sc.categorie.find((c) => c.id === a.categoriaId)?.nome || "")}${a.membri.length > 1 ? ` · ${a.membri.map(h).join(", ")}` : ""}</span></div>${a.score ? `<span class="badge ok">${h(a.score.testo)}${a.score.tb ? ` · TB ${h(a.score.tb)}` : ""}</span>` : '<span class="badge warn">Da inserire</span>'}</button>`).join("") || '<p class="vuoto">Nessun atleta.</p>'}</div>`;
}
async function caricaScorecard() {
  S.cache.gSc = await api("garaScorecard", { id: S.cache.gId, workoutId: S.cache.gW });
  const box = document.getElementById("gScore");
  if (box && S.schermo === "gara" && S.cache.gTab === "score") { box.innerHTML = htmlAtletiScore(S.cache.gSc); collegaCerca(); }
}
function collegaCerca() {
  const c = document.getElementById("gCerca"), s = document.getElementById("gScCat");
  if (c) c.addEventListener("input", () => { S.cache.gQ = c.value; const box = document.getElementById("gScore"); const pos = c.selectionStart; box.innerHTML = htmlAtletiScore(S.cache.gSc); collegaCerca(); const n = document.getElementById("gCerca"); n.focus(); n.setSelectionRange(pos, pos); });
  if (s) s.addEventListener("change", () => { S.cache.gScCat = s.value; document.getElementById("gScore").innerHTML = htmlAtletiScore(S.cache.gSc); collegaCerca(); });
}
schermi.gara.dopo = () => {
  ridisegnaChrome();
  // appena registrato da "Iscriviti all'evento": si apre subito la scelta della categoria
  if (S.cache.gIscrAuto) {
    S.cache.gIscrAuto = false;
    const d = S.cache.gD;
    if (d && !d.mia && d.gara.stato === "APERTA" && iscrAperte(d.gara) && !(d.invitiPerMe || []).length) setTimeout(() => azioni.garaIscriviti(), 250);
  }
  if (S.cache.gTab === "erg") avviaErg();
  if (S.cache.gTab === "score" && S.cache.gD.gara.stato !== "BOZZA" && S.cache.gD.gara.workouts.length) {
    if (S.cache.gSc && S.cache.gSc.workout.id === S.cache.gW) collegaCerca();
    else caricaScorecard().catch((e) => toast(e.message, true));
  }
};
azioni.garaW = (el) => { S.cache.gW = el.dataset.w; S.cache.gSc = null; ridisegna(); };
const campoTempo = (name, label, val, req) => `<label class="campo">${label}<input type="text" name="${name}" inputmode="numeric" placeholder="mm:ss" pattern="[0-9:.,]*" value="${h(val || "")}" ${req ? "required" : ""} autocomplete="off"></label>`;
azioni.garaScorecard = (el) => {
  const sc = S.cache.gSc, w = sc.workout, a = sc.atleti.find((x) => x._id === el.dataset.i);
  if (!a) return;
  const s = a.score || {};
  const tempoDi = (sec) => (sec == null ? "" : `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`);
  let campi = "";
  if (w.metodo === "FORTIME") {
    campi = `<label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Time cap</b><br><span class="small muted">Non ha finito entro ${w.capMin ? `${w.capMin} minuti` : "il tempo"}</span></span><span class="interr"><input type="checkbox" name="cap" id="gCap" ${s.cap ? "checked" : ""}></span></label>
      <div id="gTempo" ${s.cap ? "hidden" : ""}>${campoTempo("tempo", "Tempo finale", s.cap ? "" : tempoDi(s.sec))}</div>
      <label class="campo" id="gRepCap" ${s.cap ? "" : "hidden"}>Ripetizioni fatte al cap<input name="repsCap" type="number" inputmode="numeric" min="0" value="${s.cap ? h(s.reps) : ""}"></label>`;
  } else if (w.metodo === "AMRAP") {
    campi = `<div class="riga" style="gap:10px;flex-wrap:nowrap"><label class="campo" style="flex:1">Round completi<input name="round" type="number" inputmode="numeric" min="0" value="${h(s.round ?? "")}" required></label><label class="campo" style="flex:1">+ Ripetizioni<input name="reps" type="number" inputmode="numeric" min="0" value="${h(s.reps ?? "")}"></label></div>`;
  } else {
    const un = w.metodo === "CARICO" ? "kg" : w.metodo === "DISTANZA" ? "metri" : "ripetizioni";
    campi = `<label class="campo">Risultato (${un})<input type="text" name="valore" inputmode="decimal" value="${h(s.valore ?? "")}" required></label>`;
  }
  if (w.stazioni && w.stazioni.length) campi += `<h4 style="margin:12px 0 4px">Split delle stazioni <span class="tiny muted">(tempo progressivo, facoltativo)</span></h4>${w.stazioni.map((st, i) => `<div class="riga" style="gap:8px;flex-wrap:nowrap;align-items:center"><span class="small" style="flex:1">${i + 1}. ${h(st)}</span><input type="text" name="split${i}" inputmode="numeric" placeholder="mm:ss" style="width:110px" value="${h((s.split || [])[i] || "")}"></div>`).join("")}`;
  if (w.tiebreak && w.tiebreak.tipo !== "NESSUNO") {
    const tbVal = s.tbRaw == null ? "" : w.tiebreak.tipo === "TEMPO" ? tempoDi(s.tbRaw) : String(-s.tbRaw);
    campi += w.tiebreak.tipo === "TEMPO" ? campoTempo("tiebreak", `Tiebreak${w.tiebreak.nota ? ` (${h(w.tiebreak.nota)})` : ""}`, tbVal) : `<label class="campo">Tiebreak (ripetizioni)${w.tiebreak.nota ? ` – ${h(w.tiebreak.nota)}` : ""}<input name="tiebreak" type="number" inputmode="numeric" value="${h(tbVal)}"></label>`;
  }
  const pop = popup({ titolo: "Scorecard", corpo: `<div class="card" style="margin-top:0"><b>${h(a.nome)}</b>${a.membri.length > 1 ? `<div class="small muted">${a.membri.map(h).join(", ")}</div>` : ""}<div class="small muted">${h(w.nome)} · ${descMetodo(w)}</div></div>
    <form class="form" data-form="garaScore" data-i="${h(a._id)}">${campi}
    <label class="campo">Note <small>(facoltative)</small><input type="text" name="note" maxlength="200" value="${h(s.note || "")}"></label>
    ${a.score ? `<p class="tiny muted">Inserito da ${h(a.score.giudice)}: ${h(a.score.testo)}</p>` : ""}
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">${a.score ? "Aggiorna score" : "Salva score"}</button>
    ${a.score ? `<button class="btn ghost full" type="button" data-act="garaTogliScore" data-s="${h(a.score.scoreId)}">Togli lo score</button>` : ""}</form>` });
  const cap = pop.querySelector("#gCap");
  if (cap) cap.addEventListener("change", () => { pop.querySelector("#gTempo").hidden = cap.checked; pop.querySelector("#gRepCap").hidden = !cap.checked; });
};
moduliInvio.garaScore = async (f, d) => {
  const w = S.cache.gSc.workout;
  const dati = { ...d, cap: !!(f.elements.cap && f.elements.cap.checked) };
  if (w.stazioni && w.stazioni.length) dati.split = w.stazioni.map((_, i) => d[`split${i}`] || "");
  const a = S.cache.gSc.atleti.find((x) => x._id === f.dataset.i);
  const r = await api("garaScore", { id: S.cache.gId, workoutId: w.id, iscrittoId: f.dataset.i, dati, note: d.note });
  chiudiPopup();
  toast(`${a ? a.nome : "Score"}: ${r.testo}${r.tb ? ` · TB ${r.tb}` : ""}`);
  await caricaScorecard();
};
azioni.garaTogliScore = async (el) => {
  if (!(await conferma("Togliere lo score?", "Lo score di questo atleta per il workout viene cancellato.", "Togli", true))) return;
  await esegui(el, async () => { await api("garaTogliScore", { scoreId: el.dataset.s }); chiudiPopup(); toast("Score tolto"); await caricaScorecard(); });
};

// ── gestione (staff) ──
function htmlGestione(d) {
  const g = d.gara;
  const iscr = d.iscritti || [];
  const daPagare = iscr.filter((i) => i.stato === "ATTESA_PAGAMENTO").length;
  return `<div class="card"><div class="riga tra"><h3 style="margin:0">Stato</h3>${badgeStato(g.stato)}</div>
      <div class="seg" style="margin-top:10px;flex-wrap:wrap">${Object.keys(STATI).map((k) => `<button class="btn sm ${k === g.stato ? "pri" : ""}" data-act="garaStato" data-s="${k}" aria-pressed="${k === g.stato}">${STATI[k][0]}</button>`).join("")}</div>
      <p class="tiny muted" style="margin:8px 0 0">Bozza = visibile solo allo staff. Iscrizioni aperte = gli utenti si iscrivono (nel periodo di registrazione). In corso = i giudici inseriscono gli score.</p>
      <p class="small" style="margin:8px 0 0">📅 Periodo di registrazione: <b>${g.iscrizioniDal || g.iscrizioniFino ? h(periodo(g).replace(/^iscrizioni /, "")) : "senza limiti"}</b>${g.stato === "APERTA" ? ` · ${iscrAperte(g) ? '<span class="badge ok">aperte ora</span>' : prima(g) ? '<span class="badge warn">non ancora aperte</span>' : '<span class="badge warn">scadute</span>'}` : ""}</p>
      <button class="btn full" style="margin-top:10px" data-act="garaModifica">Modifica dati della gara</button>${iscrAperte(g) ? `<button class="btn full" style="margin-top:8px" data-act="garaCopia" data-l="https://www.grossbox.app/?gara=${h(g._id)}">Copia il link per chi viene da fuori</button><p class="tiny muted" style="margin:6px 0 0">Apre la scheda dell'evento, con categorie e iscrizione, anche a chi non ha l'app.</p>` : ""}</div>
    <div class="card"><div class="riga tra"><h3 style="margin:0">Categorie</h3><button class="btn sm" data-act="garaCategoria">+ Categoria</button></div>
      <div class="lista" style="margin-top:8px">${g.categorie.map((c) => `<button class="el" data-act="garaCategoria" data-c="${h(c.id)}"><div class="cosa"><b>${h(c.nome)}</b><span class="small muted">${c.squadra > 1 ? `Squadre da ${c.squadra}` : "Individuale"}${c.sesso ? ` · ${descrSessoCat(c)}` : ""} · ${d.conteggi[c.id] || 0} iscritti</span></div></button>`).join("") || '<p class="small muted" style="padding:10px">Nessuna categoria.</p>'}</div>
      ${g.categorie.length ? "" : '<button class="btn full" style="margin-top:8px" data-act="garaCatPreset">Crea RX / Scaled × Uomini / Donne</button>'}</div>
    <div class="card"><div class="riga tra"><h3 style="margin:0">Workout</h3><button class="btn sm" data-act="garaWorkout">+ Workout</button></div>
      <div class="lista" style="margin-top:8px">${g.workouts.map((w) => `<button class="el" data-act="garaWorkout" data-w="${h(w.id)}"><div class="cosa"><b>${h(w.nome)}</b><span class="small muted">${descMetodo(w)}</span></div>${w.pubblicato ? '<span class="badge ok">Pubblicato</span>' : '<span class="badge warn">Nascosto</span>'}</button>`).join("") || '<p class="small muted" style="padding:10px">Nessun workout.</p>'}</div></div>
    <div class="card"><div class="riga tra" style="gap:6px"><h3 style="margin:0;flex:1">Iscritti (${iscr.length})</h3>${g.categorie.some((c) => c.squadra > 1) ? '<button class="btn sm" data-act="garaAggiungiAtleta" data-sq="1">+ Squadra</button>' : ""}<button class="btn sm" data-act="garaAggiungiAtleta">+ Atleta</button></div>
      ${daPagare ? `<p class="small" style="margin:6px 0 0"><span class="badge warn">${daPagare} da pagare</span></p>` : ""}
      <div class="lista" style="margin-top:8px">${iscr.map((i) => `<button class="el" data-act="garaIscritto" data-i="${h(i._id)}">${i.membri.length > 1 || i.foto || ((g.categorie.find((c) => c.id === i.categoriaId) || {}).squadra > 1) ? avatarSq(i.foto, i.nome, 36) : ""}<div class="cosa"><b>${h(i.nome)}</b><span class="small muted">${h(nCat(g, i.categoriaId))}${i.membri.length > 1 ? ` · ${i.membri.map((n, k) => h(n) + htmlSesso((i.membriSessi || [])[k])).join(", ")}` : htmlSesso((i.membriSessi || [])[0])}${i.codice && i.membri.length > 1 ? ` · codice ${h(i.codice)}` : ""}</span></div>${i.stato === "CONFERMATA" ? `<span class="badge ok">${i.pagato && i.pagato.metodo !== "gratis" ? h(i.pagato.metodo) : "Confermata"}</span>` : `<span class="badge warn">Da pagare ${euro(i.importoCent)}</span>`}</button>`).join("") || '<p class="small muted" style="padding:10px">Ancora nessun iscritto.</p>'}</div></div>
    <div class="card"><div class="riga tra"><h3 style="margin:0">Giudici</h3><button class="btn sm" data-act="garaAggiungiGiudice">+ Giudice</button></div>
      <p class="tiny muted" style="margin:4px 0 0">I giudici trovano la gara in Altro → GrossCompetition e inseriscono gli score dalla scheda «Score».</p>
      <div class="lista" style="margin-top:8px">${d.judges.map((j) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(j.nome)}</b></div><button class="btn sm bad" data-act="garaTogliGiudice" data-id="${h(j._id)}">Togli</button></div>`).join("") || '<p class="small muted" style="padding:10px">Nessun giudice.</p>'}</div></div>
    ${htmlPromuovi(g)}
    <button class="btn bad full" data-act="garaElimina">Elimina competizione</button>`;
}
// salva la gara con le modifiche (i dati si mandano tutti insieme)
async function salvaGara(modifica) {
  const g = JSON.parse(JSON.stringify(S.cache.gD.gara));
  modifica(g);
  await api("garaSalva", { dati: g });
  await caricaGara();
  ridisegna();
}
azioni.garaStato = (el) => esegui(el, async () => { await salvaGara((g) => { g.stato = el.dataset.s; }); toast(`Stato: ${STATI[el.dataset.s][0]}`); });
const formGara = (g = {}) => `<form class="form" data-form="garaDati" data-id="${h(g._id || "")}">
  <label class="campo">Nome<input type="text" name="nome" maxlength="80" required value="${h(g.nome || "")}" placeholder="es. GrossCup Inverno"></label>
  <div id="gFotoEv">${copertina(g.foto, 300)}</div>
  <label class="campo">Foto dell'evento <small>(facoltativa: copertina della gara, della news e del popup)</small><input type="file" id="gFotoEvIn" accept="image/*"></label>
  ${g.foto ? '<label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span>Togli la foto</span><span class="interr"><input type="checkbox" name="togliFoto"></span></label>' : ""}
  <fieldset style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:6px"><b>Tipo di competizione</b></legend>${segRadio("tipo", Object.entries(TIPI), g.tipo || "WOD", "gTipo")}
    <p class="tiny muted" style="margin:6px 0 0">Hybrid: stile Hyrox / ATHX. ERG Marathon: gara sugli erg Concept2 con classifica in tempo reale.</p>
    <div id="gAttr" ${g.tipo === "ERG" ? "" : "hidden"} style="margin-top:10px">${segAttrezzo(g.attrezzo)}<p class="tiny muted" style="margin:6px 0 0">Durante le batterie la classifica (app e TV) si aggiorna da sola con i dati degli erg del Raspberry GrossErg; a fine batteria gli score si salvano da soli.</p></div></fieldset>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px"><label class="campo">Giorno<input type="date" name="data" value="${h(g.data || "")}"></label><label class="campo">Ora<input type="time" name="ora" value="${h(g.ora || "")}"></label></div>
  <label class="campo">Luogo <small>(facoltativo)</small><input type="text" name="luogo" maxlength="80" value="${h(g.luogo || "")}" placeholder="GrossBox"></label>
  <label class="campo">Descrizione<textarea name="descrizione" rows="4" maxlength="3000">${h(g.descrizione || "")}</textarea></label>
  <label class="campo">Quota di iscrizione in € <small>(0 = gratuita)</small><input type="text" name="prezzo" inputmode="decimal" value="${g.prezzoCent ? String(g.prezzoCent / 100).replace(".", ",") : "0"}"></label>
  <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Pagamento online</b><br><span class="small muted">Con carta (Nexi) dall'app</span></span><span class="interr"><input type="checkbox" name="pagaOnline" ${g.pagaOnline !== false ? "checked" : ""}></span></label>
  <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Pagamento al box</b><br><span class="small muted">Lo staff lo segna nella gara</span></span><span class="interr"><input type="checkbox" name="pagaCassa" ${g.pagaCassa !== false ? "checked" : ""}></span></label>
  <fieldset style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:6px"><b>Periodo di registrazione</b> <span class="muted">(entro quando devono arrivare le iscrizioni)</span></legend>
  <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px"><label class="campo">Dal<input type="date" name="iscrizioniDal" value="${h(g.iscrizioniDal || "")}"></label><label class="campo">Al<input type="date" name="iscrizioniFino" value="${h(g.iscrizioniFino || "")}"></label></div>
  <p class="small muted" style="margin:4px 0 0">Ci si iscrive quando la gara è su "Iscrizioni aperte" e oggi è dentro il periodo. Lascia vuoto per non avere limiti.</p></fieldset>
  <label class="campo">Max iscrizioni<input type="number" name="maxIscritti" min="0" value="${g.maxIscritti || ""}" placeholder="nessun limite"></label>
  <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Classifica visibile agli utenti</b><br><span class="small muted">Spenta: la vedono solo staff e giudici (e la TV)</span></span><span class="interr"><input type="checkbox" name="classificaVisibile" ${g.classificaVisibile !== false ? "checked" : ""}></span></label>
  <p class="errore" role="alert"></p><button class="btn pri full" type="submit">${g._id ? "Salva" : "Crea la competizione"}</button></form>`;
function collegaFotoEvento(pop) {
  S.cache.gFotoEv = null;
  const f = pop.querySelector("#gFotoEvIn");
  f.addEventListener("change", async () => {
    try {
      const u = await leggiFile(f.files[0], { maxLato: 1400, qualita: 0.8 });
      if (!/^data:image\//.test(u)) throw new Error("Scegli una foto.");
      S.cache.gFotoEv = u;
      pop.querySelector("#gFotoEv").innerHTML = `<img src="${imgSicura(u)}" alt="" style="width:100%;aspect-ratio:1.8;object-fit:cover;border-radius:12px;display:block">`;
    } catch (e) { S.cache.gFotoEv = null; toast(e.message, true); }
  });
}
const collegaTipoGara = (pop) => { pintaSeg(pop, "tipo", () => { const e = pop.querySelector('input[name="tipo"]:checked'); pop.querySelector("#gAttr").hidden = !e || e.value !== "ERG"; }); pintaSeg(pop, "attrezzo"); };
azioni.garaNuova = () => { const p = popup({ titolo: "Nuova competizione", corpo: formGara({ tipo: "WOD" }) }); collegaFotoEvento(p); collegaTipoGara(p); };
azioni.garaTipo = async (el) => {
  const t = el.dataset.t, g = S.cache.gD.gara;
  if (t === g.tipo) return;
  const iscr = Object.values(S.cache.gD.conteggi || {}).reduce((a, n) => a + n, 0);
  const nota = t === "ERG" ? "Gli score arriveranno dagli erg del Raspberry GrossErg durante le batterie." : g.tipo === "ERG" ? "Le batterie sugli erg non saranno più collegate a questa gara: gli score si inseriscono a mano." : "Categorie, workout, iscritti e score restano come sono.";
  if (!(await conferma(`Cambiare in ${TIPI[t]}?`, `${iscr ? `La gara ha già ${iscr} ${iscr === 1 ? "iscrizione" : "iscrizioni"}: restano valide. ` : ""}${nota}`, "Cambia tipo"))) return;
  await esegui(el, async () => {
    await salvaGara((x) => { x.tipo = t; x.attrezzo = t === "ERG" ? x.attrezzo || "ROW" : ""; });
    toast(`Tipo di competizione: ${TIPI[t]}`);
  });
};
azioni.garaAttrezzo = (el) => esegui(el, async () => {
  if (el.dataset.a === S.cache.gD.gara.attrezzo) return;
  await salvaGara((x) => { x.attrezzo = el.dataset.a; });
  toast(`Attrezzo: ${ATTREZZI[el.dataset.a][0]}`);
});
azioni.garaModifica = () => { const p = popup({ titolo: "Dati della gara", corpo: formGara(S.cache.gD.gara) }); collegaFotoEvento(p); collegaTipoGara(p); };
moduliInvio.garaDati = async (f, d) => {
  const prezzo = Number(String(d.prezzo || "0").replace(",", "."));
  if (!(prezzo >= 0)) throw new Error("Quota non valida.");
  const campi = { nome: d.nome, tipo: d.tipo, attrezzo: d.tipo === "ERG" ? d.attrezzo || "ROW" : "", data: d.data, ora: d.ora, luogo: d.luogo, descrizione: d.descrizione, prezzoCent: Math.round(prezzo * 100), pagaOnline: f.elements.pagaOnline.checked, pagaCassa: f.elements.pagaCassa.checked, iscrizioniDal: d.iscrizioniDal, iscrizioniFino: d.iscrizioniFino, maxIscritti: Number(d.maxIscritti) || 0, classificaVisibile: f.elements.classificaVisibile.checked };
  if (campi.prezzoCent && !campi.pagaOnline && !campi.pagaCassa) throw new Error("Scegli almeno un modo di pagamento.");
  if (campi.iscrizioniDal && campi.iscrizioniFino && campi.iscrizioniDal > campi.iscrizioniFino) throw new Error("Il periodo di registrazione finisce prima di iniziare: controlla le date.");
  if (S.cache.gFotoEv) campi.foto = S.cache.gFotoEv;
  else if (f.elements.togliFoto && f.elements.togliFoto.checked) campi.foto = "";
  S.cache.gFotoEv = null;
  if (f.dataset.id) {
    await salvaGara((g) => Object.assign(g, campi)); chiudiPopup(); toast("Gara salvata"); return;
  }
  const r = await api("garaSalva", { dati: { ...campi, stato: "BOZZA", categorie: [], workouts: [] } });
  chiudiPopup(); toast("Competizione creata in bozza: aggiungi categorie e workout");
  S.cache.gId = r.id; S.cache.gTab = "gestione"; vai("gara");
};
azioni.garaCategoria = (el) => {
  const c = (S.cache.gD.gara.categorie || []).find((x) => x.id === el.dataset.c) || { squadra: 1 };
  const pop = popup({ titolo: c.id ? "Categoria" : "Nuova categoria", corpo: `<form class="form" data-form="garaCategoria" data-c="${h(c.id || "")}">
    <label class="campo">Nome<input type="text" name="nome" maxlength="40" required value="${h(c.nome || "")}" placeholder="es. RX Uomini, Scaled Donne, Masters 40+, Team"></label>
    <label class="campo">Atleti per iscrizione<select name="squadra">${[1, 2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${n === c.squadra ? "selected" : ""}>${n === 1 ? "1 – individuale" : `${n} – squadra`}</option>`).join("")}</select></label>
    <label class="campo">Chi può iscriversi<select name="sesso"><option value="">Uomini e donne (aperta)</option><option value="M" ${c.sesso === "M" ? "selected" : ""}>Solo uomini</option><option value="F" ${c.sesso === "F" ? "selected" : ""}>Solo donne</option><option value="MISTO" ${c.sesso === "MISTO" ? "selected" : ""}>Squadra mista (uomini e donne)</option></select></label>
    <label class="campo" id="gCatMisto">Uomini in ogni squadra<select name="uomini"></select><small class="muted" id="gCatMistoN"></small></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
    ${c.id ? '<button class="btn bad full" type="button" data-act="garaTogliCategoria" data-c="' + h(c.id) + '">Togli la categoria</button>' : ""}</form>` });
  const fSq = pop.querySelector('[name="squadra"]'), fSx = pop.querySelector('[name="sesso"]'), fU = pop.querySelector('[name="uomini"]');
  const agg = () => {
    const n = Number(fSq.value), mis = fSx.value === "MISTO";
    fSx.querySelector('[value="MISTO"]').disabled = n < 2;
    if (n < 2 && mis) fSx.value = "";
    pop.querySelector("#gCatMisto").hidden = !(fSx.value === "MISTO");
    const vecchio = Number(fU.value) || c.uomini || Math.floor(n / 2);
    fU.innerHTML = Array.from({ length: Math.max(0, n - 1) }, (_, k) => k + 1).map((k) => `<option value="${k}" ${k === Math.min(vecchio, n - 1) ? "selected" : ""}>${k}</option>`).join("");
    pop.querySelector("#gCatMistoN").textContent = n > 1 ? `Donne in ogni squadra: ${n - Number(fU.value)}` : "";
  };
  [fSq, fSx, fU].forEach((x) => x.addEventListener("change", agg));
  agg();
};
moduliInvio.garaCategoria = async (f, d) => {
  const campi = { nome: d.nome, squadra: Number(d.squadra), sesso: d.sesso || "", uomini: d.sesso === "MISTO" ? Number(d.uomini) : undefined };
  await salvaGara((g) => { const c = g.categorie.find((x) => x.id === f.dataset.c); if (c) { Object.assign(c, campi); if (c.sesso !== "MISTO") { delete c.uomini; delete c.donne; } } else g.categorie.push(campi); });
  chiudiPopup(); toast("Categoria salvata");
};
azioni.garaTogliCategoria = (el) => esegui(el, async () => { await salvaGara((g) => { g.categorie = g.categorie.filter((c) => c.id !== el.dataset.c); }); chiudiPopup(); toast("Categoria tolta"); });
azioni.garaCatPreset = (el) => esegui(el, async () => { await salvaGara((g) => { g.categorie = ["RX Uomini", "RX Donne", "Scaled Uomini", "Scaled Donne"].map((nome) => ({ nome, squadra: 1, sesso: /Uomini/.test(nome) ? "M" : "F" })); }); toast("Categorie create"); });
azioni.garaWorkout = (el) => {
  const g = S.cache.gD.gara, metodi = S.cache.gD.metodi;
  const w = g.workouts.find((x) => x.id === el.dataset.w) || { metodo: "FORTIME", tiebreak: { tipo: "NESSUNO" }, stazioni: [], pubblicato: false };
  const pop = popup({ titolo: w.id ? "Workout" : "Nuovo workout", corpo: `<form class="form" data-form="garaWorkout" data-w="${h(w.id || "")}">
    <label class="campo">Nome<input type="text" name="nome" maxlength="60" required value="${h(w.nome || "")}" placeholder="es. WOD 1"></label>
    <label class="campo">Descrizione<textarea name="descrizione" rows="5" maxlength="2000" placeholder="Movimenti, ripetizioni, pesi RX / Scaled…">${h(w.descrizione || "")}</textarea></label>
    <label class="campo">Score<select name="metodo" id="gMet">${metodi.map((m) => `<option value="${m.k}" ${m.k === w.metodo ? "selected" : ""}>${h(m.nome)}</option>`).join("")}</select></label>
    <label class="campo" id="gCapC">Time cap in minuti <small>(0 = nessuno)</small><input name="capMin" type="number" min="0" max="180" value="${w.capMin || 0}"></label>
    <label class="campo" id="gRepR">Ripetizioni per round <small>(AMRAP, per confrontare round + rep)</small><input name="repsRound" type="number" min="0" value="${w.repsRound || ""}"></label>
    <label class="campo">Tiebreak<select name="tbTipo">${Object.entries(TB).map(([k, t]) => `<option value="${k}" ${k === (w.tiebreak || {}).tipo ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="campo">Nota tiebreak <small>(es. tempo alla fine del 2° round)</small><input type="text" name="tbNota" maxlength="80" value="${h((w.tiebreak || {}).nota || "")}"></label>
    <label class="campo">Stazioni <small>(una per riga, per gare Hybrid: i giudici possono segnare gli split)</small><textarea name="stazioni" rows="${g.tipo === "HYBRID" ? 6 : 2}" placeholder="1 km run&#10;1000 m SkiErg&#10;1 km run&#10;50 m Sled push">${h((w.stazioni || []).join("\n"))}</textarea></label>
    <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Pubblicato</b><br><span class="small muted">Visibile agli atleti</span></span><span class="interr"><input type="checkbox" name="pubblicato" ${w.pubblicato ? "checked" : ""}></span></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
    ${w.id ? `<button class="btn bad full" type="button" data-act="garaTogliWorkout" data-w="${h(w.id)}">Togli il workout</button>` : ""}</form>` });
  const met = pop.querySelector("#gMet");
  const agg = () => { pop.querySelector("#gCapC").hidden = !["FORTIME", "AMRAP"].includes(met.value); pop.querySelector("#gRepR").hidden = met.value !== "AMRAP"; };
  met.addEventListener("change", agg); agg();
};
moduliInvio.garaWorkout = async (f, d) => {
  const dati = { nome: d.nome, descrizione: d.descrizione, metodo: d.metodo, capMin: Number(d.capMin) || 0, repsRound: Number(d.repsRound) || 0, tiebreak: { tipo: d.tbTipo, nota: d.tbNota }, stazioni: String(d.stazioni || "").split("\n").map((s) => s.trim()).filter(Boolean), pubblicato: f.elements.pubblicato.checked };
  await salvaGara((g) => { const w = g.workouts.find((x) => x.id === f.dataset.w); if (w) Object.assign(w, dati); else g.workouts.push(dati); });
  S.cache.gSc = null; chiudiPopup(); toast("Workout salvato");
};
azioni.garaTogliWorkout = (el) => esegui(el, async () => { await salvaGara((g) => { g.workouts = g.workouts.filter((w) => w.id !== el.dataset.w); }); S.cache.gSc = null; chiudiPopup(); toast("Workout tolto"); });

// ricerca utenti (atleti e giudici)
function popupCercaUtente(titolo, scegli, extra = "") {
  const pop = popup({ titolo, corpo: `${extra}<label class="campo">Cerca per nome<input type="search" id="gCercaU" placeholder="Nome e cognome" autocomplete="off"></label><div class="lista" id="gRisU"></div>` });
  const inp = pop.querySelector("#gCercaU"), out = pop.querySelector("#gRisU");
  let t = null;
  inp.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const q = inp.value.trim();
      if (q.length < 2) { out.innerHTML = ""; return; }
      try {
        const r = await api("garaCercaUtenti", { q });
        out.innerHTML = r.utenti.map((u) => `<button class="el" data-act="garaScegliU" data-id="${h(u._id)}" data-n="${h(u.nome)}" data-s="${h(u.sesso || "")}"><div class="cosa"><b>${h(u.nome)}${htmlSesso(u.sesso)}</b></div></button>`).join("") || '<p class="small muted" style="padding:8px">Nessuno trovato.</p>';
      } catch (e) { out.innerHTML = `<p class="errore">${h(e.message)}</p>`; }
    }, 250);
  });
  const inCima = sopraTastiera(pop, inp);
  new MutationObserver(inCima).observe(out, { childList: true });
  inp.focus();
  S.cache.gScegli = scegli;
  return pop;
}
azioni.garaScegliU = (el) => { const f = S.cache.gScegli; if (f) f({ _id: el.dataset.id, nome: el.dataset.n, sesso: el.dataset.s || "" }, el); };
azioni.garaAggiungiGiudice = () => popupCercaUtente("Aggiungi giudice", async (u, el) => {
  await esegui(el, async () => { await api("garaGiudici", { id: S.cache.gId, judges: [...(S.cache.gD.gara.judges || []), u._id] }); chiudiPopup(); toast(`${u.nome} è giudice`); await caricaGara(); ridisegna(); });
});
azioni.garaTogliGiudice = (el) => esegui(el, async () => { await api("garaGiudici", { id: S.cache.gId, judges: (S.cache.gD.gara.judges || []).filter((x) => x !== el.dataset.id) }); toast("Giudice tolto"); await caricaGara(); ridisegna(); });
// staff: aggiunge un atleta o una squadra
azioni.garaAggiungiAtleta = (el) => {
  const g = S.cache.gD.gara;
  const sq = !!(el && el.dataset.sq);
  const cats = sq ? g.categorie.filter((c) => c.squadra > 1) : g.categorie;
  if (!cats.length) { toast(sq ? "Crea prima una categoria a squadre" : "Crea prima una categoria", true); return; }
  S.cache.gNuovo = { squadra: sq, categoriaId: cats[0].id, membri: [], nome: "", foto: null };
  disegnaNuovoAtleta();
};
function disegnaNuovoAtleta() {
  const g = S.cache.gD.gara, n = S.cache.gNuovo;
  const cats = n.squadra ? g.categorie.filter((c) => c.squadra > 1) : g.categorie;
  const cat = cats.find((c) => c.id === n.categoriaId) || cats[0];
  const sq = cat.squadra > 1;
  const pronto = sq ? !!n.nome.trim() : n.membri.length > 0;
  const pop = popupCercaUtente(sq ? "Nuova squadra" : "Aggiungi atleta", (u) => {
    if (n.membri.some((m) => m._id === u._id)) return;
    if (n.membri.length >= cat.squadra) n.membri = cat.squadra === 1 ? [] : n.membri;
    if (n.membri.length < cat.squadra) n.membri.push(u);
    disegnaNuovoAtleta();
  }, `<label class="campo">Categoria<select id="gNCat">${cats.map((c) => `<option value="${h(c.id)}" ${c.id === cat.id ? "selected" : ""}>${h(c.nome)}${c.squadra > 1 ? ` (squadra da ${c.squadra})` : ""}${c.sesso ? ` · ${h(descrSessoCat(c).toLowerCase())}` : ""}</option>`).join("")}</select></label>
    ${sq ? `<label class="campo">Nome squadra<input type="text" id="gNNome" maxlength="40" value="${h(n.nome)}" placeholder="es. Le Bestie"></label>
      <div class="riga" style="gap:12px;flex-wrap:nowrap;align-items:center"><span id="gNAv">${imgSicura(n.foto) ? `<img src="${imgSicura(n.foto)}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover">` : avatarSq("", n.nome || "?", 64)}</span><label class="campo" style="flex:1;margin:0">Foto della squadra <small>(facoltativa)</small><input type="file" id="gNFoto" accept="image/*"></label></div>
      <p class="small muted" style="margin:0">Gli atleti puoi aggiungerli ora, dopo dalla scheda della squadra, oppure entrano da soli con il codice squadra.</p>` : ""}
    <div class="card" style="margin:0 0 8px"><b>${cat.squadra > 1 ? `Atleti (${n.membri.length}/${cat.squadra})` : "Atleta"}</b>${cat.sesso ? `<div class="small muted">${h(descrSessoCat(cat))}${cat.sesso === "MISTO" ? ` · ora ${n.membri.filter((m) => m.sesso === "M").length} U + ${n.membri.filter((m) => m.sesso === "F").length} D` : ""}</div>` : ""}${n.membri.length ? `<div class="lista" style="margin-top:6px">${n.membri.map((m) => `<div class="el" style="cursor:default"><div class="cosa">${h(m.nome)}${htmlSesso(m.sesso)}</div><button class="btn sm ghost" data-act="garaNTogli" data-id="${h(m._id)}">×</button></div>`).join("")}</div>` : '<p class="small muted" style="margin:4px 0 0">Cerca e tocca un nome qui sotto.</p>'}</div>
    ${g.prezzoCent ? `<label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Gratuita per questa iscrizione</b><br><span class="small muted">Altrimenti resta da pagare ${euro(g.prezzoCent)}</span></span><span class="interr"><input type="checkbox" id="gNGratis" ${n.gratis ? "checked" : ""}></span></label>` : ""}
    <button class="btn pri full" id="gNSalva" data-act="garaNSalva" ${pronto ? "" : "disabled"}>${sq ? "Crea la squadra" : "Iscrivi"}</button><h4 style="margin:14px 0 4px">${sq ? "Aggiungi atleti (facoltativo)" : "Cerca"}</h4>`);
  pop.querySelector("#gNCat").addEventListener("change", (e) => { n.categoriaId = e.target.value; n.membri = []; disegnaNuovoAtleta(); });
  const nm = pop.querySelector("#gNNome"); if (nm) nm.addEventListener("input", () => { n.nome = nm.value; pop.querySelector("#gNSalva").disabled = !(n.nome.trim() || n.membri.length); });
  const nf = pop.querySelector("#gNFoto");
  if (nf) nf.addEventListener("change", async () => {
    try {
      const u = await leggiFile(nf.files[0], { maxLato: 800, qualita: 0.82 });
      if (!/^data:image\//.test(u)) throw new Error("Scegli una foto.");
      n.foto = u;
      pop.querySelector("#gNAv").innerHTML = `<img src="${imgSicura(u)}" alt="" style="width:64px;height:64px;border-radius:50%;object-fit:cover">`;
    } catch (e) { toast(e.message, true); }
  });
  const gr = pop.querySelector("#gNGratis"); if (gr) gr.addEventListener("change", () => { n.gratis = gr.checked; });
}
azioni.garaNTogli = (el) => { S.cache.gNuovo.membri = S.cache.gNuovo.membri.filter((m) => m._id !== el.dataset.id); disegnaNuovoAtleta(); };
azioni.garaNSalva = (el) => esegui(el, async () => {
  const n = S.cache.gNuovo;
  const cat = S.cache.gD.gara.categorie.find((c) => c.id === n.categoriaId) || {};
  if (cat.squadra > 1 && !n.nome.trim()) throw new Error("Dai un nome alla squadra.");
  const r = await api("garaIscrittoStaff", { id: S.cache.gId, categoriaId: n.categoriaId, membri: n.membri.map((m) => m._id), nome: n.nome, gratis: !!n.gratis });
  if (n.foto && r && r.id) await api("garaSquadra", { iscrizioneId: r.id, foto: n.foto }).catch((e) => toast(`Squadra creata, ma la foto non è stata salvata: ${e.message}`, true));
  chiudiPopup(); toast(cat.squadra > 1 ? `Squadra creata${r && r.codice && !n.membri.length ? ` · codice ${r.codice}` : ""}` : "Iscrizione aggiunta"); await caricaGara(); ridisegna();
});
azioni.garaIscritto = (el) => {
  const d = S.cache.gD, i = d.iscritti.find((x) => x._id === (el.dataset.i || S.cache.gIscrAperto)), g = d.gara;
  if (!i) return;
  S.cache.gIscrAperto = i._id;
  const catI = g.categorie.find((c) => c.id === i.categoriaId) || { squadra: 1 };
  const squadra = catI.squadra > 1;
  const pop = popup({ titolo: i.nome, corpo: `${squadra ? `<div class="riga" style="gap:12px;flex-wrap:nowrap;align-items:center"><span id="gIAv">${avatarSq(i.foto, i.nome, 72)}</span><div style="flex:1;min-width:0"><label class="campo" style="margin:0">Foto della squadra<input type="file" id="gIFoto" accept="image/*"></label>${i.foto ? '<button class="btn sm ghost" style="margin-top:6px" data-act="garaITogliFoto">Togli la foto</button>' : ""}</div></div>
    <p class="small" style="margin:0">Atleti ${i.membri.length}/${catI.squadra}${i.codice ? ` · codice squadra <b style="letter-spacing:1px">${h(i.codice)}</b>` : ""}</p>
    ${i.membri.length < catI.squadra ? '<button class="btn full" data-act="garaIAggiungi">+ Aggiungi un atleta alla squadra</button>' : ""}` : ""}<p class="small muted" style="margin-top:0">${h(nCat(g, i.categoriaId))}${i.membri.length > 1 ? ` · ${i.membri.map((n, k) => h(n) + htmlSesso((i.membriSessi || [])[k])).join(", ")}` : htmlSesso((i.membriSessi || [])[0])}${i.codice && i.membri.length > 1 ? ` · codice squadra ${h(i.codice)}` : ""}</p>
    ${i.stato === "ATTESA_PAGAMENTO" ? `<div class="card"><b>Da pagare: ${euro(i.importoCent)}</b><form class="form" data-form="garaPagato" data-i="${h(i._id)}" style="margin-top:8px"><label class="campo">Metodo<select name="metodo">${["Contanti", "POS", "Bonifico", "PayPal", "Stripe"].map((m) => `<option>${m}</option>`).join("")}</select></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Segna pagato (crea la ricevuta)</button><button class="btn ghost full" type="button" data-act="garaGratis" data-i="${h(i._id)}">Conferma gratis</button></form></div>` : `<p><span class="badge ok">Confermata${i.pagato && i.pagato.metodo ? ` · ${h(i.pagato.metodo)}` : ""}</span></p>`}
    <form class="form" data-form="garaSpostaCat" data-i="${h(i._id)}"><label class="campo">Categoria<select name="categoriaId">${g.categorie.map((c) => `<option value="${h(c.id)}" ${c.id === i.categoriaId ? "selected" : ""}>${h(c.nome)}</option>`).join("")}</select></label>
    ${i.membri.length > 1 || (g.categorie.find((c) => c.id === i.categoriaId) || {}).squadra > 1 ? `<label class="campo">Nome squadra<input type="text" name="nome" maxlength="40" value="${h(i.nome)}"></label>` : ""}
    <p class="errore" role="alert"></p><button class="btn full" type="submit">Salva</button></form>
    <button class="btn bad full" data-act="garaAnnullaIscritto" data-i="${h(i._id)}">Annulla iscrizione</button>` });
  const fi = pop.querySelector("#gIFoto");
  if (fi) fi.addEventListener("change", async () => {
    try {
      const u = await leggiFile(fi.files[0], { maxLato: 800, qualita: 0.82 });
      if (!/^data:image\//.test(u)) throw new Error("Scegli una foto.");
      pop.querySelector("#gIAv").innerHTML = `<img src="${imgSicura(u)}" alt="" style="width:72px;height:72px;border-radius:50%;object-fit:cover">`;
      await api("garaSquadra", { iscrizioneId: i._id, foto: u });
      toast("Foto della squadra salvata"); await caricaGara(); ridisegna(); azioni.garaIscritto({ dataset: { i: i._id } });
    } catch (e) { toast(e.message, true); }
  });
};
azioni.garaITogliFoto = (el) => esegui(el, async () => {
  await api("garaSquadra", { iscrizioneId: S.cache.gIscrAperto, foto: "" });
  toast("Foto tolta"); await caricaGara(); ridisegna(); azioni.garaIscritto({ dataset: { i: S.cache.gIscrAperto } });
});
azioni.garaIAggiungi = () => {
  const d = S.cache.gD, i = d.iscritti.find((x) => x._id === S.cache.gIscrAperto);
  if (!i) return;
  popupCercaUtente(`Aggiungi a ${i.nome}`, async (u, el) => {
    if (i.membriIds.includes(u._id)) return;
    await esegui(el, async () => {
      await api("garaIscrittoStaff", { id: S.cache.gId, iscrizioneId: i._id, categoriaId: i.categoriaId, membri: [...i.membriIds, u._id], nome: i.nome });
      toast(`${u.nome} è nella squadra`); await caricaGara(); ridisegna(); azioni.garaIscritto({ dataset: { i: i._id } });
    });
  });
};
moduliInvio.garaPagato = async (f, d) => { await api("garaSegnaPagato", { iscrizioneId: f.dataset.i, metodo: d.metodo }); chiudiPopup(); toast("Pagamento registrato, ricevuta creata"); await caricaGara(); ridisegna(); };
azioni.garaGratis = (el) => esegui(el, async () => { await api("garaSegnaPagato", { iscrizioneId: el.dataset.i, gratis: true }); chiudiPopup(); toast("Iscrizione confermata"); await caricaGara(); ridisegna(); });
moduliInvio.garaSpostaCat = async (f, d) => {
  const i = S.cache.gD.iscritti.find((x) => x._id === f.dataset.i);
  await api("garaIscrittoStaff", { id: S.cache.gId, iscrizioneId: i._id, categoriaId: d.categoriaId, membri: i.membriIds, nome: d.nome || i.nome });
  chiudiPopup(); toast("Iscrizione aggiornata"); await caricaGara(); ridisegna();
};
azioni.garaAnnullaIscritto = async (el) => {
  if (!(await conferma("Annullare l'iscrizione?", "Se era già pagata, il rimborso si gestisce a parte (Cassa → ricevute).", "Annulla iscrizione", true))) return;
  await esegui(el, async () => { await api("garaAnnullaIscrizione", { iscrizioneId: el.dataset.i }); chiudiPopup(); toast("Iscrizione annullata"); await caricaGara(); ridisegna(); });
};
azioni.garaCopia = async (el) => {
  try { await navigator.clipboard.writeText(el.dataset.l); toast("Link copiato"); } catch (e) { popup({ titolo: "Link", corpo: `<p style="word-break:break-all;user-select:all">${h(el.dataset.l)}</p>` }); }
};
azioni.garaElimina = async (el) => {
  if (!(await conferma("Eliminare la competizione?", "Si cancellano iscrizioni, score e classifica. Non si può annullare.", "Elimina", true))) return;
  await esegui(el, async () => { await api("garaElimina", { id: S.cache.gId }); toast("Competizione eliminata"); vai("gare"); });
};

// ── squadra: inviti, compagni, nome e foto ──
azioni.garaInvito = (el) => esegui(el, async () => {
  const r = await api("garaRispondiInvito", { iscrizioneId: el.dataset.i, accetta: !!el.dataset.a });
  toast(r.accettato ? `Sei nella squadra ${r.squadra}!` : "Invito rifiutato");
  await caricaGara(); ridisegna();
});
azioni.garaTogliMembro = async (el) => {
  if (!(await conferma(`Togliere ${el.dataset.n} dalla squadra?`, "Potrai invitare un altro compagno.", "Togli", true))) return;
  await esegui(el, async () => { await api("garaTogliMembro", { iscrizioneId: S.cache.gD.mia._id, utenteId: el.dataset.u }); toast("Compagno tolto"); await caricaGara(); ridisegna(); });
};
azioni.garaTogliInvito = (el) => esegui(el, async () => { await api("garaTogliInvito", { iscrizioneId: S.cache.gD.mia._id, utenteId: el.dataset.u }); toast("Invito annullato"); await caricaGara(); ridisegna(); });
azioni.garaInvitaCompagno = () => {
  const pop = popup({ titolo: "Invita un compagno", corpo: `<p class="small muted" style="margin-top:0">Cerca tra gli utenti dell'app: riceverà una notifica e dovrà accettare l'invito.</p><label class="campo">Nome e cognome<input type="search" id="gCercaA" autocomplete="off" placeholder="Cerca…"></label><div class="lista" id="gRisA"></div>` });
  const inp = pop.querySelector("#gCercaA"), out = pop.querySelector("#gRisA");
  let t = null;
  inp.addEventListener("input", () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const q = inp.value.trim();
      if (q.length < 2) { out.innerHTML = ""; return; }
      try {
        const r = await api("garaCercaAtleti", { iscrizioneId: S.cache.gD.mia._id, q });
        out.innerHTML = r.utenti.map((u) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(u.nome)}${htmlSesso(u.sesso)}</b></div><button class="btn sm pri" data-act="garaInvitaU" data-id="${h(u._id)}">Invita</button></div>`).join("") || '<p class="small muted" style="padding:8px">Nessuno trovato (chi è già iscritto alla gara non compare).</p>';
      } catch (e) { out.innerHTML = `<p class="errore">${h(e.message)}</p>`; }
    }, 250);
  });
  const inCima = sopraTastiera(pop, inp);
  new MutationObserver(inCima).observe(out, { childList: true });
  inp.focus();
};
azioni.garaInvitaU = (el) => esegui(el, async () => {
  const r = await api("garaInvita", { iscrizioneId: S.cache.gD.mia._id, utenteId: el.dataset.id });
  chiudiPopup(); toast(`Invito mandato a ${r.nome}`); await caricaGara(); ridisegna();
});
azioni.garaModSquadra = () => {
  const m = S.cache.gD.mia;
  const pop = popup({ titolo: "La tua squadra", corpo: `<div style="text-align:center;margin-bottom:10px" id="gSqAv">${avatarSq(m.foto, m.nome, 96)}</div>
    <form class="form" data-form="garaModSquadra">
      <label class="campo">Nome della squadra<input type="text" name="nome" maxlength="40" required value="${h(m.nome)}"></label>
      <label class="campo">Foto della squadra <small>(facoltativa)</small><input type="file" id="gSqFoto" accept="image/*"></label>
      ${m.foto ? '<label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span>Togli la foto</span><span class="interr"><input type="checkbox" name="togliFoto"></span></label>' : ""}
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
  const f = pop.querySelector("#gSqFoto");
  f.addEventListener("change", async () => {
    try {
      S.cache.gSqFoto = await leggiFile(f.files[0], { maxLato: 800, qualita: 0.82 });
      if (!/^data:image\//.test(S.cache.gSqFoto)) { S.cache.gSqFoto = null; throw new Error("Scegli una foto."); }
      pop.querySelector("#gSqAv").innerHTML = `<img src="${imgSicura(S.cache.gSqFoto)}" alt="" style="width:96px;height:96px;border-radius:50%;object-fit:cover">`;
    } catch (e) { toast(e.message, true); }
  });
  S.cache.gSqFoto = null;
};
moduliInvio.garaModSquadra = async (f, d) => {
  const m = S.cache.gD.mia;
  const dati = { iscrizioneId: m._id };
  if (d.nome !== m.nome) dati.nome = d.nome;
  if (S.cache.gSqFoto) dati.foto = S.cache.gSqFoto;
  else if (f.elements.togliFoto && f.elements.togliFoto.checked) dati.foto = "";
  if (Object.keys(dati).length > 1) await api("garaSquadra", dati);
  S.cache.gSqFoto = null;
  chiudiPopup(); toast("Squadra aggiornata"); await caricaGara(); ridisegna();
};

// ── promozione della gara: news, notifica a tutti, popup all'apertura dell'app ──
function htmlPromuovi(g) {
  const p = g.promo || {};
  const bozza = g.stato === "BOZZA", finita = g.stato === "CONCLUSA";
  const popAttivo = p.popupFino && p.popupFino >= oggi();
  const quando = (iso) => (iso ? new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) + " " + new Date(iso).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : "");
  return `<div class="card"><h3>Fai sapere della gara</h3>
    ${bozza || finita ? `<p class="small muted" style="margin:0">${bozza ? "Pubblica prima la gara (Iscrizioni aperte): in bozza la vede solo lo staff." : "La gara è conclusa."}</p>` : `<form class="form" data-form="garaPromuovi">
      <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Pubblica nelle News</b><br><span class="small muted">${p.newsId ? `Già pubblicata (${h(quando(p.newsIl))}): si aggiorna con i dati di adesso` : "Con foto, data, quota e come iscriversi; resta in homepage fino alla chiusura iscrizioni"}</span></span><span class="interr"><input type="checkbox" name="news" ${p.newsId ? "" : "checked"}></span></label>
      <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Notifica a tutti gli utenti</b><br><span class="small muted">${p.notificaIl ? `Ultima inviata: ${h(quando(p.notificaIl))}` : "Push sul telefono di chi ha l'app"}</span></span><span class="interr"><input type="checkbox" name="notifica" ${p.notificaIl ? "" : "checked"}></span></label>
      <label class="riga tra" style="flex-wrap:nowrap;gap:10px;cursor:pointer"><span><b>Popup all'apertura dell'app</b><br><span class="small muted">${popAttivo ? `Attivo fino al ${h(dataIt(p.popupFino))}` : "Ogni utente lo vede una volta; non compare a chi è già iscritto"}</span></span><span class="interr"><input type="checkbox" name="popup" ${popAttivo || !p.popupFino ? "checked" : ""}></span></label>
      <label class="campo">Popup visibile fino al<input type="date" name="popupFino" value="${h(p.popupFino || g.iscrizioniFino || g.data || "")}"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Pubblica</button></form>`}</div>`;
}
moduliInvio.garaPromuovi = async (f, d) => {
  const news = f.elements.news.checked, notifica = f.elements.notifica.checked, pop = f.elements.popup.checked;
  const p = S.cache.gD.gara.promo || {};
  const cambiaPopup = pop || (p.popupFino && p.popupFino >= oggi());
  if (!news && !notifica && !cambiaPopup) throw new Error("Scegli almeno una cosa da fare.");
  if (notifica && !(await conferma("Mandare la notifica a tutti?", "Arriva sul telefono di tutti gli utenti con l'app.", "Manda"))) return;
  const r = await api("garaPromuovi", { id: S.cache.gId, news, notifica, ...(cambiaPopup ? { popup: pop, popupFino: d.popupFino } : {}) });
  const e = r.esito || {};
  const parti = [e.news ? `news ${e.news}` : "", e.notifica ? `notifica ${e.notifica}` : "", e.popup ? (e.popup === "tolto" ? "popup tolto" : `popup fino al ${dataIt(e.popup)}`) : ""].filter(Boolean);
  toast(parti.length ? parti.join(" · ") : "Fatto");
  await caricaGara(); ridisegna();
};
// popup per gli utenti (dal server, con la risposta "me"): una volta sola per ogni pubblicazione
export function mostraPopupGara(p, tentativo = 0) {
  if (!p || !p.id || !p.garaId) return;
  let visti = [];
  try { visti = JSON.parse(localStorage.getItem("gb-popup-gare") || "[]"); } catch (e) { /* senza memoria si mostra */ }
  if (visti.includes(p.id)) return;
  // un altro popup aperto (scadenza, firma…): si riprova poco dopo
  if (document.getElementById("velo") || S.schermo === "carica") { if (tentativo < 20) setTimeout(() => mostraPopupGara(p, tentativo + 1), 3000); return; }
  try { localStorage.setItem("gb-popup-gare", JSON.stringify([...visti, p.id].slice(-30))); } catch (e) { /* niente */ }
  popup({
    titolo: "🏆 GrossCompetition",
    corpo: `${copertina(p.foto, 300)}<h2 style="margin:0">${h(p.nome)}</h2>
      ${p.data ? `<p style="margin:0"><b>${h(giornoLungo(p.data))}</b>${p.ora ? ` alle ${h(p.ora)}` : ""}${p.luogo ? ` · ${h(p.luogo)}` : ""}</p>` : ""}
      ${p.testo ? `<p class="small" style="white-space:pre-line;margin:0">${h(p.testo)}${p.testo.length >= 280 ? "…" : ""}</p>` : ""}
      <p class="small muted" style="margin:0">${p.prezzoCent ? `Iscrizione ${euro(p.prezzoCent)}` : "Iscrizione gratuita"}${p.aperte && p.iscrizioniFino ? ` · iscrizioni entro il ${dataIt(p.iscrizioniFino)}` : ""}</p>`,
    piede: `<button class="btn pri full" data-act="garaApri" data-id="${h(p.garaId)}">${p.aperte ? "Scopri e iscriviti" : "Vedi la gara"}</button><button class="btn ghost full" data-act="chiudiPopup">Più tardi</button>`,
  });
}

// inviti in squadra: popup all'apertura dell'app finché l'invito è aperto e l'utente non lo chiude con la X
const invitiChiusiOra = new Set();
export function mostraPopupInviti(lista, tentativo = 0) {
  const x = (lista || []).find((i) => !invitiChiusiOra.has(i.iscrizioneId));
  if (!x) return;
  if (document.getElementById("velo") || S.schermo === "carica") { if (tentativo < 20) setTimeout(() => mostraPopupInviti(lista, tentativo + 1), 2500); return; }
  S.cache.gInvPop = { x, lista };
  const pop = popup({
    titolo: "Invito in squadra", chiudibile: false,
    corpo: `<div class="riga" style="gap:14px;flex-wrap:nowrap;align-items:center">${avatarSq(x.foto, x.squadra, 64)}<div style="min-width:0"><b>${h(x.capitano)}</b> ti invita nella squadra <b>${h(x.squadra)}</b></div></div>
      <p style="margin:0"><b>${h(x.gara)}</b>${x.data ? ` · ${h(giornoLungo(x.data))}` : ""}${x.categoria ? `<br><span class="small muted">${h(x.categoria)}</span>` : ""}</p>`,
    piede: `<button class="btn pri full" data-act="garaInvPop" data-a="1">Accetta</button><button class="btn full" data-act="garaInvPop" data-a="">Rifiuta</button><button class="btn ghost full" data-act="garaInvVedi">Vedi la gara</button>`,
  });
  pop.querySelector(".testa").insertAdjacentHTML("beforeend", '<button class="chiudi" data-act="garaInvX" aria-label="Chiudi e non mostrare più">×</button>');
}
const prossimoInvito = () => { const s = S.cache.gInvPop; if (s) setTimeout(() => mostraPopupInviti(s.lista), 400); };
azioni.garaInvX = () => {
  const s = S.cache.gInvPop; if (!s) return chiudiPopup();
  invitiChiusiOra.add(s.x.iscrizioneId);
  api("garaChiudiInvitoPopup", { iscrizioneId: s.x.iscrizioneId }).catch(() => {});
  chiudiPopup(); toast("Puoi rispondere quando vuoi da Altro → GrossCompetition"); prossimoInvito();
};
azioni.garaInvPop = (el) => esegui(el, async () => {
  const s = S.cache.gInvPop;
  const r = await api("garaRispondiInvito", { iscrizioneId: s.x.iscrizioneId, accetta: !!el.dataset.a });
  invitiChiusiOra.add(s.x.iscrizioneId);
  chiudiPopup(); toast(r.accettato ? `Sei nella squadra ${r.squadra}!` : "Invito rifiutato");
  if (S.schermo === "gara" && S.cache.gId === s.x.garaId) { await caricaGara(); ridisegna(); }
  prossimoInvito();
});
azioni.garaInvVedi = () => { const s = S.cache.gInvPop; if (s) { invitiChiusiOra.add(s.x.iscrizioneId); azioni.garaApri({ dataset: { id: s.x.garaId } }); } };

// scheda Info nell'area staff: chi è iscritto, raggruppato per categoria (tocca per gestire)
function htmlIscrittiStaffInfo(d) {
  const g = d.gara, iscr = d.iscritti || [];
  const aSquadre = g.categorie.some((c) => c.squadra > 1);
  const titolo = aSquadre ? (g.categorie.every((c) => c.squadra > 1) ? "Squadre iscritte" : "Squadre e atleti iscritti") : "Atleti iscritti";
  const gruppi = g.categorie.map((c) => ({ c, l: iscr.filter((i) => i.categoriaId === c.id) })).filter((x) => x.l.length);
  return `<div class="card"><div class="riga tra"><h3 style="margin:0">${titolo} (${iscr.length})</h3>${aSquadre ? '<button class="btn sm" data-act="garaAggiungiAtleta" data-sq="1">+ Squadra</button>' : '<button class="btn sm" data-act="garaAggiungiAtleta">+ Atleta</button>'}</div>
    ${gruppi.length ? gruppi.map(({ c, l }) => `<h4 style="margin:12px 0 4px">${h(c.nome)}${c.squadra > 1 ? ` <span class="small muted">· squadre da ${c.squadra}</span>` : ""} <span class="small muted">(${l.length})</span></h4>
      <div class="lista">${l.map((i) => `<button class="el" data-act="garaIscritto" data-i="${h(i._id)}">${c.squadra > 1 || i.foto ? avatarSq(i.foto, i.nome, 40) : ""}<div class="cosa"><b>${h(i.nome)}</b><span class="small muted">${c.squadra > 1 ? `${i.membri.length}/${c.squadra} · ${i.membri.length ? i.membri.map((n, k) => h(n) + htmlSesso((i.membriSessi || [])[k])).join(", ") : "nessun atleta ancora"}` : htmlSesso((i.membriSessi || [])[0])}</span></div>${i.stato === "CONFERMATA" ? '<span class="badge ok">Confermata</span>' : `<span class="badge warn">Da pagare</span>`}</button>`).join("")}</div>`).join("") : '<p class="small muted" style="margin:8px 0 0">Ancora nessun iscritto.</p>'}
    <p class="tiny muted" style="margin:10px 0 0">La tua iscrizione personale la vedi nell'area utente.</p></div>`;
}

// ── Rower: GrossErg, il Raspberry degli erg Concept2 (batterie, dati live, score, WOD TV) ──
const ERG_TV_CLOUD = "https://www.grossbox.app/erg/grosserg.html";
const ERG_TT = { meters: ["Metri", "m", "es. 500"], calories: ["Calorie", "cal", "es. 30"], time: ["Tempo", "", "mm:ss, es. 4:00"] };
const mmss = (x) => { const s = Math.round(Number(x) * 10) / 10, m = Math.floor(s / 60), r = Math.round((s - m * 60) * 10) / 10; return `${m}:${r < 10 ? "0" : ""}${r % 1 ? r.toFixed(1) : r}`; };
const descTarget = (t) => (!t ? "" : t.tipo === "time" ? `${mmss(t.valore)} di lavoro` : `${t.valore} ${ERG_TT[t.tipo][1]}`);
const ERG_VISTE = [["auto", "Automatica"], ["classifica", "Live"], ["barche", "Erg"], ["gara", "Classifica gara"]];
let ergTimer = null;
function htmlErg() {
  return `<div id="gErg" style="display:flex;flex-direction:column;gap:16px">${S.cache.gErg ? htmlErgCorpo(S.cache.gD, S.cache.gErg) : '<div class="carica"><div class="spinner"></div></div>'}</div>`;
}
// testo del risultato come andrà negli score (anteprima: il calcolo vero lo fa il server)
function testoRisErg(b, r) {
  if (!r || !(r.m > 0 || r.cal > 0)) return "";
  if (!b.garaId) return b.target.tipo === "time" ? `${Math.round(r.m)} m` : r.fin ? mmss(r.t) : b.target.tipo === "calories" ? `${r.cal} cal` : `${Math.round(r.m)} m`;
  const un = b.target.tipo === "calories" ? "cal" : "m";
  const fatto = Math.round(b.target.tipo === "calories" ? r.cal : r.m);
  if (b.metodo === "DISTANZA") return `${Math.round(r.m)} m`;
  if (b.metodo === "REPS") return `${b.target.tipo === "meters" ? Math.round(r.m) : Math.round(r.cal)} ${un}`;
  if (b.metodo === "FORTIME") return r.fin && b.target.tipo !== "time" ? mmss(r.t) : `CAP · ${fatto} ${un}`;
  return `${Math.round(r.m)} m · ${mmss(r.t)}`;
}
function htmlErgCorpo(d, e) {
  const g = d ? d.gara : null;   // null = sezione Rower (Altro), fuori da una gara
  const cardSq = g ? htmlErgSquadre(d, e) : "";
  if (!e.collegato) return cardSq + `<div class="card"><h3 style="margin:0 0 6px">🚣 GrossErg</h3>
      <p class="small muted" style="margin:0 0 10px">Il Raspberry degli erg Concept2: legge i PM5 via Bluetooth, fa la WOD TV con i nomi degli atleti e manda i risultati negli score della gara.</p>
      <p class="small" style="margin:0 0 8px">${e.inAttesa ? `Raspberry <b>${h(e.inAttesa.nome || "GrossErg")}</b> in attesa: scrivi il codice che vedi sulla sua TV.` : "Accendi il Raspberry GrossErg: sulla TV (e nella pagina impostazioni) compare un codice di 6 caratteri."}</p>
      <form class="form" data-form="ergAbbina"><label class="campo">Codice<input type="text" name="codice" maxlength="7" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC 123" style="text-transform:uppercase;letter-spacing:.15em"></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Abbina il Raspberry</button></form></div>`;
  const L = e.live || {}, b = e.batteria;
  // il numero di ogni erg è quello salvato nell'app (legato al numero di serie): il Raspberry lo riceve a ogni sync
  const cors = e.corsie || {};
  const ergs = (L.ergs || []).map((x) => ({ ...x, lane: cors[x.id] || x.lane })).sort((x, y) => x.lane - y.lane);
  const ultimo = L.il ? new Date(L.il) : null;
  const card1 = `<div class="card"><div class="riga tra"><h3 style="margin:0">🚣 GrossErg</h3>${e.online ? '<span class="badge ok">Online</span>' : '<span class="badge bad">Offline</span>'}</div>
      <p class="small muted" style="margin:6px 0 0">${e.online ? `Erg: ${ergs.length ? ergs.map((x) => `<b style="color:${x.connesso ? "var(--ok)" : "var(--muted)"}">${x.lane}${x.connesso ? "●" : "○"}</b>`).join(" ") : "nessun PM5 ancora visto"}` : `Il Raspberry non risponde${ultimo ? ` dalle ${ultimo.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}${ultimo.toDateString() !== new Date().toDateString() ? ` del ${ultimo.toLocaleDateString("it-IT")}` : ""}` : ""}: controlla che sia acceso e in rete.`}</p>
      ${e.online && L.versione && L.versione < e.versioneServer ? '<p class="tiny muted" style="margin:4px 0 0">Aggiornamento del Raspberry in corso (si fa da solo).</p>' : ""}
      ${e.online ? '<button class="btn sm full" style="margin-top:8px" data-act="ergPulisciVista">🧹 Pulisci la vista (togli gli erg spenti)</button>' : ""}
      ${ergs.length ? `<div style="margin-top:10px"><div class="riga tra"><div class="small" style="font-weight:700">Erg disponibili (${ergs.length})</div><button class="btn sm" data-act="ergNumeri">Cambia i numeri</button></div>
        <div class="lista" style="margin-top:6px">${ergs.map((x) => { const nomeT = NOMI_TIPO_ERG[tipoErgDi(x)] || "Erg"; return `<div class="el" style="cursor:default"><span class="badge" style="min-width:34px;text-align:center">${x.lane}</span><div class="cosa"><b>${nomeT} ${x.lane}</b><span class="small muted">${h(String(x.id || "").replace(/^PM5\s*/, "PM5 "))}</span></div><span class="badge ${x.connesso ? "ok" : ""}">${x.connesso ? "Collegato" : "Spento"}</span></div>`; }).join("")}</div>
        <p class="tiny muted" style="margin:6px 0 0">Il numero di serie è sull'etichetta dietro al monitor PM5 e nel menu del PM5 (More Options → Utilities → Product ID). Un erg appena acceso diventa «Collegato» qui in pochi secondi. Il numero resta legato al monitor (numero di serie): non cambia se lo spegni, lo sposti o se il Raspberry viene reinstallato.</p></div>` : ""}</div>`;
  let card2;
  const nuova = g ? "ergNuova" : "ergNuovaScelta";
  if (!b) card2 = `<div class="card"><h3 style="margin:0 0 6px">Batteria</h3><p class="small muted" style="margin:0 0 10px">${g ? "Scegli il workout, il traguardo e chi va su quale erg" : "Batteria di una gara (con gli score) o libera (allenamento, sfida in classe): scegli il traguardo e chi va su quale erg"}: sulla TV compaiono i nomi e il Raspberry chiude i risultati da solo.</p><button class="btn pri full" data-act="${nuova}">Prepara la batteria</button></div>`;
  else {
    const libera = !b.garaId;
    const altra = !!(g && b.garaId !== g._id);
    const mia = L.batteriaId === b.id && e.online;
    const fase = mia ? ({ idle: ['<span class="badge">Pronti</span>'], running: ['<span class="badge acc">In corso</span>'], done: ['<span class="badge ok">Finita</span>'] }[L.fase] || [""])[0] : '<span class="badge warn">Non ancora sul Raspberry</span>';
    const riga = (lane) => (L.righe || []).find((r) => r.lane === lane);
    const escl = S.cache.gErgEscl || (S.cache.gErgEscl = new Set());
    const ris = b.risultati || null;
    const corsie = b.corsie.map((c) => {
      const r = ris && ris.find((x) => x.lane === c.lane), lv = riga(c.lane);
      let dx = "";
      if (ris && libera) {
        const t = testoRisErg(b, r);
        dx = t ? `<b>${h(t)}</b>` : '<span class="badge warn">Nessun dato</span>';
      } else if (ris) {
        const t = testoRisErg(b, r);
        dx = t ? `<label class="riga" style="gap:6px;flex-wrap:nowrap;cursor:pointer"><b>${h(t)}</b><input type="checkbox" data-erg-escl="${c.lane}" ${escl.has(c.lane) ? "" : "checked"} aria-label="Salva lo score di ${h(c.nome)}"></label>` : '<span class="badge warn">Nessun dato</span>';
      } else if (mia && lv && (lv.meters > 0 || lv.calories > 0)) dx = `<span class="small"><b>${b.target.tipo === "calories" ? `${lv.calories} cal` : `${Math.round(lv.meters)} m`}</b> · ${mmss(lv.time)}${lv.finished ? " 🏁" : ""}</span>`;
      else if (mia && lv && lv.connected === false) dx = '<span class="badge warn">Erg spento</span>';
      return `<div class="el" style="cursor:default"><span class="badge" style="min-width:34px;text-align:center">${c.lane}</span><div class="cosa"><b>${h(c.nome)}</b>${c.categoria ? `<span class="small muted">${h(c.categoria)}</span>` : ""}</div>${dx}</div>`;
    }).join("");
    const nSalva = ris ? b.corsie.filter((c) => !escl.has(c.lane) && testoRisErg(b, ris.find((x) => x.lane === c.lane))).length : 0;
    card2 = `<div class="card"><div class="riga tra" style="gap:6px"><h3 style="margin:0;flex:1">${h(b.titolo)}</h3>${fase}</div>
      <p class="small muted" style="margin:4px 0 8px">${libera ? "Batteria libera · " : altra ? `⚠️ Batteria di un'altra gara: <b>${h(b.gara)}</b> · ` : !g ? `Gara: <b>${h(b.gara)}</b> · ` : ""}Traguardo: ${h(descTarget(b.target))}</p>
      ${!g && !libera ? `<div class="riga" style="gap:6px;margin-bottom:8px;flex-wrap:wrap"><button class="btn sm" data-act="garaApri" data-id="${h(b.garaId)}">Apri la gara</button><button class="btn sm" data-act="ergAssegnaApri" data-g="${h(b.garaId)}">Erg delle squadre</button></div>` : ""}
      <div class="lista">${corsie}</div>
      ${ris && libera ? `<button class="btn full" style="margin-top:8px" data-act="ergCopia">Copia i risultati</button>` : ""}
      ${ris && !libera ? `<p class="tiny muted" style="margin:8px 0">${b.salvati ? "✓ Score salvati. Se correggi qualcosa puoi salvarli di nuovo: sostituiscono quelli di prima." : "Risultati arrivati dal Raspberry: togli la spunta a chi non deve avere lo score (es. falsa partenza), poi salva."}</p>
        ${altra ? "" : `<button class="btn ${b.salvati ? "" : "pri"} full" data-act="ergSalva" ${nSalva ? "" : "disabled"}>${b.salvati ? "Salva di nuovo" : "Salva negli score"} (${nSalva})</button>`}` : ""}
      <div class="riga" style="gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm pri" data-act="${nuova}">Nuova batteria</button><button class="btn sm" data-act="ergCmd" data-t="reset">Azzera</button><button class="btn sm bad" data-act="ergCmd" data-t="svuota">Togli</button></div>
      <p class="tiny muted" style="margin:6px 0 0">Azzera = falsa partenza: si riparte con gli stessi atleti.</p></div>`;
  }
  const card3 = `<div class="card"><h3 style="margin:0 0 8px">Vista della leaderboard GrossErg</h3>
      <div class="seg" style="flex-wrap:wrap">${ERG_VISTE.map(([k, t]) => `<button class="btn sm ${k === e.vista ? "pri" : ""}" data-act="ergCmd" data-t="vista" data-v="${k}" aria-pressed="${k === e.vista}">${t}</button>`).join("")}</div>
      ${e.vista === "auto" || e.vista === "classifica" || e.vista === "barche" ? `<div class="seg" style="margin-top:8px"><span class="small muted" style="align-self:center">Live:</span>${[["classifica", "Classifica"], ["barche", "Erg"]].map(([k, t]) => `<button class="btn sm ${k === (e.stile || "classifica") ? "pri" : ""}" data-act="ergCmd" data-t="vista" data-v="${e.vista === "auto" ? "auto" : k}" data-s="${k}" aria-pressed="${k === e.stile}">${t}</button>`).join("")}</div>` : ""}
      <p class="tiny muted" style="margin:8px 0 0">Automatica: dati live durante la batteria, 30 secondi dopo l'arrivo passa alla classifica della gara, alla batteria dopo torna al live.</p></div>`;
  const loc = L.ip ? `http://${L.ip}:${L.porta || 8080}` : "";
  const card4 = htmlPubblicaTv("erg") + (loc ? `<p class="tiny muted" style="margin:-8px 4px 0">Impostazioni del Raspberry: ${h(loc)}/impostazioni</p>` : "");
  return card1 + htmlErgRiposo(e) + card2 + cardSq + card3 + card4 + '<button class="btn bad full" data-act="ergScollega" style="margin-top:4px">Scollega il Raspberry</button>';
}
// spegnimento dei monitor: il PM5 resta acceso finché è collegato; il Raspberry stacca gli erg fermi da N minuti
export function htmlErgRiposo(e, avvolgi) {
  const rp = (e && e.riposo) || { attivo: true, minuti: 4 }, mins = (e && e.riposoMinuti) || [2, 4, 6, 10, 15];
  const badge = `<span class="badge ${rp.attivo ? "ok" : ""}">${rp.attivo ? `dopo ${rp.minuti} min` : "disattivato"}</span>`;
  const corpo = `<p class="small muted" style="margin:0">Finché è collegato al Raspberry il PM5 non si spegne: un erg fermo da questi minuti (mai durante una batteria) viene staccato e il monitor si spegne da solo. Tirando la maniglia si riaccende e si ricollega in pochi secondi.</p>
    <div class="seg" style="flex-wrap:wrap">${mins.map((m) => `<button class="btn sm ${rp.attivo && rp.minuti === m ? "pri" : ""}" style="flex:1 1 0;min-width:0" data-act="ergRiposo" data-m="${m}">${m} min</button>`).join("")}</div>
    <button class="btn ${rp.attivo ? "" : "pri"} full" data-act="ergRiposo" data-a="${rp.attivo ? "0" : "1"}">${rp.attivo ? "Disattiva lo spegnimento" : "Riattiva lo spegnimento"}</button>`;
  // avvolgi: chi lo mette dentro un altro riquadro (WOD TV CONTROL, dentro Erg view e chiuso con la freccia)
  if (avvolgi) return avvolgi("Spegnimento dei monitor", badge, corpo);
  return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Spegnimento dei monitor</h3>${badge}</div>${corpo}</div>`;
}
azioni.ergRiposo = (el) => esegui(el, async () => {
  const dati = el.dataset.a ? { attivo: el.dataset.a === "1" } : { minuti: Number(el.dataset.m), attivo: true };
  const r = await api("ergRiposo", dati);
  if (S.cache.gErg) S.cache.gErg = { ...S.cache.gErg, riposo: r.riposo, riposoMinuti: r.riposoMinuti };
  if (S.cache.tv && S.cache.tv.erg) S.cache.tv = { ...S.cache.tv, erg: { riposo: r.riposo, riposoMinuti: r.riposoMinuti } };
  toast(r.riposo.attivo ? `I monitor fermi da ${r.riposo.minuti} minuti si staccano e si spengono` : "Spegnimento disattivato: gli erg restano collegati");
  if (document.getElementById("gErg")) disegnaErg(); else ridisegna();
});
// tipo di erg (row, ski, bike): scelto qui o letto dal nome Bluetooth del PM5 ("PM5 430123456 Row")
const NOMI_TIPO_ERG = { row: "Row", ski: "Ski", bike: "Bike" };
const tipoErgDi = (x) => x.tipo || ((/\b(Row|Ski|Bike)\b/i.exec(String(x.id || "")) || [])[1] || "").toLowerCase();
// numeri degli erg: si cambiano da qui e il Raspberry li riceve in pochi secondi
azioni.ergNumeri = () => {
  const e = S.cache.gErg || {}, cors = e.corsie || {};
  const ergs = ((e.live && e.live.ergs) || []).map((x) => ({ ...x, lane: cors[x.id] || x.lane })).sort((x, y) => x.lane - y.lane);
  popup({ titolo: "Numeri degli erg", corpo: `<form class="form" data-form="ergNumeri">
    <p class="small muted" style="margin:0">Ogni numero è legato al numero di serie del monitor PM5 e resta sempre quello. Da 1 a 99, tutti diversi. Il tipo (Row, Ski, Bike) mette il simbolo accanto al numero sulla WOD TV.${e.batteria ? " <b>C'è una batteria preparata:</b> i nomi sulla TV seguono i numeri, cambiali prima di partire." : ""}</p>
    <div class="lista">${ergs.map((x) => `<div class="el" style="cursor:default"><div class="cosa"><select data-tipo="${h(x.id)}" aria-label="Tipo di ${h(x.id)}" style="width:auto;padding:4px 8px;font-weight:700">${tipoErgDi(x) ? "" : '<option value="">Tipo?</option>'}${Object.entries(NOMI_TIPO_ERG).map(([k, n]) => `<option value="${k}"${tipoErgDi(x) === k ? " selected" : ""}>${n}</option>`).join("")}</select><span class="small muted">${h(String(x.id || "").replace(/^PM5\s*/, "PM5 "))}${x.connesso ? " · collegato" : ""}</span></div><input type="number" inputmode="numeric" min="1" max="99" step="1" required name="n_${h(x.id)}" data-erg="${h(x.id)}" value="${x.lane}" aria-label="Numero di ${h(x.id)}" style="width:76px;text-align:center;font-size:20px;font-weight:700"></div>`).join("")}</div>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva i numeri</button></form>` });
};
moduliInvio.ergNumeri = async (f) => {
  const tipi = Object.fromEntries([...f.querySelectorAll("select[data-tipo]")].map((s) => [s.dataset.tipo, s.value]));
  const corsie = [...f.querySelectorAll("input[data-erg]")].map((i) => ({ id: i.dataset.erg, lane: Number(i.value), tipo: tipi[i.dataset.erg] || "" }));
  if (corsie.some((c) => !Number.isInteger(c.lane) || c.lane < 1 || c.lane > 99)) throw new Error("Ogni numero deve essere tra 1 e 99.");
  const doppi = corsie.map((c) => c.lane).filter((n, i, a) => a.indexOf(n) !== i);
  if (doppi.length) throw new Error(`Numero ripetuto: ${[...new Set(doppi)].join(", ")}. Ogni erg deve avere un numero diverso.`);
  const r = await api("ergCorsie", { corsie });
  if (S.cache.gErg) S.cache.gErg = { ...S.cache.gErg, corsie: r.corsie, live: S.cache.gErg.live ? { ...S.cache.gErg.live, ergs: (S.cache.gErg.live.ergs || []).map((x) => ({ ...x, tipo: (r.tipi && r.tipi[x.id]) || x.tipo })) } : S.cache.gErg.live };
  chiudiPopup(); toast("Numeri salvati: il Raspberry li riceve in pochi secondi");
  if (document.getElementById("gErg")) disegnaErg(); else ridisegna();
};
function disegnaErg() {
  const box = document.getElementById("gErg");
  if (!box || !S.cache.gErg) return;
  if (box.contains(document.activeElement) && document.activeElement.matches("input,select,textarea")) return;   // non si tocca quello che stai scrivendo
  box.innerHTML = htmlErgCorpo(S.schermo === "rower" ? null : S.cache.gD, S.cache.gErg);
}
const ergAttivo = () => (S.schermo === "gara" && S.cache.gTab === "erg") || S.schermo === "rower";
async function caricaErg() {
  S.cache.gErg = await api("ergStato");
  disegnaErg();
}
function avviaErg() {
  clearInterval(ergTimer);
  caricaErg().catch((e) => toast(e.message, true));
  ergTimer = setInterval(() => {
    if (!ergAttivo()) { clearInterval(ergTimer); ergTimer = null; return; }
    if (document.hidden || document.getElementById("velo")) return;
    caricaErg().catch(() => {});
  }, 2500);
}
document.addEventListener("change", (ev) => {
  const c = ev.target.closest && ev.target.closest("[data-erg-escl]");
  if (!c) return;
  const s = S.cache.gErgEscl || (S.cache.gErgEscl = new Set()), n = Number(c.dataset.ergEscl);
  if (c.checked) s.delete(n); else s.add(n);
  c.blur(); disegnaErg();
});
moduliInvio.ergAbbina = async (f, d) => {
  S.cache.gErg = await api("ergConferma", { codice: String(d.codice || "").replace(/\s/g, "").toUpperCase() });
  toast("Raspberry GrossErg abbinato");
  ridisegna();
};
azioni.ergScollega = async (el) => {
  if (!(await conferma("Scollegare il Raspberry GrossErg?", "Non riceverà più le batterie: per ricollegarlo servirà un nuovo codice.", "Scollega", true))) return;
  await esegui(el, async () => { S.cache.gErg = await api("ergScollega"); ridisegna(); });
};
azioni.ergCmd = async (el) => {
  const e = S.cache.gErg || {}, b = e.batteria, t = el.dataset.t;
  if (t === "reset" && !(await conferma("Azzerare la batteria?", "La classifica sulla TV si cancella e si riparte con gli stessi atleti" + (b && b.risultati ? ": i risultati arrivati vanno persi." : "."), "Azzera", true))) return;
  if (t === "svuota" && !(await conferma("Togliere la batteria?", b && b.risultati && !b.salvati ? "I risultati arrivati non sono ancora negli score e vanno persi." : "La TV torna senza nomi.", "Togli", true))) return;
  await esegui(el, async () => {
    S.cache.gErg = await api("ergComando", { tipo: t, vista: el.dataset.v, stile: el.dataset.s });
    if (t !== "vista") S.cache.gErgEscl = new Set();
    disegnaErg();
    toast(t === "reset" ? "Batteria azzerata" : t === "svuota" ? "Batteria tolta" : "Vista cambiata");
  });
};
// erg spenti (in grigio con l'ultimo risultato) fuori dalla vista della TV: il Raspberry li toglie in pochi secondi
export async function pulisciVistaErg(el) {
  await esegui(el, async () => {
    const r = await api("ergComando", { tipo: "pulisci" });
    if (S.cache.gErg) { S.cache.gErg = r; if (document.getElementById("gErg")) disegnaErg(); }
    toast("Vista pulita: gli erg spenti escono dalla TV in pochi secondi");
  });
}
azioni.ergPulisciVista = (el) => pulisciVistaErg(el);
azioni.ergSalva = (el) => esegui(el, async () => {
  const b = S.cache.gErg.batteria;
  const r = await api("ergSalvaScore", { batteriaId: b.id, escludi: [...(S.cache.gErgEscl || [])] });
  S.cache.gErg = r.stato; S.cache.gSc = null;
  await caricaGara().catch(() => {});
  disegnaErg();
  if (r.saltati.length) popup({ titolo: `${r.fatti.length} score salvati`, corpo: `<p class="small">Non salvati:</p><ul class="small">${r.saltati.map((s) => `<li>${h(s)}</li>`).join("")}</ul><p class="tiny muted">Questi si inseriscono a mano dalla scheda Score.</p>` });
  else toast(`${r.fatti.length} score salvati nella classifica`);
});
// nuova batteria: workout, traguardo, atleti per erg (anche in automatico: chi non ha ancora lo score)
function targetPredefinito(w, e) {
  const t = (e.target || {})[w.id];
  if (t) return t;
  if (w.metodo === "DISTANZA") return { tipo: "time", valore: w.capMin ? w.capMin * 60 : 0 };
  if (w.metodo === "REPS") return { tipo: "calories", valore: 0 };
  return { tipo: "meters", valore: 0 };
}
azioni.ergNuova = () => {
  const d = S.cache.gD, g = d.gara, e = S.cache.gErg || {};
  if (!g.workouts.length) return toast("Prima crea il workout nella scheda Gestione.", true);
  if (g.stato === "BOZZA") return toast("Pubblica la competizione (stato diverso da Bozza) prima di correre le batterie.", true);
  const L = e.live || {}, b = e.batteria;
  const lanes = (L.ergs || []).map((x) => x.lane).filter((n) => n > 0).sort((x, y) => x - y);
  const numeri = lanes.length ? lanes : [1, 2, 3, 4, 5, 6, 7, 8];
  const acceso = Object.fromEntries((L.ergs || []).map((x) => [x.lane, x.connesso]));
  const wId = (b && b.garaId === g._id && g.workouts.some((w) => w.id === b.workoutId) && b.workoutId) || (g.workouts.some((w) => w.id === S.cache.gW) && S.cache.gW) || g.workouts[0].id;
  const iscr = (d.iscritti || []).filter((i) => i.stato === "CONFERMATA" || i.stato === "ATTESA_PAGAMENTO");
  const ass = ((e.assegnati || {})[g._id]) || {};
  const pop = popup({ titolo: "Nuova batteria", corpo: `<form class="form" data-form="ergBatteria">
    <div class="riga tra" style="gap:8px"><span class="small muted">${Object.keys(ass).length ? `Erg fissi: ${Object.keys(ass).length} squadre` : "Nessun erg fisso assegnato"}</span><button class="btn sm" type="button" data-act="ergAssegnaApri" data-g="${h(g._id)}">Erg delle squadre</button></div>
    ${g.tipo === "ERG" ? `<p class="small" style="margin:0">Attrezzo: <b>${(ATTREZZI[g.attrezzo] || ATTREZZI.ROW).join(" ")}</b> · classifica in tempo reale, score salvati da soli a fine batteria</p>` : segAttrezzo((b && b.attrezzo) || "ROW")}
    <label class="campo">Workout<select name="workoutId" id="eW">${g.workouts.map((w) => `<option value="${h(w.id)}" ${w.id === wId ? "selected" : ""}>${h(w.nome)} · ${h(w.metodoNome || w.metodo)}</option>`).join("")}</select></label>
    <fieldset style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:6px"><b>Traguardo</b></legend>
      <div class="seg" id="eTT">${Object.entries(ERG_TT).map(([k, [t]]) => `<label class="btn sm" style="flex:1;cursor:pointer"><input type="radio" name="tipo" value="${k}" style="position:absolute;opacity:0">${t}</label>`).join("")}</div>
      <label class="campo" style="margin-top:8px"><span id="eVl">Valore</span><input type="text" name="valore" id="eV" inputmode="decimal" required autocomplete="off"></label>
      <p class="tiny muted" id="eTh" style="margin:2px 0 0"></p></fieldset>
    <div class="riga" style="gap:8px;flex-wrap:nowrap;align-items:flex-end"><label class="campo" style="flex:1;margin:0">Categoria<select id="eCat"><option value="">Tutte</option>${g.categorie.map((c) => `<option value="${h(c.id)}">${h(c.nome)}</option>`).join("")}</select></label><button class="btn sm" type="button" id="eAuto">Riempi</button></div>
    <p class="tiny muted" style="margin:-4px 0 0">Riempi = mette sugli erg liberi chi della categoria non ha ancora lo score di questo workout.</p>
    <div id="eLanes">${numeri.map((n) => `<label class="campo">Erg ${n} ${lanes.length ? (acceso[n] ? '<span style="color:var(--ok)">● acceso</span>' : '<span class="muted">○ spento</span>') : ""}<select name="l_${n}" class="eL" data-lane="${n}"></select></label>`).join("")}</div>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Manda al Raspberry</button></form>` });
  const selW = pop.querySelector("#eW"), cat = pop.querySelector("#eCat"), val = pop.querySelector("#eV");
  const opzioni = (sel) => {
    const v = sel.value, c = cat.value;
    const lista = iscr.filter((i) => !c || i.categoriaId === c || i._id === v);
    sel.innerHTML = `<option value="">— libero —</option>${lista.map((i) => `<option value="${h(i._id)}" ${i._id === v ? "selected" : ""}>${h(i.nome)}${c ? "" : ` · ${h(nCat(g, i.categoriaId))}`}${ass[i._id] ? ` · erg ${ass[i._id]}` : ""}</option>`).join("")}`;
  };
  const sels = [...pop.querySelectorAll(".eL")];
  // si riparte dalla batteria di prima (stessi erg) solo se è della stessa gara e non è ancora corsa
  if (b && b.garaId === g._id && !b.risultati) b.corsie.forEach((c) => { const s = sels.find((x) => Number(x.dataset.lane) === c.lane); if (s) { s.innerHTML = `<option value="${h(c.iscrittoId)}" selected></option>`; } });
  sels.forEach(opzioni);
  cat.addEventListener("change", () => sels.forEach(opzioni));
  const tipoSel = () => (pop.querySelector('input[name="tipo"]:checked') || {}).value || "meters";
  const pinta = () => { pop.querySelectorAll("#eTT label").forEach((l) => l.classList.toggle("pri", l.querySelector("input").checked)); const t = tipoSel(); pop.querySelector("#eVl").textContent = ERG_TT[t][0] === "Tempo" ? "Durata (minuti:secondi)" : ERG_TT[t][0] + " da fare"; val.placeholder = ERG_TT[t][2];
    pop.querySelector("#eTh").textContent = t === "time" ? "Vince chi fa più metri nel tempo: serve un workout «Max distanza» (o «Max reps / calorie»)." : t === "calories" ? "Vince chi arriva prima alle calorie (For time) o chi ne fa di più." : "Vince chi arriva prima ai metri (For time). Chi non arriva va a CAP con i metri fatti."; };
  const metti = () => {
    const w = g.workouts.find((x) => x.id === selW.value), t = targetPredefinito(w, e);
    const r = pop.querySelector(`input[name="tipo"][value="${t.tipo}"]`); if (r) r.checked = true;
    val.value = t.valore ? (t.tipo === "time" ? mmss(t.valore) : String(t.valore)) : "";
    pinta();
  };
  pop.querySelectorAll('input[name="tipo"]').forEach((r) => r.addEventListener("change", () => { val.value = ""; pinta(); }));
  selW.addEventListener("change", metti); metti();
  if (pop.querySelector('input[name="attrezzo"]')) pintaSeg(pop, "attrezzo");
  pop.querySelector("#eAuto").addEventListener("click", (ev) => esegui(ev.currentTarget, async () => {
    const sc = await api("garaScorecard", { id: g._id, workoutId: selW.value });
    const fatti = new Set(sc.atleti.filter((a) => a.score).map((a) => a._id));
    const scelti = new Set(sels.map((s) => s.value).filter(Boolean));
    const coda = iscr.filter((i) => (!cat.value || i.categoriaId === cat.value) && !fatti.has(i._id) && !scelti.has(i._id));
    let n = 0, occupati = 0;
    const metti = (s, i) => { opzioni(s); s.value = i._id; n++; };
    // prima chi ha l'erg fisso (va solo sul suo), poi gli altri sugli erg rimasti liberi
    coda.filter((i) => ass[i._id]).forEach((i) => { const s = sels.find((x) => Number(x.dataset.lane) === ass[i._id]); if (s && !s.value) metti(s, i); else occupati++; });
    const fissi = new Set(Object.values(ass));
    coda.filter((i) => !ass[i._id]).forEach((i) => { const s = sels.find((x) => !x.value && !fissi.has(Number(x.dataset.lane))) || sels.find((x) => !x.value); if (s) metti(s, i); });
    toast(n ? `${n} atleti messi sugli erg${occupati ? ` · ${occupati} con l'erg fisso già occupato: vanno nella batteria dopo` : ""}` : occupati ? "Gli erg fissi delle squadre rimaste sono occupati" : "Nessun altro atleta senza score in questa categoria");
  }));
};
moduliInvio.ergBatteria = async (f, d) => {
  const corsie = [...f.querySelectorAll(".eL")].filter((s) => s.value).map((s) => ({ lane: Number(s.dataset.lane), iscrittoId: s.value }));
  if (!corsie.length) throw new Error("Metti almeno un atleta su un erg.");
  let valore = String(d.valore || "").trim().replace(",", ".");
  if (d.tipo === "time") { const p = valore.split(":"); valore = p.length > 1 ? (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0) : (Number(p[0]) || 0) * 60; }
  const dati = { garaId: S.cache.gId, workoutId: d.workoutId, attrezzo: d.attrezzo || "", target: { tipo: d.tipo || "meters", valore: Number(valore) || 0 }, corsie };
  const ass = (((S.cache.gErg || {}).assegnati || {})[S.cache.gId]) || {};
  const nomi = Object.fromEntries(((S.cache.gD || {}).iscritti || []).map((i) => [i._id, i.nome]));
  const diversi = corsie.filter((c) => ass[c.iscrittoId] && ass[c.iscrittoId] !== c.lane);
  if (diversi.length && !(await conferma("Erg diverso da quello fisso", diversi.map((c) => `${nomi[c.iscrittoId] || "?"}: erg ${c.lane} invece del ${ass[c.iscrittoId]}`).join(" · "), "Manda comunque"))) return;
  try { S.cache.gErg = await api("ergBatteria", dati); }
  catch (x) {
    if (x.codice !== "NON_SALVATI") throw x;
    if (!(await conferma("Risultati non salvati", "La batteria precedente ha risultati che non sono ancora negli score. Se prepari la nuova, quei risultati restano solo nello storico.", "Prepara comunque", true))) return;
    S.cache.gErg = await api("ergBatteria", { ...dati, forza: true });
  }
  S.cache.gErgEscl = new Set();
  chiudiPopup(); toast("Batteria mandata al Raspberry"); disegnaErg();
};

// ── sezione Rower (Altro): GrossErg fuori dalle gare, anche batterie libere ──
schermi.rower = {
  titolo: "GrossErg", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.gErg = await api("ergStato"); },
  html: () => `<div id="gErg" style="display:flex;flex-direction:column;gap:16px">${htmlErgCorpo(null, S.cache.gErg)}</div>`,
  dopo: () => avviaErg(),
};
azioni.ergNuovaScelta = (el) => esegui(el, async () => {
  const r = await api("gareElenco");
  const gare = r.gare.filter((g) => g.stato !== "BOZZA" && g.stato !== "CONCLUSA");
  popup({ titolo: "Nuova batteria", corpo: `<div class="lista">
    <button class="el" data-act="ergNuovaLibera"><div class="cosa"><b>🚣 Batteria libera</b><span class="small muted">Allenamento o sfida in classe: nomi scritti a mano, niente score</span></div></button>
    ${gare.map((g) => `<button class="el" data-act="ergNuovaGara" data-id="${h(g._id)}"><div class="cosa"><b>🏆 ${h(g.nome)}</b><span class="small muted">Batteria della gara: atleti iscritti, risultati negli score</span></div></button>`).join("")}</div>
    ${gare.length ? "" : '<p class="tiny muted" style="margin:8px 0 0">Nessuna gara aperta o in corso: per le batterie di una gara crea la competizione in GrossCompetition.</p>'}` });
});
azioni.ergNuovaGara = (el) => esegui(el, async () => {
  S.cache.gId = el.dataset.id;
  S.cache.gD = await api("garaDettaglio", { id: S.cache.gId });
  chiudiPopup();
  azioni.ergNuova();
});
azioni.ergNuovaLibera = () => {
  const e = S.cache.gErg || {}, L = e.live || {}, u = e.ultimaLibera || null;
  const lanes = (L.ergs || []).map((x) => x.lane).filter((n) => n > 0).sort((x, y) => x - y);
  const numeri = lanes.length ? lanes : [1, 2, 3, 4, 5, 6, 7, 8];
  const acceso = Object.fromEntries((L.ergs || []).map((x) => [x.lane, x.connesso]));
  const nomeDi = (n) => ((u && u.corsie.find((c) => c.lane === n)) || {}).nome || "";
  const t = (u && u.target) || { tipo: "meters", valore: 500 };
  const pop = popup({ titolo: "Batteria libera", corpo: `<form class="form" data-form="ergLibera">
    <label class="campo">Titolo sulla TV<input type="text" name="titolo" maxlength="40" required value="${h((u && u.titolo) || "")}" placeholder="es. 500 m sprint"></label>
    ${segAttrezzo(u && u.attrezzo)}
    <fieldset style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:6px"><b>Traguardo</b></legend>
      <div class="seg" id="eTT">${Object.entries(ERG_TT).map(([k, [tt]]) => `<label class="btn sm ${k === t.tipo ? "pri" : ""}" style="flex:1;cursor:pointer"><input type="radio" name="tipo" value="${k}" ${k === t.tipo ? "checked" : ""} style="position:absolute;opacity:0">${tt}</label>`).join("")}</div>
      <label class="campo" style="margin-top:8px"><span id="eVl">Valore</span><input type="text" name="valore" id="eV" inputmode="decimal" required autocomplete="off" value="${t.valore ? (t.tipo === "time" ? mmss(t.valore) : t.valore) : ""}"></label></fieldset>
    ${numeri.map((n) => `<label class="campo">Erg ${n} ${lanes.length ? (acceso[n] ? '<span style="color:var(--ok)">● acceso</span>' : '<span class="muted">○ spento</span>') : ""}<input type="text" class="eN" data-lane="${n}" maxlength="40" value="${h(nomeDi(n))}" placeholder="Nome (vuoto = erg libero)" autocomplete="off"></label>`).join("")}
    <button class="btn sm" type="button" id="eSvuota">Svuota i nomi</button>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Manda al Raspberry</button></form>` });
  const val = pop.querySelector("#eV");
  const pinta = () => { pop.querySelectorAll("#eTT label").forEach((l) => l.classList.toggle("pri", l.querySelector("input").checked)); const tt = (pop.querySelector('input[name="tipo"]:checked') || {}).value || "meters"; pop.querySelector("#eVl").textContent = tt === "time" ? "Durata (minuti:secondi)" : ERG_TT[tt][0] + " da fare"; val.placeholder = ERG_TT[tt][2]; };
  pop.querySelectorAll('input[name="tipo"]').forEach((r) => r.addEventListener("change", () => { val.value = ""; pinta(); }));
  pop.querySelector("#eSvuota").addEventListener("click", () => pop.querySelectorAll(".eN").forEach((i) => { i.value = ""; }));
  pintaSeg(pop, "attrezzo");
  pinta();
};
moduliInvio.ergLibera = async (f, d) => {
  const corsie = [...f.querySelectorAll(".eN")].map((i) => ({ lane: Number(i.dataset.lane), nome: i.value.trim() })).filter((c) => c.nome);
  if (!corsie.length) throw new Error("Scrivi almeno un nome su un erg.");
  let valore = String(d.valore || "").trim().replace(",", ".");
  if (d.tipo === "time") { const p = valore.split(":"); valore = p.length > 1 ? (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0) : (Number(p[0]) || 0) * 60; }
  S.cache.gErg = await api("ergBatteria", { libera: true, titolo: d.titolo, attrezzo: d.attrezzo || "ROW", target: { tipo: d.tipo || "meters", valore: Number(valore) || 0 }, corsie });
  chiudiPopup(); toast("Batteria mandata al Raspberry"); disegnaErg();
};
azioni.ergCopia = async () => {
  const b = (S.cache.gErg || {}).batteria;
  if (!b || !b.risultati) return;
  const righe = b.corsie.map((c) => ({ c, r: b.risultati.find((x) => x.lane === c.lane) })).filter((x) => testoRisErg(b, x.r));
  righe.sort((x, y) => (b.target.tipo === "time" ? y.r.m - x.r.m : (y.r.fin - x.r.fin) || (x.r.fin ? x.r.t - y.r.t : (b.target.tipo === "calories" ? y.r.cal - x.r.cal : y.r.m - x.r.m))));
  const testo = `${b.titolo} (${descTarget(b.target)})\n` + righe.map((x, i) => `${i + 1}. ${x.c.nome} – ${testoRisErg(b, x.r)}`).join("\n");
  try { await navigator.clipboard.writeText(testo); toast("Risultati copiati"); } catch (e) { popup({ titolo: "Risultati", corpo: `<pre style="white-space:pre-wrap;user-select:all">${h(testo)}</pre>` }); }
};

// ── erg fisso per squadra: lo staff decide su quale erg rema ogni squadra per tutta la gara ──
const iscrValido = (i) => i.stato === "CONFERMATA" || i.stato === "ATTESA_PAGAMENTO";
function htmlErgSquadre(d, e) {
  const g = d.gara, ass = ((e.assegnati || {})[g._id]) || {};
  const iscr = (d.iscritti || []).filter(iscrValido);
  const n = iscr.filter((i) => ass[i._id]).length;
  return `<div class="card"><div class="riga tra"><h3 style="margin:0">Erg delle squadre</h3><span class="badge ${iscr.length && n === iscr.length ? "ok" : "warn"}">${n}/${iscr.length}</span></div>
    <p class="small muted" style="margin:6px 0 10px">Ogni squadra rema sempre sullo stesso erg (i compagni si danno il cambio come vogliono). Quando prepari una batteria, «Riempi» mette ogni squadra sul suo erg.</p>
    <button class="btn full" data-act="ergAssegnaApri" data-g="${h(g._id)}">${n ? "Modifica gli erg" : "Assegna gli erg"}</button></div>`;
}
azioni.ergAssegnaApri = (el) => esegui(el, async () => {
  const gid = el.dataset.g;
  if (!S.cache.gD || !S.cache.gD.gara || S.cache.gD.gara._id !== gid || !S.cache.gD.iscritti) { S.cache.gId = gid; S.cache.gD = await api("garaDettaglio", { id: gid }); }
  if (!S.cache.gErg) S.cache.gErg = await api("ergStato");
  popupAssegna();
});
function popupAssegna() {
  const d = S.cache.gD, g = d.gara, e = S.cache.gErg || {};
  const ass = ((e.assegnati || {})[g._id]) || {};
  const iscr = (d.iscritti || []).filter(iscrValido);
  if (!iscr.length) return toast("Nessun iscritto in questa gara.", true);
  const nErg = Math.max(8, ...((e.live || {}).ergs || []).map((x) => x.lane), ...Object.values(ass));
  const opz = (v) => `<option value="">—</option>${Array.from({ length: nErg }, (_, k) => k + 1).map((n) => `<option value="${n}" ${n === v ? "selected" : ""}>Erg ${n}</option>`).join("")}`;
  const gruppi = [...g.categorie.map((c) => [c.nome, iscr.filter((i) => i.categoriaId === c.id)]), ["Senza categoria", iscr.filter((i) => !g.categorie.some((c) => c.id === i.categoriaId))]].filter(([, l]) => l.length);
  const pop = popup({ titolo: `Erg delle squadre · ${g.nome}`, corpo: `<form class="form" data-form="ergAssegna">
    <p class="small muted" style="margin:0">Scegli l'erg di ogni squadra: lo usa per tutta la gara. Lo stesso erg può andare a più squadre se corrono in batterie diverse.</p>
    <div class="riga" style="gap:6px;flex-wrap:wrap"><button class="btn sm" type="button" id="eNum">Numera in ordine</button><button class="btn sm" type="button" id="eVia">Togli tutti</button></div>
    ${gruppi.map(([nome, l]) => `<p class="small" style="margin:6px 0 0"><b>${h(nome)}</b></p><div class="lista">${l.map((i) => `<div class="el" style="cursor:default">${avatarSq(i.foto, i.nome, 36)}<div class="cosa"><b>${h(i.nome)}</b>${(i.membri || []).length > 1 ? `<span class="small muted">${i.membri.map(h).join(", ")}</span>` : ""}</div><select class="eA" data-i="${h(i._id)}" style="width:auto;flex:none">${opz(ass[i._id])}</select></div>`).join("")}</div>`).join("")}
    <p class="small" id="eDup" style="margin:0;color:var(--warn)"></p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
  const sels = [...pop.querySelectorAll(".eA")];
  const nome = Object.fromEntries(iscr.map((i) => [i._id, i.nome]));
  const doppi = () => {
    const per = {};
    sels.filter((s) => s.value).forEach((s) => { (per[s.value] = per[s.value] || []).push(nome[s.dataset.i]); });
    const x = Object.entries(per).filter(([, l]) => l.length > 1);
    pop.querySelector("#eDup").textContent = x.length ? `Erg condivisi: ${x.map(([n, l]) => `${n} → ${l.join(", ")}`).join(" · ")} (correranno in batterie diverse)` : "";
  };
  sels.forEach((s) => s.addEventListener("change", doppi));
  pop.querySelector("#eNum").addEventListener("click", () => { sels.forEach((s, k) => { s.value = String((k % nErg) + 1); }); doppi(); });
  pop.querySelector("#eVia").addEventListener("click", () => { sels.forEach((s) => { s.value = ""; }); doppi(); });
  doppi();
}
moduliInvio.ergAssegna = async (f) => {
  const assegnazioni = [...f.querySelectorAll(".eA")].filter((s) => s.value).map((s) => ({ iscrittoId: s.dataset.i, lane: Number(s.value) }));
  S.cache.gErg = await api("ergAssegna", { garaId: S.cache.gD.gara._id, assegnazioni });
  chiudiPopup(); toast("Erg delle squadre salvati");
  if (S.schermo === "gara") ridisegna(); else disegnaErg();
};
