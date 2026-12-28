// GrossBox App – Rendiconti dello staff (solo admin): ore di classi e personal nel periodo, compenso con le tariffe
// orarie della scheda di ognuno e PDF (uno per persona o tutti insieme) da scaricare o condividere.
import { S, api, h, schermi, azioni, moduliInvio, vai, popup, chiudiPopup, conferma, toast, esegui, euro2, dataIt, giornoBreve, oggi, addGiorni, RUOLI, creaPdf, largTesto, escPdf, preparaLogoPdf, logoPerPdf, condividiPdf } from "/core.js?v=20261224i";

const ore = (min) => {
  const v = Math.round((Number(min) || 0) / 60 * 100) / 100;
  return String(v).replace(".", ",");
};
const testoOre = (min) => `${ore(min)} ${Math.round((Number(min) || 0)) === 60 ? "ora" : "ore"}`;
const tariffa = (t) => `${euro2(Math.round((Number(t) || 0) * 100))}/h`;
// voci fisse del mese (pulizia, programmazione) e quanto manca per arrivare al compenso minimo: [testo, centesimi]
const vociFisse = (p) => (p.fisso ? [...(p.fisso.voci || []).filter((v) => v.cent), ...(p.fisso.integrazioneCent ? [{ n: `Per arrivare al minimo di ${euro2(p.fisso.minimoCent)}${p.fisso.mesi > 1 ? " al mese" : ""}`, cent: p.fisso.integrazioneCent }] : [])] : []);
const minimoSaltato = (p) => !!(p.minimoCent && !(p.fisso && p.fisso.mesi));   // periodo senza un mese intero: il minimo non si applica
const nomeP = (p) => `${p.cognome} ${p.nome}`.trim() || "Senza nome";
const primoDelMese = (iso) => `${iso.slice(0, 7)}-01`;
const ultimoDelMese = (iso) => addGiorni(primoDelMese(addGiorni(primoDelMese(iso), 32)), -1);
const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
// "novembre 2026" se il periodo è un mese intero, altrimenti "dal … al …"
const testoPeriodo = (dal, al) => (dal === primoDelMese(dal) && al === ultimoDelMese(dal) ? `${MESI[Number(dal.slice(5, 7)) - 1]} ${dal.slice(0, 4)}` : `dal ${dataIt(dal)} al ${dataIt(al)}`);
const periodoDefault = () => {
  // nei primi 10 giorni del mese si guarda il mese appena finito, poi il mese in corso
  const o = oggi();
  if (Number(o.slice(8, 10)) <= 10) { const m = addGiorni(primoDelMese(o), -1); return { dal: primoDelMese(m), al: m }; }
  return { dal: primoDelMese(o), al: ultimoDelMese(o) };
};

schermi.rendiconti = {
  titolo: "Rendiconti staff", tab: "altro", indietro: "altro",
  carica: async () => {
    if (!S.cache.fRend) S.cache.fRend = periodoDefault();
    preparaLogoPdf();
    S.cache.rend = await api("rendicontoStaff", S.cache.fRend);
  },
  html: () => {
    const r = S.cache.rend, f = S.cache.fRend;
    const o = oggi(), scorso = addGiorni(primoDelMese(o), -1);
    const attivo = (dal, al) => (f.dal === dal && f.al === al ? "true" : "false");
    return `<div class="card"><div class="filtri">
        <button class="btn sm" data-act="rendMese" data-dal="${primoDelMese(scorso)}" data-al="${scorso}" aria-pressed="${attivo(primoDelMese(scorso), scorso)}">${h(MESI[Number(scorso.slice(5, 7)) - 1])}</button>
        <button class="btn sm" data-act="rendMese" data-dal="${primoDelMese(o)}" data-al="${ultimoDelMese(o)}" aria-pressed="${attivo(primoDelMese(o), ultimoDelMese(o))}">${h(MESI[Number(o.slice(5, 7)) - 1])}</button></div>
        <form class="form" data-form="fRend" style="gap:10px"><div class="date2"><label class="campo">Dal<input type="date" name="dal" value="${f.dal}" required></label><label class="campo">Al<input type="date" name="al" value="${f.al}" required></label></div>
        <p class="errore" role="alert"></p><button class="btn full" type="submit">Calcola</button></form></div>
      <div class="card"><p class="small muted">Compensi di ${h(testoPeriodo(r.dal, r.al))}</p><div class="totale"><span>Totale</span><span>${euro2(r.totaleCent)}</span></div>
        <p class="small muted">${r.staff.length} ${r.staff.length === 1 ? "persona" : "persone"} · ${testoOre(r.staff.reduce((a, p) => a + p.minClassi, 0))} di classi · ${testoOre(r.staff.reduce((a, p) => a + p.minPT, 0))} di personal${r.fino < r.al ? ` · contato fino a oggi (${dataIt(r.fino)})` : ""}</p>
        ${r.staff.length ? '<button class="btn pri full" data-act="rendPdfTutti">PDF di tutti</button>' : ""}
        ${r.staff.length && S.utente && S.utente.ruolo === "admin" ? '<button class="btn full" data-act="rendConta">Registra i compensi in contabilità</button>' : ""}</div>
      ${r.nSenzaCoach ? `<div class="avviso warn">${r.nSenzaCoach} ${r.nSenzaCoach === 1 ? "classe tenuta senza coach assegnato" : "classi tenute senza coach assegnato"}: non sono pagate a nessuno. <button class="btn sm" data-act="rendSenzaCoach">Vedi</button></div>` : ""}
      ${r.nonTenute && r.nonTenute.length ? `<div class="card"><div class="riga tra"><span class="small">${r.nonTenute.length} ${r.nonTenute.length === 1 ? "classe segnata" : "classi segnate"} come non ${r.nonTenute.length === 1 ? "tenuta" : "tenute"}</span><button class="btn sm" data-act="rendVediNonTenute">Vedi</button></div></div>` : ""}
      ${r.staff.length ? `<div class="lista">${r.staff.map((p) => `<button class="el" data-act="rendApri" data-id="${h(p.id)}"><div class="cosa"><b>${h(nomeP(p))}${p.exStaff ? ' <span class="badge">Non più staff</span>' : ""}</b>
          <span class="small muted">${p.classi.length} ${p.classi.length === 1 ? "classe" : "classi"} · ${testoOre(p.minClassi)}${p.pt.length ? ` · ${p.pt.length} PT · ${testoOre(p.minPT)}` : ""}</span>
          ${p.fisso && p.fisso.integrazioneCent ? `<span class="small muted">Minimo garantito: ${euro2(p.fisso.minimoCent)}${p.fisso.mesi > 1 ? " al mese" : ""}</span>` : minimoSaltato(p) ? '<span class="small muted">Minimo e fissi solo sul mese intero</span>' : ""}
          ${(p.classi.length && !p.tariffaClassi) || (p.pt.length && !p.tariffaPersonal) ? '<span class="small" style="color:var(--warn,#b26a00)">Tariffa oraria non impostata</span>' : ""}</div>
          <b class="num">${euro2(p.totaleCent)}</b></button>`).join("")}</div>` : '<p class="vuoto">Nessuna classe o personal dello staff nel periodo.</p>'}
      <p class="small muted">Contano le classi del palinsesto già iniziate, date al coach di quel giorno (sostituzioni comprese), e i personal non disdetti. Una classe che non si è tenuta: apri la persona e tocca «Non tenuta». Le tariffe orarie e il compenso minimo al mese si impostano nella scheda di ogni membro dello staff.</p>`;
  },
};
moduliInvio.fRend = async (f, d) => {
  if (!d.dal || !d.al || d.al < d.dal) throw new Error("La data di fine è prima di quella di inizio.");
  S.cache.fRend = { dal: d.dal, al: d.al }; vai("rendiconti");
};
azioni.rendMese = (el) => { S.cache.fRend = { dal: el.dataset.dal, al: el.dataset.al }; vai("rendiconti"); };
azioni.rendSenzaCoach = () => {
  const r = S.cache.rend;
  popup({ titolo: "Classi senza coach", full: true, corpo: `<p class="small muted">Assegna il coach nel palinsesto (anche per periodo) se queste classi vanno pagate a qualcuno.</p>
    <div class="lista rend">${r.senzaCoach.map((c) => `<div class="el"><div class="cosa"><b>${giornoBreve(c.data)} ${dataIt(c.data)} · ${h(c.ora)}</b><span class="small muted">${h(c.tipo)} · ${testoOre(c.durata)}</span></div></div>`).join("")}</div>
    ${r.nSenzaCoach > r.senzaCoach.length ? `<p class="small muted">…e altre ${r.nSenzaCoach - r.senzaCoach.length}.</p>` : ""}` });
};
azioni.rendApri = (el) => {
  const r = S.cache.rend, p = r.staff.find((x) => x.id === el.dataset.id);
  if (!p) return;
  const riga = (a, b) => `<div class="riga tra"><span>${a}</span><b class="num">${b}</b></div>`;
  popup({
    titolo: nomeP(p), full: true,
    corpo: `<p class="small muted">${h(RUOLI[p.ruolo] || (p.exStaff ? "Non più staff" : p.ruolo))} · ${h(testoPeriodo(r.dal, r.al))}${p.codiceFiscale ? ` · C.F. ${h(p.codiceFiscale)}` : ""}</p>
      <div class="card"><div class="stack small">
        ${riga(`Classi: ${p.classi.length} · ${testoOre(p.minClassi)} × ${tariffa(p.tariffaClassi)}`, euro2(p.centClassi))}
        ${riga(`Personal: ${p.pt.length} · ${testoOre(p.minPT)} × ${tariffa(p.tariffaPersonal)}`, euro2(p.centPT))}
        ${vociFisse(p).map((v) => riga(h(v.n), euro2(v.cent))).join("")}</div>
        ${minimoSaltato(p) ? '<p class="small muted">Il minimo e le voci fisse contano solo se il periodo comprende un mese intero.</p>' : ""}
        <div class="totale"><span>Totale</span><span>${euro2(p.totaleCent)}</span></div></div>
      ${p.classi.length ? `<h3>Classi</h3><div class="lista rend">${p.classi.map((c) => `<div class="el"><div class="cosa"><b>${giornoBreve(c.data)} ${dataIt(c.data).slice(0, 5)} · ${h(c.ora)} · ${h(c.tipo)}</b><span class="small muted">${testoOre(c.durata)} · ${c.iscritti} ${c.iscritti === 1 ? "iscritto" : "iscritti"} dall'app</span></div><div class="stack" style="align-items:flex-end;gap:6px"><span class="num">${euro2(c.importoCent)}</span><button class="btn sm" data-act="rendNonTenuta" data-slot="${h(c.slotId)}" data-data="${h(c.data)}" data-persona="${h(p.id)}">Non tenuta</button></div></div>`).join("")}</div>` : ""}
      ${p.pt.length ? `<h3>Personal training</h3><div class="lista rend">${p.pt.map((c) => `<div class="el"><div class="cosa"><b>${giornoBreve(c.data)} ${dataIt(c.data).slice(0, 5)} · ${h(c.ora)} · ${h(c.cliente)}</b><span class="small muted">${testoOre(c.durata)}${c.assente ? " · cliente assente" : ""}</span></div><span class="num">${euro2(c.importoCent)}</span></div>`).join("")}</div>` : ""}`,
    piede: `<button class="btn pri full" data-act="rendPdf" data-id="${h(p.id)}">Scarica PDF</button>`,
  });
};
// classe non tenuta: diventa una data saltata della classe (non conta e sparisce dal palinsesto di quel giorno)
azioni.rendNonTenuta = async (el) => {
  const { slot, data, persona } = el.dataset;
  const riapri = () => { if (S.cache.rend.staff.some((x) => x.id === persona)) azioni.rendApri({ dataset: { id: persona } }); };
  if (!(await conferma("Classe non tenuta?", `La classe di ${giornoBreve(data)} ${dataIt(data)} non viene pagata e sparisce dal palinsesto di quel giorno. Puoi ripristinarla da questa pagina.`, "Segna non tenuta", true))) { riapri(); return; }
  try {
    await api("rendicontoClasse", { slotId: slot, data });
    S.cache.rend = await api("rendicontoStaff", S.cache.fRend);
    vai("rendiconti"); toast("Classe segnata come non tenuta");
    setTimeout(riapri, 300);
  } catch (e) { toast(e.message, true); }
};
azioni.rendVediNonTenute = () => {
  const r = S.cache.rend;
  popup({ titolo: "Classi non tenute", full: true, corpo: `<p class="small muted">Non contano nei rendiconti. «Ripristina» se la classe si è tenuta.</p>
    <div class="lista rend">${r.nonTenute.map((c) => `<div class="el"><div class="cosa"><b>${giornoBreve(c.data)} ${dataIt(c.data).slice(0, 5)} · ${h(c.ora)} · ${h(c.tipo)}</b><span class="small muted">${h(c.coach || "senza coach")} · ${testoOre(c.durata)}</span></div><button class="btn sm" data-act="rendRipristina" data-slot="${h(c.slotId)}" data-data="${h(c.data)}">Ripristina</button></div>`).join("")}</div>` });
};
azioni.rendRipristina = (el) => esegui(el, async () => {
  await api("rendicontoClasse", { slotId: el.dataset.slot, data: el.dataset.data, tenuta: true });
  S.cache.rend = await api("rendicontoStaff", S.cache.fRend);
  chiudiPopup(); vai("rendiconti"); toast("Classe ripristinata");
});
const nomeFile = (r, chi) => `Rendiconto-${chi}-${r.dal === primoDelMese(r.dal) && r.al === ultimoDelMese(r.dal) ? r.dal.slice(0, 7) : `${r.dal}_${r.al}`}.pdf`.replace(/[^\w.-]+/g, "-");
azioni.rendPdf = (el) => esegui(el, async () => {
  const r = S.cache.rend, p = r.staff.find((x) => x.id === el.dataset.id);
  if (!p) return;
  await condividiPdf(pdfRendiconto(r, [p], false), nomeFile(r, `${p.cognome}-${p.nome}`));
});
azioni.rendPdfTutti = (el) => esegui(el, async () => {
  const r = S.cache.rend;
  await condividiPdf(pdfRendiconto(r, r.staff, true), nomeFile(r, "staff"));
});

// ── PDF A4: intestazione della società, riepilogo e dettaglio; una persona per sezione, che va a capo di pagina ──
export function pdfRendiconto(r, persone, riepilogo) {
  const X = 50, DX = 545, BASSO = 64;
  const img = logoPerPdf();
  const pagine = [];
  let ops, y;
  const testo = (x, yy, t, size = 10, bold = false, rgb = "0 0 0") => ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${rgb} rg ${x.toFixed(1)} ${yy.toFixed(1)} Td (${escPdf(t)}) Tj ET`);
  const destra = (xd, yy, t, size = 10, bold = false, rgb) => testo(xd - largTesto(t, size, bold), yy, t, size, bold, rgb);
  const taglia = (t, size, maxW, bold) => { let s = String(t || ""); if (largTesto(s, size, bold) <= maxW) return s; while (s && largTesto(`${s}…`, size, bold) > maxW) s = s.slice(0, -1); return `${s}…`; };
  const linea = (yy, grigio = "0.8") => ops.push(`${grigio} ${grigio} ${grigio} RG 0.6 w ${X} ${yy.toFixed(1)} m ${DX} ${yy.toFixed(1)} l S`);
  const fascia = (yy, hh) => ops.push(`0.95 0.95 0.95 rg ${X} ${(yy - 4).toFixed(1)} ${DX - X} ${hh} re f`);
  const periodo = testoPeriodo(r.dal, r.al);
  const s = r.societa || {};
  const nuovaPagina = () => { ops = []; pagine.push(ops); y = 792; };
  const intestazione = () => {
    testo(X, y, s.denominazione || "", 12, true); y -= 14;
    [s.indirizzo, s.citta, [s.codiceFiscale ? `C.F. ${s.codiceFiscale}` : "", s.partitaIva ? `P.IVA ${s.partitaIva}` : ""].filter(Boolean).join(" · ")].filter(Boolean).forEach((t) => { testo(X, y, t, 9, false, "0.3 0.3 0.3"); y -= 12; });
    if (img) { const hh = 46, ww = hh * img.w / img.h; ops.push(`q ${ww.toFixed(1)} 0 0 ${hh} ${(DX - ww).toFixed(1)} ${792 - hh + 10} cm /Im1 Do Q`); }
    y = Math.min(y, 792 - 46) - 22;
  };
  // tabella: colonne [{ t: titolo, x: posizione, w: larghezza, dx: allineata a destra }]
  const intestaTabella = (col) => { fascia(y, 16); col.forEach((c) => (c.dx ? destra(c.x + c.w, y, c.t, 9, true) : testo(c.x, y, c.t, 9, true))); y -= 16; };
  const rigaTabella = (col, valori, bold = false) => { col.forEach((c, i) => { const v = taglia(valori[i], 9.5, c.w, bold); return c.dx ? destra(c.x + c.w, y, v, 9.5, bold) : testo(c.x, y, v, 9.5, bold); }); y -= 14; };
  const spazio = (serve, seguito) => { if (y - serve < BASSO) { nuovaPagina(); if (seguito) { testo(X, y, seguito, 9, false, "0.35 0.35 0.35"); y -= 22; } return true; } return false; };

  if (riepilogo) {
    nuovaPagina(); intestazione();
    testo(X, y, "Rendiconto compensi dello staff", 17, true); y -= 18;
    testo(X, y, `Periodo: ${periodo}${r.fino < r.al ? ` (contato fino al ${dataIt(r.fino)})` : ""}`, 10.5); y -= 24;
    const col = [{ t: "Nome", x: X, w: 190 }, { t: "Classi", x: 245, w: 70, dx: 1 }, { t: "Personal", x: 320, w: 70, dx: 1 }, { t: "Ore totali", x: 395, w: 65, dx: 1 }, { t: "Importo", x: 465, w: 80, dx: 1 }];
    intestaTabella(col);
    persone.forEach((p) => { spazio(16, "Riepilogo (segue)"); rigaTabella(col, [nomeP(p), `${ore(p.minClassi)} h`, `${ore(p.minPT)} h`, ore(p.minClassi + p.minPT), euro2(p.totaleCent)]); });
    y += 4; linea(y + 8, "0.5"); y -= 8;
    rigaTabella(col, ["Totale", `${ore(persone.reduce((a, p) => a + p.minClassi, 0))} h`, `${ore(persone.reduce((a, p) => a + p.minPT, 0))} h`, ore(persone.reduce((a, p) => a + p.minClassi + p.minPT, 0)), euro2(persone.reduce((a, p) => a + p.totaleCent, 0))], true);
    if (r.nSenzaCoach) { y -= 10; testo(X, y, `${r.nSenzaCoach} ${r.nSenzaCoach === 1 ? "classe tenuta" : "classi tenute"} senza coach assegnato, non ${r.nSenzaCoach === 1 ? "inclusa" : "incluse"}.`, 9, false, "0.55 0.3 0"); y -= 12; }
  }

  persone.forEach((p) => {
    nuovaPagina(); intestazione();
    const seguito = `${nomeP(p)} – rendiconto ${periodo} (segue)`;
    testo(X, y, "Rendiconto compensi", 17, true); y -= 18;
    testo(X, y, `Periodo: ${periodo}${r.fino < r.al ? ` (contato fino al ${dataIt(r.fino)})` : ""}`, 10.5); y -= 22;
    testo(X, y, `${p.nome} ${p.cognome}`.trim(), 13, true); y -= 14;
    const dati = [RUOLI[p.ruolo] || (p.exStaff ? "" : p.ruolo), p.codiceFiscale ? `C.F. ${p.codiceFiscale}` : ""].filter(Boolean).join(" · ");
    if (dati) { testo(X, y, dati, 9.5, false, "0.3 0.3 0.3"); y -= 14; }
    y -= 8;
    const cr = [{ t: "Voce", x: X, w: 170 }, { t: "N.", x: 225, w: 40, dx: 1 }, { t: "Ore", x: 270, w: 60, dx: 1 }, { t: "Tariffa oraria", x: 335, w: 110, dx: 1 }, { t: "Importo", x: 450, w: 95, dx: 1 }];
    intestaTabella(cr);
    rigaTabella(cr, ["Classi", String(p.classi.length), ore(p.minClassi), tariffa(p.tariffaClassi), euro2(p.centClassi)]);
    rigaTabella(cr, ["Personal training", String(p.pt.length), ore(p.minPT), tariffa(p.tariffaPersonal), euro2(p.centPT)]);
    vociFisse(p).forEach((v) => rigaTabella([{ x: X, w: 390 }, { x: 450, w: 95, dx: 1 }], [v.n, euro2(v.cent)]));
    y += 4; linea(y + 8, "0.5"); y -= 8;
    rigaTabella(cr, ["Totale compenso", "", ore(p.minClassi + p.minPT), "", euro2(p.totaleCent)], true);
    y -= 14;
    const dettaglio = (titolo, lista, terza, valore) => {
      if (!lista.length) return;
      spazio(60, seguito);
      testo(X, y, titolo, 11.5, true); y -= 16;
      const cd = [{ t: "Data", x: X, w: 80 }, { t: "Ora", x: 135, w: 40 }, { t: terza, x: 180, w: 200 }, { t: "Ore", x: 385, w: 60, dx: 1 }, { t: "Importo", x: 450, w: 95, dx: 1 }];
      intestaTabella(cd);
      lista.forEach((c) => {
        if (spazio(16, seguito)) intestaTabella(cd);
        rigaTabella(cd, [`${giornoBreve(c.data)} ${dataIt(c.data)}`, c.ora, valore(c), ore(c.durata), euro2(c.importoCent)]);
      });
      y -= 10;
    };
    dettaglio("Dettaglio classi", p.classi, "Classe", (c) => c.tipo);
    dettaglio("Dettaglio personal training", p.pt, "Cliente", (c) => `${c.cliente}${c.assente ? " (assente)" : ""}`);
    spazio(70, seguito);
    y -= 26;
    testo(X, y, "Firma per ricevuta", 9.5, false, "0.3 0.3 0.3");
    ops.push(`0.4 0.4 0.4 RG 0.6 w ${X + 95} ${(y - 2).toFixed(1)} m ${X + 300} ${(y - 2).toFixed(1)} l S`);
  });
  // piè di pagina con data e numero di pagina
  const generato = `Generato il ${new Date().toLocaleDateString("it-IT", { timeZone: "Europe/Rome" })} con l'app GrossBox`;
  pagine.forEach((pg, i) => { ops = pg; testo(X, 34, generato, 8, false, "0.5 0.5 0.5"); destra(DX, 34, `Pagina ${i + 1} di ${pagine.length}`, 8, false, "0.5 0.5 0.5"); });
  return creaPdf(pagine, img);
}

// ── compensi nel gestionale: un'uscita "Compensi coach" per persona (importo e metodo modificabili prima di registrare) ──
const METODI_PAG = ["Contanti", "Bonifico", "POS", "PayPal"];
azioni.rendConta = () => {
  const r = S.cache.rend, o = oggi();
  const persone = r.staff.filter((p) => p.totaleCent > 0);
  if (!persone.length) { toast("Nessun compenso da registrare nel periodo.", true); return; }
  popup({
    titolo: "Compensi in contabilità", full: true,
    corpo: `<form class="form" data-form="rendConta">
      <p class="small muted" style="margin:0">Compensi di ${h(testoPeriodo(r.dal, r.al))}: diventano uscite «Compensi coach» del gestionale. Controlla importi e metodo (es. un fisso mensile pagato con bonifico).</p>
      <label class="campo">Data del pagamento<input type="date" name="data" value="${r.al <= o ? r.al : o}" required></label>
      ${persone.map((p, i) => `<fieldset class="stack" style="border:1px solid var(--line);border-radius:10px;padding:10px;gap:8px">
        <label class="check"><input type="checkbox" name="si_${i}" checked><span><b>${h(`${p.nome} ${p.cognome}`.trim())}</b> <span class="small muted">· calcolato ${euro2(p.totaleCent)}</span></span></label>
        <div class="riga" style="flex-wrap:nowrap;gap:8px"><label class="campo" style="flex:1">Importo (€)<input type="text" name="imp_${i}" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" value="${(p.totaleCent / 100).toFixed(2).replace(".", ",")}"></label>
        <label class="campo" style="flex:1">Metodo<select name="met_${i}">${METODI_PAG.map((m) => `<option>${m}</option>`).join("")}</select></label></div></fieldset>`).join("")}
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Registra nel gestionale</button></form>`,
  });
};
moduliInvio.rendConta = async (f, d) => {
  const r = S.cache.rend;
  const persone = r.staff.filter((p) => p.totaleCent > 0);
  const righe = [];
  persone.forEach((p, i) => {
    if (!d[`si_${i}`]) return;
    const a = Number(String(d[`imp_${i}`] || "").replace(",", "."));
    if (!(a > 0)) throw new Error(`Importo non valido per ${p.nome} ${p.cognome}.`);
    righe.push({ n: `${p.nome} ${p.cognome}`.trim(), a, m: d[`met_${i}`], x: `Compensi ${testoPeriodo(r.dal, r.al)} · ${ore(p.minClassi + p.minPT)} ore` });
  });
  if (!righe.length) throw new Error("Scegli almeno una persona.");
  let esito;
  try { esito = await api("contaCompensi", { data: d.data, righe }); } catch (e) {
    if (e.codice !== "DOPPI") throw e;
    if (!(await conferma("Compensi già registrati?", e.message, "Registra lo stesso"))) return;
    esito = await api("contaCompensi", { data: d.data, righe, conferma: true });
  }
  S.cache.contaIl = 0;
  chiudiPopup();
  toast(`${esito.n} ${esito.n === 1 ? "compenso registrato" : "compensi registrati"} nel gestionale (${euro2(Math.round(esito.totale * 100))})`);
};
