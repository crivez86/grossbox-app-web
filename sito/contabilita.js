// GrossBox App – Contabilità (solo admin). I dati restano nel sito GrossBox Gestionale: il server dell'app li legge e li
// scrive con la sua chiave (azioni conta*). Stesse regole del gestionale: movimenti per mese, saldi dei conti dal saldo di
// partenza, giroconti e rettifiche che non contano come entrate o uscite, budget mensile per categoria, eventi.
import { S, api, h, schermi, azioni, moduliInvio, vai, render, popup, chiudiPopup, conferma, toast, esegui } from "/core.js?v=20261224i";

const MESI = ["Gen", "Feb", "Mar", "Apr", "Mag", "Giu", "Lug", "Ago", "Set", "Ott", "Nov", "Dic"];
const MESI_L = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
const METODI = ["Contanti", "POS", "Bonifico", "PayPal", "Stripe", "Nexi online"];
const CONTI = ["Contanti", "PayPal", "Conto corrente"];
const CONTO_DI = { Contanti: "Contanti", PayPal: "PayPal", Bonifico: "Conto corrente", POS: "Conto corrente", Stripe: "Conto corrente", "Nexi online": "Conto corrente" };
const VISTE = [["panoramica", "Panoramica"], ["movimenti", "Movimenti"], ["conti", "Conti"], ["budget", "Budget"], ["eventi", "Eventi"], ["fisse", "Spese fisse"]];
const BOLL = { Acqua: "m³", Gas: "m³", Gasolio: "L", Luce: "kWh", Rifiuti: "" };
const BOLL_LAB = { Acqua: "Consumo acqua (m³)", Gas: "Consumo gas (m³)", Gasolio: "Litri acquistati (L)", Luce: "Consumo luce (kWh)" };
const PRIMO_ANNO = 2021;
const eur = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", useGrouping: "always" });
const eur0 = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR", maximumFractionDigits: 0, useGrouping: "always" });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const oggiC = () => iso(new Date());
const annoC = () => new Date().getFullYear();
const dmy = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "");
const nuovoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const segno = (n) => (n > 0 ? "+" : "") + eur0.format(n);
const pct = (a, b) => (b ? Math.round((a - b) / Math.abs(b) * 100) : null);
function importo(s) {
  s = String(s == null ? "" : s).replace(/[\s€]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = Number(s);
  return s !== "" && isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

// ── stato ──
const D = () => S.cache.conta;                       // { cfg, mesi, pub, cassa }
const U = () => (S.cache.contaUi = S.cache.contaUi || { v: "panoramica", y: annoC(), pm: "", f: { q: "", mese: "", tipo: "", cat: "", met: "", ev: "" }, tutti: false, tblY: false });
const cfg = () => { const c = (D() && D().cfg) || {}; return { cats: c.cats || [], eventi: c.eventi || [], saldi: c.saldi || { dal: `${annoC()}-01-01`, v: {} }, budget: c.budget || {} }; };
function righeAnno(y) { let out = []; for (let m = 1; m <= 12; m++) { const r = D().mesi[`${y}-${String(m).padStart(2, "0")}`]; if (r) out = out.concat(r); } return out; }
function tutteRighe() { let out = []; for (const k in D().mesi) out = out.concat(D().mesi[k]); return out; }
function anni() { const ys = []; for (let y = PRIMO_ANNO; y <= annoC() + 1; y++) if (y <= annoC() || righeAnno(y).length) ys.push(y); return ys; }
const somma = (rows, t) => rows.reduce((s, r) => s + (r.t === t ? r.a : 0), 0);
function perCat(rows, t) { const o = {}; for (const r of rows) if (r.t === t) o[r.c] = (o[r.c] || 0) + r.a; return o; }
function saldi() {
  const s = cfg().saldi, v = {};
  CONTI.forEach((c) => { v[c] = Number((s.v || {})[c]) || 0; });
  for (const r of tutteRighe()) {
    if (r.d < s.dal) continue;
    if (r.t === "R") { if (r.m in v) v[r.m] += r.a; } else if (r.t === "G") { if (r.m in v) v[r.m] -= r.a; if (r.m2 in v) v[r.m2] += r.a; } else { const c = CONTO_DI[r.m]; if (c) v[c] += r.t === "E" ? r.a : -r.a; }
  }
  return v;
}
const inAttesa = () => (D().cassa || []).slice().sort((a, b) => (a.d < b.d ? -1 : 1));
function tutteCategorie(rows) { const n = cfg().cats.map((c) => c.n); for (const r of rows) if ((r.t === "E" || r.t === "U") && r.c && !n.includes(r.c)) n.push(r.c); return n; }
const opt = (v, l, sel) => `<option value="${h(v)}"${v === sel ? " selected" : ""}>${h(l)}</option>`;
const isBolletta = (c) => /^bollett/i.test(c || "");
function descr(r) {
  if (r.t === "R") return `Rettifica saldo ${r.m}${r.x ? " · " + r.x : ""}`;
  if (r.t === "G") return `Giroconto: ${r.m} → ${r.m2}${r.x ? " · " + r.x : ""}`;
  const bi = r.b ? r.b + (r.q != null && BOLL[r.b] ? ` · ${String(r.q).replace(".", ",")} ${BOLL[r.b]}` : "") : "";
  return bi ? bi + (r.x ? " · " + r.x : "") : (r.x || "");
}
function aggiornaMesi(m) { for (const k in m || {}) { if (m[k] && m[k].length) D().mesi[k] = m[k]; else delete D().mesi[k]; } }
function trovaRiga(k, id) { return (D().mesi[k] || []).find((r) => r.i === id); }

// ── grafica ──
const STILE = `<style id="contaCss">
.cnt{display:flex;flex-direction:column;gap:12px}
.cnt .tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.cnt .tile{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:12px;display:flex;flex-direction:column;gap:3px;min-width:0}
.cnt .tile .lab{font-size:13px;color:var(--muted);line-height:1.25}
.cnt .tile .val{font-family:var(--display);font-size:26px;font-weight:700;line-height:1.1}
.cnt .tile .sub{font-size:12px;color:var(--muted);line-height:1.3}
.cnt .tile.good .val,.cnt .pos{color:var(--ok)} .cnt .tile.bad .val,.cnt .neg{color:var(--bad)} .cnt .tile.accent .val{color:var(--acc)} .cnt .tile.warn .val{color:var(--warn)}
.cnt .scroll{overflow-x:auto;-webkit-overflow-scrolling:touch}
.cnt svg text{fill:var(--muted);font-size:12px;font-family:var(--body)}
.cnt .leg{display:flex;gap:10px;flex-wrap:wrap;font-size:13px;color:var(--muted)} .cnt .leg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.cnt .catrow{display:grid;grid-template-columns:minmax(0,1.3fr) 1fr auto;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line);font-size:15px}
.cnt .catrow .d{font-size:12px;color:var(--muted)}
.cnt .bar{height:8px;border-radius:6px;background:var(--raised);overflow:hidden} .cnt .bar i{display:block;height:100%;border-radius:6px}
.cnt .bar.good i{background:var(--ok)} .cnt .bar.bad i{background:var(--bad)}
.cnt table{width:100%;border-collapse:collapse;font-size:14px} .cnt th,.cnt td{padding:7px 6px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
.cnt th{color:var(--muted);font-weight:600;font-size:12px;text-transform:uppercase;letter-spacing:.03em} .cnt .r{text-align:right} .cnt tfoot td{font-weight:700}
.cnt .mov{display:flex;align-items:center;gap:10px}
.cnt .mov .imp{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap;text-align:right}
.cnt .mov .muted2{color:var(--muted)}
.cnt .sel{display:flex;gap:8px;flex-wrap:wrap} .cnt .sel select{flex:1 1 140px;min-width:0}
.cnt select,.cnt input[type=text],.cnt input[type=search]{background:var(--raised);border:1px solid var(--line);border-radius:10px;padding:9px 10px;color:var(--ink)}
.cnt .bud input{width:84px;text-align:right}
.y0{--c:#fd7205}.y1{--c:#3ccf74}.y2{--c:#5aa9ff}.y3{--c:#ffc23d}.y4{--c:#c084fc}.y5{--c:#ff5d52}.y6{--c:#2dd4bf}.y7{--c:#a3a3a0}
</style>`;
const YCOL = ["#fd7205", "#3ccf74", "#5aa9ff", "#ffc23d", "#c084fc", "#ff5d52", "#2dd4bf", "#a3a3a0"];
const colAnno = (y) => YCOL[(((y - 2021) % 8) + 8) % 8];
const tile = (k, lab, val, sub) => `<div class="tile ${k}"><span class="lab">${h(lab)}</span><span class="val num">${val}</span><span class="sub">${sub || "&nbsp;"}</span></div>`;
function delta(a, b, suGiu) { const p = pct(a, b); if (p == null) return ""; const su = p >= 0; return `<span class="badge ${su === suGiu ? "ok" : "bad"}">${su ? "+" : ""}${p}%</span>`; }
function massimo(v) { v = Math.max(1, v); const st = v > 80000 ? 20000 : v > 40000 ? 10000 : v > 16000 ? 5000 : v > 8000 ? 2000 : v > 3000 ? 1000 : 500; return [Math.ceil(v / st) * st, st]; }
function griglia(mx, st, L, W, yy) { let g = ""; for (let v = 0; v <= mx; v += st) g += `<line x1="${L}" x2="${W - 4}" y1="${yy(v)}" y2="${yy(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${yy(v) + 4}" text-anchor="end">${(v / 1000).toLocaleString("it-IT")}k</text>`; return g; }
function graficoMesi(rows, pm) {
  const E = Array(12).fill(0), Us = Array(12).fill(0);
  for (const r of rows) { const m = +r.d.slice(5, 7) - 1; if (r.t === "E") E[m] += r.a; else if (r.t === "U") Us[m] += r.a; }
  const [mx, st] = massimo(Math.max(...E, ...Us));
  const W = 640, H = 230, L = 44, T = 10, B = 24, pw = (W - L - 8) / 12, ph = H - T - B, yy = (v) => T + ph - v / mx * ph;
  let g = griglia(mx, st, L, W, yy);
  for (let m = 0; m < 12; m++) {
    const x = L + m * pw + pw * 0.12, bw = pw * 0.36, mm = String(m + 1).padStart(2, "0"), dim = pm && pm !== mm ? ' opacity=".3"' : "";
    g += `<g data-act="contaMese" data-m="${mm}" style="cursor:pointer"${dim}><rect x="${L + m * pw}" y="${T}" width="${pw}" height="${ph + B}" fill="transparent"/>`;
    g += `<rect x="${x}" y="${yy(E[m])}" width="${bw}" height="${T + ph - yy(E[m])}" rx="2" fill="var(--ok)"/>`;
    g += `<rect x="${x + bw + 2}" y="${yy(Us[m])}" width="${bw}" height="${T + ph - yy(Us[m])}" rx="2" fill="var(--bad)"/>`;
    g += `<text x="${L + m * pw + pw / 2}" y="${H - 7}" text-anchor="middle"${pm === mm ? ' style="fill:var(--ink);font-weight:700"' : ""}>${MESI[m]}</text></g>`;
  }
  return `<div class="scroll"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:520px;height:auto" role="img" aria-label="Entrate e uscite per mese">${g}</svg></div>`;
}
const anniConfronto = () => anni().filter((y) => righeAnno(y).some((r) => r.t === "E")).slice(-6);
function entratePerMese(ys) { return ys.map((y) => { const a = Array(12).fill(0); for (const r of righeAnno(y)) if (r.t === "E") a[+r.d.slice(5, 7) - 1] += r.a; return a; }); }
function graficoAnni(pm) {
  const ys = anniConfronto();
  if (!ys.length) return '<p class="vuoto">Nessuna entrata registrata.</p>';
  const M = entratePerMese(ys), [mx, st] = massimo(Math.max(...M.flat()));
  const W = 640, H = 240, L = 44, T = 10, B = 24, pw = (W - L - 8) / 12, ph = H - T - B, yy = (v) => T + ph - v / mx * ph, gap = 1.5, bw = (pw * 0.84 - (ys.length - 1) * gap) / ys.length;
  let g = griglia(mx, st, L, W, yy);
  for (let m = 0; m < 12; m++) {
    const mm = String(m + 1).padStart(2, "0"), dim = pm && pm !== mm ? ' opacity=".3"' : "";
    g += `<g data-act="contaMese" data-m="${mm}" style="cursor:pointer"${dim}><rect x="${L + m * pw}" y="${T}" width="${pw}" height="${ph + B}" fill="transparent"/>`;
    ys.forEach((y, i) => { const v = M[i][m], x = L + m * pw + pw * 0.08 + i * (bw + gap), top = yy(v); g += `<rect x="${x}" y="${top}" width="${bw}" height="${Math.max(0, T + ph - top)}" rx="1.5" fill="${colAnno(y)}"/>`; });
    g += `<text x="${L + m * pw + pw / 2}" y="${H - 7}" text-anchor="middle"${pm === mm ? ' style="fill:var(--ink);font-weight:700"' : ""}>${MESI[m]}</text></g>`;
  }
  return `<div class="leg" style="margin:6px 0 4px">${ys.map((y) => `<span><i style="background:${colAnno(y)}"></i>${y}${y === annoC() ? " (in corso)" : ""}</span>`).join("")}</div>
    <div class="scroll"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:560px;height:auto" role="img" aria-label="Entrate di ogni mese, un colore per anno">${g}</svg></div>`;
}
function tabellaAnni() {
  const ys = anniConfronto();
  if (!ys.length) return '<p class="vuoto">Nessuna entrata registrata.</p>';
  const M = entratePerMese(ys);
  return `<div class="scroll"><table><thead><tr><th>Mese</th>${ys.map((y) => `<th class="r">${y}</th>`).join("")}</tr></thead><tbody>
    ${MESI_L.map((n, m) => `<tr><td>${n}</td>${ys.map((y, i) => `<td class="r num">${M[i][m] ? eur0.format(M[i][m]) : '<span class="muted">—</span>'}</td>`).join("")}</tr>`).join("")}
    </tbody><tfoot><tr><td>Totale</td>${ys.map((y, i) => `<td class="r num">${eur0.format(M[i].reduce((a, b) => a + b, 0))}</td>`).join("")}</tr></tfoot></table></div>`;
}
function listaCat(cur, prev, tot, k, lab) {
  const ks = Object.keys(cur).sort((a, b) => cur[b] - cur[a]);
  if (!ks.length) return '<p class="vuoto">Nessun movimento.</p>';
  const mx = cur[ks[0]], pt = Object.values(prev).reduce((a, b) => a + b, 0), p = pct(tot, pt);
  return ks.map((c) => { const pp = pct(cur[c], prev[c]); return `<div class="catrow"><div>${h(c)}<div class="d">${Math.round(cur[c] / tot * 100)}% del totale${pp == null ? "" : ` · ${pp >= 0 ? "+" : ""}${pp}% ${lab}`}</div></div><div class="bar ${k}"><i style="width:${Math.max(2, cur[c] / mx * 100)}%"></i></div><div class="num">${eur0.format(cur[c])}</div></div>`; }).join("")
    + `<div class="catrow" style="border-bottom:0;font-weight:700"><div>Totale<div class="d" style="font-weight:400">${p == null ? "tutte le categorie" : `tutte le categorie · ${p >= 0 ? "+" : ""}${p}% ${lab}`}</div></div><div></div><div class="num">${eur0.format(tot)}</div></div>`;
}
function totaliAnni() {
  const ys = anni().filter((y) => righeAnno(y).some((x) => x.t === "E" || x.t === "U"));
  if (!ys.length) return "";
  const T = ys.map((y) => { const r = righeAnno(y).filter((x) => x.t === "E" || x.t === "U"); return { y, e: somma(r, "E"), u: somma(r, "U"), n: r.length }; });
  const TE = T.reduce((a, d) => a + d.e, 0), TU = T.reduce((a, d) => a + d.u, 0), per = `${ys[0]}–${ys[ys.length - 1]}`;
  const [mx, st] = massimo(Math.max(...T.map((d) => Math.max(d.e, d.u))));
  const W = 640, H = 220, L = 48, To = 10, B = 24, pw = (W - L - 8) / T.length, ph = H - To - B, yy = (v) => To + ph - v / mx * ph, bw = Math.min(40, pw * 0.3);
  let g = griglia(mx, st, L, W, yy);
  T.forEach((d, i) => {
    const cx = L + i * pw + pw / 2;
    g += `<rect x="${cx - bw - 1}" y="${yy(d.e)}" width="${bw}" height="${To + ph - yy(d.e)}" rx="2" fill="var(--ok)"/><rect x="${cx + 1}" y="${yy(d.u)}" width="${bw}" height="${To + ph - yy(d.u)}" rx="2" fill="var(--bad)"/>`;
    g += `<text x="${cx}" y="${H - 7}" text-anchor="middle">${d.y}${d.y === annoC() ? "*" : ""}</text>`;
  });
  return `<div class="card"><h3>Totale entrate e uscite</h3>
    <div class="tiles" style="margin-top:10px">${tile("good", "Entrate " + per, eur0.format(TE), "tutti gli anni registrati")}${tile("bad", "Uscite " + per, eur0.format(TU), "tutti gli anni registrati")}</div>
    <div class="tiles" style="margin-top:10px;grid-template-columns:1fr">${tile(TE - TU >= 0 ? "accent" : "warn", "Risultato complessivo", segno(TE - TU), "entrate meno uscite dal " + ys[0])}</div>
    <div class="leg" style="margin-top:10px"><span><i style="background:var(--ok)"></i>Entrate</span><span><i style="background:var(--bad)"></i>Uscite</span>${ys.includes(annoC()) ? "<span>* anno in corso</span>" : ""}</div>
    <div class="scroll"><svg viewBox="0 0 ${W} ${H}" style="width:100%;min-width:460px;height:auto" role="img" aria-label="Entrate e uscite per anno">${g}</svg></div>
    <div class="scroll"><table><thead><tr><th>Anno</th><th class="r">Mov.</th><th class="r">Entrate</th><th class="r">Uscite</th><th class="r">Risultato</th></tr></thead><tbody>
    ${T.slice().reverse().map((d) => `<tr><td>${d.y}</td><td class="r num">${d.n}</td><td class="r num">${eur0.format(d.e)}</td><td class="r num">${eur0.format(d.u)}</td><td class="r num ${d.e - d.u >= 0 ? "pos" : "neg"}">${segno(d.e - d.u)}</td></tr>`).join("")}
    </tbody><tfoot><tr><td>Totale</td><td class="r num">${T.reduce((a, d) => a + d.n, 0)}</td><td class="r num">${eur0.format(TE)}</td><td class="r num">${eur0.format(TU)}</td><td class="r num">${segno(TE - TU)}</td></tr></tfoot></table></div></div>`;
}

// ── viste ──
function vPanoramica() {
  const u = U(), y = u.y, pm = u.pm || "", inM = (r) => !pm || r.d.slice(5, 7) === pm, mese = pm ? MESI_L[+pm - 1].toLowerCase() : "";
  const oggi = oggiC(), rowsY = righeAnno(y), rows = rowsY.filter(inM), E = somma(rows, "E"), Us = somma(rows, "U");
  const parziale = y === annoC() && (!pm || pm === oggi.slice(5, 7));
  const taglio = parziale ? (y - 1) + oggi.slice(4) : `${y - 1}-12-31`;
  const prev = righeAnno(y - 1).filter((r) => inM(r) && r.d <= taglio), pE = somma(prev, "E"), pU = somma(prev, "U");
  const lab = pm ? (parziale ? `stesso periodo di ${mese} ${y - 1}` : `rispetto a ${mese} ${y - 1}`) : (parziale ? `stesso periodo ${y - 1}` : `sul ${y - 1}`);
  const wlab = pm ? (parziale ? `nello stesso periodo di ${mese} ${y - 1}` : `a ${mese} ${y - 1}`) : (parziale ? `nello stesso periodo ${y - 1}` : `nel ${y - 1}`);
  const per = pm ? `${MESI_L[+pm - 1]} ${y}` : String(y);
  const sv = saldi(), tot = CONTI.reduce((a, c) => a + sv[c], 0), np = inAttesa().length;
  const clab = pm ? (parziale ? `stesso periodo di ${mese} ${y - 1}` : `su ${mese} ${y - 1}`) : (parziale ? `stesso periodo ${y - 1}` : `sul ${y - 1}`);
  return `${np ? `<div class="avviso warn"><div><b>${np} ${np === 1 ? "incasso" : "incassi"}</b> inseriti dai collaboratori da registrare.<br><button class="btn sm" data-act="contaVista" data-v="movimenti">Vai ai movimenti</button></div></div>` : ""}
    <div class="sel"><select data-cset="pm" aria-label="Periodo">${opt("", "Tutto l'anno " + y, pm)}${MESI_L.map((m, i) => opt(String(i + 1).padStart(2, "0"), `${m} ${y}`, pm)).join("")}</select></div>
    <div class="tiles">
      ${tile("good", "Entrate " + per, eur0.format(E), prev.length ? `${delta(E, pE, true)} ${lab}` : "")}
      ${tile("bad", "Uscite " + per, eur0.format(Us), prev.length ? `${delta(Us, pU, false)} ${lab}` : "")}
      ${tile(E - Us >= 0 ? "accent" : "warn", "Risultato " + per, segno(E - Us), prev.length ? `era ${segno(pE - pU)} ${wlab}` : "")}
      ${tile("", "In cassa oggi", eur0.format(tot), CONTI.map((c) => `${c} ${eur0.format(sv[c])}`).join(" · "))}
    </div>
    <div class="card"><h3>Mese per mese, ${y}</h3><div class="leg" style="margin:6px 0"><span><i style="background:var(--ok)"></i>Entrate</span><span><i style="background:var(--bad)"></i>Uscite</span><span>Tocca un mese per vederlo</span></div>${graficoMesi(rowsY, pm)}</div>
    <div class="card"><div class="riga tra"><h3>Entrate, confronto tra anni</h3><button class="btn sm" data-act="contaTblY">${u.tblY ? "Grafico" : "Numeri"}</button></div>${u.tblY ? tabellaAnni() : graficoAnni(pm)}</div>
    <div class="card"><h3>Entrate per categoria${pm ? ", " + mese : ""}</h3>${listaCat(perCat(rows, "E"), perCat(prev, "E"), E, "good", clab)}</div>
    <div class="card"><h3>Uscite per categoria${pm ? ", " + mese : ""}</h3>${listaCat(perCat(rows, "U"), perCat(prev, "U"), Us, "bad", clab)}</div>
    ${totaliAnni()}`;
}
function filtrati() {
  const u = U(), f = u.f, q = f.q.trim().toLowerCase();
  return righeAnno(u.y).filter((r) => (!f.mese || r.d.slice(5, 7) === f.mese) && (!f.tipo || r.t === f.tipo || (f.tipo === "G" && r.t === "R")) && (!f.cat || r.c === f.cat) && (!f.met || r.m === f.met || r.m2 === f.met) && (!f.ev || r.e === f.ev)
    && (!q || `${r.n || ""} ${r.x || ""} ${r.c} ${r.e || ""} ${r.b || ""}`.toLowerCase().includes(q))).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : 0));
}
function importoRiga(r) {
  if (r.t === "E") return `<span class="pos">+${eur.format(r.a)}</span>`;
  if (r.t === "U") return `<span class="neg">−${eur.format(r.a)}</span>`;
  if (r.t === "R") return `<span class="muted2">${r.a > 0 ? "+" : "−"}${eur.format(Math.abs(r.a))}</span>`;
  return `<span class="muted2">${eur.format(r.a)}</span>`;
}
function htmlListaMov() {
  const u = U(), rows = filtrati(), E = somma(rows, "E"), Us = somma(rows, "U");
  const lim = u.tutti ? rows.length : 150;
  return `<p class="small muted"><b>${rows.length}</b> movimenti nel ${u.y} · Entrate <b class="pos">${eur.format(E)}</b> · Uscite <b class="neg">${eur.format(Us)}</b> · Risultato <b>${eur.format(E - Us)}</b></p>
    ${rows.length ? `<div class="lista">${rows.slice(0, lim).map((r) => `<button class="el" data-act="contaApri" data-id="${h(r.i)}" data-k="${r.d.slice(0, 7)}"><div class="cosa"><b>${h(r.n || (r.t === "G" ? "Giroconto" : r.t === "R" ? "Rettifica saldo" : r.c))}</b>
      <span class="small muted">${dmy(r.d)} · ${h(r.t === "G" ? `${r.m} → ${r.m2}` : r.t === "R" ? r.m : `${r.c} · ${r.m}`)}${r.e ? ` · <span class="badge acc">${h(r.e)}</span>` : ""}</span>
      ${descr(r) && r.t !== "G" && r.t !== "R" ? `<span class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${h(descr(r))}</span>` : (r.x && (r.t === "G" || r.t === "R") ? `<span class="small muted">${h(r.x)}</span>` : "")}</div>
      <span class="imp num" style="font-weight:700;white-space:nowrap">${importoRiga(r)}</span></button>`).join("")}</div>
      ${rows.length > lim ? `<button class="btn full" data-act="contaTutti">Mostra tutti i ${rows.length} movimenti</button>` : ""}` : '<p class="vuoto">Nessun movimento con questi filtri.</p>'}`;
}
function vMovimenti() {
  const u = U(), f = u.f, pend = inAttesa(), evs = cfg().eventi.map((e) => e.n);
  return `${pend.length ? `<div class="card"><div class="riga tra"><h3>Da registrare (${pend.length})</h3><button class="btn sm pri" data-act="contaRegTutti">Registra tutti</button></div>
      <p class="small muted">Incassi inseriti dai collaboratori nel gestionale. Entrano nei conti solo dopo la registrazione.</p>
      <div class="lista" style="margin-top:8px">${pend.map((p) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(p.n || p.c || "Incasso")}</b><span class="small muted">${dmy(p.d)} · ${h(p.c)} · ${h(p.m)} · da ${h(p.da || "collaboratore")}</span>${p.x ? `<span class="small muted">${h(p.x)}</span>` : ""}
        <span class="riga" style="gap:6px;margin-top:6px"><button class="btn sm pri" data-act="contaReg" data-id="${h(p._id)}">Registra</button><button class="btn sm bad" data-act="contaScarta" data-id="${h(p._id)}">Scarta</button></span></div><b class="pos num">${eur.format(p.a)}</b></div>`).join("")}</div></div>` : ""}
    <div class="riga" style="gap:8px"><button class="btn pri" style="flex:1" data-act="contaNuovo">+ Movimento</button><button class="btn" style="flex:1" data-act="contaGiro">+ Giroconto</button></div>
    <div class="card" style="display:flex;flex-direction:column;gap:8px">
      <input type="search" id="contaQ" placeholder="Cerca nome o descrizione" value="${h(f.q)}" aria-label="Cerca" autocomplete="off">
      <div class="sel">
        <select data-cf="mese" aria-label="Mese">${opt("", "Tutti i mesi", f.mese)}${MESI_L.map((m, i) => opt(String(i + 1).padStart(2, "0"), m, f.mese)).join("")}</select>
        <select data-cf="tipo" aria-label="Tipo">${opt("", "Entrate e uscite", f.tipo)}${opt("E", "Solo entrate", f.tipo)}${opt("U", "Solo uscite", f.tipo)}${opt("G", "Giroconti e rettifiche", f.tipo)}</select>
        <select data-cf="cat" aria-label="Categoria">${opt("", "Tutte le categorie", f.cat)}${tutteCategorie(righeAnno(u.y)).map((n) => opt(n, n, f.cat)).join("")}</select>
        <select data-cf="met" aria-label="Metodo">${opt("", "Tutti i metodi", f.met)}${METODI.map((m) => opt(m, m, f.met)).join("")}</select>
        ${evs.length ? `<select data-cf="ev" aria-label="Evento">${opt("", "Tutti gli eventi", f.ev)}${evs.map((e) => opt(e, e, f.ev)).join("")}</select>` : ""}
      </div>
      ${f.mese || f.tipo || f.cat || f.met || f.ev || f.q ? '<button class="btn sm" data-act="contaFiltriVia">Togli i filtri</button>' : ""}
    </div>
    <div id="contaLista">${htmlListaMov()}</div>
    <button class="btn full ghost" data-act="contaCsv">Copia come CSV (per Excel)</button>`;
}
function vConti() {
  const u = U(), sv = saldi(), s = cfg().saldi, rows = righeAnno(u.y);
  const g = rows.filter((r) => r.t === "G" || r.t === "R").sort((a, b) => (a.d < b.d ? 1 : -1));
  return `<div class="tiles" style="grid-template-columns:1fr">${CONTI.map((c) => tile(sv[c] >= 0 ? "accent" : "bad", c, eur.format(sv[c]), `Incassi da: ${METODI.filter((m) => CONTO_DI[m] === c).join(", ")}<br><button class="btn sm" style="margin-top:8px" data-act="contaFix" data-c="${h(c)}">Correggi saldo</button>`)).join("")}</div>
    <p class="small muted">Saldi dal saldo di partenza del ${dmy(s.dal)} più tutti i movimenti e i giroconti successivi. Se un saldo non torna con quello reale, tocca Correggi saldo e scrivi l'importo vero: la differenza diventa una rettifica e non conta come entrata o uscita.</p>
    <div class="card"><h3>Flussi ${u.y} per metodo</h3><div class="scroll"><table><thead><tr><th>Metodo</th><th class="r">Mov.</th><th class="r">Entrate</th><th class="r">Uscite</th><th class="r">Netto</th></tr></thead><tbody>
      ${METODI.map((m) => { const r = rows.filter((x) => x.m === m && (x.t === "E" || x.t === "U")), e = somma(r, "E"), us = somma(r, "U"); return `<tr><td>${m}<div class="small muted">${CONTO_DI[m]}</div></td><td class="r num">${r.length}</td><td class="r num">${eur0.format(e)}</td><td class="r num">${eur0.format(us)}</td><td class="r num ${e - us >= 0 ? "pos" : "neg"}">${eur0.format(e - us)}</td></tr>`; }).join("")}
    </tbody></table></div></div>
    <div class="card"><div class="riga tra"><h3>Giroconti e rettifiche ${u.y}</h3><button class="btn sm pri" data-act="contaGiro">+ Giroconto</button></div>
      <p class="small muted">Un giroconto sposta denaro tra i conti senza contare come entrata o uscita: versamento dei contanti in banca, trasferimento da PayPal al conto.</p>
      ${g.length ? `<div class="lista" style="margin-top:8px">${g.map((r) => `<button class="el" data-act="contaApri" data-id="${h(r.i)}" data-k="${r.d.slice(0, 7)}"><div class="cosa"><b>${h(r.t === "R" ? `Rettifica ${r.m}` : `${r.m} → ${r.m2}`)}</b><span class="small muted">${dmy(r.d)}${r.x ? " · " + h(r.x) : ""}</span></div><b class="num">${r.t === "R" && r.a > 0 ? "+" : ""}${eur.format(r.a)}</b></button>`).join("")}</div>` : `<p class="vuoto">Nessun giroconto o rettifica nel ${u.y}.</p>`}</div>`;
}
function vBudget() {
  const u = U(), y = u.y, b = cfg().budget[y] || { E: {}, U: {} }, rows = righeAnno(y), mesi = y < annoC() ? 12 : y === annoC() ? new Date().getMonth() + 1 : 0;
  const parte = (t, titolo) => {
    const act = perCat(rows, t), bud = b[t] || {}, nomi = tutteCategorie(rows);
    Object.keys(bud).forEach((k) => { if (!nomi.includes(k)) nomi.push(k); });
    const kind = (c) => (cfg().cats.find((x) => x.n === c) || {}).k || "EU";
    const cats = nomi.filter((c) => bud[c] || act[c] || kind(c).includes(t));
    let tb = 0, ta = 0, tm = 0;
    const corpo = cats.map((c) => {
      const m = Number(bud[c]) || 0, B = m * mesi, A = act[c] || 0, d = A - B, ok = t === "E" ? d >= 0 : d <= 0;
      tb += B; ta += A; tm += m;
      return `<div class="catrow bud" style="grid-template-columns:minmax(0,1fr) auto auto"><div>${h(c)}<div class="d">Budget ${mesi} mesi ${eur0.format(B)} · Reale ${eur0.format(A)}${m ? ` · <span class="${ok ? "pos" : "neg"}">${segno(d)}</span>` : ""}</div>${m ? `<div class="bar ${ok ? "good" : "bad"}" style="margin-top:4px"><i style="width:${Math.min(100, B ? A / B * 100 : 0)}%"></i></div>` : ""}</div>
        <input type="text" inputmode="decimal" data-cbud="${t}" data-cat="${h(c)}" value="${m ? String(m).replace(".", ",") : ""}" placeholder="0" aria-label="Budget mensile ${h(c)}"><span class="small muted">/mese</span></div>`;
    }).join("");
    const d = ta - tb, ok = t === "E" ? d >= 0 : d <= 0;
    return { tb, ta, html: `<div class="card"><h3>${titolo}</h3>${corpo || '<p class="vuoto">Nessuna categoria.</p>'}
      <div class="catrow" style="border-bottom:0;font-weight:700;grid-template-columns:1fr auto"><div>Totale<div class="d" style="font-weight:400">${eur0.format(tm)} al mese · budget ${eur0.format(tb)} · reale ${eur0.format(ta)}</div></div><span class="badge ${ok ? "ok" : "bad"}">${segno(d)}</span></div></div>` };
  };
  const Us = parte("U", `Uscite: budget e reale ${y}`), E = parte("E", `Entrate: budget e reale ${y}`);
  const daCopiare = cfg().budget[y - 1] && !cfg().budget[y];
  return `<div class="tiles">${tile("accent", "Risultato previsto a oggi", segno(E.tb - Us.tb), `budget entrate meno uscite, ${mesi} mesi`)}${tile(E.ta - Us.ta >= 0 ? "good" : "bad", "Risultato reale", segno(E.ta - Us.ta), "entrate meno uscite registrate")}</div>
    <div class="tiles" style="grid-template-columns:1fr">${tile("", "Scostamento", segno((E.ta - Us.ta) - (E.tb - Us.tb)), "reale meno previsto")}</div>
    ${daCopiare ? `<div class="avviso info"><div>Il ${y} non ha ancora un budget.<br><button class="btn sm" data-act="contaCopiaBudget">Copia il budget del ${y - 1}</button></div></div>` : ""}
    ${Us.html}${E.html}
    <p class="small muted">Scrivi l'importo mensile accanto a ogni categoria: si salva appena esci dalla casella. Il confronto usa i mesi trascorsi, quello in corso incluso.</p>`;
}
function vEventi() {
  const all = tutteRighe(), evs = cfg().eventi.slice().sort((a, b) => (a.d < b.d ? 1 : -1)), oggi = oggiC();
  return `<button class="btn pri full" data-act="contaNuovoEvento">+ Nuovo evento</button>
    <p class="small muted">Per attribuire un movimento a un evento, sceglilo nel campo Evento quando lo inserisci o lo modifichi. Costi e ricavi restano anche nelle loro categorie.</p>
    ${evs.length ? `<div class="tiles" style="grid-template-columns:1fr">${evs.map((e) => {
      const r = all.filter((x) => x.e === e.n), E = somma(r, "E"), Us = somma(r, "U");
      return `<div class="tile ${r.length ? (E - Us >= 0 ? "good" : "bad") : ""}"><span class="lab">${dmy(e.d)}${e.d > oggi ? " · in programma" : ""}</span><b style="font-family:var(--display);font-size:22px">${h(e.n)}</b>
        <span class="val num">${r.length ? segno(E - Us) : "—"}</span><span class="sub">Entrate ${eur0.format(E)} · Uscite ${eur0.format(Us)} · ${r.length} movimenti</span>
        <span class="riga" style="margin-top:6px">${r.length ? `<button class="btn sm" data-act="contaEvMov" data-ev="${h(e.n)}" data-y="${r[0].d.slice(0, 4)}">Vedi movimenti</button>` : `<button class="btn sm bad" data-act="contaEvVia" data-ev="${h(e.n)}">Elimina</button>`}</span></div>`;
    }).join("")}</div>` : '<p class="vuoto">Nessun evento. Creane uno e collega i movimenti.</p>'}`;
}

// ── spese fisse: movimenti che si ripetono (affitto, abbonamenti, utenze a canone): l'app li crea da sola nel giorno scelto ──
const OGNI = { 1: "ogni mese", 2: "ogni 2 mesi", 3: "ogni 3 mesi", 4: "ogni 4 mesi", 6: "ogni 6 mesi", 12: "ogni anno" };
const meseIt = (k) => (k ? `${MESI_L[+k.slice(5, 7) - 1].toLowerCase()} ${k.slice(0, 4)}` : "");
function vFisse() {
  const l = (S.cache.contaFisse || []).slice().sort((a, b) => (a.attiva === b.attiva ? (a.giorno - b.giorno) : a.attiva === false ? 1 : -1));
  const tot = l.filter((x) => x.attiva !== false && x.t === "U").reduce((s, x) => s + x.a / (x.ogni || 1), 0);
  return `<button class="btn pri full" data-act="contaFissa">+ Spesa fissa</button>
    <p class="small muted">Ogni spesa fissa diventa un movimento del gestionale nel giorno scelto (il giorno stesso o, se l'app non viene aperta, la mattina dopo). Se l'importo di un mese è diverso, modifica il movimento creato.</p>
    ${l.length ? `${tot ? `<div class="tiles" style="grid-template-columns:1fr">${tile("", "Uscite fisse al mese (in media)", eur.format(tot), `${l.filter((x) => x.attiva !== false).length} attive`)}</div>` : ""}
    <div class="lista">${l.map((x) => `<button class="el" data-act="contaFissa" data-id="${h(x.id)}"><div class="cosa"><b>${h(x.n || x.x || x.c)}</b>
      <span class="small muted">${h(x.c)} · ${h(x.m)} · ${OGNI[x.ogni] || "ogni mese"}, il giorno ${x.giorno}</span>
      <span class="tiny muted">dal ${meseIt(x.dal)}${x.al ? ` al ${meseIt(x.al)}` : ""}${(x.fatti || []).length ? ` · ultimo creato: ${meseIt(x.fatti[x.fatti.length - 1])}` : ""}</span></div>
      <b class="num"><span class="${x.t === "E" ? "pos" : "neg"}">${x.t === "E" ? "+" : "−"}${eur.format(x.a)}</span></b>${x.attiva === false ? '<span class="badge">Ferma</span>' : ""}</button>`).join("")}</div>` : '<p class="vuoto">Nessuna spesa fissa. Aggiungi affitto, canoni e abbonamenti che paghi sempre uguali.</p>'}`;
}
function popupFissa(x) {
  const r = x || { t: "U", m: "Bonifico", c: "Affitto", giorno: 1, ogni: 1, dal: oggiC().slice(0, 7), attiva: true };
  popup({
    titolo: x ? "Modifica spesa fissa" : "Nuova spesa fissa", full: true,
    corpo: `<form class="form" data-form="contaFissa" data-id="${h(x ? x.id : "")}">
      <div class="seg" role="group"><label class="btn sm" style="flex:1"><input type="radio" name="t" value="U"${r.t !== "E" ? " checked" : ""}> Uscita</label><label class="btn sm" style="flex:1"><input type="radio" name="t" value="E"${r.t === "E" ? " checked" : ""}> Entrata</label></div>
      <label class="campo">Importo in euro<input type="text" inputmode="decimal" name="a" value="${r.a ? String(r.a).replace(".", ",") : ""}" placeholder="0,00" required></label>
      <label class="campo">Categoria<select name="c">${opzioniCat(r.c)}</select></label>
      <label class="campo">Metodo<select name="m">${METODI.map((m) => opt(m, m, r.m)).join("")}</select></label>
      <label class="campo">Nome (fornitore)<input type="text" name="n" value="${h(r.n || "")}" placeholder="es. proprietario capannone"></label>
      <label class="campo">Descrizione<input type="text" name="x" value="${h(r.x || "")}" placeholder="es. affitto mensile"></label>
      <div class="riga" style="flex-wrap:nowrap;gap:8px"><label class="campo" style="flex:1">Giorno del mese<input type="number" name="giorno" min="1" max="28" value="${r.giorno}" required></label>
        <label class="campo" style="flex:1">Ripeti<select name="ogni">${Object.keys(OGNI).map((k) => opt(k, OGNI[k], String(r.ogni || 1))).join("")}</select></label></div>
      <div class="riga" style="flex-wrap:nowrap;gap:8px"><label class="campo" style="flex:1">Dal mese<input type="month" name="dal" value="${h(r.dal)}" required></label>
        <label class="campo" style="flex:1">Fino al mese <small>(vuoto = sempre)</small><input type="month" name="al" value="${h(r.al || "")}"></label></div>
      <label class="check"><input type="checkbox" name="attiva" ${r.attiva !== false ? "checked" : ""}><span>Attiva</span></label>
      <p class="small muted" style="margin:0">I mesi già passati (al massimo gli ultimi 3) vengono creati subito; quelli già creati non si ripetono.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
      ${x ? `<button type="button" class="btn bad full" data-act="contaFissaVia" data-id="${h(x.id)}">Elimina</button>` : ""}</form>`,
  });
}
azioni.contaFissa = (el) => popupFissa(el.dataset.id ? (S.cache.contaFisse || []).find((x) => x.id === el.dataset.id) : null);
moduliInvio.contaFissa = async (f, d) => {
  const a = importo(d.a);
  if (!(a > 0)) throw new Error("Scrivi l'importo, per esempio 2000 oppure 49,90.");
  const r = await api("contaFisse", { salva: { id: f.dataset.id || "", t: d.t, a, c: d.c, m: d.m, n: d.n, x: d.x, giorno: Number(d.giorno), ogni: Number(d.ogni), dal: d.dal, al: d.al || "", attiva: !!d.attiva } });
  S.cache.contaFisse = r.lista || [];
  chiudiPopup();
  if (r.creati) { S.cache.contaIl = 0; await schermi.contabilita.carica(); toast(`Salvata: ${r.creati} ${r.creati === 1 ? "movimento creato" : "movimenti creati"}`); } else toast("Spesa fissa salvata");
  ridisegna();
};
azioni.contaFissaVia = async (el) => {
  if (!(await conferma("Eliminare la spesa fissa?", "Non verranno più creati movimenti. Quelli già creati restano nel gestionale.", "Elimina", true))) return;
  try { const r = await api("contaFisse", { elimina: el.dataset.id }); S.cache.contaFisse = r.lista || []; chiudiPopup(); toast("Spesa fissa eliminata"); ridisegna(); } catch (e) { toast(e.message, true); }
};

schermi.contabilita = {
  titolo: "Contabilità", get tab() { return S.cache.daCockpit === "contabilita" ? "cockpit" : "altro"; }, get indietro() { return S.cache.daCockpit === "contabilita" ? "cockpit" : "altro"; },
  // con i dati già in memoria si disegna subito; si rileggono dal gestionale ogni 2 minuti o con «Aggiorna»
  pronto: () => !!S.cache.conta,
  carica: async () => {
    if (S.cache.conta && Date.now() - (S.cache.contaIl || 0) < 120000) return;
    const [r, sf] = await Promise.all([api("contaDati", {}), api("contaFisse", {}).catch(() => null)]);
    S.cache.conta = { cfg: r.cfg || {}, mesi: r.mesi || {}, pub: r.pub || {}, cassa: r.cassa || [] };
    if (sf) S.cache.contaFisse = sf.lista || [];
    if (r.fisse) setTimeout(() => toast(`${r.fisse} ${r.fisse === 1 ? "spesa fissa aggiunta" : "spese fisse aggiunte"} ai movimenti`), 600);
    S.cache.contaIl = Date.now();
    if (r.sinc && r.sinc.n) setTimeout(() => toast(`${r.sinc.n} ${r.sinc.n === 1 ? "pagamento" : "pagamenti"} dall'app aggiunti ai movimenti`), 300);
    if (r.sinc && r.sinc.t) setTimeout(() => toast(`${r.sinc.t} ${r.sinc.t === 1 ? "ricevuta annullata tolta" : "ricevute annullate tolte"} dai movimenti`), 900);
  },
  html: () => {
    if (!document.getElementById("contaCss")) document.head.insertAdjacentHTML("beforeend", STILE);
    const u = U();
    if (!anni().includes(u.y)) u.y = annoC();
    const vista = { panoramica: vPanoramica, movimenti: vMovimenti, conti: vConti, budget: vBudget, eventi: vEventi, fisse: vFisse }[u.v] || vPanoramica;
    return `<div class="cnt">
      <div class="riga" style="gap:8px"><select data-cset="y" aria-label="Anno" style="flex:1">${anni().map((y) => `<option${y === u.y ? " selected" : ""}>${y}</option>`).join("")}</select>
        <button class="btn" data-act="contaAggiorna">Aggiorna</button></div>
      <div class="filtri">${VISTE.map(([k, n]) => `<button class="btn sm" data-act="contaVista" data-v="${k}" aria-pressed="${u.v === k}">${n}</button>`).join("")}</div>
      ${!Object.keys(D().mesi).length ? '<p class="vuoto">Nessun movimento nel gestionale.</p>' : vista()}
      <p class="small muted" style="text-align:center">I dati sono quelli del sito GrossBox Gestionale: le modifiche fatte qui si vedono anche lì. Categorie e saldi di partenza si cambiano dal gestionale.</p>
    </div>`;
  },
};

// ── comandi ──
const ridisegna = () => render();
azioni.contaVista = (el) => { U().v = el.dataset.v; U().tutti = false; vai("contabilita"); };
azioni.contaAggiorna = (el) => esegui(el, async () => { S.cache.contaIl = 0; await schermi.contabilita.carica(); ridisegna(); toast("Dati aggiornati"); });
azioni.contaMese = (el) => { const u = U(); u.pm = u.pm === el.dataset.m ? "" : el.dataset.m; ridisegna(); };
azioni.contaTblY = () => { U().tblY = !U().tblY; ridisegna(); };
azioni.contaTutti = () => { U().tutti = true; ridisegna(); };
azioni.contaFiltriVia = () => { U().f = { q: "", mese: "", tipo: "", cat: "", met: "", ev: "" }; U().tutti = false; ridisegna(); };
azioni.contaEvMov = (el) => { const u = U(); u.f = { q: "", mese: "", tipo: "", cat: "", met: "", ev: el.dataset.ev }; u.y = +el.dataset.y; u.v = "movimenti"; u.tutti = false; vai("contabilita"); };
azioni.contaNuovo = () => popupMovimento();
azioni.contaGiro = () => popupGiro();
azioni.contaFix = (el) => popupRettifica(el.dataset.c);
azioni.contaApri = (el) => { const r = trovaRiga(el.dataset.k, el.dataset.id); if (!r) return; if (r.t === "G") popupGiro(r); else if (r.t === "R") popupRettifica(r.m, r); else popupMovimento(r); };
azioni.contaCsv = async () => {
  const rows = filtrati(), q = (s) => `"${String(s || "").replace(/"/g, '""')}"`, n = (v) => v.toFixed(2).replace(".", ",");
  const txt = "Data;Tipo;Categoria;Nome;Descrizione;Metodo;Evento;Entrata;Uscita\n" + rows.map((r) => [dmy(r.d), r.t === "E" ? "Entrata" : r.t === "U" ? "Uscita" : r.t === "R" ? "Rettifica" : "Giroconto", q(r.c), q(r.n), q(descr(r)), r.t === "G" || r.t === "R" ? "" : r.m, q(r.e), r.t === "E" || (r.t === "R" && r.a > 0) ? n(r.a) : "", r.t === "E" || (r.t === "R" && r.a > 0) ? "" : n(Math.abs(r.a))].join(";")).join("\n");
  try { await navigator.clipboard.writeText(txt); toast(`${rows.length} movimenti copiati: incollali in Excel o Fogli Google`); } catch (e) { toast("Copia non consentita dal telefono", true); }
};
async function salvaRiga(riga, vecchia) {
  const r = await api("contaRiga", { riga, vecchia: vecchia ? { i: vecchia.i, d: vecchia.d } : null });
  aggiornaMesi(r.mesi);
  if (riga.n && D().pub && !(D().pub.nomi || []).includes(riga.n)) D().pub.nomi = (D().pub.nomi || []).concat(riga.n);
  chiudiPopup();
  ridisegna();
}
azioni.contaElimina = async (el) => {
  const r = trovaRiga(el.dataset.k, el.dataset.id);
  if (!r) return;
  if (!(await conferma("Eliminare il movimento?", `${dmy(r.d)} · ${r.n || r.c} · ${eur.format(Math.abs(r.a))}. Sparisce anche dal gestionale.`, "Elimina", true))) return;
  await esegui(null, async () => { const x = await api("contaElimina", { mese: el.dataset.k, i: r.i }); aggiornaMesi(x.mesi); ridisegna(); toast("Movimento eliminato"); });
};
// incassi dei collaboratori
async function cassa(id, registra) {
  const x = await api("contaCassa", { id, registra: !!registra });
  aggiornaMesi(x.mesi);
  D().cassa = x.cassa || [];
}
azioni.contaReg = (el) => esegui(el, async () => { await cassa(el.dataset.id, true); ridisegna(); toast("Incasso registrato"); });
azioni.contaScarta = async (el) => {
  if (!(await conferma("Scartare l'incasso?", "Non diventa un movimento e sparisce dall'elenco da registrare.", "Scarta", true))) return;
  await esegui(null, async () => { await cassa(el.dataset.id, false); ridisegna(); toast("Incasso scartato"); });
};
azioni.contaRegTutti = (el) => esegui(el, async () => {
  let n = 0;
  for (const p of inAttesa()) { await cassa(p._id, true); n++; }
  ridisegna(); toast(`${n} ${n === 1 ? "incasso registrato" : "incassi registrati"}`);
});
// eventi e budget
azioni.contaNuovoEvento = () => popup({
  titolo: "Nuovo evento",
  corpo: `<form class="form" data-form="contaEvento"><label class="campo">Nome<input type="text" name="nome" required placeholder="Es. GrossXmas 2027"></label><label class="campo">Data<input type="date" name="data" value="${oggiC()}" required></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
});
moduliInvio.contaEvento = async (f, d) => { const x = await api("contaConfig", { tipo: "nuovoEvento", nome: d.nome, data: d.data }); D().cfg = x.cfg; chiudiPopup(); ridisegna(); toast("Evento creato"); };
azioni.contaEvVia = async (el) => {
  if (!(await conferma("Eliminare l'evento?", `«${el.dataset.ev}» non ha movimenti collegati.`, "Elimina", true))) return;
  await esegui(null, async () => { const x = await api("contaConfig", { tipo: "eliminaEvento", nome: el.dataset.ev }); D().cfg = x.cfg; ridisegna(); });
};
azioni.contaCopiaBudget = (el) => esegui(el, async () => { const x = await api("contaConfig", { tipo: "copiaBudget", anno: U().y }); D().cfg = x.cfg; ridisegna(); toast("Budget copiato"); });

// filtri, anno, ricerca e budget (cambi nei campi della schermata)
document.addEventListener("change", (e) => {
  const t = e.target;
  if (!t || !t.closest || !t.closest(".cnt")) return;
  const u = U();
  if (t.dataset.cset === "y") { u.y = +t.value; u.pm = ""; u.tutti = false; return ridisegna(); }
  if (t.dataset.cset === "pm") { u.pm = t.value; return ridisegna(); }
  if (t.dataset.cf) { u.f[t.dataset.cf] = t.value; u.tutti = false; return ridisegna(); }
  if (t.dataset.cbud) {
    const a = t.value.trim() === "" ? 0 : importo(t.value);
    if (isNaN(a) || a < 0) { toast("Importo non valido", true); return; }
    esegui(null, async () => { const x = await api("contaConfig", { tipo: "budget", anno: u.y, voce: t.dataset.cbud, categoria: t.dataset.cat, importo: a }); D().cfg = x.cfg; toast("Budget salvato"); ridisegna(); });
  }
});
let tCerca = null;
document.addEventListener("input", (e) => {
  if (!e.target || e.target.id !== "contaQ") return;
  U().f.q = e.target.value; U().tutti = false;
  clearTimeout(tCerca);
  tCerca = setTimeout(() => { const l = document.getElementById("contaLista"); if (l) l.innerHTML = htmlListaMov(); }, 200);
});

// ── finestre: movimento, giroconto, rettifica ──
function nomiNoti() { const s = new Set((D().pub && D().pub.nomi) || []); for (const y of [annoC(), annoC() - 1]) for (const r of righeAnno(y)) if (r.n) s.add(r.n); return [...s].sort().slice(0, 900); }
function opzioniCat(sel) { const n = cfg().cats.map((c) => c.n); return (sel && !n.includes(sel) ? opt(sel, sel + " (vecchia categoria)", sel) : "") + n.map((x) => opt(x, x, sel)).join(""); }
const btnElimina = (r) => (r ? `<button type="button" class="btn bad full" data-act="contaElimina" data-id="${h(r.i)}" data-k="${r.d.slice(0, 7)}">Elimina</button>` : "");
function popupMovimento(riga) {
  const r = riga || { t: "E", d: oggiC(), m: "POS", c: "Contributo mensile" }, evs = cfg().eventi.slice().sort((a, b) => (a.d < b.d ? 1 : -1));
  const pop = popup({
    titolo: riga ? "Modifica movimento" : "Nuovo movimento", full: true,
    corpo: `<form class="form" data-form="contaMov" data-id="${h(riga ? riga.i : "")}" data-k="${riga ? riga.d.slice(0, 7) : ""}">
      <div class="seg" role="group"><label class="btn sm" style="flex:1"><input type="radio" name="t" value="E"${r.t === "E" ? " checked" : ""}> Entrata</label><label class="btn sm" style="flex:1"><input type="radio" name="t" value="U"${r.t === "U" ? " checked" : ""}> Uscita</label></div>
      <label class="campo">Data<input type="date" name="d" value="${h(r.d)}" required></label>
      <label class="campo">Importo in euro<input type="text" inputmode="decimal" name="a" value="${r.a ? String(r.a).replace(".", ",") : ""}" placeholder="0,00" required></label>
      <label class="campo">Categoria<select name="c" id="cmCat">${opzioniCat(r.c)}</select></label>
      <label class="campo">Metodo<select name="m">${METODI.map((m) => opt(m, m, r.m)).join("")}</select></label>
      <div id="cmBol" class="form" hidden><label class="campo">Tipo di bolletta<select name="b" id="cmBt">${opt("", "Scegli…", r.b || "")}${Object.keys(BOLL).map((k) => opt(k, k, r.b || "")).join("")}</select></label>
        <label class="campo" id="cmConsW" hidden><span id="cmConsL">Consumo</span><input type="text" inputmode="decimal" name="q" value="${r.q != null ? String(r.q).replace(".", ",") : ""}" placeholder="0"></label></div>
      <label class="campo">Nome (socio, fornitore)<input type="text" name="n" list="cmNomi" value="${h(r.n || "")}" autocomplete="off"><datalist id="cmNomi">${nomiNoti().map((n) => `<option value="${h(n)}">`).join("")}</datalist></label>
      <label class="campo">Descrizione<input type="text" name="x" value="${h(r.x || "")}"></label>
      <label class="campo">Evento<select name="e">${opt("", "Nessuno", r.e || "")}${evs.map((e) => opt(e.n, e.n, r.e || "")).join("")}</select></label>
      ${riga && riga.by ? `<p class="small muted">Inserito da ${h(riga.by)}</p>` : ""}
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>${btnElimina(riga)}</form>`,
  });
  const f = pop.querySelector("form");
  const bol = () => { const on = isBolletta(f.c.value); f.querySelector("#cmBol").hidden = !on; const lab = BOLL_LAB[f.b.value]; f.querySelector("#cmConsW").hidden = !on || !lab; if (lab) f.querySelector("#cmConsL").textContent = lab; };
  f.c.addEventListener("change", () => {
    const k = (cfg().cats.find((c) => c.n === f.c.value) || {}).k || "EU", cur = f.querySelector('input[name="t"]:checked');
    if (cur && !k.includes(cur.value)) { const o = f.querySelector(`input[name="t"][value="${k.includes("U") ? "U" : "E"}"]`); if (o) o.checked = true; }
    bol();
  });
  f.b.addEventListener("change", bol);
  bol();
}
moduliInvio.contaMov = async (f, d) => {
  const vecchia = f.dataset.id ? trovaRiga(f.dataset.k, f.dataset.id) : null;
  const a = importo(d.a);
  if (!d.d) throw new Error("Scegli la data.");
  if (!(a > 0)) throw new Error("Scrivi un importo maggiore di zero, per esempio 80 oppure 80,50.");
  const n = Object.assign({}, vecchia || {}, { i: vecchia ? vecchia.i : nuovoId(), d: d.d, t: d.t, a, c: d.c, m: d.m });
  ["n", "x", "e", "b", "q"].forEach((k) => { delete n[k]; });
  if (d.n && d.n.trim()) n.n = d.n.trim();
  if (d.x && d.x.trim()) n.x = d.x.trim();
  if (d.e) n.e = d.e;
  if (isBolletta(n.c)) {
    if (!d.b) throw new Error("Scegli il tipo di bolletta: acqua, gas, gasolio, luce o rifiuti.");
    n.b = d.b;
    if (BOLL_LAB[d.b] && d.q && d.q.trim()) { const q = importo(d.q); if (isNaN(q) || q < 0) throw new Error("Controlla il consumo: scrivi un numero, per esempio 961 oppure 961,5."); n.q = q; }
  }
  await salvaRiga(n, vecchia);
  toast(vecchia ? "Movimento aggiornato" : "Movimento salvato");
  if (!vecchia && +d.d.slice(0, 4) !== U().y) { U().y = +d.d.slice(0, 4); ridisegna(); }
};
function popupGiro(riga) {
  const r = riga || { d: oggiC(), m: "Contanti", m2: "Conto corrente" };
  popup({
    titolo: riga ? "Modifica giroconto" : "Nuovo giroconto", full: true,
    corpo: `<form class="form" data-form="contaGiro" data-id="${h(riga ? riga.i : "")}" data-k="${riga ? riga.d.slice(0, 7) : ""}">
      <label class="campo">Data<input type="date" name="d" value="${h(r.d)}" required></label>
      <label class="campo">Importo in euro<input type="text" inputmode="decimal" name="a" value="${r.a ? String(r.a).replace(".", ",") : ""}" placeholder="0,00" required></label>
      <label class="campo">Dal conto<select name="m">${CONTI.map((c) => opt(c, c, r.m)).join("")}</select></label>
      <label class="campo">Al conto<select name="m2">${CONTI.map((c) => opt(c, c, r.m2)).join("")}</select></label>
      <label class="campo">Nota<input type="text" name="x" value="${h(r.x || "")}" placeholder="Es. versamento contanti"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>${btnElimina(riga)}</form>`,
  });
}
moduliInvio.contaGiro = async (f, d) => {
  const vecchia = f.dataset.id ? trovaRiga(f.dataset.k, f.dataset.id) : null, a = importo(d.a);
  if (!d.d) throw new Error("Scegli la data.");
  if (!(a > 0)) throw new Error("Scrivi un importo maggiore di zero.");
  if (d.m === d.m2) throw new Error("Scegli due conti diversi.");
  const n = { i: vecchia ? vecchia.i : nuovoId(), d: d.d, t: "G", a, c: "Giroconto", m: d.m, m2: d.m2 };
  if (d.x && d.x.trim()) n.x = d.x.trim();
  await salvaRiga(n, vecchia);
  toast("Giroconto salvato");
};
function popupRettifica(conto, riga) {
  const cur = saldi()[conto] || 0, base = Math.round((riga ? cur - riga.a : cur) * 100) / 100;
  popup({
    titolo: (riga ? "Modifica rettifica: " : "Correggi saldo: ") + conto, full: true,
    corpo: `<form class="form" data-form="contaFix" data-conto="${h(conto)}" data-base="${base}" data-id="${h(riga ? riga.i : "")}" data-k="${riga ? riga.d.slice(0, 7) : ""}">
      <p class="small muted">Saldo calcolato${riga ? " senza questa rettifica" : ""}: <b class="num">${eur.format(base)}</b>. Scrivi il saldo reale di ${h(conto)}: la differenza viene registrata come rettifica.</p>
      <label class="campo">Saldo reale in euro<input type="text" inputmode="decimal" name="reale" value="${String(Math.round(cur * 100) / 100).replace(".", ",")}" required></label>
      <label class="campo">Data<input type="date" name="d" value="${h(riga ? riga.d : oggiC())}" required></label>
      <label class="campo">Nota<input type="text" name="x" value="${h((riga && riga.x) || "")}" placeholder="Es. conteggio cassa"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>${btnElimina(riga)}</form>`,
  });
}
moduliInvio.contaFix = async (f, d) => {
  const conto = f.dataset.conto, base = Number(f.dataset.base), vecchia = f.dataset.id ? trovaRiga(f.dataset.k, f.dataset.id) : null;
  const reale = importo(d.reale), dal = cfg().saldi.dal;
  if (isNaN(reale)) throw new Error("Scrivi il saldo reale, per esempio 1250 oppure 1250,50.");
  if (!d.d) throw new Error("Scegli la data.");
  if (d.d < dal) throw new Error(`La data deve essere dal ${dmy(dal)} in poi, dopo il saldo di partenza.`);
  const diff = Math.round((reale - base) * 100) / 100;
  if (!diff) throw new Error(vecchia ? "Il saldo reale coincide con quello calcolato: questa rettifica non serve più, eliminala." : "Il saldo reale coincide con quello calcolato: non c'è niente da correggere.");
  const n = { i: vecchia ? vecchia.i : nuovoId(), d: d.d, t: "R", a: diff, c: "Rettifica saldo", m: conto };
  if (d.x && d.x.trim()) n.x = d.x.trim();
  await salvaRiga(n, vecchia);
  toast(`Saldo di ${conto} portato a ${eur.format(reale)}`);
};
