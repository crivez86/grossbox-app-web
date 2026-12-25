// GrossBox App – area utenti: diario dei massimali (storico completo con il grafico dei progressi).
import { S, api, h, schermi, azioni, moduliInvio, vai, ridisegna, toast, popup, chiudiPopup, conferma, esegui, dataIt, oggi, icona } from "/core.js?v=20261224i";

const UNITA = { kg: "kg", rip: "rip", tempo: "" };
const NOMI_TIPO = { kg: "Peso (kg)", rip: "Ripetizioni massime", tempo: "Tempo (vince il più basso)" };
const num = (v, dec = 2) => Number(v).toLocaleString("it-IT", { maximumFractionDigits: dec });
const fmtTempo = (s) => { s = Math.round(Number(s) || 0); const hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return `${hh ? `${hh}:${String(m).padStart(2, "0")}` : m}:${String(x).padStart(2, "0")}`; };
// "4:05", "1:02:30" o solo secondi → secondi
function leggiTempo(t) {
  const p = String(t || "").trim().replace(/[.,]/g, ":").split(":").map((x) => x.trim());
  if (!p.length || p.some((x) => !/^\d+$/.test(x))) return NaN;
  return p.reduce((acc, x) => acc * 60 + Number(x), 0);
}
const valore = (tipo, v) => (tipo === "tempo" ? fmtTempo(v) : tipo === "rip" ? `${num(v, 0)} rip` : `${num(v)} kg`);
const conRm = (voce) => (voce.r ? ` · ${voce.r}RM` : "");

const M = () => S.cache.mx || { catalogo: [], personali: [], voci: [] };
function tuttiEsercizi() {
  const m = M();
  const gruppi = m.catalogo.map((g) => ({ gruppo: g.gruppo, esercizi: g.esercizi }));
  if (m.personali.length) gruppi.push({ gruppo: "I tuoi esercizi", esercizi: m.personali.map((p) => ({ ...p, personale: true })) });
  return gruppi;
}
const esercizio = (k) => tuttiEsercizi().flatMap((g) => g.esercizi).find((e) => e.k === k);
const vociDi = (k) => M().voci.filter((v) => v.e === k);
// il migliore: kg → il peso più alto a 1RM (se manca, il più alto in assoluto); rip → il più alto; tempo → il più basso
function migliore(tipo, voci, rm) {
  const l = tipo === "kg" && rm ? voci.filter((v) => (v.r || 1) === rm) : voci;
  if (!l.length) return null;
  return l.reduce((b, v) => (tipo === "tempo" ? v.v < b.v : v.v > b.v || (v.v === b.v && v.d < b.d)) ? v : b);
}
function riassunto(e) {
  const voci = vociDi(e.k);
  if (!voci.length) return null;
  const b = e.tipo === "kg" ? migliore("kg", voci, 1) || migliore("kg", voci) : migliore(e.tipo, voci);
  return b;
}
const caricaMx = async () => { S.cache.mx = await api("massimali"); };

// ── elenco degli esercizi ──
schermi.massimali = {
  titolo: "Massimali", tab: "altroSocio", indietro: "altroSocio",
  carica: caricaMx,
  html: () => {
    const gruppi = tuttiEsercizi();
    const totale = M().voci.length;
    return `<button class="btn pri full" data-act="mxNuovo">+ Aggiungi un risultato</button>
      <p class="small muted" style="margin:10px 2px 0">${totale ? `${totale} ${totale === 1 ? "risultato salvato" : "risultati salvati"}. Tocca un esercizio per lo storico e il grafico dei progressi.` : "Segna qui i tuoi massimali: per ogni esercizio vedi lo storico e il grafico dei progressi."}</p>
      ${gruppi.map((g) => `<h3 style="margin:18px 2px 8px">${h(g.gruppo)}</h3><div class="lista">${g.esercizi.map((e) => {
        const b = riassunto(e);
        return `<button class="el" data-act="vai" data-to="massimale" data-e="${h(e.k)}"><div class="cosa"><b>${h(e.nome)}</b><span class="small muted">${b ? `${dataIt(b.d)}${vociDi(e.k).length > 1 ? ` · ${vociDi(e.k).length} risultati` : ""}` : NOMI_TIPO[e.tipo]}</span></div>${b ? `<span class="badge ok num">${h(valore(e.tipo, b.v))}${e.tipo === "kg" && b.r && b.r > 1 ? ` <small>${b.r}RM</small>` : ""}</span>` : ""}${icona("chev", "chev")}</button>`;
      }).join("")}</div>`).join("")}
      <button class="btn full" style="margin-top:18px" data-act="mxNuovoEsercizio">+ Nuovo esercizio</button>`;
  },
};

// ── un esercizio: record, grafico, percentuali, storico ──
schermi.massimale = {
  get titolo() { const e = S.cache.mx && esercizio(S.params && S.params.e); return e ? e.nome : "Massimale"; },
  tab: "altroSocio", indietro: "massimali",
  carica: async () => { if (!S.cache.mx) await caricaMx(); },
  html: () => {
    const e = esercizio(S.params.e);
    if (!e) return '<p class="vuoto">Esercizio non trovato.</p>';
    const voci = vociDi(e.k);
    const rms = e.tipo === "kg" ? [...new Set(voci.map((v) => v.r || 1))].sort((a, b) => a - b) : [];
    if (e.tipo === "kg" && (!S.cache.mxRm || !rms.includes(S.cache.mxRm.rm) || S.cache.mxRm.e !== e.k)) S.cache.mxRm = { e: e.k, rm: rms.includes(1) ? 1 : rms[0] };
    const rm = e.tipo === "kg" ? S.cache.mxRm.rm : null;
    const serie = (e.tipo === "kg" ? voci.filter((v) => (v.r || 1) === rm) : voci);
    const b = migliore(e.tipo, serie);
    const testa = `<div class="card" style="gap:6px"><div class="riga tra" style="align-items:flex-start"><div><span class="small muted">${e.tipo === "kg" ? `Massimale ${rm}RM` : e.tipo === "rip" ? "Massimo di ripetizioni" : "Miglior tempo"}</span>
        <div class="num" style="font-family:var(--display);font-size:40px;font-weight:700;line-height:1.1">${b ? h(valore(e.tipo, b.v)) : "–"}</div>
        <span class="small muted">${b ? `${dataIt(b.d)}` : "Ancora nessun risultato"}</span></div>
        <button class="btn pri sm" data-act="mxNuovo" data-e="${h(e.k)}">+ Aggiungi</button></div>
      ${rms.length > 1 ? `<div class="filtri" style="margin-top:6px">${rms.map((r) => `<button class="btn sm" data-act="mxRm" data-rm="${r}" aria-pressed="${r === rm}">${r}RM</button>`).join("")}</div>` : ""}</div>`;
    const grafico = serie.length ? `<div class="card" style="gap:6px"><h3 style="margin:0">Progressi${e.tipo === "kg" ? ` · ${rm}RM` : ""}</h3>${svgGrafico(e.tipo, serie)}
      <p class="small muted" id="mxPunto" style="margin:0;min-height:1.4em">${serie.length > 1 ? "Tocca un punto per vedere il risultato." : ""}${e.tipo === "tempo" ? " Più in basso è meglio." : ""}</p></div>` : "";
    const perc = e.tipo === "kg" && rm === 1 && b ? `<div class="card" style="gap:8px"><h3 style="margin:0">Percentuali del tuo 1RM</h3>
      <div class="mxPerc">${[50, 55, 60, 65, 70, 75, 80, 85, 90, 95].map((p) => `<div><span class="small muted">${p}%</span><b class="num">${num(Math.round((b.v * p) / 100 * 2) / 2, 1)}</b></div>`).join("")}</div></div>` : "";
    const ordinate = voci.slice().sort((a, x) => (a.d < x.d ? 1 : a.d > x.d ? -1 : 0));
    const record = new Set();
    // record al momento: migliore fino a quella data (per ogni RM)
    const perRm = {};
    voci.slice().sort((a, x) => (a.d < x.d ? -1 : 1)).forEach((v) => {
      const k = e.tipo === "kg" ? v.r || 1 : 0, p = perRm[k];
      if (!p || (e.tipo === "tempo" ? v.v < p : v.v > p)) { perRm[k] = v.v; record.add(v.id); }
    });
    const storico = `<div class="card" style="gap:0"><h3 style="margin:0 0 6px">Storico</h3>${ordinate.length ? `<div class="lista" style="border:0">${ordinate.map((v) => `<button class="el" data-act="mxModifica" data-id="${h(v.id)}"><div class="cosa"><b class="num">${h(valore(e.tipo, v.v))}${h(conRm(v))}</b><span class="small muted">${dataIt(v.d)}${v.n ? ` · ${h(v.n)}` : ""}</span></div>${record.has(v.id) ? '<span class="badge acc">PR</span>' : ""}${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="small muted" style="margin:0">Nessun risultato. Tocca «+ Aggiungi» per segnare il primo.</p>'}</div>`;
    const elimina = e.personale ? `<button class="btn ghost full bad" style="margin-top:6px" data-act="mxEliminaEsercizio" data-e="${h(e.k)}">Elimina l'esercizio «${h(e.nome)}»</button>` : "";
    return testa + grafico + perc + storico + elimina;
  },
  dopo: () => {
    const e = esercizio(S.params.e), tit = document.querySelector("#top .titolo");
    if (e && tit) tit.textContent = e.nome;
    const g = document.getElementById("mxSvg"), out = document.getElementById("mxPunto");
    if (!g || !out) return;
    g.addEventListener("click", (ev) => {
      const c = ev.target.closest("[data-i]");
      if (!c) return;
      g.querySelectorAll(".mxPt").forEach((x) => x.classList.toggle("sel", x.dataset.i === c.dataset.i));
      out.textContent = c.dataset.t;
    });
  },
};
azioni.mxRm = (el) => { S.cache.mxRm = { e: S.params.e, rm: Number(el.dataset.rm) }; ridisegna(); };

// grafico a linea: date sull'asse x (in proporzione al tempo), valore sull'asse y; un punto per risultato
function svgGrafico(tipo, serie) {
  const W = 340, H = 190, L = 44, R = 12, T = 14, B = 26;
  const pts = serie.slice().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const t = (d) => Date.parse(`${d}T12:00:00Z`);
  const t0 = t(pts[0].d), t1 = t(pts[pts.length - 1].d), dt = t1 - t0 || 864e5;
  let lo = Math.min(...pts.map((p) => p.v)), hi = Math.max(...pts.map((p) => p.v));
  const pad = (hi - lo) * 0.15 || Math.max(1, hi * 0.1);
  lo = Math.max(0, lo - pad); hi += pad;
  // tacche "tonde"
  const passo = (() => { const g = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(g)), m = g / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  const ticks = []; for (let v = Math.ceil(lo / passo) * passo; v <= hi + 1e-9; v += passo) ticks.push(v);
  const x = (d) => (pts.length === 1 ? (L + W - R) / 2 : L + ((t(d) - t0) / dt) * (W - L - R));
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const etY = (v) => (tipo === "tempo" ? fmtTempo(v) : num(v, 1));
  const mese = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
  const linea = pts.map((p, i) => `${i ? "L" : "M"}${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const etX = pts.length === 1 ? [pts[0]] : [pts[0], pts[pts.length - 1]];
  return `<svg id="mxSvg" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Grafico dei progressi: ${pts.length} risultati" style="display:block;overflow:visible">
    ${ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="var(--muted)">${etY(v)}</text>`).join("")}
    ${etX.map((p, i) => `<text x="${x(p.d).toFixed(1)}" y="${H - 6}" text-anchor="${pts.length === 1 ? "middle" : i ? "end" : "start"}" font-size="11" fill="var(--muted)">${mese(p.d)}</text>`).join("")}
    ${pts.length > 1 ? `<path d="${linea}" fill="none" stroke="var(--acc)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>` : ""}
    ${pts.map((p, i) => `<g class="mxPt" data-i="${i}" data-t="${h(`${dataIt(p.d)} · ${valore(tipo, p.v)}${p.r ? ` (${p.r}RM)` : ""}${p.n ? ` · ${p.n}` : ""}`)}"><circle cx="${x(p.d).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="14" fill="transparent"/><circle class="mxDot" cx="${x(p.d).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="4.5" fill="var(--acc)" stroke="var(--surface)" stroke-width="2"/><title>${h(`${dataIt(p.d)} · ${valore(tipo, p.v)}`)}</title></g>`).join("")}
  </svg>`;
}

// ── aggiungi o modifica un risultato ──
function formRisultato(e, v) {
  const tipo = e ? e.tipo : "kg";
  const scelta = e ? `<input type="hidden" name="e" value="${h(e.k)}">` : `<label class="campo">Esercizio<select name="e" required data-mxsel><option value="">Scegli…</option>${tuttiEsercizi().map((g) => `<optgroup label="${h(g.gruppo)}">${g.esercizi.map((x) => `<option value="${h(x.k)}" data-tipo="${x.tipo}">${h(x.nome)}</option>`).join("")}</optgroup>`).join("")}</select></label>`;
  const val = v ? (tipo === "tempo" ? fmtTempo(v.v) : String(v.v).replace(".", ",")) : "";
  return `<form class="form" data-form="mxSalva">${v ? `<input type="hidden" name="id" value="${h(v.id)}">` : ""}${scelta}
    <label class="campo">Data<input type="date" name="d" value="${h(v ? v.d : oggi())}" max="${oggi()}" required></label>
    <div class="riga" style="gap:10px;flex-wrap:nowrap;align-items:flex-end">
      <label class="campo" style="flex:2" data-mxval><span data-mxlab>${tipo === "tempo" ? "Tempo (min:sec)" : tipo === "rip" ? "Ripetizioni" : "Peso (kg)"}</span><input type="text" name="v" value="${h(val)}" inputmode="${tipo === "tempo" ? "numeric" : "decimal"}" placeholder="${tipo === "tempo" ? "es. 4:05" : tipo === "rip" ? "es. 12" : "es. 100"}" required autocomplete="off"></label>
      <label class="campo" style="flex:1${tipo === "kg" ? "" : ";display:none"}" data-mxrm>Ripetizioni<input type="number" name="r" value="${h(v && v.r ? v.r : 1)}" min="1" max="20"></label></div>
    <label class="campo">Nota (facoltativa)<input type="text" name="n" value="${h(v && v.n ? v.n : "")}" maxlength="200" placeholder="es. con cintura, gara, WOD…"></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">${v ? "Salva le modifiche" : "Salva"}</button>
    ${v ? `<button class="btn ghost full bad" type="button" data-act="mxElimina" data-id="${h(v.id)}">Elimina questo risultato</button>` : ""}</form>`;
}
function collegaSelect() {
  const sel = document.querySelector("#velo [data-mxsel]");
  if (!sel) return;
  sel.addEventListener("change", () => {
    const tipo = (sel.selectedOptions[0] || {}).dataset ? sel.selectedOptions[0].dataset.tipo : "kg";
    const lab = document.querySelector("#velo [data-mxlab]"), inp = document.querySelector('#velo input[name="v"]'), rmc = document.querySelector("#velo [data-mxrm]");
    lab.textContent = tipo === "tempo" ? "Tempo (min:sec)" : tipo === "rip" ? "Ripetizioni" : "Peso (kg)";
    inp.placeholder = tipo === "tempo" ? "es. 4:05" : tipo === "rip" ? "es. 12" : "es. 100";
    inp.inputMode = tipo === "tempo" ? "numeric" : "decimal";
    rmc.style.display = tipo === "kg" ? "" : "none";
  });
}
azioni.mxNuovo = (el) => esegui(el, async () => {
  if (!S.cache.mx) await caricaMx();
  const e = el.dataset.e ? esercizio(el.dataset.e) : null;
  popup({ titolo: e ? `Nuovo risultato · ${e.nome}` : "Nuovo risultato", corpo: formRisultato(e, null) });
  collegaSelect();
});
azioni.mxModifica = (el) => {
  const v = M().voci.find((x) => x.id === el.dataset.id);
  const e = v && esercizio(v.e);
  if (!v || !e) return;
  popup({ titolo: `${e.nome} · ${dataIt(v.d)}`, corpo: formRisultato(e, v) });
};
moduliInvio.mxSalva = async (f, d) => {
  const e = esercizio(d.e);
  if (!e) throw new Error("Scegli l'esercizio.");
  let v = d.v;
  if (e.tipo === "tempo") { v = leggiTempo(d.v); if (!(v > 0)) throw new Error("Scrivi il tempo come minuti:secondi, es. 4:05."); }
  else v = String(d.v).trim().replace(",", ".");
  const r = await api("salvaMassimale", { voce: { id: d.id || undefined, e: d.e, d: d.d, v, r: e.tipo === "kg" ? d.r : undefined, n: d.n } });
  const prima = migliore(e.tipo, vociDi(e.k).filter((x) => x.id !== r.voce.id && (e.tipo !== "kg" || (x.r || 1) === (r.voce.r || 1))));
  S.cache.mx = r;
  chiudiPopup();
  const pr = !prima || (e.tipo === "tempo" ? r.voce.v < prima.v : r.voce.v > prima.v);
  toast(pr && !d.id ? `🏆 Nuovo record: ${valore(e.tipo, r.voce.v)}${conRm(r.voce)}` : "Risultato salvato");
  if (S.schermo === "massimale" && S.params.e === e.k) ridisegna(); else vai("massimale", { e: e.k });
};
azioni.mxElimina = async (el) => {
  if (!(await conferma("Eliminare il risultato?", "Lo togli dallo storico e dal grafico.", "Elimina", true))) return;
  await esegui(el, async () => { S.cache.mx = await api("eliminaMassimale", { id: el.dataset.id }); chiudiPopup(); toast("Risultato eliminato"); ridisegna(); });
};

// ── esercizi personali ──
azioni.mxNuovoEsercizio = () => popup({
  titolo: "Nuovo esercizio",
  corpo: `<form class="form" data-form="mxEsercizio"><label class="campo">Nome<input type="text" name="nome" maxlength="40" required placeholder="es. Thruster, Wall ball, 2 km row…" autocomplete="off"></label>
    <label class="campo">Come si misura<select name="tipo">${Object.entries(NOMI_TIPO).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Crea esercizio</button></form>`,
});
moduliInvio.mxEsercizio = async (f, d) => {
  const r = await api("esercizioMassimale", { nome: d.nome, tipo: d.tipo });
  S.cache.mx = r; chiudiPopup(); toast(`Esercizio «${r.nuovo.nome}» creato`);
  vai("massimale", { e: r.nuovo.k });
};
azioni.mxEliminaEsercizio = async (el) => {
  const e = esercizio(el.dataset.e);
  if (!e) return;
  const n = vociDi(e.k).length;
  if (!(await conferma(`Eliminare «${e.nome}»?`, n ? `Si cancellano anche ${n === 1 ? "il risultato salvato" : `i ${n} risultati salvati`}.` : "L'esercizio non ha risultati.", "Elimina", true))) return;
  await esegui(el, async () => { S.cache.mx = await api("esercizioMassimale", { elimina: e.k }); toast("Esercizio eliminato"); vai("massimali"); });
};
