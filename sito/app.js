// GrossBox App – avvio, menu in basso per ruolo, ritorno da Nexi, firme e password temporanee.
import { bloccaSelezione, vaiANexi, S, api, h, schermi, azioni, moduliInvio, vai, render, toast, salvaToken, salvaArea, popup, chiudiPopup, impostaNav, isStaff, padFirma, euro, htmlDocumento, campiDocumento, collegaCampiDoc, ultimaRisposta, quandoRisposta, ridisegnaChrome, vibra, tokenWidget, eMinorenne, conGenitore, genitoreDaForm, htmlCampiGenitore, collegaResidenzaGenitore, htmlSenzaCf, oggi, addGiorni, bioPresente, bioInfo, bioNome, bioVerifica, LOGO, recuperaMemoriaSicura, salvaMemoriaSicura, NEXI_IN_CORSO, popupNexiInCorso } from "/core.js?v=20261224i";
import "/pubblico.js?v=20261224i";
import { controllaAggiornamento, aperturaRiuscita, appLocale } from "/aggiorna.js?v=20261224i";
import { mostraPopupScaduto, controllaNuovoBadge, avvisoTessApertura } from "/socio.js?v=20261224i";
import { mostraPopupGara, mostraPopupInviti } from "/gare.js?v=20261224i";
import { inRampa } from "/onramp.js?v=20261224i";
import { esitoVending, esitoRicarica } from "/vending.js?v=20261224i";
import "/rendiconti.js?v=20261224i";
import "/contabilita.js?v=20261224i";
import "/massimali.js?v=20261224i";
// l'area staff si carica solo per lo staff: i soci scaricano meno codice
const caricaStaff = () => import("/staff.js?v=20261224i");

const NAV_SOCIO = [
  { id: "palinsesto", nome: "Palinsesto", icona: "cal" },
  { id: "wodSoci", nome: "WOD", icona: "wod" },
  { id: "news", nome: "News", icona: "news" },
  { id: "profilo", nome: "Profilo", icona: "user" },
  { id: "altroSocio", nome: "Altro", icona: "more" },
];
const NAV_GARE = [
  { id: "gare", nome: "Gare", icona: "trofeo" },
  { id: "news", nome: "News", icona: "news" },
  { id: "profilo", nome: "Profilo", icona: "user" },
];
// evento scelto dalla home ("Iscriviti all'evento") prima di registrarsi o accedere: si apre appena entrati
function garaInSospeso() {
  try {
    const x = JSON.parse(localStorage.getItem("gb-gara-dopo") || "null");
    localStorage.removeItem("gb-gara-dopo");
    return x && x.id && Date.now() - (x.t || 0) < 2 * 864e5 ? x : "";
  } catch (e) { return ""; }
}
function navStaff(u) {
  // schede del menu secondo gli accessi decisi dall'admin (se il server non li ha ancora mandati: quelli del ruolo)
  const p = u.permessi || null;
  const puo = (k, def) => u.ruolo === "admin" || (p && typeof p[k] === "boolean" ? p[k] : def);
  const v = [{ id: "oggi", nome: "Palinsesto", icona: "cal" }];
  if (puo("pt", true)) v.push({ id: "pt", nome: "PT", icona: "pt" });
  if (puo("utenti", true)) v.push({ id: "soci", nome: "Utenti", icona: "users" });
  // al posto della Cassa (che è in Altro) il telecomando della WOD TV
  if (puo("wod", u.ruolo !== "segreteria")) v.push({ id: "wodtv", nome: "WOD TV", icona: "tv" });
  if (puo("wod", u.ruolo !== "segreteria")) v.push({ id: "wod", nome: "WOD", icona: "wod" });
  if (puo("cockpit", true)) v.push({ id: "cockpit", nome: "Cockpit", icona: "cockpit" });
  v.push({ id: "altro", nome: "Altro", icona: "more" });
  return v;
}
// Abbonamento già pagato che parte più avanti (es. rinnovo pagato prima della scadenza): lo cerchiamo
// tra gli abbonamenti dell'utente, così non gli diciamo "in scadenza" o "scaduto" se ha già rinnovato.
// Se un giorno il server lo manda già negli avvisi (prossimoAbbonamento), si usa quello.
let rinnovoNoto = null; // { uid, prossimo }
const serverLoSa = (av) => av.prossimoAbbonamento !== undefined && !av._rinnovoDaApp;
function applicaRinnovo() {
  const av = S.avvisi;
  if (!av || !S.utente || serverLoSa(av) || !rinnovoNoto || rinnovoNoto.uid !== S.utente._id) return;
  const p = rinnovoNoto.prossimo;
  av._rinnovoDaApp = true; av.prossimoAbbonamento = p;
  if (p && av.abbonamento && av.abbonamentoInScadenza && p.inizio <= addGiorni(av.abbonamento.fine, 1)) av.abbonamentoInScadenza = false;
}
async function cercaRinnovo() {
  const av = S.avvisi;
  if (!av || !S.utente || serverLoSa(av)) return;
  if (rinnovoNoto && rinnovoNoto.uid === S.utente._id) return applicaRinnovo();
  if (!av.abbonamentoInScadenza && !av.abbonamentoScaduto) return;
  try {
    const r = await api("mieiPagamenti");
    const o = oggi(), cur = av.abbonamento;
    const p = (r.abbonamenti || []).filter((x) => x.stato !== "ANNULLATO" && !x.personal && x.inizio > o && (!cur || x._id !== cur._id))
      .sort((x, y) => (x.inizio < y.inizio ? -1 : 1))[0];
    rinnovoNoto = { uid: S.utente._id, prossimo: p ? { pianoNome: p.pianoNome, inizio: p.inizio, fine: p.fine } : null };
    applicaRinnovo();
  } catch (e) { /* senza rete resta l'avviso normale */ }
}

// ── grafica 2.0 (nuova.js): dal 29/12/2026 è per tutti, senza interruttore per tornare a quella di prima ──
function impronta(s) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const x of s) { const c = x.charCodeAt(0); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
S.titolare = (u) => !!(u && u._id) && impronta(`gb${u._id}`) === "1dpa7io8n0l";
S.perProva = (u) => !!(u && u._id);
async function caricaNuova() {
  if (S.nuova || !S.perProva(S.utente)) return;
  try { localStorage.removeItem("gbNuovaHome"); } catch (e) { /* niente */ }
  try { await import("/nuova.js?v=20261224i"); } catch (e) { console.warn("Nuova Home", e); } // se non si carica resta l'app di sempre
}
S.rifaiNav = () => impostaArea();
export function impostaArea() {
  const u = S.utente;
  if (S.area === "staff" && isStaff(u)) {
    const nav = navStaff(u);
    const altro = nav.find((x) => x.id === "altro");
    if (altro && (S.certDaVerificare || S.daApprovare || S.richiesteNuove)) altro.pallino = true;
    impostaNav(nav);
    // area staff: si apre sul Cockpit (se la persona lo ha nel menu), altrimenti sul Palinsesto
    S.home = nav.some((x) => x.id === "cockpit") ? "cockpit" : "oggi";
  } else {
    S.area = "socio";
    // utenti gare (registrati da "Iscriviti all'evento"): solo gare, news e profilo
    const nav = (u && u.soloGare ? NAV_GARE : NAV_SOCIO).map((x) => ({ ...x }));
    const av = S.avvisi || {};
    const voce = (id) => nav.find((x) => x.id === id);
    if (voce("altroSocio") && ((av.abbonamentoScaduto && !av.prossimoAbbonamento && !inRampa()) || av.abbonamentoInScadenza)) voce("altroSocio").pallino = true;
    if (av.certificatoScaduto || av.tesseramentoScaduto) voce("profilo").pallino = true;
    // competizione nuova non ancora aperta dall'utente
    if (av.gareNuove) { const v = voce("altroSocio") || voce("gare"); if (v) v.pallino = true; }
    if (S.nuova && S.nuova.attiva()) {
      const v = S.nuova.voci(), da = voce("altroSocio"), a = v.find((x) => x.id === "altroSocio");
      if (da && da.pallino) a.pallino = true;
      if (av.gareNuove) { const g = v.find((x) => x.id === "gare"); if (g) g.pallino = true; }
      impostaNav(v); S.home = u && u.soloGare ? "gare" : "homeSocio";
      return;
    }
    impostaNav(nav);
    S.home = u && u.soloGare ? "gare" : "palinsesto";
  }
}

// Parametri di ritorno da Nexi (codTrans, esito, mac…) o annullamento
const qs = new URLSearchParams(location.search);
let ritornoNexi = null;
if (qs.get("codTrans") || qs.get("annullato")) {
  ritornoNexi = Object.fromEntries(qs.entries());
  history.replaceState(null, "", location.pathname);
}

// link di un evento (grossbox.app/?gara=…): senza accesso si apre la scheda pubblica, con l'accesso la gara nell'app
const linkGara = /^[\w-]{8,60}$/.test(qs.get("gara") || "") ? qs.get("gara") : "";
if (linkGara) history.replaceState(null, "", location.pathname);

// app con i file dentro: la versione è partita; poi si guarda in sottofondo se ce n'è una nuova
setTimeout(aperturaRiuscita, 4000);
setTimeout(() => cercaNuovaVersione(), 6000);
export async function avvia() {
  // Safari, alla fine di un pagamento partito dall'app per iPhone: l'esito si vede nell'app
  if (ritornoNexi && pagamentoDaApp(ritornoNexi)) return mostraTornaNellApp(ritornoNexi);
  if (!S.token) await recuperaMemoriaSicura();
  if (!S.token) { impostaNav([]); if (linkGara && !S.cache.evLink) { S.cache.evLink = true; S.cache.evId = linkGara; vai("evento"); } else vai("home"); return; }
  if (linkGara && !S.cache.evLink) { S.cache.evLink = true; try { localStorage.setItem("gb-gara-dopo", JSON.stringify({ id: linkGara, link: true, t: Date.now() })); } catch (e) { /* si apre dalla scheda Gare */ } }
  salvaMemoriaSicura();
  // accesso rapido attivo: all'apertura l'app si sblocca con Face ID / impronta
  if (!S.bioSbloccato && bioPresente() && bioInfo()) return mostraBloccoBio();
  // apertura immediata con gli ultimi dati del profilo salvati sul telefono; poi si verificano col server
  const salvato = !ritornoNexi && ultimaRisposta("me");
  if (salvato && salvato.utente) {
    S.utente = salvato.utente; S.avvisi = salvato.avvisi; S.richiesteNuove = salvato.richiesteNuove || 0;
    await prosegui();
    api("me").then((r) => {
      const prima = JSON.stringify([S.utente, S.avvisi]);
      const rnPrima = S.richiesteNuove; S.utente = r.utente; S.avvisi = r.avvisi; S.richiesteNuove = r.richiesteNuove || 0; applicaRinnovo();
      if (r.utente.passwordTemporanea && S.schermo !== "nuovaPassword") return vai("nuovaPassword");
      if (r.avvisi.daFirmare && S.schermo !== "firmaDocumenti") return vai("firmaDocumenti");
      if (JSON.stringify([S.utente, S.avvisi]) !== prima || rnPrima !== S.richiesteNuove) { impostaArea(); ridisegnaChrome(); }
      mostraPopupInviti(r.invitiGara); mostraPopupGara(r.popupGara); mostraAvvisoRata(r.rataAp);
      if (S.area === "socio" && dropinInSospeso() && !nexiInCorso()) setTimeout(mostraDropinDaPagare, 1200);
    }).catch(() => { /* sessione scaduta: api() riporta già alla home */ });
    return;
  }
  let popupGara = null, invitiGara = null;
  try {
    const r = await api("me");
    S.utente = r.utente; S.avvisi = r.avvisi; S.richiesteNuove = r.richiesteNuove || 0; popupGara = r.popupGara; invitiGara = r.invitiGara; S.rataAp = r.rataAp || null;
  } catch (e) {
    if (!S.token) return; // sessione scaduta: già alla home
    // senza rete: si apre con il profilo salvato sul telefono (fino a 60 giorni)
    const vecchio = e && e.codice === "RETE" ? ultimaRisposta("me", {}, 60) : null;
    if (vecchio && vecchio.utente) { S.utente = vecchio.utente; S.avvisi = vecchio.avvisi; S.offlineIl = quandoRisposta("me"); await prosegui(); return; }
    impostaNav([]);
    document.getElementById("app").innerHTML = e && e.codice === "AGGIORNA" ? htmlAggiorna() : `<div class="card"><p class="errore">${h(e.message)}</p><button class="btn" data-act="riavvia">Riprova</button></div>`;
    if (e && e.codice === "AGGIORNA") aggiornaSubito();
    return;
  }
  await prosegui();
  mostraPopupInviti(invitiGara); mostraPopupGara(popupGara); mostraAvvisoRata();
}

// rata scaduta su App Palestre (da almeno 5 giorni): avviso a ogni apertura dell'app, e al rientro dopo almeno mezz'ora
let rataMostrataIl = 0;
function mostraAvvisoRata(x, tentativo = 0) {
  if (x !== undefined) S.rataAp = x || null;
  const r = S.rataAp;
  if (!r || !r.n || Date.now() - rataMostrataIl < 30 * 60000) return;
  if (document.getElementById("velo") || S.schermo === "carica" || S.schermo === "firmaDocumenti" || S.schermo === "nuovaPassword") {
    if (tentativo < 20) setTimeout(() => mostraAvvisoRata(undefined, tentativo + 1), 2500);
    return;
  }
  rataMostrataIl = Date.now();
  const data = String(r.dal || "").split("-").reverse().join("/");
  popup({
    titolo: "💳 Rata da pagare",
    corpo: `<div class="avviso warn" style="margin:0"><div>Su App Palestre risulta ${r.n === 1 ? "non pagata una rata" : `che non hai pagato ${r.n} rate`} del tuo abbonamento${r.piano ? ` <b>${h(r.piano)}</b>` : ""}: <b>${euro(r.totCent)}</b>${data ? `, ${r.n === 1 ? "scaduta" : "la prima scaduta"} il ${h(data)}` : ""}.</div></div>
      <p style="margin:0">Per metterti in regola <b>paga la rata attraverso l'app App Palestre</b>: le rate del tuo abbonamento si pagano solo lì.</p>
      <p class="small muted" style="margin:0">Se l'hai già pagata, non preoccuparti: questo avviso sparisce da solo entro qualche ora. Per dubbi chiedi allo staff.</p>`,
    piede: '<button class="btn pri full" data-act="chiudiPopup">Ho capito</button>',
  });
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && S.utente) setTimeout(() => mostraAvvisoRata(), 1500); });
async function prosegui() {
  await caricaNuova();
  if (S.area === "staff" && isStaff(S.utente)) await caricaStaff();
  if (S.area !== "staff") await cercaRinnovo();
  impostaArea();
  if (S.utente.passwordTemporanea) return vai("nuovaPassword");
  if (S.avvisi.daFirmare) return vai("firmaDocumenti");
  if (ritornoNexi) {
    const p = ritornoNexi; ritornoNexi = null;
    try { localStorage.removeItem(NEXI_IN_CORSO); } catch (e) { /* niente */ }
    return mostraEsitoPagamento(p);
  }
  const garaDopo = S.area === "socio" || linkGara ? garaInSospeso() : "";   // il link di una gara si apre anche dall'area staff
  if (garaDopo) { S.cache.gId = garaDopo.id; S.cache.gTab = "info"; S.cache.gIscrAuto = !garaDopo.link; S.cache.gIscrCat = garaDopo.cat || ""; vai("gara"); } else vai(S.home);
  setTimeout(attivaPush, 1500);
  setTimeout(controllaNuovoBadge, 2500);
  setTimeout(precarica, 3000);
  if (S.area === "socio" && S.avvisi.tess && !garaDopo) setTimeout(avvisoTessApertura, 4200);   // dopo gli altri avvisi
  setTimeout(rientroNexi, 900); // l'app era stata chiusa mentre si pagava in Safari
  if (S.area === "socio" && dropinInSospeso() && !nexiInCorso()) setTimeout(mostraDropinDaPagare, 1200);
  if (S.area === "socio" && !S.utente.soloGare && !garaDopo && !S.avvisi.masterKey && ((S.avvisi.abbonamentoScaduto && !S.avvisi.prossimoAbbonamento && !inRampa()) || S.avvisi.abbonamentoInScadenza)) mostraPopupScaduto(S.avvisi.abbonamentoScaduto ? "scaduto" : "promemoria");
}
azioni.riavvia = () => avvia();
// ── il server chiede di aggiornare l'app (file sotto la versione minima): schermata con il tasto "Aggiorna ora" ──
function htmlAggiorna() {
  return `<div class="card"><h3 style="margin:0 0 8px">È uscita una nuova versione dell'app</h3>
    <p style="margin:0">Per continuare a usare GrossBox serve aggiornarla: tocca <b>Aggiorna ora</b>, ci vogliono pochi secondi.</p>
    <button class="btn pri full" data-act="aggiornaOra" style="margin-top:14px">Aggiorna ora</button>
    <p class="small muted" id="aggiornaStato" role="status" aria-live="polite" style="margin:8px 0 0"></p>
    <button class="btn ghost full" data-act="riavvia" style="margin-top:6px">Riprova</button></div>`;
}
S.mostraAggiorna = () => {
  if (document.getElementById("aggiornaStato")) return;
  impostaNav([]);
  chiudiPopup();
  const a = document.getElementById("app");
  if (a) a.innerHTML = htmlAggiorna();
  aggiornaSubito();
};
// parte da sola (il tasto resta se non riesce); al massimo una volta ogni 10 minuti, per non ricaricare di continuo
function aggiornaSubito() {
  if (appNativa() && !appLocale()) return;   // versioni vecchie dell'app: serve lo store
  try {
    if (Date.now() - Number(localStorage.getItem("gbAggSubito") || 0) < 600000) return;
    localStorage.setItem("gbAggSubito", String(Date.now()));
  } catch (e) { return; }
  const b = document.querySelector('[data-act="aggiornaOra"]');
  if (b) azioni.aggiornaOra(b);
}
azioni.aggiornaOra = async (el) => {
  const scrivi = (t) => { const s = document.getElementById("aggiornaStato"); if (s) s.textContent = t; };
  el.disabled = true; el.textContent = "Aggiornamento…";
  try {
    // app con i file dentro: scarica la versione nuova e riparte con quella
    if (appLocale()) {
      scrivi("Scarico la nuova versione…");
      try { await controllaAggiornamento(); } catch (e) { /* si prova con lo store */ }
      const L = localStorage, pr = L.getItem("gbAggPronto");
      if (pr && pr !== window.GB_LOCALE && pr !== L.getItem("gbAggNo") && L.getItem("gbAggPercorso")) {
        scrivi("Fatto: riavvio l'app…");
        setTimeout(() => location.reload(), 400);
        return;
      }
    } else if (!appNativa()) {
      // browser: si ricarica la pagina con i file nuovi
      scrivi("Ricarico la pagina…");
      location.replace(`${location.pathname}?agg=${Date.now()}`);
      return;
    }
    // altrimenti: pagina dell'app su App Store o Google Play, dove basta toccare "Aggiorna"
    const piatt = piattaformaApp();
    const r = await api("versioniApp").catch(() => null);
    const url = r && (piatt === "ios" ? r.iosUrl : piatt === "android" ? r.androidUrl : "");
    if (url) { scrivi(`Si apre ${piatt === "ios" ? "App Store" : "Google Play"}: tocca Aggiorna, poi riapri l'app.`); window.open(url, "_blank"); }
    else scrivi("Chiudi l'app del tutto e riaprila, oppure aggiornala da App Store o Google Play.");
  } finally { el.disabled = false; el.textContent = "Aggiorna ora"; }
};

// ── Drop-in di chi non è iscritto (fino al 6/1/2027): dopo la registrazione paga l'ingresso con Nexi e la classe scelta si prenota da sola ──
const DROPIN_DOPO = "gb-dropin-dopo";
function dropinInSospeso() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(DROPIN_DOPO) || "null"); } catch (e) { d = null; }
  // 23/12/2026: il drop-in da pagare lo ricorda anche il server (altro telefono, app riaperta dalla notifica di promemoria)
  const srv = S.avvisi && S.avvisi.dropin;
  if ((!d || !d.slotId) && srv && srv.slotId) {
    d = { slotId: srv.slotId, data: srv.data, cent: srv.cent, tipo: srv.tipo, quando: srv.quando, u: S.utente && S.utente._id, t: Date.now() };
    try { localStorage.setItem(DROPIN_DOPO, JSON.stringify(d)); } catch (e) { /* niente */ }
  }
  if (!d || !d.slotId || !d.data) return null;
  if (d.data < oggi() || (S.utente && d.u && d.u !== S.utente._id)) { try { localStorage.removeItem(DROPIN_DOPO); } catch (e) { /* niente */ } return null; }
  return d;
}
function mostraDropinDaPagare() {
  const d = dropinInSospeso();
  if (!d || document.getElementById("velo")) return;
  popup({
    titolo: "Drop-in: manca il pagamento",
    corpo: `<div class="avviso info"><div>🎟️ <b>${h(d.tipo || "Classe")}</b> – ${h(d.quando || "")}<br>Il drop-in costa <b>${euro(d.cent || 1500)}</b>: paga ora con carta e la classe viene prenotata subito a tuo nome.</div></div><p class="small muted">Finché non paghi il posto non è prenotato.</p>
      <div class="campo"><label for="dropinCod">Hai il codice di un amico?</label><div class="riga" style="flex-wrap:nowrap;gap:8px"><input type="text" id="dropinCod" class="maiusc" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AMICO-…" style="flex:1;min-width:0"><button type="button" class="btn" data-act="dropinCodice">Usa</button></div></div>`,
    piede: `<button class="btn pri full" data-act="dropinPaga">Paga ${euro(d.cent || 1500)} con Nexi</button><button class="btn ghost full" data-act="dropinRinuncia">Non mi interessa più</button>`,
  });
}
azioni.dropinPaga = async (el) => {
  const testo = el.textContent;
  el.disabled = true; el.textContent = "Ti porto su Nexi…";
  try { const r = await api("pagaNexi", { piano: "dropin" }); vaiANexi(r.action, r.campi); }
  catch (e) { el.disabled = false; el.textContent = testo; toast(e.message, true); }
};
// ingresso regalato da un amico: niente pagamento, la classe scelta si prenota subito
azioni.dropinCodice = async (el) => {
  const codice = document.getElementById("dropinCod").value.trim();
  if (!codice) { toast("Scrivi il codice.", true); return; }
  el.disabled = true;
  try { const r = await api("pagaNexi", { piano: "dropin", codice }); if (!r.omaggio) throw new Error("Codice non valido."); azioni.dropinOmaggio(r); }
  catch (e) { el.disabled = false; toast(e.message, true); }
};
azioni.dropinOmaggio = (r) => { const d = dropinInSospeso(); if (!d) return false; prenotaDropinPagato(d, { attivato: true, omaggio: true, fine: r.fine }); return true; };
azioni.dropinRinuncia = () => { try { localStorage.removeItem(DROPIN_DOPO); } catch (e) { /* niente */ } if (S.avvisi) S.avvisi.dropin = null; api("dropinRinuncia").catch(() => {}); chiudiPopup(); };
// pagamento riuscito: prenota la classe scelta alla registrazione con l'ingresso appena comprato
async function prenotaDropinPagato(d, s) {
  let errore = "";
  if (s.attivato) { try { await api("prenota", { slotId: d.slotId, data: d.data }); } catch (e) { errore = e.message || "errore"; } } else errore = "l'ingresso si sta ancora attivando";
  try { localStorage.removeItem(DROPIN_DOPO); } catch (e) { /* niente */ }
  await aggiornaMe().catch(() => {});
  chiudiPopup();
  const ricevuta = s.ricevutaId ? `<button class="btn full" data-act="apriRicevuta" data-id="${s.ricevutaId}">Vedi la ricevuta</button>` : "";
  if (!errore) popup({ titolo: "Drop-in prenotato", corpo: `<div class="avviso ok">${s.omaggio ? "Ingresso gratuito attivato" : "Pagamento riuscito"}: sei prenotato a <b>${h(d.tipo || "classe")}</b> – ${h(d.quando || "")}. Ti aspettiamo!</div><p class="small muted">Porta scarpe da ginnastica e una borraccia. Per qualsiasi cosa scrivici su WhatsApp.</p>`, piede: `${ricevuta}<button class="btn pri full" data-act="chiudiPopup">Ok</button>` });
  else popup({ titolo: s.omaggio ? "Ingresso attivato" : "Pagamento riuscito", corpo: `<div class="avviso warn">${s.omaggio ? "Ingresso gratuito attivato" : "Pagamento riuscito"}, ma la classe non è stata prenotata (${h(errore)}). Il tuo ingresso è valido: scegli la classe dal palinsesto.</div>`, piede: `${ricevuta}<button class="btn pri full" data-act="vai" data-to="palinsesto">Prenota una classe</button>` });
}
function mostraEsitoPagamento(p) {
  // acquisto dal distributore (ordini GM…): si torna alla pagina del distributore
  if (/^GM/.test(String(p.codTrans || p.annullato || ""))) { vai("distributore"); return esitoVending(p); }
  // ricarica del credito (GR…): anche questa torna alla pagina del distributore
  if (/^GR/.test(String(p.codTrans || p.annullato || ""))) { vai("distributore"); return esitoRicarica(p); }
  vai(S.area === "staff" || S.utente.soloGare ? S.home : "abbonamento"); return esitoNexi(p);
}

// ── pagamento aperto in Safari dall'app per iPhone (core.js, vaiANexi) ──
function nexiInCorso() {
  let p = null;
  try { p = JSON.parse(localStorage.getItem(NEXI_IN_CORSO) || "null"); } catch (e) { p = null; }
  if (!p || !p.codTrans) return null;
  if (Date.now() - (p.t || 0) > 2 * 3600e3) { try { localStorage.removeItem(NEXI_IN_CORSO); } catch (e) { /* niente */ } return null; }
  return p;
}
// stato dell'ordine sul server (Nexi lo avvisa da sé, anche senza tornare sulla pagina dell'app)
async function ordineConcluso(id) {
  if (/^GM/.test(id)) { const o = (await api("vendingStato", { orderId: id })).ordine; return !!(o && o.stato !== "IN_ATTESA"); }
  if (/^GR/.test(id)) { const r = await api("creditoStato", { orderId: id }); return !!(r.ricarica && r.ricarica.stato !== "IN_ATTESA"); }
  const s = await api("statoNexi", { orderId: id });
  return !!(s.pagato || ["FALLITO", "ANNULLATO"].includes(s.stato));
}
let rientroInCorso = false;
async function rientroNexi() {
  if (rientroInCorso || document.visibilityState !== "visible" || !S.token || !S.utente) return;
  const p = nexiInCorso();
  if (!p) return;
  rientroInCorso = true;
  try {
    let fatto = false;
    try { fatto = await ordineConcluso(p.codTrans); } catch (e) { fatto = false; }
    if (!nexiInCorso()) return; // già gestito nel frattempo
    if (fatto) {
      try { localStorage.removeItem(NEXI_IN_CORSO); } catch (e) { /* niente */ }
      chiudiPopup();
      return mostraEsitoPagamento({ codTrans: p.codTrans });
    }
    popupNexiInCorso();
  } finally { rientroInCorso = false; }
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(rientroNexi, 600); });
azioni.nexiControlla = () => {
  const p = nexiInCorso();
  chiudiPopup();
  if (!p) return;
  try { localStorage.removeItem(NEXI_IN_CORSO); } catch (e) { /* niente */ }
  mostraEsitoPagamento({ codTrans: p.codTrans });
};
azioni.nexiChiudi = () => {
  try { localStorage.removeItem(NEXI_IN_CORSO); } catch (e) { /* niente */ }
  chiudiPopup();
};
// in Safari: la pagina ponte paga.html ha segnato che il pagamento è partito dall'app
function pagamentoDaApp(p) {
  let m = null;
  try { m = JSON.parse(localStorage.getItem("gbPagaDaApp") || "null"); } catch (e) { m = null; }
  const id = String(p.codTrans || p.annullato || "");
  if (!m || !id || m.codTrans !== id || Date.now() - (m.t || 0) > 2 * 3600e3) return false;
  try { localStorage.removeItem("gbPagaDaApp"); } catch (e) { /* niente */ }
  return true;
}
function mostraTornaNellApp(p) {
  ritornoNexi = null;
  impostaNav([]);
  const annullato = !!p.annullato || (p.esito && p.esito !== "OK");
  document.getElementById("app").innerHTML = `<section class="hero"><img src="${LOGO}" alt="GrossBox" width="220" height="137">
      <h1>${annullato ? "Pagamento non completato" : "Pagamento inviato"}</h1>
      <p>${annullato ? "Non è stato addebitato nulla." : "Grazie! Ora torna nell'app GrossBox: l'esito compare da solo."}</p></section>
    <div class="stack"><div class="avviso info"><div>Per tornare nell'app tocca «GrossBox» in alto a sinistra, oppure apri l'app GrossBox dalla schermata Home. Questa pagina di Safari puoi chiuderla.</div></div></div>`;
}
// dopo l'apertura, in sottofondo, i dati delle schermate più usate: aprendole si vedono subito (poi si aggiornano)
function precarica() {
  if (!S.utente || !S.token) return;
  const p = [];
  if (S.area === "socio") {
    if (!S.info) p.push(api("info").then((r) => { S.info = r; }));
    if (!S.cache.pag) p.push(api("mieiPagamenti").then((r) => { S.cache.pag = r; }));
    if (S.cache.mioBadge === undefined) p.push(api("mioBadge").then((r) => { S.cache.mioBadge = r; }));
    if (S.cache.mioCredito === undefined) p.push(api("mioCredito").then((r) => { S.cache.mioCredito = r; }));
  } else if (isStaff(S.utente) && !S.cache.soci) {
    p.push(api("soci").then((r) => { S.cache.soci = r.soci; S.cache.sociIl = Date.now(); if (!S.cache.fSoci) S.cache.fSoci = { q: "", f: "tutti", s: "" }; }));
  }
  // WOD della settimana: pronto prima di aprire la schermata
  const o = oggi(), g = new Date(`${o}T12:00:00Z`).getUTCDay(), lun = addGiorni(o, g === 0 ? -6 : 1 - g);
  if (S.area === "socio" && !S.cache.wodS) p.push(api("wodSoci", { dal: lun }).then((r) => { if (!S.cache.wodS) { S.cache.wodSDal = S.cache.wodSDal || lun; if (S.cache.wodSDal === lun) S.cache.wodS = r; } }));
  if (S.area === "staff" && !S.cache.wod && ["admin", "coach"].includes(S.utente.ruolo)) p.push(api("wodSettimana", { dal: lun }).then((r) => { if (!S.cache.wod) { S.cache.wodDal = S.cache.wodDal || lun; if (S.cache.wodDal === lun) S.cache.wod = r; } }));
  p.forEach((x) => x.catch(() => { /* si caricheranno aprendo la schermata */ }));
}
function mostraBloccoBio(errore) {
  impostaNav([]);
  const i = bioInfo() || {}, come = bioNome(i.tipo);
  document.getElementById("app").innerHTML = `<section class="hero"><img src="${LOGO}" alt="GrossBox" width="220" height="137">
      <h1>Ciao${i.nome ? ` ${h(i.nome)}` : ""}</h1><p>Sblocca l'app con ${h(come)}.</p></section>
    <div class="stack">${errore ? `<p class="errore" role="alert">${h(errore)}</p>` : ""}
      <button class="btn pri full" data-act="sbloccaBio">Sblocca con ${h(come)}</button>
      <button class="btn ghost full" data-act="esci">Entra con email e password</button></div>`;
  if (!errore) setTimeout(() => azioni.sbloccaBio(), 300);
}
azioni.sbloccaBio = async () => {
  try { await bioVerifica("Sblocca GrossBox"); } catch (e) { return mostraBloccoBio("Non riconosciuto: riprova oppure entra con email e password."); }
  S.bioSbloccato = true;
  await avvia();
};

export async function aggiornaMe() {
  const r = await api("me");
  S.utente = r.utente; S.avvisi = r.avvisi; S.wallet = r.wallet || {}; S.certDaVerificare = r.certDaVerificare || 0; S.daApprovare = r.daApprovare; S.richiesteNuove = r.richiesteNuove || 0; // undefined finché il server non gestisce l'approvazione
  mostraPopupInviti(r.invitiGara); mostraPopupGara(r.popupGara); mostraAvvisoRata(r.rataAp);
  rinnovoNoto = null; // dopo un pagamento può essercene uno nuovo
  if (S.area !== "staff") await cercaRinnovo();
  impostaArea();
  tokenWidget();
}

// ── esito del pagamento al ritorno da Nexi ──
async function esitoNexi(p) {
  if (p.annullato) {
    popup({ titolo: "Pagamento annullato", corpo: '<div class="avviso info">Non è stato addebitato nulla. Puoi riprovare quando vuoi.</div>', piede: '<button class="btn pri full" data-act="chiudiPopup">Ok</button>' });
    return;
  }
  const orderId = p.codTrans;
  const corpo = popup({ titolo: "Verifica pagamento", chiudibile: false, corpo: '<div class="carica"><div class="spinner"></div></div><p class="center muted">Sto controllando il pagamento, attendi qualche secondo…</p>' });
  let tentativi = 0;
  const controlla = async () => {
    tentativi++;
    let s;
    try { s = await api("statoNexi", { orderId, params: p }); } catch (e) { s = { errore: e.message }; }
    if (s.pagato && s.garaId && (s.attivato || tentativi >= 6)) {
      chiudiPopup();
      popup({
        titolo: "Iscrizione confermata",
        corpo: '<div class="avviso ok">Pagamento riuscito: sei iscritto alla competizione. Ci vediamo in gara! 🏆</div>',
        piede: `${s.ricevutaId ? `<button class="btn full" data-act="apriRicevuta" data-id="${s.ricevutaId}">Vedi la ricevuta</button>` : ""}<button class="btn pri full" data-act="garaApri" data-id="${s.garaId}">Vai alla gara</button>`,
      });
      return;
    }
    if (s.pagato && (s.attivato || tentativi >= 6)) {
      const dropin = !s.rata && dropinInSospeso();
      if (dropin) return prenotaDropinPagato(dropin, s);
      await aggiornaMe().catch(() => {});
      chiudiPopup();
      // On-Ramp appena comprato: si sceglie subito quando venire (onramp.js)
      const rampa = !s.rata && (((S.avvisi || {}).personal || {}).dettagli || []).find((x) => x.onramp && x.dispoAttiva && !x.dispo && !(x.usati || 0));
      popup({
        titolo: "Pagamento riuscito",
        corpo: `<div class="avviso ok">${s.rata ? `Rata ${s.rata} pagata, grazie! ${s.attivato ? "Trovi la ricevuta in Abbonamento." : "La ricevuta arriva tra pochi istanti."}` : s.attivato ? "Il tuo abbonamento è attivo. Riceverai la conferma su WhatsApp." : "Pagamento ricevuto: l'abbonamento si attiva tra pochi istanti."}</div>`,
        piede: `${s.ricevutaId ? `<button class="btn full" data-act="apriRicevuta" data-id="${s.ricevutaId}">Vedi la ricevuta</button>` : ""}${rampa ? `<button class="btn pri full" data-act="orApri" data-id="${h(rampa.id)}">Scegli quando puoi venire</button>` : `<button class="btn pri full" data-act="vai" data-to="palinsesto">Prenota una classe</button>`}`,
      });
      return;
    }
    if (s.stato === "FALLITO" || s.stato === "ANNULLATO") {
      chiudiPopup();
      popup({ titolo: s.stato === "ANNULLATO" ? "Pagamento annullato" : "Pagamento non riuscito", corpo: '<div class="avviso bad">Non è stato addebitato nulla. Puoi riprovare.</div>', piede: '<button class="btn pri full" data-act="vai" data-to="abbonamento">Torna all\'abbonamento</button>' });
      return;
    }
    if (tentativi < 12) return setTimeout(controlla, 2500);
    chiudiPopup();
    popup({ titolo: "Pagamento in verifica", corpo: '<div class="avviso warn">Non ho ancora la conferma del pagamento. Se hai completato il pagamento, l\'abbonamento si attiverà da solo: ricontrolla tra qualche minuto. In caso di dubbi scrivi allo staff.</div>', piede: '<button class="btn pri full" data-act="chiudiPopup">Ok</button>' });
  };
  if (corpo) controlla();
}

// ── password temporanea: va cambiata al primo accesso ──
schermi.nuovaPassword = {
  titolo: "Nuova password", nav: false,
  html: () => `<div class="card"><h2>Scegli la tua password</h2><p class="muted">Stai usando una password temporanea: sceglierne una tua.</p>
    <form class="form" data-form="nuovaPassword">
      <label class="campo">Password temporanea<input type="password" name="attuale" autocomplete="current-password" required></label>
      <label class="campo">Nuova password <small>(almeno 8 caratteri)</small><input type="password" name="nuova" minlength="8" autocomplete="new-password" required></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form></div>`,
};
moduliInvio.nuovaPassword = async (f, d) => { await api("cambiaPassword", { ...d, bio: (bioInfo() || {}).id || "" }); toast("Password aggiornata"); await avvia(); };

// ── regolamento o privacy aggiornati: nuova firma ──
let pad = null;
schermi.firmaDocumenti = {
  titolo: "Regolamento", nav: false,
  carica: async () => { S.info = await api("info"); },
  html: () => {
    const reg = S.info.regolamento, pr = S.info.privacy, u = S.utente || {}, c = u.consensi || {};
    const mancanti = reg && reg.testo ? campiDocumento(reg.testo).filter((k) => !u[k] && !(k === "codiceFiscale" && u.senzaCf)) : [];
    // minorenne: firma il genitore o tutore, con i suoi dati e lo scarico di responsabilità
    const min = eMinorenne(u.dataNascita) ? S.info.minori : null, g = u.genitore || null;
    const stessaRes = !g || (g.via === u.via && g.citta === u.citta && g.cap === u.cap);
    return `<div class="avviso warn">${u.firmatoIl ? "Il regolamento o l'informativa privacy sono stati aggiornati: leggili e firma di nuovo per continuare." : "Prima di iniziare leggi e firma i moduli dell'associazione."}</div>
    <div class="card"><h2>Regolamento</h2><div class="testo-lungo doc" id="docFirma">${reg ? (reg.testo ? htmlDocumento(reg.testo, u) : "Regolamento in allegato (PDF).") : "—"}</div>
    ${reg && reg.pdf ? '<button class="btn sm" data-act="apriDocPdf" data-tipo="regolamento">Apri il PDF</button>' : ""}</div>
    <div class="card"><h2>Privacy</h2><div class="testo-lungo">${pr ? h(pr.testo || "Informativa in allegato (PDF).") : "—"}</div>
    ${pr && pr.pdf ? '<button class="btn sm" data-act="apriDocPdf" data-tipo="privacy">Apri il PDF</button>' : ""}
    <form class="form" data-form="firmaDocumenti" id="formFirma">
      ${mancanti.length ? `<div class="card" style="margin:0"><h3>Completa i tuoi dati</h3><p class="small muted">Servono per compilare i moduli: compaiono subito nel testo qui sopra.</p>
        ${mancanti.map((k) => campoMancante(k)).join("")}</div>` : ""}
      ${min ? `<div class="card" style="margin:0"><h3>Genitore o tutore</h3><p class="small muted">${h(u.nome || "L'atleta")} è minorenne: i moduli li firma il genitore o tutore. ${g ? "Controlla i dati e correggili se serve." : "Inserisci i suoi dati: compaiono subito nello scarico qui sotto."}</p>
        ${htmlCampiGenitore(g || {}, stessaRes)}</div>
      <div class="card" style="margin:0"><h3>Scarico di responsabilità per il minore</h3><div class="testo-lungo doc" id="docMin">${min.testo ? htmlDocumento(min.testo, conGenitore(u, g)) : "Modulo in allegato (PDF)."}</div>
        ${min.pdf ? '<button class="btn sm" type="button" data-act="apriDocPdf" data-tipo="minori">Apri il PDF</button>' : ""}
        <fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:6px">Utilizzo delle immagini del minore (foto e video del box)</legend>
          <label class="check"><input type="radio" name="immaginiMinore" value="AUTORIZZO" required ${c.immagini === true && g ? "checked" : ""}><span>Autorizzo</span></label>
          <label class="check"><input type="radio" name="immaginiMinore" value="NON AUTORIZZO" ${c.immagini === false ? "checked" : ""}><span>Non autorizzo</span></label></fieldset>
        <label class="check"><input type="checkbox" name="accettaMinori" required><span>Come genitore o tutore, ho letto e accetto lo scarico di responsabilità per il minore</span></label></div>` : ""}
      <label class="check"><input type="checkbox" name="datiPersonali" checked required><span>Trattamento dei dati personali per iscrizione, tesseramento e abbonamento <b>(obbligatorio)</b></span></label>
      <label class="check"><input type="checkbox" name="datiSanitari" checked required><span>Trattamento dei dati sanitari (certificato medico) <b>(obbligatorio)</b></span></label>
      <label class="check"><input type="checkbox" name="comunicazioni" ${c.comunicazioni ? "checked" : ""}><span>Comunicazioni su eventi e promozioni (facoltativo)</span></label>
      <label class="check"><input type="checkbox" name="accetta" required><span>Ho letto e accetto il regolamento della struttura</span></label>
      <div><div class="firma-box" id="firma2"><canvas></canvas><div class="segno"></div><div class="lbl">${min ? "Firma del genitore o tutore" : "Firma qui"}</div></div><button class="link" type="button" data-act="cancellaFirma2">Cancella e rifai</button></div>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Firma e continua</button></form></div>`;
  },
  dopo: () => {
    pad = padFirma(document.getElementById("firma2"));
    const form = document.getElementById("formFirma");
    collegaCampiDoc(form, document.getElementById("docFirma"));
    collegaCampiDoc(form, document.getElementById("docMin"));
    collegaResidenzaGenitore(form);
  },
};
const CAMPI_COMPLETA = {
  codiceFiscale: ["Codice fiscale", 'type="text" class="maiusc" maxlength="16" autocapitalize="characters" autocomplete="off"'],
  dataNascita: ["Data di nascita", 'type="date"'],
  luogoNascita: ["Luogo di nascita", 'type="text"'],
  via: ["Via e numero civico", 'type="text" autocomplete="address-line1"'],
  citta: ["Città", 'type="text" autocomplete="address-level2"'],
  cap: ["CAP", 'type="text" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code"'],
  provincia: ["Provincia (sigla)", 'type="text" class="maiusc" maxlength="2" pattern="[A-Za-z]{2}" placeholder="PD"'],
  telefono: ["Cellulare", 'type="tel" inputmode="tel" autocomplete="tel"'],
};
function campoMancante(k) {
  const c = CAMPI_COMPLETA[k];
  return c ? `<label class="campo">${c[0]}<input name="${k}" ${c[1]} required></label>${k === "codiceFiscale" ? htmlSenzaCf("codiceFiscale", "senzaCf", false) : ""}` : "";
}
azioni.cancellaFirma2 = () => pad && pad.pulisci();
moduliInvio.firmaDocumenti = async (f, d) => {
  if (pad.vuota()) throw new Error("Manca la firma.");
  const completa = {};
  Object.keys(CAMPI_COMPLETA).forEach((k) => { if (d[k] !== undefined && d[k] !== "") completa[k] = k === "codiceFiscale" || k === "provincia" ? String(d[k]).toUpperCase() : d[k]; });
  if (d.senzaCf) completa.senzaCf = true;
  const extra = {};
  if (eMinorenne((S.utente || {}).dataNascita || completa.dataNascita)) {
    const u = { ...(S.utente || {}), ...completa }, g = genitoreDaForm(d);
    if (!g.senzaCf && !/^[A-Z0-9]{16}$/.test(g.codiceFiscale)) throw new Error("Il codice fiscale del genitore ha 16 caratteri.");
    if (eMinorenne(g.dataNascita)) throw new Error("Chi firma come genitore o tutore deve essere maggiorenne.");
    if (d.gStessaRes) Object.assign(g, { via: u.via, citta: u.citta, cap: u.cap, provincia: u.provincia });
    if (!d.immaginiMinore) throw new Error("Indica se autorizzi l'utilizzo delle immagini del minore.");
    if (!d.accettaMinori) throw new Error("Il genitore deve accettare lo scarico di responsabilità per il minore.");
    Object.assign(extra, { genitore: g, accettaMinori: true, immaginiMinore: d.immaginiMinore === "AUTORIZZO" });
  }
  await api("firmaDocumenti", { firma: pad.png(), accettaRegolamento: !!d.accetta, completa, consensi: { datiPersonali: !!d.datiPersonali, datiSanitari: !!d.datiSanitari, comunicazioni: !!d.comunicazioni }, ...extra });
  toast("Grazie, firma registrata");
  await avvia();
};

azioni.esci = async () => {
  disattivaPush();
  try { await api("logout"); } catch (e) {}
  salvaToken(null); S.utente = null; S.avvisi = null; S.cache = {};
  impostaNav([]); vai("home");
};
azioni.cambiaArea = async (el) => {
  salvaArea(el.dataset.area);
  S.cache = {};
  if (el.dataset.area === "staff") await caricaStaff();
  try { await aggiornaMe(); } catch (e) { impostaArea(); }
  vai(S.home);
};

// Cambio area per lo staff: ultima voce in basso a destra (core.js, disegnaChrome). Tenendola premuta si apre
// la finestra per scegliere area staff o area utente; un tocco breve ricorda come si fa.
function menuCambioArea() {
  const voce = (area, nome, sotto) => `<button class="btn full ${S.area === area ? "pri" : ""}" style="flex-direction:column;gap:2px;padding:12px" data-act="cambiaArea" data-area="${area}"><span>${nome}${S.area === area ? " · sei qui" : ""}</span><span class="tiny" style="font-weight:400">${sotto}</span></button>`;
  popup({ titolo: "Passa all'area",
    corpo: `<div class="stack" style="gap:10px">${voce("staff", "Area staff", "Palinsesto, utenti, cassa e gestione")}${voce("socio", "Area utente", "Prenota le tue classi, abbonamento e profilo")}</div>` });
}
let timerCambio = null, cambioFatto = false;
const pulsanteCambio = (t) => (t && t.closest ? t.closest(".nav button.cambioArea") : null);
const fermaCambio = () => { clearTimeout(timerCambio); document.querySelectorAll(".nav button.cambioArea.premuto").forEach((b) => b.classList.remove("premuto")); };
document.addEventListener("pointerdown", (e) => {
  const b = pulsanteCambio(e.target);
  fermaCambio();
  cambioFatto = false;
  if (!b || !isStaff(S.utente)) return;
  b.classList.add("premuto"); bloccaSelezione();
  timerCambio = setTimeout(() => { cambioFatto = true; b.classList.remove("premuto"); vibra("MEDIUM"); menuCambioArea(); }, 550);
});
["pointerup", "pointercancel", "pointerleave"].forEach((t) => document.addEventListener(t, fermaCambio));
document.addEventListener("pointermove", (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) fermaCambio(); });
document.addEventListener("click", (e) => {
  const b = pulsanteCambio(e.target);
  if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (cambioFatto) { cambioFatto = false; return; }
  toast("Tieni premuto per scegliere l'area staff o l'area utente");
}, true);
document.addEventListener("contextmenu", (e) => { if (pulsanteCambio(e.target)) e.preventDefault(); });

// ── Notifiche push: solo nell'app iPhone (Capacitor). Il telefono si collega all'utente sul server (OneSignal). ──
// piattaforma dell'app installata: "ios", "android" oppure "" (sito nel browser)
const piattaformaApp = () => {
  const C = window.Capacitor;
  if (!C || typeof C.nativePromise !== "function") return "";
  if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.bridge) return "ios";
  if (window.androidBridge) return "android";
  return "";
};
const appNativa = () => !!piattaformaApp();
const pushNativo = (metodo, opz = {}) => window.Capacitor.nativePromise("PushNotifications", metodo, opz);
let pushAscolto = false;
async function attivaPush() {
  try {
    if (!appNativa() || !S.token || !S.utente) return;
    let perm = await pushNativo("checkPermissions");
    if (perm.receive === "prompt" || perm.receive === "prompt-with-rationale") perm = await pushNativo("requestPermissions");
    if (perm.receive !== "granted") return;
    if (!pushAscolto) {
      pushAscolto = true;
      const C = window.Capacitor;
      C.nativeCallback("PushNotifications", "addListener", { eventName: "registration" }, (r) => {
        const t = r && r.value;
        if (!t || !S.token || !S.utente) return;
        const chiave = `${S.utente._id}:${t}:${new Date().toISOString().slice(0, 7)}`;
        let prima = ""; try { prima = localStorage.getItem("gb_push") || ""; } catch (e) {}
        if (prima === chiave) return;
        api("registraPush", { tokenApns: t, piattaforma: piattaformaApp() }).then(() => { try { localStorage.setItem("gb_push", chiave); } catch (e) {} }).catch(() => {});
      });
      C.nativeCallback("PushNotifications", "addListener", { eventName: "pushNotificationActionPerformed" }, (r) => {
        const d = (r && r.notification && r.notification.data) || {};
        const dati = (d.custom && d.custom.a) || d;
        // notifiche per lo staff (nuovo iscritto, certificato da verificare): si apre l'area staff sulla schermata giusta
        if (dati.area === "staff" && dati.schermo && S.utente && isStaff(S.utente)) {
          (async () => {
            if (S.area !== "staff") { salvaArea("staff"); S.cache = {}; }
            await caricaStaff();
            impostaArea();
            if (schermi[dati.schermo]) vai(dati.schermo, dati.id ? { id: String(dati.id) } : {});
          })().catch(() => {});
          return;
        }
        // promemoria del drop-in da pagare (23/12/2026): si apre la finestra per pagare
        if (dati.dropin && S.utente) {
          if (S.area === "staff") { salvaArea("socio"); impostaArea(); }
          aggiornaMe().catch(() => {}).then(() => setTimeout(mostraDropinDaPagare, 600));
          return;
        }
        if (dati.schermo && S.utente && schermi[dati.schermo]) {
          if (S.area === "staff") { salvaArea("socio"); impostaArea(); }
          vai(dati.schermo);
        }
      });
    }
    await pushNativo("register");
  } catch (e) { console.warn("Notifiche push", e); }
}
// Android: il tasto "indietro" del telefono chiude i popup e torna alla schermata precedente invece di uscire
if (piattaformaApp() === "android") {
  try {
    window.Capacitor.nativeCallback("App", "addListener", { eventName: "backButton" }, () => {
      const velo = document.getElementById("velo");
      if (velo) { if (velo.querySelector(".chiudi")) chiudiPopup(); return; }
      const sch = schermi[S.schermo];
      const home = S.home || "home";
      if (S.schermo && S.schermo !== home && schermi[home]) return vai(sch && sch.indietro && schermi[sch.indietro] ? sch.indietro : home);
      window.Capacitor.nativePromise("App", "exitApp", {}).catch(() => {});
    });
  } catch (e) { console.warn("Tasto indietro", e); }
}
// ── aggiornamenti da soli (29/12/2026): nessun avviso e nessun tasto ──
// L'app iPhone/Android scarica la versione nuova in sottofondo; nel browser basta ricaricare la pagina.
// Si passa alla versione nuova all'apertura dell'app, oppure quando ci si torna dopo almeno 3 minuti: mai mentre
// la si sta usando, con una finestra aperta, con un modulo iniziato o con un pagamento in corso.
const ASSENZA_MIN = 3 * 60000;
let ultimoControllo = 0, uscitaIl = 0, webNuova = "";
const versioneQui = () => window.GB_LOCALE || ((document.querySelector('script[src*="/app.js"]') || {}).src || "").split("v=")[1] || "";
function versionePronta() {
  try {
    if (!appLocale()) return webNuova;
    const L = localStorage, pr = L.getItem("gbAggPronto");
    return pr && pr !== window.GB_LOCALE && pr !== L.getItem("gbAggNo") && L.getItem("gbAggPercorso") ? pr : "";
  } catch (e) { return ""; }
}
async function cercaNuovaVersione() {
  ultimoControllo = Date.now();
  if (appLocale()) { try { await controllaAggiornamento(); } catch (e) { /* niente */ } }
  else {
    try {
      const t = await (await fetch(`/index.html?nc=${Date.now()}`, { cache: "no-store" })).text();
      const v = (t.match(/\/app\.js\?v=([\w-]+)/) || [])[1] || "";
      webNuova = v && versioneQui() && v !== versioneQui() ? v : "";
    } catch (e) { /* senza rete: si riprova al rientro */ }
  }
  controllaStore();
}
// qualcosa a metà: finestra aperta, campo attivo o modulo con dati scritti, pagamento o apertura della porta in corso
function occupato() {
  if (document.getElementById("velo") || nexiInCorso()) return true;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
  return [...document.querySelectorAll("#app input, #app textarea, #app select, #app canvas")].some((c) => (c.tagName === "CANVAS" ? !!c.closest("form") : c.tagName === "SELECT" ? [...c.options].some((o) => o.selected !== o.defaultSelected) && c.options[0] && !c.options[0].selected
    : c.type === "checkbox" || c.type === "radio" ? c.checked !== c.defaultChecked : c.type === "file" ? c.files.length > 0 : c.type !== "hidden" && c.value !== c.defaultValue));
}
function aggiornaDaSolo(assenza) {
  const v = versionePronta();
  if (!v || assenza < ASSENZA_MIN || occupato()) return false;
  try {
    // un solo tentativo ogni 6 ore per versione: se il cambio non riesce non si ricarica di continuo
    const [pv, quando] = String(localStorage.getItem("gbAggAuto") || "").split("|");
    if (pv === v && Date.now() - Number(quando || 0) < 6 * 3600e3) return false;
    localStorage.setItem("gbAggAuto", `${v}|${Date.now()}`);
  } catch (e) { return false; }
  location.reload();
  return true;
}
function rientro() {
  const assenza = uscitaIl ? Date.now() - uscitaIl : 0;
  uscitaIl = 0;
  if (aggiornaDaSolo(assenza)) return;
  if (Date.now() - ultimoControllo > 5 * 60000) setTimeout(() => cercaNuovaVersione().then(() => { if (!appLocale() && assenza >= ASSENZA_MIN) aggiornaDaSolo(assenza); }), 300);
}
// app installata più vecchia di quella pubblicata su App Store / Google Play: avviso con il tasto che apre
// la pagina dell'app nello store, dove basta premere "Aggiorna". "Più tardi" lo nasconde per un giorno.
const confrontaVer = (a, b) => {
  const x = String(a).split(".").map(Number), y = String(b).split(".").map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
};
const VER_RE = /^\d+(\.\d+){0,3}$/;
async function controllaStore() {
  try {
    const C = window.Capacitor;
    if (!appNativa() || typeof C.getPlatform !== "function") return;
    const piatt = C.getPlatform();
    if (piatt !== "ios" && piatt !== "android") return;
    const info = await C.nativePromise("App", "getInfo");
    const mia = String((info && info.version) || "").trim();
    if (!VER_RE.test(mia)) return;
    const r = await api("versioniApp");
    if (!r || r.attivo === false) return;
    const nuova = String(r[piatt] || "").trim();
    if (!VER_RE.test(nuova) || confrontaVer(nuova, mia) <= 0) return;
    // di solito il telefono si aggiorna da solo dallo store: l'avviso esce solo a chi dopo 7 giorni ha ancora la versione vecchia
    const [vv, vista] = String(localStorage.getItem("gbStoreVista") || "").split("|");
    if (vv !== nuova) { localStorage.setItem("gbStoreVista", `${nuova}|${Date.now()}`); return; }
    if (Date.now() - Number(vista || 0) < 7 * 24 * 3600e3) return;
    const [nv, quando] = String(localStorage.getItem("gbStoreNo") || "").split("|");
    if (nv === nuova && Date.now() - Number(quando || 0) < 24 * 3600e3) return;
    avvisoStore(piatt, nuova, piatt === "ios" ? r.iosUrl : r.androidUrl);
  } catch (e) { /* niente */ }
}
function avvisoStore(piatt, nuova, url) {
  if (!url || document.getElementById("gbStore")) return;
  const d = document.createElement("div");
  d.id = "gbStore";
  d.setAttribute("role", "status");
  d.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom, 0px) + 78px);z-index:9000;display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:var(--raised,#202020);border:1px solid var(--acc,#fd7205);box-shadow:0 6px 24px rgba(0,0,0,.5)";
  d.innerHTML = `<span style="flex:1;font-size:14px">È disponibile la versione ${h(nuova)} dell'app su ${piatt === "ios" ? "App Store" : "Google Play"}</span><button type="button" class="btn sm pri" style="flex:none">Aggiorna</button><button type="button" class="btn sm ghost" style="flex:none" aria-label="Più tardi">✕</button>`;
  const [agg, chiudi] = d.querySelectorAll("button");
  agg.onclick = () => { window.open(url, "_blank"); d.remove(); };
  chiudi.onclick = () => { try { localStorage.setItem("gbStoreNo", `${nuova}|${Date.now()}`); } catch (e) { /* niente */ } d.remove(); };
  document.body.appendChild(d);
}
if (appNativa()) {
  try {
    window.Capacitor.nativeCallback("App", "addListener", { eventName: "appStateChange" }, (x) => { if (x && x.isActive) rientro(); else if (!uscitaIl) uscitaIl = Date.now(); });
  } catch (e) { console.warn("Ritorno nell'app", e); }
} else document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") rientro(); else if (!uscitaIl) uscitaIl = Date.now(); });
function disattivaPush() {
  if (!appNativa()) return;
  try { localStorage.removeItem("gb_push"); } catch (e) {}
  pushNativo("unregister").catch(() => {});
}

export { euro, render };

// Service worker non usato: l'app si aggiunge alla Home dal browser (manifest).
avvia();
// salvo l'indirizzo diretto del logo per le prossime aperture
setTimeout(() => {
  api("aspetto").then((r) => { if (r.url && r.url.logo) localStorage.setItem("gb_logo_url", JSON.stringify(r.url)); }).catch(() => {});
}, 4000);
