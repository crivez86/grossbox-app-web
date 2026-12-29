// GrossBox App – Fatture elettroniche dell'associazione (solo admin): bozze, numerazione, file XML per il Sistema di
// Interscambio (formato FPR12), copia PDF, IVA da versare per trimestre. I dati stanno sul server (AppConfig "fatture"):
// qui non c'è scritto nessun dato di clienti o conti, perché questo file è pubblico.
import { S, api, h, schermi, azioni, moduliInvio, vai, popup, chiudiPopup, conferma, toast, esegui, euro2, dataIt, oggi, addGiorni, creaPdf, largTesto, escPdf, preparaLogoPdf, logoPerPdf, condividiPdf, scaricaTesto, aCapo } from "/core.js?v=20261224i";

const D = () => S.cache.fatt;
const eur = (c) => euro2(c || 0);
const cent = (v) => { const n = Number(String(v == null ? "" : v).trim().replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };
const imp2 = (c) => (c / 100).toFixed(2);
const itImp = (c) => imp2(c).replace(".", ",");
export const NATURE = {
  "": ["IVA 22%", ""],
  N4: ["Esente da IVA (N4)", "Esente art. 10 DPR 633/72"],
  "N2.2": ["Fuori campo IVA (N2.2)", "Operazione non soggetta a IVA"],
};
// dal 1/1/2027 il DPR 633/72 è sostituito dal Testo unico IVA (D.Lgs. 10/2026): cambia solo il riferimento scritto in fattura
const rifNorma = (n, data) => (n === "N4" && String(data) >= "2027" ? "Operazione esente da IVA, D.Lgs. 10/2026" : (NATURE[n] || [])[1]);
const STATI = { BOZZA: ["Bozza", ""], PRONTA: ["Da inviare", "warn"], INVIATA: ["Inviata", "acc"], CONSEGNATA: ["Consegnata", "ok"], SCARTATA: ["Scartata", "bad"] };
// 16 del secondo mese dopo il trimestre; quella di agosto slitta al 20; sabato e domenica al lunedì dopo
export function scadenzaIva(anno, tr) {
  let d = [`${anno}-05-16`, `${anno}-08-20`, `${anno}-11-16`, `${anno + 1}-02-16`][tr - 1];
  while ([0, 6].includes(new Date(`${d}T12:00:00Z`).getUTCDay())) d = addGiorni(d, 1);
  return d;
}
// importi in centesimi: riga per riga e poi per aliquota, come vuole il Sistema di Interscambio
export function calcola(f) {
  const righe = (f.righe || []).map((r) => ({ ...r, q: Number(r.q) || 1, tot: Math.round((Number(r.q) || 1) * r.prezzo) }));
  const gruppi = {};
  righe.forEach((r) => { const k = r.natura || ""; gruppi[k] = (gruppi[k] || 0) + r.tot; });
  const riepilogo = Object.keys(gruppi).map((k) => ({ natura: k, imponibile: gruppi[k], imposta: k ? 0 : Math.round(gruppi[k] * 22 / 100) }));
  const imponibile = riepilogo.reduce((a, r) => a + r.imponibile, 0), iva = riepilogo.reduce((a, r) => a + r.imposta, 0);
  const senzaIva = riepilogo.filter((r) => r.natura).reduce((a, r) => a + r.imponibile, 0);
  return { righe, riepilogo, imponibile, iva, totale: imponibile + iva, bolloDovuto: senzaIva > 7747 };
}
const esc = (s) => String(s == null ? "" : s).replace(/[€]/g, "EUR").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, "-").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, " ").replace(/\s+/g, " ").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tag = (n, v, max) => (v === "" || v == null ? "" : `<${n}>${esc(max ? String(v).slice(0, max) : v)}</${n}>`);
const sede = (s) => `<Sede>${tag("Indirizzo", s.indirizzo, 60)}${tag("NumeroCivico", s.civico, 8)}${tag("CAP", s.cap)}${tag("Comune", s.comune, 60)}${tag("Provincia", String(s.prov || "").toUpperCase())}<Nazione>IT</Nazione></Sede>`;
// cosa manca prima di poter emettere (stessi controlli che fa il Sistema di Interscambio, per non farsi scartare il file)
export function mancanze(f, soc) {
  const c = f.cliente || {}, m = [];
  if (!soc.partitaIva || !soc.denominazione) m.push("i dati dell'associazione");
  if (!soc.indirizzo || !/^\d{5}$/.test(soc.cap || "") || !soc.comune) m.push("la sede dell'associazione (Impostazioni fatture)");
  if (!c.nome) m.push("il nome del cliente");
  if (!/^\d{11}$/.test(c.piva || "") && !/^(\d{11}|[A-Z0-9]{16})$/i.test(c.cf || "")) m.push("la partita IVA o il codice fiscale del cliente");
  if (!c.indirizzo || !/^\d{5}$/.test(c.cap || "") || !c.comune || !/^[A-Z]{2}$/i.test(c.prov || "")) m.push("l'indirizzo completo del cliente (via, CAP, comune, provincia)");
  if (c.dest && !/^[A-Z0-9]{7}$/i.test(c.dest)) m.push("un codice destinatario di 7 caratteri");
  if (!(f.righe || []).length || (f.righe || []).some((r) => !r.desc || !(r.prezzo > 0))) m.push("descrizione e importo di ogni riga");
  return m;
}
export const nomeXml = (f, soc) => `IT${soc.partitaIva}_${f.prog}.xml`;
export function xmlFattura(f, soc, imp) {
  const t = calcola(f), c = f.cliente || {}, dest = String(c.dest || "").toUpperCase() || "0000000", p = f.pagamento || {};
  const idIva = (v) => (v ? `<IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>${esc(v)}</IdCodice></IdFiscaleIVA>` : "");
  return `<?xml version="1.0" encoding="UTF-8"?>
<p:FatturaElettronica versione="FPR12" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><FatturaElettronicaHeader><DatiTrasmissione><IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>${esc(soc.codiceFiscale || soc.partitaIva)}</IdCodice></IdTrasmittente><ProgressivoInvio>${esc(f.prog)}</ProgressivoInvio><FormatoTrasmissione>FPR12</FormatoTrasmissione><CodiceDestinatario>${esc(dest)}</CodiceDestinatario>${dest === "0000000" ? tag("PECDestinatario", c.pec) : ""}</DatiTrasmissione><CedentePrestatore><DatiAnagrafici>${idIva(soc.partitaIva)}${tag("CodiceFiscale", soc.codiceFiscale)}<Anagrafica>${tag("Denominazione", soc.denominazione, 80)}</Anagrafica><RegimeFiscale>${esc(imp.regimeCod || "RF01")}</RegimeFiscale></DatiAnagrafici>${sede(soc)}</CedentePrestatore><CessionarioCommittente><DatiAnagrafici>${idIva(c.piva)}${tag("CodiceFiscale", c.cf)}<Anagrafica>${tag("Denominazione", c.nome, 80)}</Anagrafica></DatiAnagrafici>${sede(c)}</CessionarioCommittente></FatturaElettronicaHeader><FatturaElettronicaBody><DatiGenerali><DatiGeneraliDocumento><TipoDocumento>TD01</TipoDocumento><Divisa>EUR</Divisa><Data>${f.data}</Data>${tag("Numero", f.numero, 20)}${f.bollo ? "<DatiBollo><BolloVirtuale>SI</BolloVirtuale><ImportoBollo>2.00</ImportoBollo></DatiBollo>" : ""}<ImportoTotaleDocumento>${imp2(t.totale)}</ImportoTotaleDocumento>${tag("Causale", f.causale, 200)}</DatiGeneraliDocumento>${f.ordine ? `<DatiOrdineAcquisto>${tag("IdDocumento", f.ordine, 20)}</DatiOrdineAcquisto>` : ""}</DatiGenerali><DatiBeniServizi>${t.righe.map((r, i) => `<DettaglioLinee><NumeroLinea>${i + 1}</NumeroLinea>${tag("Descrizione", r.desc, 1000)}<Quantita>${r.q.toFixed(2)}</Quantita><PrezzoUnitario>${imp2(r.prezzo)}</PrezzoUnitario><PrezzoTotale>${imp2(r.tot)}</PrezzoTotale><AliquotaIVA>${r.natura ? "0.00" : "22.00"}</AliquotaIVA>${tag("Natura", r.natura)}</DettaglioLinee>`).join("")}${t.riepilogo.map((r) => `<DatiRiepilogo><AliquotaIVA>${r.natura ? "0.00" : "22.00"}</AliquotaIVA>${tag("Natura", r.natura)}<ImponibileImporto>${imp2(r.imponibile)}</ImponibileImporto><Imposta>${imp2(r.imposta)}</Imposta>${r.natura ? "" : "<EsigibilitaIVA>I</EsigibilitaIVA>"}${r.natura ? tag("RiferimentoNormativo", rifNorma(r.natura, f.data), 100) : ""}</DatiRiepilogo>`).join("")}</DatiBeniServizi><DatiPagamento><CondizioniPagamento>TP02</CondizioniPagamento><DettaglioPagamento><ModalitaPagamento>MP05</ModalitaPagamento>${tag("DataScadenzaPagamento", p.scad)}<ImportoPagamento>${imp2(t.totale)}</ImportoPagamento>${tag("IBAN", String(imp.iban || "").replace(/\s+/g, "").toUpperCase())}</DettaglioPagamento></DatiPagamento></FatturaElettronicaBody></p:FatturaElettronica>
`;
}
// IVA delle fatture emesse in un anno, divisa per trimestre (conta la data della fattura)
export function ivaAnno(fatture, anno, imp) {
  return [1, 2, 3, 4].map((tr) => {
    const l = fatture.filter((f) => f.numero && f.stato !== "SCARTATA" && +f.data.slice(0, 4) === anno && Math.ceil(+f.data.slice(5, 7) / 3) === tr);
    const iva = l.reduce((a, f) => a + calcola(f).iva, 0);
    return { tr, n: l.length, iva, versare: imp.legge398 === "si" ? Math.round(iva / 2) : iva, scad: scadenzaIva(anno, tr), codice: `603${tr}` };
  });
}

schermi.fatture = {
  titolo: "Fatture elettroniche", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.fatt = await api("fattDati", {}); if (!S.cache.fattAnno) S.cache.fattAnno = +oggi().slice(0, 4); preparaLogoPdf(); },
  html: () => {
    const { fatture, imp, iva } = D(), o = oggi(), anni = [...new Set([+o.slice(0, 4), ...fatture.filter((f) => f.numero).map((f) => +f.data.slice(0, 4))])].sort((a, b) => b - a);
    const anno = anni.includes(S.cache.fattAnno) ? S.cache.fattAnno : anni[0];
    const bozze = fatture.filter((f) => !f.numero), emesse = fatture.filter((f) => f.numero && +f.data.slice(0, 4) === anno).sort((a, b) => (a.numero < b.numero ? 1 : -1));
    const tot = emesse.filter((f) => f.stato !== "SCARTATA").reduce((a, f) => a + calcola(f).imponibile, 0);
    const daInviare = fatture.filter((f) => f.stato === "PRONTA"), scartate = fatture.filter((f) => f.stato === "SCARTATA");
    const riga = (f) => { const t = calcola(f), st = STATI[f.stato] || STATI.BOZZA; return `<button class="el" data-act="fattApri" data-id="${h(f.id)}"><div class="cosa"><b>${h((f.cliente || {}).nome || "Senza cliente")}</b><span class="small muted">${f.numero ? `${h(f.numero)} · ${dataIt(f.data)}` : h(f.promemoria || "Bozza")}</span><span class="riga" style="gap:6px"><span class="badge ${st[1]}">${st[0]}</span>${f.numero && f.stato !== "SCARTATA" ? `<span class="badge ${f.incassata ? "ok" : ""}">${f.incassata ? "Incassata" : "Da incassare"}</span>` : ""}</span></div><b class="num">${eur(f.totDoc || t.totale)}</b></button>`; };
    return `${imp.legge398 === "si" || imp.legge398 === "no" ? "" : `<div class="avviso warn"><div><b>Da confermare: legge 398/91.</b> Metà dell'IVA si versa solo se l'associazione ha scelto questo regime. Finché non lo indichi, qui si conta l'IVA intera. <button class="btn sm" data-act="fattImp">Imposta</button></div></div>`}
      ${daInviare.length ? `<div class="avviso warn">${daInviare.map((f) => `<div><b>${h(f.numero)}</b> da inviare entro il ${dataIt(addGiorni(f.data, 12))}${addGiorni(f.data, 12) < o ? " <b>(scaduto)</b>" : ""}</div>`).join("")}</div>` : ""}
      ${scartate.length ? `<div class="avviso bad">${scartate.map((f) => h(f.numero)).join(", ")} ${scartate.length === 1 ? "scartata" : "scartate"}: va corretta e rimandata entro 5 giorni dallo scarto, con lo stesso numero.</div>` : ""}
      <div class="card"><button class="btn pri full" data-act="fattNuova">Nuova fattura</button><div class="riga" style="gap:8px"><button class="btn" style="flex:1" data-act="fattClienti">Clienti</button><button class="btn" style="flex:1" data-act="fattImp">Impostazioni</button></div></div>
      ${bozze.length ? `<h3>Bozze</h3><div class="lista">${bozze.map(riga).join("")}</div>` : ""}
      <div class="riga tra"><h3 style="margin:0">Emesse nel ${anno}</h3>${anni.length > 1 ? `<div class="riga" style="gap:6px">${anni.map((a) => `<button class="btn sm" data-act="fattAnno" data-a="${a}" aria-pressed="${a === anno}">${a}</button>`).join("")}</div>` : ""}</div>
      ${emesse.length ? `<div class="lista">${emesse.map(riga).join("")}</div><p class="small muted" style="margin:0">Totale ${eur(tot)} senza IVA.</p>` : `<p class="vuoto">Nessuna fattura nel ${anno}.</p>`}
      <div class="card" style="gap:10px"><h3 style="margin:0">IVA da versare ${anno}</h3>
        ${ivaAnno(fatture, anno, imp).map((q) => { const k = `${anno}-${q.tr}`, v = iva[k], tardi = q.versare && !v && q.scad < o; return `<div class="riga tra" style="flex-wrap:nowrap;align-items:flex-start;gap:10px;border-top:1px solid var(--line);padding-top:10px"><div class="cosa"><b>${q.tr}º trimestre</b><span class="small muted" style="display:block">${q.n ? `IVA in fattura ${eur(q.iva)} · F24 codice ${q.codice}, anno ${anno}` : "Nessuna fattura"}</span>${q.versare ? `<span class="small" style="display:block${tardi ? ";color:var(--bad,#d33)" : ""}">${v ? `Versata il ${dataIt(v.il)}` : tardi ? `Scadeva il ${dataIt(q.scad)}: segna se è stata versata` : `Entro il ${dataIt(q.scad)}`}</span>` : ""}</div><div style="text-align:right"><b class="num">${eur(q.versare)}</b>${q.versare ? `<br><button class="btn sm" data-act="fattIva" data-k="${k}">${v ? "Annulla" : "Versata"}</button>` : ""}</div></div>`; }).join("")}
        <p class="tiny muted" style="margin:0">${imp.legge398 === "si" ? "Legge 398/91: si versa la metà dell'IVA delle fatture. L'IVA degli acquisti non si detrae." : "IVA intera delle fatture. Fuori dalla legge 398/91 si toglie l'IVA degli acquisti e valgono altre regole: chiedi al commercialista."}</p></div>`;
  },
};
const ridis = () => vai("fatture");
const trova = (id) => D().fatture.find((f) => f.id === id);
const aggiorna = (r) => { S.cache.fatt = { ...D(), ...r }; };
azioni.fattAnno = (el) => { S.cache.fattAnno = +el.dataset.a; ridis(); };
azioni.fattIva = (el) => esegui(el, async () => {
  const k = el.dataset.k, v = D().iva[k];
  if (v && !(await conferma("Segnare come non versata?", "La data del versamento viene tolta.", "Sì, togli"))) return;
  aggiorna(await api("fattIva", { k, il: v ? "" : oggi() })); ridis();
});

const rigaForm = (r = {}, i = 0) => `<fieldset class="stack" data-riga style="border:1px solid var(--line);border-radius:10px;padding:10px;gap:8px">
  <label class="campo">Descrizione<textarea name="desc_${i}" rows="2" maxlength="1000" required>${h(r.desc || "")}</textarea></label>
  <div class="riga" style="flex-wrap:nowrap;gap:8px"><label class="campo" style="flex:1">Importo senza IVA (€)<input type="text" inputmode="decimal" name="prezzo_${i}" value="${r.prezzo ? itImp(r.prezzo) : ""}" placeholder="0,00" required></label>
  <label class="campo" style="flex:1">IVA<select name="natura_${i}">${Object.keys(NATURE).map((k) => `<option value="${k}"${(r.natura || "") === k ? " selected" : ""}>${NATURE[k][0]}</option>`).join("")}</select></label></div>
  ${i ? '<button type="button" class="btn sm" data-act="fattRigaVia">Togli questa riga</button>' : ""}</fieldset>`;
function popupFattura(f) {
  const x = f || { righe: [{}], cliente: null }, cl = D().clienti;
  if (!cl.length) { toast("Prima aggiungi il cliente.", true); return popupCliente(); }
  popup({
    titolo: x.id ? (x.numero ? `Correggi ${x.numero}` : "Bozza") : "Nuova fattura", full: true,
    corpo: `<form class="form" data-form="fattura" data-id="${h(x.id || "")}">
      ${x.promemoria ? `<div class="avviso">${h(x.promemoria)}</div>` : ""}
      <label class="campo">Cliente<select name="clienteId" required><option value="">Scegli…</option>${cl.map((c) => `<option value="${h(c.id)}"${c.id === x.clienteId ? " selected" : ""}>${h(c.nome)}</option>`).join("")}</select></label>
      <div data-righe class="stack" style="gap:10px">${x.righe.map(rigaForm).join("")}</div>
      <button type="button" class="btn sm" data-act="fattRiga">Aggiungi una riga</button>
      <label class="campo">Numero d'ordine del cliente <small>(se te l'ha dato)</small><input type="text" name="ordine" maxlength="20" value="${h(x.ordine || "")}"></label>
      <label class="campo">Causale <small>(facoltativa)</small><input type="text" name="causale" maxlength="200" value="${h(x.causale || "")}"></label>
      <label class="campo">Scadenza del pagamento<input type="date" name="scad" value="${h((x.pagamento || {}).scad || "")}"></label>
      <label class="check"><input type="checkbox" name="bollo"${x.bollo ? " checked" : ""}><span>Imposta di bollo da 2 € <small class="muted">(mai con l'IVA al 22%: serve solo se gli importi senza IVA superano 77,47 €)</small></span></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva${x.numero ? "" : " la bozza"}</button></form>`,
  });
}
azioni.fattNuova = () => popupFattura();
azioni.fattModifica = (el) => popupFattura(trova(el.dataset.id));
azioni.fattRiga = (el) => { const b = el.closest("form").querySelector("[data-righe]"); const n = Math.max(-1, ...[...b.querySelectorAll("textarea")].map((t) => +t.name.split("_")[1])) + 1; b.insertAdjacentHTML("beforeend", rigaForm({}, n || 1)); };
azioni.fattRigaVia = (el) => el.closest("[data-riga]").remove();
moduliInvio.fattura = async (f, d) => {
  const righe = [...f.querySelectorAll("[data-riga]")].map((b) => { const i = b.querySelector("textarea").name.split("_")[1]; return { desc: String(d[`desc_${i}`] || "").trim(), prezzo: cent(d[`prezzo_${i}`]), natura: d[`natura_${i}`] || "", q: 1 }; });
  if (righe.some((r) => !(r.prezzo > 0))) throw new Error("Scrivi l'importo di ogni riga, per esempio 750 oppure 805,48.");
  const t = calcola({ righe });
  if (d.bollo && !t.bolloDovuto) throw new Error("Il bollo non va messo: gli importi senza IVA non superano 77,47 €.");
  if (!d.bollo && t.bolloDovuto && !f.dataset.sapevi) { f.dataset.sapevi = "1"; throw new Error("Con importi senza IVA oltre 77,47 € di solito serve il bollo da 2 €. Se il commercialista ti ha detto che siete esenti, premi di nuovo Salva."); }
  const r = await api("fattSalva", { fattura: { id: f.dataset.id, clienteId: d.clienteId, righe, ordine: d.ordine || "", causale: d.causale || "", scad: d.scad || "", bollo: !!d.bollo } });
  aggiorna(r); chiudiPopup(); ridis(); popupDettaglio(trova(r.id));
};

function popupDettaglio(f) {
  if (!f) return;
  const t = calcola(f), c = f.cliente || {}, { societa: soc } = D(), st = STATI[f.stato] || STATI.BOZZA, manca = mancanze(f, soc);
  const b = (act, testo, cls = "") => `<button class="btn full ${cls}" data-act="${act}" data-id="${h(f.id)}">${testo}</button>`;
  popup({
    titolo: f.numero ? `Fattura ${f.numero}` : "Bozza", full: true,
    corpo: `<div class="stack" style="gap:12px"><div class="riga tra"><span class="badge ${st[1]}">${st[0]}</span>${f.numero ? `<span class="small muted">${dataIt(f.data)}</span>` : ""}</div>
      ${f.promemoria && !f.numero ? `<div class="avviso">${h(f.promemoria)}</div>` : ""}
      <div class="card" style="gap:6px"><b>${h(c.nome || "Senza cliente")}</b><span class="small muted">P.IVA ${h(c.piva || "—")} · ${c.dest ? `codice ${h(c.dest)}` : c.pec ? `PEC ${h(c.pec)}` : "senza codice destinatario"}</span></div>
      <div class="lista">${t.righe.map((r) => `<div class="el" style="cursor:default"><div class="cosa"><span>${h(r.desc)}</span><span class="small muted">${NATURE[r.natura || ""][0]}</span></div><b class="num">${eur(r.tot)}</b></div>`).join("")}</div>
      <dl class="kv"><dt>Imponibile</dt><dd>${eur(t.imponibile)}</dd><dt>IVA</dt><dd>${eur(t.iva)}</dd><dt><b>Totale</b></dt><dd><b>${eur(f.totDoc || t.totale)}</b></dd>${f.bollo ? `<dt>Bollo</dt><dd>2,00 €${f.totDoc ? ", aggiunto al totale" : " a carico dell'associazione"}</dd>` : ""}${(f.pagamento || {}).scad ? `<dt>Scadenza</dt><dd>${dataIt(f.pagamento.scad)}</dd>` : ""}${f.inviata ? `<dt>Inviata</dt><dd>${dataIt(f.inviata)}</dd>` : ""}${f.incassata ? `<dt>Incassata</dt><dd>${dataIt(f.incassata)}</dd>` : ""}</dl>
      ${!f.numero ? `${D().imp.iban ? "" : '<div class="avviso warn">Manca l\'IBAN: scrivilo in Impostazioni, così finisce in fattura.</div>'}${manca.length ? `<div class="avviso warn">Prima di emetterla manca: ${manca.map(h).join("; ")}.</div>` : ""}
        <form class="form" data-form="fattEmetti" data-id="${h(f.id)}"><label class="campo">Data della fattura<input type="date" name="data" value="${oggi()}" max="${oggi()}" required></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit"${manca.length ? " disabled" : ""}>Emetti: assegna il numero</button></form>
        ${b("fattModifica", "Modifica")}${b("fattVia", "Elimina la bozza", "bad")}` : f.storica ? `${f.incassata ? "" : b("fattIncasso", "Segna incassata", "pri")}${b("fattDuplica", "Duplica in una bozza")}<p class="tiny muted" style="margin:0">Emessa prima di questa sezione: il file XML originale è nel portale dell'Agenzia delle Entrate.</p>` : `
        ${f.stato === "SCARTATA" ? '<div class="avviso bad">Correggi l\'errore indicato dal portale: il numero resta lo stesso e si prepara un file nuovo.</div>' : f.stato === "PRONTA" ? `<div class="card" style="gap:8px"><b>Come si invia</b><ol class="small" style="margin:0;padding-left:18px"><li>Scarica il file XML.</li><li>Entra in Fatture e Corrispettivi con SPID e scegli l'associazione.</li><li>Fatturazione elettronica → Trasmissione → carica il file.</li><li>Torna qui e tocca «Segna inviata».</li></ol>${b("fattXml", "1. Scarica il file XML", "pri")}<a class="btn full" href="https://ivaservizi.agenziaentrate.gov.it/portale/" target="_blank" rel="noopener">2. Apri Fatture e Corrispettivi</a>${b("fattStatoVai", "3. Segna inviata").replace("data-id", 'data-s="INVIATA" data-id')}</div>` : b("fattXml", "Scarica il file XML")}
        ${f.stato === "INVIATA" ? `<div class="riga" style="gap:8px">${b("fattStatoVai", "Consegnata", "pri").replace("data-id", 'data-s="CONSEGNATA" data-id')}${b("fattStatoVai", "Scartata", "bad").replace("data-id", 'data-s="SCARTATA" data-id')}</div><p class="tiny muted" style="margin:0">L'esito arriva nel portale, di solito in poche ore. «Non consegnata» conta come emessa: avvisa il cliente e segnala qui come consegnata.</p>` : ""}
        ${f.stato === "SCARTATA" || f.stato === "PRONTA" ? b("fattModifica", "Correggi") : ""}
        ${b("fattPdf", "Copia PDF per il cliente")}${f.incassata || f.stato === "SCARTATA" ? "" : b("fattIncasso", "Segna incassata")}${b("fattDuplica", "Duplica in una bozza")}
        ${f.stato === "PRONTA" ? b("fattVia", "Annulla l'emissione", "bad") : ""}`}</div>`,
  });
}
azioni.fattApri = (el) => popupDettaglio(trova(el.dataset.id));
moduliInvio.fattEmetti = async (f, d) => {
  const x = trova(f.dataset.id);
  if (!(await conferma("Emettere la fattura?", `Prende il numero successivo e la data del ${dataIt(d.data)}. Poi va inviata entro 12 giorni.`, "Emetti"))) return;
  aggiorna(await api("fattEmetti", { id: x.id, data: d.data })); chiudiPopup(); S.cache.fattAnno = +d.data.slice(0, 4); ridis(); popupDettaglio(trova(x.id));
};
azioni.fattXml = (el) => { const f = trova(el.dataset.id), { societa, imp } = D(); scaricaTesto(nomeXml(f, societa), xmlFattura(f, societa, imp), "application/xml"); };
azioni.fattStatoVai = (el) => esegui(el, async () => {
  const id = el.dataset.id, s = el.dataset.s;
  if (s === "INVIATA" && !(await conferma("Hai caricato il file nel portale?", "La fattura risulterà inviata oggi e non si potrà più modificare.", "Sì, inviata"))) return;
  aggiorna(await api("fattStato", { id, stato: s, il: oggi() })); chiudiPopup(); ridis(); popupDettaglio(trova(id));
});
azioni.fattDuplica = (el) => esegui(el, async () => { const f = trova(el.dataset.id); const r = await api("fattSalva", { fattura: { id: "", clienteId: f.clienteId, righe: f.righe, ordine: "", causale: f.causale || "", scad: "", bollo: !!f.bollo } }); aggiorna(r); chiudiPopup(); ridis(); popupFattura(trova(r.id)); });
azioni.fattVia = (el) => esegui(el, async () => {
  const f = trova(el.dataset.id);
  if (!(await conferma(f.numero ? "Annullare l'emissione?" : "Eliminare la bozza?", f.numero ? "Torna in bozza e il numero si libera. Solo se non l'hai già inviata." : "Non si può recuperare.", f.numero ? "Torna in bozza" : "Elimina", true))) return;
  aggiorna(await api("fattVia", { id: f.id })); chiudiPopup(); ridis();
});
azioni.fattIncasso = (el) => {
  const f = trova(el.dataset.id), t = calcola(f);
  popup({ titolo: `Incasso ${f.numero}`, corpo: `<form class="form" data-form="fattIncasso" data-id="${h(f.id)}"><label class="campo">Data dell'accredito<input type="date" name="data" value="${oggi()}" max="${oggi()}" required></label>
    <label class="check"><input type="checkbox" name="conta" checked><span>Registra ${eur(t.totale)} in Contabilità come entrata <small class="muted">(categoria Sponsor e pubblicità, bonifico)</small></span></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Segna incassata</button></form>` });
};
moduliInvio.fattIncasso = async (m, d) => {
  const f = trova(m.dataset.id), t = calcola(f);
  if (d.conta) await api("contaRiga", { riga: { t: "E", d: d.data, a: t.totale / 100, c: "Sponsor e pubblicità", m: "Bonifico", n: f.cliente.nome, x: `Fattura ${f.numero}` }, vecchia: null });
  aggiorna(await api("fattStato", { id: f.id, incassata: d.data })); S.cache.contaIl = 0; chiudiPopup(); ridis(); toast(d.conta ? "Incassata e registrata in Contabilità" : "Segnata incassata");
};

// ── clienti e impostazioni ──
const CAMPI = [["nome", "Ragione sociale", "required"], ["piva", "Partita IVA", 'inputmode="numeric" maxlength="11"'], ["cf", "Codice fiscale", 'maxlength="16"'], ["dest", "Codice destinatario (7 caratteri)", 'maxlength="7" autocapitalize="characters"'], ["pec", "PEC (se non ha il codice)", 'type="email"'], ["indirizzo", "Via o piazza", "required"], ["civico", "Numero civico", 'maxlength="8"'], ["cap", "CAP", 'inputmode="numeric" maxlength="5" required'], ["comune", "Comune", "required"], ["prov", "Provincia (sigla)", 'maxlength="2" autocapitalize="characters" required']];
function popupCliente(c = {}) {
  popup({ titolo: c.id ? "Cliente" : "Nuovo cliente", full: true, corpo: `<form class="form" data-form="fattCliente" data-id="${h(c.id || "")}">${CAMPI.map(([k, t, a]) => `<label class="campo">${t}<input ${/type=/.test(a) ? "" : 'type="text"'} name="${k}" value="${h(c[k] || "")}" ${a}></label>`).join("")}<p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
}
azioni.fattClienti = () => popup({ titolo: "Clienti", full: true, corpo: `<div class="stack" style="gap:10px"><button class="btn pri full" data-act="fattCliente">Nuovo cliente</button><div class="lista">${D().clienti.map((c) => `<button class="el" data-act="fattCliente" data-id="${h(c.id)}"><div class="cosa"><b>${h(c.nome)}</b><span class="small muted">P.IVA ${h(c.piva || "—")}</span></div></button>`).join("")}</div></div>` });
azioni.fattCliente = (el) => popupCliente(D().clienti.find((c) => c.id === el.dataset.id) || {});
moduliInvio.fattCliente = async (f, d) => {
  const c = { id: f.dataset.id }; CAMPI.forEach(([k]) => { c[k] = String(d[k] || "").trim(); });
  if (!c.piva && !c.cf) throw new Error("Serve la partita IVA o il codice fiscale.");
  if (c.piva && !/^\d{11}$/.test(c.piva)) throw new Error("La partita IVA ha 11 cifre.");
  aggiorna(await api("fattCliente", { cliente: c })); chiudiPopup(); ridis(); toast("Cliente salvato");
};
azioni.fattImp = () => {
  const { imp, societa: s } = D(), rad = (v, t) => `<label class="check"><input type="radio" name="legge398" value="${v}"${(imp.legge398 || "") === v ? " checked" : ""}><span>${t}</span></label>`;
  popup({ titolo: "Impostazioni fatture", full: true, corpo: `<form class="form" data-form="fattImp">
    <fieldset class="stack" style="border:1px solid var(--line);border-radius:10px;padding:10px;gap:8px"><b>L'associazione ha scelto la legge 398/91?</b>${rad("si", "Sì: si versa metà dell'IVA delle fatture")}${rad("no", "No, regime ordinario")}${rad("", "Non lo so: chiedo al commercialista")}</fieldset>
    <label class="campo">Regime fiscale nel file<select name="regimeCod">${[["RF01", "RF01 Ordinario"], ["RF18", "RF18 Altro (indicato da più consulenti per la 398/91)"]].map(([k, t]) => `<option value="${k}"${(imp.regimeCod || "RF01") === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="campo">IBAN da scrivere in fattura<input type="text" name="iban" value="${h(imp.iban || "")}" autocomplete="off" autocapitalize="characters" placeholder="IT…"></label>
    <p class="small muted" style="margin:0">Sede: ${h([s.indirizzo, s.civico].filter(Boolean).join(" "))}, ${h(s.cap || "")} ${h(s.comune || "")} (${h(s.prov || "")})</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.fattImp = async (f, d) => {
  const iban = String(d.iban || "").replace(/\s+/g, "").toUpperCase();
  if (iban && !ibanOk(iban)) throw new Error("L'IBAN non è giusto: controlla le cifre.");
  aggiorna(await api("fattImp", { imp: { legge398: d.legge398 || "", regimeCod: d.regimeCod, iban } })); chiudiPopup(); ridis(); toast("Impostazioni salvate");
};
export function ibanOk(i) {
  if (!/^IT\d{2}[A-Z]\d{10}[A-Z0-9]{12}$/.test(i)) return false;
  let r = 0; for (const ch of [...(i.slice(4) + i.slice(0, 4))].map((c) => parseInt(c, 36)).join("")) r = (r * 10 + +ch) % 97;
  return r === 1;
}

// ── copia PDF ──
export function pdfFattura(f, soc, imp) {
  const X = 50, DX = 545, ops = [], img = logoPerPdf(), t = calcola(f), c = f.cliente || {}; let y = 792;
  const te = (x, yy, s, z = 10, b = false, g = "0") => ops.push(`BT /${b ? "F2" : "F1"} ${z} Tf ${g} ${g} ${g} rg ${x.toFixed(1)} ${yy.toFixed(1)} Td (${escPdf(s)}) Tj ET`), de = (xd, yy, s, z = 10, b = false, g) => te(xd - largTesto(s, z, b), yy, s, z, b, g);
  const li = (yy) => ops.push(`0.8 0.8 0.8 RG 0.6 w ${X} ${yy.toFixed(1)} m ${DX} ${yy.toFixed(1)} l S`), ind = (s) => [`${s.indirizzo || ""} ${s.civico || ""}`.trim(), `${s.cap || ""} ${s.comune || ""} (${s.prov || ""})`];
  if (img) { const hh = 46, ww = hh * img.w / img.h; ops.push(`q ${ww.toFixed(1)} 0 0 ${hh} ${(DX - ww).toFixed(1)} ${792 - 36} cm /Im1 Do Q`); }
  te(X, y, soc.denominazione, 11, true); y -= 14; [...ind(soc), `P.IVA ${soc.partitaIva} · C.F. ${soc.codiceFiscale}`].forEach((s) => { te(X, y, s, 9, false, "0.3"); y -= 12; });
  y -= 24; te(X, y, `Fattura ${f.numero}`, 18, true); y -= 16; te(X, y, `Data ${dataIt(f.data)}`, 10); y -= 26;
  te(X, y, "Cliente", 9, false, "0.4"); y -= 13; te(X, y, c.nome, 11, true); y -= 13; [...ind(c), `P.IVA ${c.piva || "-"}`, c.dest ? `Codice destinatario ${c.dest}` : c.pec ? `PEC ${c.pec}` : ""].filter(Boolean).forEach((s) => { te(X, y, s, 9.5, false, "0.2"); y -= 12; });
  if (f.ordine) { te(X, y, `Vostro ordine ${f.ordine}`, 9.5); y -= 12; }
  if (f.causale) { aCapo(f.causale, 9.5, DX - X).forEach((s) => { te(X, y, s, 9.5); y -= 12; }); }
  y -= 14; te(X, y, "Descrizione", 9, true); de(470, y, "IVA", 9, true); de(DX, y, "Importo", 9, true); y -= 6; li(y); y -= 14;
  t.righe.forEach((r) => { const rr = aCapo(r.desc, 10, 360); de(470, y, r.natura ? r.natura : "22%", 10); de(DX, y, eur(r.tot), 10); rr.forEach((s) => { te(X, y, s, 10); y -= 13; }); y -= 4; });
  li(y + 4); y -= 14; [["Imponibile", t.imponibile], ["IVA 22%", t.iva]].forEach(([a, v]) => { de(470, y, a, 10); de(DX, y, eur(v), 10); y -= 15; }); de(470, y, "Totale", 12, true); de(DX, y, eur(t.totale), 12, true); y -= 30;
  if (imp.iban) { te(X, y, `Bonifico su IBAN ${imp.iban.replace(/(.{4})/g, "$1 ").trim()}`, 10); y -= 14; } if ((f.pagamento || {}).scad) { te(X, y, `Scadenza ${dataIt(f.pagamento.scad)}`, 10); y -= 14; }
  if (f.bollo) { te(X, y, "Imposta di bollo assolta in modo virtuale (DM 17 giugno 2014).", 9, false, "0.3"); }
  te(X, 40, "Copia di cortesia senza valore fiscale: l'originale è la fattura elettronica inviata al Sistema di Interscambio.", 8, false, "0.45");
  return creaPdf(ops, img);
}
azioni.fattPdf = (el) => esegui(el, async () => { const f = trova(el.dataset.id), { societa, imp } = D(); await condividiPdf(pdfFattura(f, societa, imp), `Fattura-${f.numero}.pdf`); });
