// GrossBox App – Distributore: compra dall'app davanti al distributore (digiti il numero del prodotto, paghi con il credito o con Nexi
// e la spirale lo fa scendere), ricarica del credito con la promozione, bonus giornaliero dei coach e, per lo staff, stato del
// collegamento, giacenze delle spirali, ordini da sistemare, credito e impostazioni.
import { S, api, apiVeloce, ultimaRisposta, h, schermi, azioni, moduliInvio, vai, ridisegna, ridisegnaChrome, toast, popup, chiudiPopup, conferma, esegui, euro, dataIt, posizioneTelefono, vaiANexi, icona } from "/core.js?v=20261224i";

const staffArea = () => S.area === "staff";
const STATI = {
  IN_ATTESA: ["In attesa di pagamento", ""], PAGATO: ["Pagato, apertura in corso", "warn"], EROGATO: ["Ritirato", "ok"],
  ERRORE_EROGAZIONE: ["Non erogato", "bad"], DA_VERIFICARE: ["Da verificare", "warn"], RIMBORSATO: ["Rimborsato", ""], RISOLTO: ["Risolto", "ok"],
  ANNULLATO: ["Annullato", ""], FALLITO: ["Pagamento non riuscito", ""],
};
const badge = (s) => `<span class="badge ${STATI[s] ? STATI[s][1] : ""}">${h(STATI[s] ? STATI[s][0] : s)}</span>`;
const ora = (d) => (d ? new Date(d).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "");
const attendi = (ms) => new Promise((r) => setTimeout(r, ms));
const prezzo = (o) => (o.prezzoCent !== undefined ? o.prezzoCent : o.importoCent);
// come è stato pagato un ordine: carta, credito, bonus coach
const comePagato = (o) => [o.creditoCent ? "credito" : "", o.bonusCent ? "bonus coach" : "", o.importoCent ? "carta" : ""].filter(Boolean).join(" + ");
// quanto del prezzo copre il bonus coach di oggi e quanto resta da pagare
const coperture = (c, prezzoCent) => {
  const bonusUso = c.bonus ? Math.min(c.bonus.restoCent, prezzoCent) : 0;
  return { bonusUso, resto: prezzoCent - bonusUso, saldo: c.credito ? c.credito.saldoCent : 0 };
};
const nomeMov = (m) => (String(m.orderId || "").startsWith("REGALO-") ? "Bonus compleanno" : TIPI_MOV[m.tipo] || m.tipo);
const TIPI_MOV = { RICARICA: "Ricarica", SPESA: "Distributore", RIMBORSO: "Rimborso", RETTIFICA: "Rettifica" };

// ── compra ──
// 26/12/2026: il catalogo si vede subito con gli ultimi dati salvati e si aggiorna da solo (il portale del distributore impiega quasi 2 secondi)
function catalogoSalvato() {
  S.cache.vNum = "";
  const c = ultimaRisposta("vendingCatalogo", {}, 0.5);
  if (!c || !c.disponibile) return false;
  S.cache.vC = c;
  return true;
}
async function caricaCatalogo() {
  const p = api("vendingCatalogo");
  S.cache.vCattesa = p;
  try { S.cache.vC = await p; } finally { if (S.cache.vCattesa === p) S.cache.vCattesa = null; }
}
const prezzoVend = (n, k) => { const c = S.cache.vC || {}, x = n ? (c.spirali || []).find((y) => y.n === Number(n)) : (c.prodotti || []).find((y) => y.key === k); return c.disponibile && x && x.disponibili > 0 ? x.prezzoCent : null; };
// prima di pagare si aspettano i dati nuovi: se intanto prezzo o disponibilità sono cambiati ci si ferma
async function controllaPrezzoVend(n, k) {
  if (!S.cache.vCattesa) return;
  const prima = prezzoVend(n, k);
  await S.cache.vCattesa.catch(() => {});
  if (prezzoVend(n, k) === prima) return;
  chiudiPopup(); ridisegna();
  throw new Error("Prezzo o disponibilità sono appena cambiati: ricontrolla e riprova.");
}
schermi.distributore = {
  titolo: "Distributore",
  get tab() { return staffArea() ? "altro" : "altroSocio"; },
  get indietro() { return staffArea() ? (S.cache.vG ? "distributoreGestione" : "altro") : "altroSocio"; },
  pronto: catalogoSalvato,
  carica: caricaCatalogo,
  html: () => {
    const c = S.cache.vC;
    const miei = (c.miei || []).length ? `<h3 style="margin:18px 0 8px">I tuoi ultimi acquisti</h3><div class="lista">${c.miei.map((o) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(o.prodotto)} · ${euro(prezzo(o))}</b><span class="small muted">${ora(o.il)} · n. ${o.cassetto}${comePagato(o) ? ` · ${comePagato(o)}` : ""}</span></div>${badge(o.stato)}</div>`).join("")}</div>` : "";
    const cred = htmlCredito(c);
    const fuori = !c.disponibile ? `<div class="avviso warn"><div>${h(c.motivo || "Il distributore non è disponibile in questo momento.")}${c.ricollega ? '<br><button class="btn pri sm" data-act="vendCollega" style="margin-top:8px">Ricollega il distributore</button>' : ""}</div></div>` : "";
    const info = '<div class="avviso info"><div>Digita il <b>numero del prodotto</b> che vedi sul distributore, paga con il credito o con la carta e la spirale lo fa scendere. <b>Devi essere davanti al distributore</b>: l\'app controlla la posizione come per la porta.</div></div>';
    if (!c.disponibile) return cred + info + fuori + miei;
    const sp = c.spirali || [];
    const elenco = sp.length ? `<details class="card tsElenco"><summary>Non trovi il numero? Elenco dei prodotti</summary><div class="lista" style="margin-top:8px">${sp.map((x) => `<button class="el" data-act="vendNumero" data-n="${x.n}" ${x.disponibili ? "" : "disabled"} style="opacity:${x.disponibili ? 1 : 0.55}"><span class="badge" style="min-width:38px;text-align:center">${x.n}</span><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${euro(x.prezzoCent)} · ${x.disponibili ? `${x.disponibili} ${x.disponibili === 1 ? "disponibile" : "disponibili"}` : "esaurito"}</span></div></button>`).join("")}</div></details>` : "";
    return `${cred}${info}<div class="card tastierino">${htmlTastierino()}</div>${elenco}${miei}`;
  },
};
// ── credito nell'app e bonus coach ──
function htmlCredito(c) {
  const cr = c.credito, b = c.bonus;
  if (!cr) return "";
  const promo = cr.promoPerc ? `<span class="badge ok">+${cr.promoPerc}% su ogni ricarica</span>` : "";
  const bonus = b ? `<div class="riga tra" style="margin-top:10px;padding-top:10px;border-top:1px solid var(--bordo,rgba(255,255,255,.08))"><div><b>Bonus coach di oggi</b><br><span class="small muted">${euro(b.totaleCent)} al giorno, si azzera a mezzanotte</span></div><div class="big" style="color:${b.restoCent ? "var(--acc)" : "inherit"}">${euro(b.restoCent)}</div></div>` : "";
  const mov = (cr.movimenti || []).length ? `<details style="margin-top:10px"><summary class="small">Ultimi movimenti</summary><div class="lista" style="margin-top:6px">${cr.movimenti.map((m) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(nomeMov(m))}</b><span class="small muted">${ora(m.il)}${m.dettaglio ? ` · ${h(m.dettaglio)}` : ""}${m.tipo === "RICARICA" ? ` · pagati ${euro(m.pagatoCent)}${m.promoCent ? `, +${euro(m.promoCent)} promo` : ""}` : ""}</span></div><b style="white-space:nowrap;color:${m.cent > 0 ? "var(--ok,#3ecf8e)" : "inherit"}">${m.cent > 0 ? "+" : "−"}${euro(Math.abs(m.cent))}</b></div>`).join("")}</div></details>` : "";
  return `<div class="card"><div class="riga tra" style="gap:10px"><div><span class="small muted">Il tuo credito</span><div class="big">${euro(cr.saldoCent)}</div></div><button class="btn pri sm" data-act="vendRicarica">Ricarica</button></div>
    ${promo ? `<div style="margin-top:8px">${promo}</div>` : ""}${bonus}${mov}</div>`;
}
azioni.vendRicarica = () => {
  const cr = (S.cache.vC && S.cache.vC.credito) || (S.cache.mioCredito && S.cache.mioCredito.credito);
  if (!cr) return;
  popup({
    titolo: "Ricarica il credito",
    corpo: `<p class="small muted" style="margin:0 0 10px">Paghi con la carta e il credito si usa per comprare al distributore dall'app, senza pagare ogni volta.${cr.promoPerc ? ` <b>Promozione: +${cr.promoPerc}% di credito in più</b> su ogni ricarica.` : ""}</p>
      <div class="stack" style="gap:8px">${cr.tagli.map((t) => `<button class="btn full" data-act="vendRicaricaPaga" data-c="${t.pagatoCent}" style="justify-content:space-between;display:flex"><span>Paghi <b>${euro(t.pagatoCent)}</b></span><span>ricevi <b style="color:var(--acc)">${euro(t.creditoCent)}</b>${t.creditoCent > t.pagatoCent ? ` <span class="small muted">(+${euro(t.creditoCent - t.pagatoCent)})</span>` : ""}</span></button>`).join("")}</div>`,
  });
};
azioni.vendRicaricaPaga = (el) => esegui(el, async () => {
  el.textContent = "Vado al pagamento…";
  const r = await api("creditoRicarica", { importoCent: Number(el.dataset.c) });
  vaiANexi(r.action, r.campi);
});
// ritorno da Nexi per una ricarica (app.js lo chiama per gli ordini GR…)
export async function esitoRicarica(p) {
  if (p.annullato) {
    api("creditoStato", { orderId: p.annullato, annulla: true }).catch(() => {});
    popup({ titolo: "Ricarica annullata", corpo: '<div class="avviso info"><div>Non è stato addebitato nulla.</div></div>', piede: '<button class="btn pri full" data-act="chiudiPopup">Ok</button>' });
    return;
  }
  popup({ titolo: "Ricarica", chiudibile: false, corpo: '<div class="carica"><div class="spinner"></div></div><p class="center muted">Controllo il pagamento…</p>' });
  let r = null;
  for (let i = 0; i < 10; i++) {
    try { r = await api("creditoStato", { orderId: p.codTrans, params: i === 0 ? p : {} }); } catch (e) { r = r || { errore: e.message }; }
    if (r && r.ricarica && r.ricarica.stato !== "IN_ATTESA") break;
    await attendi(i < 4 ? 1500 : 2500);
  }
  const torna = '<button class="btn pri full" data-act="vendFineEsito">Ok</button>';
  const m = r && r.ricarica;
  if (m && m.stato === "OK") {
    popup({ titolo: "Credito ricaricato", corpo: `<div class="center" style="padding:6px 0 4px"><div class="small muted">Credito aggiunto</div><div style="font-size:48px;font-weight:700;line-height:1.1;color:var(--acc)">+${euro(m.cent)}</div>${m.promoCent ? `<p class="small muted" style="margin:4px 0 0">${euro(m.pagatoCent)} pagati + ${euro(m.promoCent)} di promozione</p>` : ""}<p style="margin:10px 0 0">Il tuo credito: <b>${euro(r.saldoCent)}</b></p></div>`, piede: torna });
  } else if (m && ["FALLITO", "ANNULLATO"].includes(m.stato)) {
    popup({ titolo: "Ricarica non riuscita", corpo: '<div class="avviso bad"><div>Non è stato addebitato nulla. Puoi riprovare.</div></div>', piede: torna });
  } else {
    popup({ titolo: "Pagamento in verifica", corpo: '<div class="avviso info"><div>Non ho ancora la conferma del pagamento. Se hai pagato, il credito arriva appena Nexi lo conferma: controlla tra poco.</div></div>', piede: torna });
  }
}
// sessione del portale scaduta: chi compra scrive il codice dell'immagine e il server riaccede con i dati salvati
azioni.vendCollega = (el) => esegui(el, async () => {
  const c = await api("vendingCaptchaCliente");
  if (c.collegato) { toast("Distributore collegato"); return vai("distributore"); }
  popup({
    titolo: "Ricollega il distributore",
    corpo: `<form data-form="vendCollega" class="stack" style="gap:10px">
      <p class="small muted" style="margin:0">Il distributore si è scollegato dall'app. Scrivi il codice che vedi nell'immagine e torna subito disponibile.</p>
      <input type="hidden" name="uuid" value="${h(c.uuid)}">
      <div class="riga" style="gap:10px;align-items:flex-end"><img src="${h(c.img)}" alt="Codice da scrivere" style="height:50px;border-radius:6px;background:#fff"><button type="button" class="btn sm ghost" data-act="vendCollega">Altro codice</button></div>
      <label class="campo">Codice dell'immagine<input type="text" name="code" autocomplete="off" autocapitalize="off" spellcheck="false" required></label>
      <p class="errore"></p>
      <button class="btn pri full" type="submit">Ricollega</button></form>`,
  });
  const i = document.querySelector('form[data-form="vendCollega"] input[name=code]'); if (i) i.focus();
});
moduliInvio.vendCollega = async (f, d) => {
  try {
    await api("vendingCollega", d);
  } catch (e) {
    // codice sbagliato: il portale ne vuole uno nuovo, ricarico l'immagine
    if (e.codice === "CODICE") { toast(e.message, true); return azioni.vendCollega(null); }
    throw e;
  }
  chiudiPopup();
  toast("Distributore collegato: scegli il prodotto");
  vai("distributore");
};
// ── tastierino: si digita il numero scritto sul distributore sotto il prodotto ──
function htmlTastierino() {
  const c = S.cache.vC, num = S.cache.vNum || "";
  const sel = num ? (c.spirali || []).find((x) => x.n === Number(num)) : null;
  const ok = !!(sel && sel.disponibili > 0);
  const info = !num ? '<span class="muted">Digita il numero che vedi sotto il prodotto</span>'
    : !sel ? `<span class="errore" style="margin:0">Nessun prodotto con il numero ${h(num)}</span>`
    : `<b>${h(sel.nome)}</b> · <span style="color:var(--acc);font-weight:700">${euro(sel.prezzoCent)}</span><br><span class="small muted">${sel.disponibili ? `${sel.disponibili} ${sel.disponibili === 1 ? "disponibile" : "disponibili"}` : "Esaurito"}${ok && coperture(c, sel.prezzoCent).bonusUso ? ` · bonus coach −${euro(coperture(c, sel.prezzoCent).bonusUso)}` : ""}</span>`;
  const tasto = (k, et, cls = "") => `<button class="btn tasto ${cls}" data-act="vendTasto" data-k="${k}" aria-label="${et}">${et}</button>`;
  return `<div class="tsDisplay"><span class="small muted">Numero del prodotto</span><b class="tsNum">${num ? h(num) : "–"}</b></div>
    <div class="tsInfo">${info}</div>
    <div class="tsTasti">${["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => tasto(k, k)).join("")}${tasto("C", "C", "ghost")}${tasto("0", "0")}${tasto("<", "⌫", "ghost")}</div>
    ${bottoniPaga(c, ok ? sel : null)}`;
}
// pulsanti di pagamento: bonus coach, poi credito (se basta), altrimenti carta
function bottoniPaga(c, sel) {
  if (!sel) return '<button class="btn pri full" disabled>Paga</button>';
  const { bonusUso, resto, saldo } = coperture(c, sel.prezzoCent);
  if (!resto) return `<button class="btn pri full" data-act="vendPaga" data-n="${sel.n}" data-m="credito">Ritira con il bonus coach</button>`;
  const conBonus = bonusUso ? " (resto)" : "";
  if (c.credito && saldo >= resto) {
    return `<button class="btn pri full" data-act="vendPaga" data-n="${sel.n}" data-m="credito">Paga ${euro(resto)} con il credito${conBonus}</button>
      <button class="btn ghost full" data-act="vendPaga" data-n="${sel.n}" data-m="carta" style="margin-top:8px">Paga con la carta</button>`;
  }
  return `<button class="btn pri full" data-act="vendPaga" data-n="${sel.n}" data-m="carta">Paga ${euro(resto)} con la carta${conBonus}</button>
    ${c.credito ? `<p class="small muted center" style="margin:8px 0 0">Credito insufficiente (${euro(saldo)}). <button class="btn sm ghost" data-act="vendRicarica" style="margin-left:4px">Ricarica${c.credito.promoPerc ? ` con il +${c.credito.promoPerc}%` : ""}</button></p>` : ""}`;
}
function ridisegnaTastierino() {
  const t = document.querySelector(".tastierino");
  if (t) t.innerHTML = htmlTastierino(); else ridisegna();
}
azioni.vendTasto = (el) => {
  const k = el.dataset.k;
  let n = S.cache.vNum || "";
  if (k === "C") n = "";
  else if (k === "<") n = n.slice(0, -1);
  else if (n.length < 3) n = (n + k).replace(/^0+/, "");
  S.cache.vNum = n;
  ridisegnaTastierino();
};
azioni.vendNumero = (el) => {
  S.cache.vNum = String(el.dataset.n);
  const d = el.closest("details");
  if (d) d.open = false;
  ridisegnaTastierino();
  window.scrollTo({ top: 0, behavior: "smooth" });
};
azioni.vendScegli = (el) => {
  const p = (S.cache.vC.prodotti || []).find((x) => x.key === el.dataset.k);
  if (!p) return;
  popup({
    titolo: p.nome,
    corpo: `<p class="big" style="margin:0;color:var(--acc)">${euro(p.prezzoCent)}</p>
      <p class="small muted">Dopo il pagamento la spirale fa scendere il prodotto: resta davanti al distributore e ritiralo.</p>`,
    piede: `<button class="btn pri full" data-act="vendPaga" data-k="${h(p.key)}">Paga ${euro(p.prezzoCent)}</button>`,
  });
};
azioni.vendPaga = (el) => esegui(el, async () => {
  await controllaPrezzoVend(el.dataset.n, el.dataset.k);
  el.textContent = "Controllo la posizione…";
  let pos;
  try {
    pos = await posizioneTelefono();
    if (pos.acc > 100) { try { const p2 = await posizioneTelefono(); if (p2.acc < pos.acc) pos = p2; } catch (e) { /* tengo la prima */ } }
  } finally { if (document.body.contains(el)) el.textContent = el.dataset.m === "credito" ? "Faccio scendere il prodotto…" : "Vado al pagamento…"; }
  const r = await api("vendingAcquista", el.dataset.n ? { spirale: Number(el.dataset.n), metodo: el.dataset.m || "carta", ...pos } : { prodotto: el.dataset.k, ...pos });
  // pagato con credito o bonus: la spirale è già partita, niente Nexi
  if (r.gratis) return mostraEsitoVend(r.ordine);
  vaiANexi(r.action, r.campi);
});

// ritorno da Nexi (app.js lo chiama per gli ordini GM…)
export async function esitoVending(p) {
  if (p.annullato) {
    api("vendingStato", { orderId: p.annullato, annulla: true }).catch(() => {});
    popup({ titolo: "Pagamento annullato", corpo: '<div class="avviso info"><div>Non è stato addebitato nulla e il distributore non eroga nulla.</div></div>', piede: '<button class="btn pri full" data-act="chiudiPopup">Ok</button>' });
    return;
  }
  popup({ titolo: "Distributore", chiudibile: false, corpo: '<div class="carica"><div class="spinner"></div></div><p class="center muted">Controllo il pagamento e faccio scendere il prodotto…</p>' });
  let o = null;
  for (let i = 0; i < 12; i++) {
    try { o = (await api("vendingStato", { orderId: p.codTrans, params: i === 0 ? p : {} })).ordine; } catch (e) { o = o || { errore: e.message }; }
    if (o && !["IN_ATTESA", "PAGATO"].includes(o.stato) && !o.errore) break;
    await attendi(i < 4 ? 1500 : 2500);
  }
  mostraEsitoVend(o);
}
function mostraEsitoVend(o) {
  const torna = '<button class="btn pri full" data-act="vendFineEsito">Ok</button>';
  if (o && o.stato === "EROGATO") {
    popup({ titolo: "Ritira il prodotto", corpo: `<div class="center" style="padding:6px 0 4px"><div class="small muted">Prodotto n.</div><div style="font-size:64px;font-weight:700;line-height:1.1;color:var(--acc)">${o.cassetto}</div><p style="margin:6px 0 0"><b>${h(o.prodotto)}</b> · ${euro(prezzo(o))}${comePagato(o) ? ` <span class="small muted">(${comePagato(o)})</span>` : ""}</p></div><div class="avviso ok"><div>${o.importoCent ? "Pagamento riuscito" : "Fatto"}: la spirale ha fatto scendere il prodotto, ritiralo dallo sportello in basso. Buon allenamento! 💪</div></div>`, piede: torna });
  } else if (o && ["ERRORE_EROGAZIONE", "DA_VERIFICARE"].includes(o.stato)) {
    popup({ titolo: "Prodotto non erogato", corpo: `<div class="avviso warn"><div>${o.importoCent ? "Il pagamento è arrivato, ma il prodotto" : "Il prodotto"} non è sceso. Lo staff è già stato avvisato: ti darà il prodotto o ti rimborserà${o.creditoCent ? " (il credito torna nel tuo borsellino)" : ""}.</div></div>`, piede: torna });
  } else if (o && ["FALLITO", "ANNULLATO"].includes(o.stato)) {
    popup({ titolo: "Pagamento non riuscito", corpo: '<div class="avviso bad"><div>Non è stato addebitato nulla. Puoi riprovare.</div></div>', piede: torna });
  } else {
    popup({ titolo: "Pagamento in verifica", corpo: '<div class="avviso info"><div>Non ho ancora la conferma del pagamento. Se hai pagato, il prodotto scende appena arriva: resta qui un momento e controlla in "I tuoi ultimi acquisti".</div></div>', piede: torna });
  }
}
azioni.vendFineEsito = () => { chiudiPopup(); vai("distributore"); };

// ── staff: gestione ──
// sezioni richiudibili della gestione: aperte o chiuse restano così su questo telefono
const SEZ_KEY = "gb-vend-sezioni";
const SEZ_CSS = '<style>details.vSez>summary{list-style:none;cursor:pointer}details.vSez>summary::-webkit-details-marker{display:none}details.vSez .vChev{transition:transform .2s;display:inline-block}details.vSez[open] .vChev{transform:rotate(180deg)}</style>';
const sezStato = () => { try { return JSON.parse(localStorage.getItem(SEZ_KEY) || "{}"); } catch (e) { return {}; } };
const sezAperta = (k, def = false) => { const st = sezStato(); return k in st ? !!st[k] : def; };
function sez(k, titolo, destra, corpo, o = {}) {
  const aperta = o.forza || sezAperta(k, !!o.aperta);
  return `<details class="card vSez" data-sez="${k}" ${aperta ? "open" : ""} ${o.stile ? `style="${o.stile}"` : ""}><summary><div class="riga tra" style="gap:8px;flex-wrap:nowrap"><h3 style="margin:0">${titolo}</h3><span class="riga" style="gap:8px;flex-wrap:nowrap">${destra || ""}<span class="vChev muted" aria-hidden="true">▾</span></span></div></summary><div style="margin-top:10px">${corpo}</div></details>`;
}
document.addEventListener("toggle", (e) => {
  const d = e.target;
  if (!d || !d.matches || !d.matches("details.vSez")) return;
  const st = sezStato(); st[d.dataset.sez] = d.open;
  try { localStorage.setItem(SEZ_KEY, JSON.stringify(st)); } catch (x) { /* niente */ }
  if (d.open && ["clienti", "compleanno"].includes(d.dataset.sez) && !S.cache.vCli) caricaClienti();
}, true);
// credito dei clienti: chi ha caricato, quanto ha speso, quanto gli resta (si carica quando apri la sezione)
const htmlClienti = (c) => {
  const t = c.totali, q = (S.cache.vCliQ || "").toLowerCase();
  const lista = c.clienti.filter((x) => !q || x.nome.toLowerCase().includes(q));
  return `<div class="riga" style="gap:20px;flex-wrap:wrap"><div><div class="big">${euro(t.saldoCent)}</div><span class="small muted">da spendere</span></div><div><div class="big">${euro(t.caricatoCent)}</div><span class="small muted">caricati in tutto</span></div><div><div class="big">${euro(t.spesoCent)}</div><span class="small muted">spesi al distributore</span></div></div>
    ${t.promoCent ? `<p class="small muted" style="margin:6px 0 0">Più ${euro(t.promoCent)} regalati con la promozione.</p>` : ""}
    ${c.clienti.length > 6 ? `<input type="search" id="vCliCerca" placeholder="Cerca cliente" value="${h(S.cache.vCliQ || "")}" style="margin-top:10px" autocomplete="off">` : ""}
    <div class="lista" id="vCliLista" style="margin-top:10px">${lista.map((x) => `<button class="el" data-act="vendCliente" data-id="${h(x.utenteId)}" data-n="${h(x.nome)}"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">caricati ${euro(x.caricatoCent)}${x.promoCent ? ` (+${euro(x.promoCent)} promo)` : ""} · spesi ${euro(x.spesoCent)}${x.ultima ? ` · ultima ricarica ${ora(x.ultima)}` : ""}</span></div><b style="white-space:nowrap;${x.saldoCent > 0 ? "color:var(--ok)" : ""}">${euro(x.saldoCent)}</b></button>`).join("") || '<p class="vuoto">Nessun cliente ha ancora caricato credito.</p>'}</div>`;
};
// bonus vinto col regalo di compleanno: a chi è stato dato, che cosa ci ha comprato e quanto resta
const htmlCompleannoV = (c) => {
  const b = c && c.compleanno;
  if (!b || !b.persone.length) return '<p class="vuoto">Nessuno ha ancora vinto il credito per il distributore.</p>';
  return `<div class="riga" style="gap:20px;flex-wrap:wrap"><div><div class="big">${euro(b.caricatoCent)}</div><span class="small muted">regalati</span></div><div><div class="big">${euro(b.usatoCent)}</div><span class="small muted">usati · ${b.acquisti} ${b.acquisti === 1 ? "acquisto" : "acquisti"}</span></div><div><div class="big">${euro(b.restoCent)}</div><span class="small muted">ancora da usare</span></div></div>
    <p class="small muted" style="margin:8px 0 0">Il bonus si spende per primo, prima del credito ricaricato.</p>
    <div class="lista" style="margin-top:10px">${b.persone.map((p) => `<div class="el" style="cursor:default;align-items:flex-start"><div class="cosa"><b>${h(p.nome)}</b><span class="small muted">${euro(p.caricatoCent)} il ${ora(p.il)}</span>${p.acquisti.map((a) => `<span class="small">${h(a.prodotto)} · ${ora(a.il)} · <b>${euro(a.cent)}</b>${a.totaleCent > a.cent ? ` <span class="muted">su ${euro(a.totaleCent)}</span>` : ""}</span>`).join("")}</div><span class="badge ${p.restoCent ? "warn" : "ok"}" style="white-space:nowrap">${p.restoCent ? `restano ${euro(p.restoCent)}` : "usato tutto"}</span></div>`).join("")}</div>`;
};
async function caricaClienti() {
  try { S.cache.vCli = await api("vendingCrediti"); } catch (e) { const b = document.getElementById("vClienti"); [b, document.getElementById("vCompl")].forEach((x) => { if (x) x.innerHTML = `<p class="errore">${h(e.message)}</p>`; }); return; }
  const b = document.getElementById("vClienti"), k = document.getElementById("vCompl");
  if (k) k.innerHTML = htmlCompleannoV(S.cache.vCli);
  if (b) { b.innerHTML = htmlClienti(S.cache.vCli); collegaCercaClienti(); }
}
function collegaCercaClienti() {
  const c = document.getElementById("vCliCerca");
  if (c) c.addEventListener("input", () => { S.cache.vCliQ = c.value; const b = document.getElementById("vClienti"); const pos = c.selectionStart; b.innerHTML = htmlClienti(S.cache.vCli); collegaCercaClienti(); const n = document.getElementById("vCliCerca"); n.focus(); n.setSelectionRange(pos, pos); });
}
azioni.vendCliente = (el) => esegui(el, async () => {
  const r = await api("vendingCreditoUtente", { utenteId: el.dataset.id });
  popup({ titolo: el.dataset.n, corpo: `<p style="margin:0 0 10px">Credito da spendere: <b>${euro(r.saldoCent)}</b></p><div class="lista">${r.movimenti.map((m) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(nomeMov(m))}${m.test ? ' <span class="badge">prova</span>' : ""}</b><span class="small muted">${ora(m.il)}${m.dettaglio ? ` · ${h(m.dettaglio)}` : ""}${m.tipo === "RICARICA" ? ` · pagati ${euro(m.pagatoCent)}${m.promoCent ? `, +${euro(m.promoCent)} promo` : ""}` : ""}</span></div><b style="white-space:nowrap;color:${m.cent > 0 ? "var(--ok)" : "inherit"}">${m.cent > 0 ? "+" : "−"}${euro(Math.abs(m.cent))}</b></div>`).join("") || '<p class="vuoto">Nessun movimento.</p>'}</div>` });
});
schermi.distributoreGestione = {
  titolo: "Distributore", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.vG = await api("vendingGestione", { aggiorna: !!S.cache.vGForza }); S.cache.vGForza = false; S.cache.vMod = {}; S.cache.vCliVecchio = true; },
  dopo: () => collegaCercaClienti(),
  html: () => {
    const g = S.cache.vG, s = g.sessione, mod = S.cache.vMod || {};
    const ok = s.stato === "ok";
    const sess = sez("collegamento", "Collegamento", s.stato ? `<span class="badge ${ok ? "ok" : "bad"}">${ok ? "Collegato" : "Sessione scaduta"}</span>` : '<span class="badge">Da verificare</span>', `
      <p class="small muted" style="margin:0">${s.ultimoPing ? `Ultimo controllo ${ora(s.ultimoPing)}` : "Mai controllato"}${s.errore && ok ? ` · ${h(s.errore)}` : ""}. Il Raspberry della porta tiene viva la sessione del portale con un controllo ogni 9 minuti.</p>
      ${!ok && s.stato ? `<div class="avviso warn" style="margin-top:8px"><div>Finché la sessione è scaduta non si compra dall'app. ${g.admin ? "Rinnovala in Altro → Chiavi e accessi." : "Chiedi all'admin di rinnovarla."}</div></div>` : ""}
      ${s.sospeso ? '<div class="avviso warn" style="margin-top:8px"><div>Acquisti dall\'app <b>sospesi</b>.</div></div>' : ""}
      <div class="riga" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-act="vendVerifica">Verifica ora</button>${g.admin ? `<button class="btn sm ${ok ? "" : "pri"}" data-act="vai" data-to="chiavi">Rinnova in Chiavi e accessi</button><button class="btn sm ghost" data-act="vendSospendi" data-v="${s.sospeso ? "" : "1"}">${s.sospeso ? "Riattiva acquisti" : "Sospendi acquisti"}</button>` : ""}<button class="btn sm ghost" data-act="vai" data-to="distributore">Compra</button></div>`, { forza: !ok || s.sospeso });
    const ic = g.incassi;
    const inc = sez("app", "Vendite dall'app", `<span class="small muted">${euro(ic.oggiCent)} oggi</span>`, `<div class="riga" style="gap:24px"><div><div class="big">${euro(ic.oggiCent)}</div><span class="small muted">con la carta oggi · ${ic.oggiN} vendite</span></div><div><div class="big">${euro(ic.meseCent)}</div><span class="small muted">con la carta questo mese · ${ic.meseN} vendite</span></div></div>
      ${ic.creditoMeseCent || ic.bonusMeseCent ? `<p class="small muted" style="margin:8px 0 0">Questo mese anche ${euro(ic.creditoMeseCent || 0)} pagati con il credito e ${euro(ic.bonusMeseCent || 0)} con il bonus coach.</p>` : ""}`);
    const cr = g.credito;
    const credito = cr ? sez("credito", "Credito dell'app", `<span class="small muted">${euro(cr.saldoTotaleCent)} da spendere</span>`, `<div class="riga" style="gap:24px"><div><div class="big">${euro(cr.ricaricheMeseCent)}</div><span class="small muted">ricariche questo mese · ${cr.ricaricheMeseN}</span></div><div><div class="big">${euro(cr.promoMeseCent)}</div><span class="small muted">credito regalato con la promo</span></div><div><div class="big">${euro(cr.saldoTotaleCent)}</div><span class="small muted">credito ancora da spendere</span></div></div>
      ${cr.ultimeRicariche.length ? `<details style="margin-top:10px"><summary class="small">Ultime ricariche</summary><div class="lista" style="margin-top:6px">${cr.ultimeRicariche.map((m) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(m.nome)} · ${euro(m.pagatoCent)}${m.test ? ' <span class="badge">prova</span>' : ""}</b><span class="small muted">${ora(m.il)} · credito ${euro(m.cent)}</span></div></div>`).join("")}</div></details>` : ""}`) : "";
    const clienti = sez("clienti", "Credito dei clienti", S.cache.vCli ? `<span class="small muted">${S.cache.vCli.totali.n} clienti</span>` : "", `<div id="vClienti">${S.cache.vCli ? htmlClienti(S.cache.vCli) : '<div class="carica"><div class="spinner"></div></div>'}</div>`);
    const bc = S.cache.vCli && S.cache.vCli.compleanno;
    const compl = sez("compleanno", "Bonus compleanno", bc ? `<span class="small muted">${euro(bc.usatoCent)} usati su ${euro(bc.caricatoCent)}</span>` : "", `<div id="vCompl">${S.cache.vCli ? htmlCompleannoV(S.cache.vCli) : '<div class="carica"><div class="spinner"></div></div>'}</div>`);
    const imp = g.admin ? sez("bonus", "Bonus e promozione", `<span class="small muted">${euro(g.bonusCoachCent)} · ${g.promoPerc ? `+${g.promoPerc}%` : "promo spenta"}</span>`, `
      <form data-form="vendImpostazioni" class="stack" style="gap:10px">
        <label class="campo">Bonus giornaliero di ogni coach (€)<input type="number" name="bonus" min="0" max="50" step="0.10" inputmode="decimal" value="${(g.bonusCoachCent / 100).toFixed(2)}"></label>
        <label class="campo">Promozione sulle ricariche (% di credito in più, 0 = spenta)<input type="number" name="promo" min="0" max="100" step="1" inputmode="numeric" value="${g.promoPerc}"></label>
        <button class="btn sm pri" type="submit">Salva</button></form>
      ${(g.bonusStaff || []).length ? `<h3 style="margin-top:16px">Bonus per persona</h3><p class="small muted" style="margin:4px 0 8px">Quanto può spendere ogni giorno al distributore ciascun membro dello staff. I coach senza un importo personale hanno quello di tutti i coach; admin e segreteria solo se glielo imposti.</p>
      <div class="lista">${g.bonusStaff.map((p) => `<div class="el" style="cursor:default"><div class="cosa" style="min-width:0"><b style="white-space:normal">${h(p.nome)}</b><span class="small"><b style="color:var(--acc)">${euro(p.effettivoCent)} al giorno</b> <span class="muted">· ${h(RUOLI_V[p.ruolo] || p.ruolo)}, ${p.personaCent !== null ? "personale" : p.ruolo === "coach" ? "come tutti i coach" : "nessun bonus"}</span></span></div><button class="btn sm" style="flex:none" data-act="modBonusStaff" data-id="${p._id}">Modifica</button></div>`).join("")}</div>` : ""}`) : "";
    const sist = g.daSistemare.length ? sez("sistemare", "Da sistemare", `<span class="badge warn">${g.daSistemare.length}</span>`, `<div class="lista">${g.daSistemare.map((o) => `<div class="el" style="cursor:default;flex-wrap:wrap;gap:8px"><div class="cosa"><b>${h(o.nome)} · ${h(o.prodotto)} · ${euro(prezzo(o))}${comePagato(o) ? ` (${comePagato(o)})` : ""}</b><span class="small muted">${ora(o.il)} · spirale ${o.cassetto} · ${h(o.dettaglio || STATI[o.stato][0])}</span></div>
        <div class="riga" style="gap:6px"><button class="btn sm pri" data-act="vendEroga" data-id="${o._id}">Eroga</button><button class="btn sm" data-act="vendSegna" data-id="${o._id}" data-s="RIMBORSATO">Rimborsato</button><button class="btn sm ghost" data-act="vendSegna" data-id="${o._id}" data-s="RISOLTO">Risolto</button></div></div>`).join("")}</div>`, { forza: true, stile: "border-color:var(--warn,#d9a400)" }) : "";
    const cas = g.errore ? `<div class="avviso warn"><div>${h(g.errore)}</div></div>` : sez("spirali", "Spirali", `<span class="small muted">${g.cassetti.length} in vendita</span>`, `
      <p class="small muted" style="margin:0 0 8px">Giacenza del portale del distributore: scende a ogni vendita, dall'app e alla macchina. Dopo il rifornimento correggila qui (si salva anche sul portale) oppure sul portale. Prodotti e prezzi si cambiano sul portale e qui si aggiornano da soli.</p>
      <div class="lista">${g.cassetti.map((c) => { const v = mod[c.huodao] !== undefined ? mod[c.huodao] : c.giacenza; return `<div class="el" style="cursor:default;gap:8px;flex-wrap:wrap"><span class="badge" style="min-width:34px;text-align:center">${c.huodao}</span><div class="cosa" style="flex:1;min-width:150px"><b>${h(c.nome)}</b><span class="small muted">${euro(c.prezzoCent)}${c.prenotati ? ` · ${c.prenotati} in pagamento` : ""}${c.daScalare ? ` · ${c.daScalare} da scalare sul portale` : ""}</span></div>
        <div class="riga" style="gap:4px;flex-wrap:nowrap;margin-left:auto"><button class="btn sm ghost" data-act="vendGia" data-h="${c.huodao}" data-d="-1" aria-label="Meno">−</button><b style="min-width:26px;text-align:center;${mod[c.huodao] !== undefined ? "color:var(--acc)" : ""}">${v}</b><button class="btn sm ghost" data-act="vendGia" data-h="${c.huodao}" data-d="1" aria-label="Più">+</button>${g.admin ? `<button class="btn sm ghost" data-act="vendTest" data-h="${c.huodao}" data-n="${h(c.nome)}">Prova</button>` : ""}</div></div>`; }).join("") || '<p class="vuoto">Nessuna spirale in vendita.</p>'}</div>
      <div class="riga" style="gap:8px;margin-top:10px;flex-wrap:wrap">${Object.keys(mod).length ? '<button class="btn pri sm" data-act="vendSalvaGia">Salva giacenze</button>' : ""}<button class="btn sm ghost" data-act="vendAggiorna">Aggiorna dal portale</button></div>`, { aperta: true, forza: Object.keys(mod).length > 0 });
    const ord = sez("ordini", "Ultimi ordini dall'app", `<span class="small muted">${g.ordini.length}</span>`, `${g.ordini.length ? `<div class="lista">${g.ordini.map((o) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(o.prodotto)} · ${euro(prezzo(o))}${o.test ? ' <span class="badge">prova</span>' : ""}</b><span class="small muted">${ora(o.il)} · ${h(o.nome)} · spirale ${o.cassetto}${comePagato(o) ? ` · ${comePagato(o)}` : ""}</span></div>${badge(o.stato)}</div>`).join("")}</div>` : '<p class="vuoto">Nessun ordine dall\'app negli ultimi 30 giorni.</p>'}`);
    const vg = '<button class="btn full" data-act="vai" data-to="venditeDistributore">📊 Vendite giorno per giorno · macchina e app</button>';
    if (S.cache.vCli === undefined || S.cache.vCliVecchio) { S.cache.vCliVecchio = false; S.cache.vCli = S.cache.vCli || null; if (sezAperta("clienti") || sezAperta("compleanno")) setTimeout(caricaClienti, 0); }
    return SEZ_CSS + sess + sist + vg + cas + inc + credito + clienti + compl + ord + imp;
  },
};
azioni.vendAggiorna = () => { S.cache.vGForza = true; vai("distributoreGestione"); };
azioni.vendVerifica = (el) => esegui(el, async () => {
  const r = await api("vendingVerifica");
  toast(r.stato === "ok" ? "Distributore collegato" : r.stato === "scaduta" ? "Sessione scaduta" : "Portale non raggiungibile", r.stato !== "ok");
  vai("distributoreGestione");
});
azioni.vendSospendi = (el) => esegui(el, async () => {
  await api("vendingVerifica", { sospeso: !!el.dataset.v });
  toast(el.dataset.v ? "Acquisti dall'app sospesi" : "Acquisti dall'app riattivati");
  vai("distributoreGestione");
});
azioni.vendGia = (el) => {
  const g = S.cache.vG, hh = Number(el.dataset.h);
  const c = g.cassetti.find((x) => x.huodao === hh);
  const mod = S.cache.vMod || (S.cache.vMod = {});
  const v = Math.max(0, Math.min(999, (mod[hh] !== undefined ? mod[hh] : c.giacenza) + Number(el.dataset.d)));
  if (v === c.giacenza) delete mod[hh]; else mod[hh] = v;
  ridisegna();
};
azioni.vendSalvaGia = (el) => esegui(el, async () => {
  const chieste = { ...S.cache.vMod };
  const r = await api("vendingGiacenze", { giacenze: chieste });
  const ridotte = Object.entries(r.scritte || {}).filter(([h, v]) => chieste[h] !== undefined && Number(chieste[h]) !== v);
  toast(ridotte.length ? `Giacenze salvate sul portale (spirale ${ridotte.map(([h, v]) => `${h} portata a ${v}, la capienza`).join(", ")})` : "Giacenze salvate anche sul portale");
  vai("distributoreGestione");
});
azioni.vendTest = async (el) => {
  if (!(await conferma(`Far girare la spirale ${el.dataset.h}?`, `Il distributore fa girare davvero la spirale ${el.dataset.h} (${el.dataset.n}) e fa scendere un prodotto senza pagamento. Fallo solo se sei davanti alla macchina.`, "Fai girare", true))) return;
  await esegui(el, async () => {
    await api("vendingEroga", { test: true, huodao: Number(el.dataset.h) });
    toast(`Spirale ${el.dataset.h}: prodotto erogato`);
  });
};
azioni.vendEroga = async (el) => {
  const o = S.cache.vG.daSistemare.find((x) => x._id === el.dataset.id);
  if (!(await conferma(`Erogare dalla spirale ${o.cassetto}?`, `${o.nome} ha pagato ${euro(prezzo(o))} (${comePagato(o)}) per ${o.prodotto}: il distributore fa scendere il prodotto dalla spirale ${o.cassetto}. Fallo solo se il cliente è davanti alla macchina.`, "Eroga"))) return;
  await esegui(el, async () => {
    await api("vendingEroga", { id: o._id });
    toast(`Prodotto erogato dalla spirale ${o.cassetto}`);
    vai("distributoreGestione");
  });
};
azioni.vendSegna = async (el) => {
  const rimb = el.dataset.s === "RIMBORSATO";
  const o = (S.cache.vG.daSistemare || []).find((x) => x._id === el.dataset.id) || {};
  const testoRimb = o.creditoCent && !o.importoCent ? `Il credito pagato (${euro(o.creditoCent)}) torna da solo nel borsellino del cliente.`
    : o.creditoCent ? `La parte pagata con il credito (${euro(o.creditoCent)}) torna da sola nel borsellino; quella con la carta (${euro(o.importoCent)}) restituiscila tu, il rimborso non parte da qui.`
    : o.importoCent ? "Usalo dopo aver restituito i soldi al cliente (il rimborso non parte da qui)." : "Il bonus coach usato torna disponibile per oggi.";
  if (!(await conferma(rimb ? "Segnare come rimborsato?" : "Segnare come risolto?", rimb ? testoRimb : "Usalo se il cliente ha avuto il prodotto in un altro modo.", rimb ? "Rimborsato" : "Risolto"))) return;
  await esegui(el, async () => {
    await api("vendingSegna", { id: el.dataset.id, stato: el.dataset.s });
    vai("distributoreGestione");
  });
};
// rinnovo della sessione: codice di controllo del portale + utente e password (si possono salvare nei Segreti di Wix)
const campiAccesso = (obbligatori) => `<label class="campo">Utente<input type="text" name="username" autocomplete="username" ${obbligatori ? "required" : ""}></label>
      <label class="campo">Password<input type="password" name="password" autocomplete="current-password" ${obbligatori ? "required" : ""}></label>
      <label class="riga" style="gap:8px;flex-wrap:nowrap;cursor:pointer"><input type="checkbox" name="ricorda" checked><span class="small">Ricorda utente e password (salvati nei Segreti di Wix): la prossima volta basta il codice</span></label>`;
azioni.vendRinnova = (el) => esegui(el, async () => {
  const c = await api("vendingCaptcha");
  popup({
    titolo: "Rinnova sessione",
    corpo: `<form data-form="vendLogin" class="stack" style="gap:10px" autocomplete="on">
      <p class="small muted" style="margin:0">Accedi al portale del distributore (tw.smshj.com). Il codice dell'immagine lo chiede il portale a ogni accesso.</p>
      <input type="hidden" name="uuid" value="${h(c.uuid || "")}">
      ${c.credenziali ? `<div class="avviso ok" style="margin:0"><div>Utente e password del portale sono salvati: scrivi solo il codice dell'immagine.</div></div>
      <details><summary class="small">Usa altri utente e password</summary><div class="stack" style="gap:10px;margin-top:8px">${campiAccesso(false)}</div></details>` : campiAccesso(true)}
      ${c.captcha ? `<div class="riga" style="gap:10px;align-items:flex-end"><img src="${h(c.img)}" alt="Codice di controllo" style="height:46px;border-radius:6px;background:#fff"><button type="button" class="btn sm ghost" data-act="vendRinnova">Altro codice</button></div>
      <label class="campo">Codice dell'immagine<input type="text" name="code" inputmode="text" autocomplete="off" autocapitalize="off" required></label>` : ""}
      <button class="btn pri full" type="submit">Accedi e salva la sessione</button></form>`,
  });
});
moduliInvio.vendLogin = async (f) => {
  const d = Object.fromEntries(new FormData(f));
  d.ricorda = !!(f.elements.ricorda && f.elements.ricorda.checked && d.username);
  const r = await api("vendingLogin", d);
  chiudiPopup();
  toast(!r.salvato ? "Sessione rinnovata solo per ora: salvala nei Segreti di Wix" : d.ricorda && r.ricordati ? "Sessione rinnovata: utente e password salvati" : "Sessione rinnovata", !r.salvato);
  vai("chiavi");
};
azioni.vendDimentica = async (el) => {
  if (!(await conferma("Togliere utente e password?", "Vengono cancellati dai Segreti di Wix: al prossimo rinnovo della sessione andranno scritti di nuovo.", "Togli"))) return;
  await esegui(el, async () => {
    await api("vendingDimentica");
    toast("Utente e password tolti");
    vai("chiavi");
  });
};

// bonus giornaliero di una persona dello staff (gestione → Bonus e promozione)
const RUOLI_V = { admin: "Admin", segreteria: "Segreteria", coach: "Coach" };
azioni.modBonusStaff = (el) => {
  const g = S.cache.vG, p = (g.bonusStaff || []).find((x) => x._id === el.dataset.id);
  if (!p) return;
  const vuoto = p.ruolo === "coach" ? `quello di tutti i coach (${euro(g.bonusCoachCent)})` : "nessun bonus";
  popup({
    titolo: `Bonus di ${p.nome}`,
    corpo: `<form class="form" data-form="bonusStaff" data-id="${p._id}"><p class="small muted" style="margin:0">Quanto può spendere ogni giorno al distributore. Lascia vuoto per ${vuoto}; 0 = nessun bonus.</p>
      <label class="campo">Bonus al giorno (€)<input type="text" name="bonus" inputmode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value="${p.personaCent !== null ? (p.personaCent / 100).toFixed(2).replace(".", ",") : ""}"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
  });
};
moduliInvio.bonusStaff = async (f, d) => {
  const v = String(d.bonus || "").trim();
  const cent = v === "" ? "" : Math.round(Number(v.replace(",", ".")) * 100);
  await api("bonusCoachPersona", { utenteId: f.dataset.id, bonusCent: cent });
  chiudiPopup(); toast(v === "" ? "Bonus tolto dalla persona" : `Bonus impostato: ${euro(cent)} al giorno`); vai("distributoreGestione");
};
moduliInvio.vendImpostazioni = async (f, d) => {
  const bonus = Math.round(Number(String(d.bonus).replace(",", ".")) * 100), promo = Math.round(Number(d.promo));
  await api("vendingBonus", { bonusCoachCent: bonus, promoRicaricaPerc: promo });
  toast(`Salvato: bonus coach ${euro(bonus)} al giorno, promozione ${promo ? `+${promo}%` : "spenta"}`);
  vai("distributoreGestione");
};

// ── vendite giorno per giorno: alla macchina (monete, tessera) e dall'app ──
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const COLORE_METODO = { Monete: "var(--warn)", Tessera: "var(--ok)", App: "var(--acc)", "Carta app": "var(--acc)", "Credito app": "#5aa9ff", "Bonus coach": "#b48cff", "Bonus compleanno": "#ff6fa5" };
// filtro dei mezzi di pagamento: quelli spenti restano spenti su questo telefono
const ORDINE_METODI = ["Monete", "Tessera", "Carta app", "Credito app", "Bonus compleanno", "Bonus coach", "App", "Altro"];
const MET_KEY = "gb-vend-metodi-off";
const metodiOff = () => { try { return JSON.parse(localStorage.getItem(MET_KEY) || "[]"); } catch (e) { return []; } };
const quoteDi = (x) => x.quote && x.quote.length ? x.quote : [{ metodo: x.metodo, cent: x.cent }];
// rifà totali, metodi, prodotti e giorni contando solo i mezzi di pagamento accesi
function filtraVendite(v, off) {
  const somma = (l) => ({ n: l.length, cent: l.reduce((t, x) => t + x.cent, 0) });
  const perMet = (l) => Object.entries(l.reduce((m, x) => { x.quote.forEach((q) => { const y = m[q.metodo] || (m[q.metodo] = { n: 0, cent: 0 }); y.n += 1; y.cent += q.cent; }); return m; }, {})).map(([nome, y]) => ({ nome, ...y })).sort((a, b) => b.cent - a.cent);
  const perProd = (l) => Object.entries(l.reduce((m, x) => { const y = m[x.prodotto] || (m[x.prodotto] = { n: 0, cent: 0 }); y.n += 1; y.cent += x.cent; return m; }, {})).map(([nome, y]) => ({ nome, ...y })).sort((a, b) => b.cent - a.cent);
  const tutte = [];
  const giorni = v.giorni.map((g) => {
    const l = g.vendite.map((x) => { const q = quoteDi(x).filter((y) => !off.includes(y.metodo)); return q.length ? { ...x, quote: q, cent: q.reduce((t, y) => t + y.cent, 0), parziale: q.length < quoteDi(x).length } : null; }).filter(Boolean);
    tutte.push(...l);
    return { data: g.data, ...somma(l), perMetodo: perMet(l), vendite: l };
  }).filter((g) => g.vendite.length);
  return { totale: somma(tutte), perMetodo: perMet(tutte), perProdotto: perProd(tutte), giorni };
}
const nomeMese = (m) => { const [a, n] = m.split("-").map(Number); return `${MESI[n - 1]} ${a}`; };
const spostaMese = (m, d) => { const [a, n] = m.split("-").map(Number); const x = new Date(Date.UTC(a, n - 1 + d, 1)); return x.toISOString().slice(0, 7); };
const giornoV = (d) => { const s = new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); };
const metodiHtml = (l) => l.map((m) => `<span class="small" style="white-space:nowrap"><b style="color:${COLORE_METODO[m.nome] || "var(--muted)"}">●</b> ${h(m.nome)} ${euro(m.cent)}</span>`).join(" ");
schermi.venditeDistributore = {
  titolo: "Vendite del distributore", tab: "altro", indietro: "distributoreGestione",
  carica: async () => { const m = S.cache.vMese || new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 7); S.cache.vMese = m; S.cache.vVend = await apiVeloce("vendingVendite", { mese: m }); },
  html: () => {
    const v0 = S.cache.vVend, oggiM = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 7);
    const presenti = [...new Set(v0.giorni.flatMap((g) => g.vendite.flatMap((x) => quoteDi(x).map((q) => q.metodo))))].sort((a, b) => (ORDINE_METODI.indexOf(a) + 99) % 99 - (ORDINE_METODI.indexOf(b) + 99) % 99 || a.localeCompare(b));
    const off = metodiOff().filter((m) => presenti.includes(m));
    const v = { ...v0, ...filtraVendite(v0, off) };
    const filtro = presenti.length > 1 ? `<div class="card" style="padding:10px 12px"><div class="riga tra" style="gap:8px"><span class="small muted">Conta nei totali</span>${off.length ? '<button class="btn sm ghost" data-act="vendMetodiTutti">Tutti</button>' : ""}</div>
      <div class="riga" style="gap:6px;flex-wrap:wrap;margin-top:8px">${presenti.map((m) => { const on = !off.includes(m); return `<button class="btn sm ${on ? "" : "ghost"}" data-act="vendMetodo" data-m="${h(m)}" aria-pressed="${on}" style="${on ? "" : "opacity:.55;text-decoration:line-through"}"><b style="color:${COLORE_METODO[m] || "var(--muted)"}">●</b> ${h(m)}</button>`; }).join("")}</div>
      ${presenti.some((m) => ["Credito app", "Bonus coach", "Bonus compleanno"].includes(m)) ? '<p class="tiny muted" style="margin:8px 0 0">Il credito app è già stato incassato con le ricariche e i bonus (coach e compleanno) non sono incassi: per vedere solo i soldi entrati lascia accesi Monete, Tessera e Carta app.</p>' : ""}</div>` : "";
    const nav = `<div class="riga tra" style="gap:8px;margin-bottom:10px"><button class="btn sm" data-act="vendMese" data-d="-1" aria-label="Mese prima">‹</button><b style="text-transform:capitalize">${h(nomeMese(v.mese))}</b><button class="btn sm" data-act="vendMese" data-d="1" aria-label="Mese dopo" ${v.mese >= oggiM ? "disabled" : ""}>›</button></div>`;
    const err = v.errore ? `<div class="avviso warn" style="margin-bottom:10px"><div>${h(v.errore)} Qui sotto ci sono solo gli acquisti dall'app.</div></div>` : "";
    const tot = `<div class="card"><div class="big">${euro(v.totale.cent)}</div><span class="small muted">${v.totale.n} vendite nel mese${off.length ? ` · senza ${off.map(h).join(", ")}` : ""}</span>
      <div class="riga" style="gap:12px;margin-top:8px;flex-wrap:wrap">${metodiHtml(v.perMetodo) || '<span class="small muted">Nessuna vendita</span>'}</div>
      ${v.perProdotto.length ? `<details style="margin-top:10px"><summary class="small">Per prodotto</summary><div class="lista" style="margin-top:6px">${v.perProdotto.map((p) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(p.nome)}</b><span class="small muted">${p.n} ${p.n === 1 ? "vendita" : "vendite"}</span></div><b>${euro(p.cent)}</b></div>`).join("")}</div></details>` : ""}
      <p class="tiny muted" style="margin:8px 0 0">Monete e tessera: vendite fatte alla macchina, lette dal portale del distributore. App: acquisti con carta, credito o bonus coach.</p></div>`;
    const oggi = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
    const giorni = v.giorni.map((g, i) => `<details class="card" style="padding:0" ${i === 0 && (g.data === oggi || v.giorni.length < 4) ? "open" : ""}>
      <summary style="padding:12px 14px;cursor:pointer;list-style:none"><div class="riga tra" style="gap:8px"><b>${h(giornoV(g.data))}</b><b>${euro(g.cent)}</b></div>
        <div class="riga" style="gap:10px;margin-top:4px;flex-wrap:wrap"><span class="small muted">${g.n} ${g.n === 1 ? "vendita" : "vendite"}</span>${metodiHtml(g.perMetodo)}</div></summary>
      <div class="lista" style="margin:0 10px 10px">${g.vendite.map((x) => `<div class="el" style="cursor:default;gap:10px"><span class="small" style="min-width:40px;font-variant-numeric:tabular-nums">${h(x.ora)}</span><div class="cosa"><b>${h(x.prodotto)}</b><span class="small muted"><b style="color:${COLORE_METODO[x.quote[0].metodo] || COLORE_METODO[x.metodo] || "var(--muted)"}">●</b> ${h(x.metodo)}${x.dettaglio ? ` · ${h(x.dettaglio)}` : ""}${x.spirale > 0 ? ` · spirale ${x.spirale}` : ""}${x.parziale ? ` · qui conta solo ${x.quote.map((q) => h(q.metodo.toLowerCase())).join(" + ")}` : ""}</span></div><b>${euro(x.cent)}</b></div>`).join("")}</div></details>`).join("");
    return nav + err + filtro + tot + (giorni || `<p class="vuoto">${off.length ? "Nessuna vendita con i pagamenti scelti in questo mese." : "Nessuna vendita in questo mese."}</p>`);
  },
};
azioni.vendMetodo = (el) => {
  const m = el.dataset.m, off = metodiOff();
  const nuovi = off.includes(m) ? off.filter((x) => x !== m) : [...off, m];
  try { localStorage.setItem(MET_KEY, JSON.stringify(nuovi)); } catch (e) { /* niente */ }
  ridisegna();
};
azioni.vendMetodiTutti = () => { try { localStorage.removeItem(MET_KEY); } catch (e) { /* niente */ } ridisegna(); };
azioni.vendMese = (el) => { S.cache.vMese = spostaMese(S.cache.vMese, Number(el.dataset.d)); vai("venditeDistributore"); };
