// GrossBox App – On-Ramp: il cliente indica giorni e orari in cui può venire, il coach conferma le lezioni.
import { S, api, h, schermi, azioni, moduliInvio, vai, ridisegna, icona, oggi, addGiorni, giornoLungo, dataIt, popup, chiudiPopup, conferma, toast, vibra, esegui } from "/core.js?v=20261224i";

const min = (o) => { const [a, b] = String(o || "0:0").split(":").map(Number); return a * 60 + (b || 0); };
const ora = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const dow = (iso) => { const g = new Date(`${iso}T12:00:00Z`).getUTCDay(); return g === 0 ? 7 : g; };
const giorno = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const grande = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const lez = (n) => (n === 1 ? "lezione" : "lezioni");
const breve = (o) => o.replace(/^0/, "").replace(":00", "");
const FASCE = [["Presto", "06:00", "09:00"], ["Mattina", "09:00", "12:30"], ["Pranzo", "12:00", "15:00"], ["Pomeriggio", "15:00", "18:00"], ["Sera", "18:00", "21:30"], ["Tutto il giorno", "00:00", "24:00"]];

// chi sta facendo l'On-Ramp non ha un abbonamento, ma non è "scaduto": niente avvisi rossi né finestra di rinnovo
export const inRampa = () => { const av = S.avvisi || {}, l = (av.personal || {}).dettagli; return !av.abbonamento && Array.isArray(l) && l.some((x) => x.onramp && ((x.usati || 0) < (x.tot || 0) || x.prossima)); };

// ── scheda nella Home e in Abbonamento (nuova.js e socio.js) ──
export function htmlDispoScheda(x) {
  if (!x || !x.id || !x.dispoAttiva) return "";
  stile();
  const manca = Math.max(0, (x.tot || 0) - (x.usati || 0)), d = x.dispo, l = x.lezioni || [];
  const elenco = l.length ? `<ul class="orLez">${l.map((p) => { const chiesto = d && d.cambio && d.cambio.id === p.id; return `<li><span><b>${h(grande(giorno(p.data)))}, ${h(p.ora)}</b>${p.coach ? `<small>con ${h(p.coach)}</small>` : ""}</span>${chiesto ? "<em>Spostamento chiesto</em>" : `<button type="button" class="link" data-act="orSposta" data-id="${h(x.id)}" data-l="${h(p.id)}" data-q="${h(`${giorno(p.data)} alle ${p.ora}`)}">Chiedi di spostarla</button>`}</li>`; }).join("")}</ul>` : "";
  if (!manca) return elenco;
  if (d && d.stato === "INVIATA") return `${elenco}<div class="orStato"><span><b>Disponibilità inviata</b><small>${d.date.length} ${d.date.length === 1 ? "giorno" : "giorni"}: ti avvisiamo appena le date sono confermate</small></span><button type="button" class="link" data-act="orApri" data-id="${h(x.id)}">Modifica</button></div>`;
  return `${elenco}<button type="button" class="btn pri full orVai" data-act="orApri" data-id="${h(x.id)}">Scegli quando puoi venire</button>`;
}
azioni.orApri = (el) => { S.cache.orId = el.dataset.id; S.cache.orDa = S.schermo; S.cache.or = null; vai("dispoOnramp"); };
azioni.orSposta = (el) => popup({ titolo: "Sposta la lezione", corpo: `<form class="form" data-form="orSposta" data-id="${h(el.dataset.id)}" data-l="${h(el.dataset.l)}"><p style="margin:0">Lezione di <b>${h(el.dataset.q)}</b>. Il coach riceve la richiesta e ti conferma la nuova data. Fino ad allora vale quella di adesso.</p>
    <label class="campo">Quando potresti venire?<textarea name="nota" rows="3" maxlength="300" required placeholder="Es. venerdì dopo le 18 o sabato mattina"></textarea></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Invia la richiesta</button></form>` });
moduliInvio.orSposta = async (f, d) => {
  const r = await api("onrampSposta", { id: f.dataset.id, lezione: f.dataset.l, nota: d.nota });
  segna(f.dataset.id, r.dispo); chiudiPopup(); toast("Richiesta inviata al coach"); ridisegna();
};
// la scheda si aggiorna subito, senza aspettare la prossima lettura del profilo
function segna(id, dispo) { const p = ((S.avvisi || {}).personal || {}).dettagli; const x = Array.isArray(p) && p.find((y) => y.id === id); if (x) x.dispo = dispo; }

// ── schermata del cliente ──
const dentro = (data, dalle, alle) => {   // la fascia scelta, tagliata sugli orari di quel giorno (il sabato è più corto)
  const o = S.cache.orI.orari[dow(data)], a = Math.max(min(dalle), min(o[0])), b = Math.min(min(alle), min(o[1]));
  return b - a >= S.cache.orI.durata ? { data, dalle: ora(a), alle: ora(b) } : { data, dalle: o[0], alle: o[1] };
};
const prenotabile = (i, d) => d >= i.dal && d <= i.fine && !!i.orari[dow(d)] && !i.chiusure.includes(d);
function htmlMesi(i, scelti) {
  const inizio = addGiorni(i.dal, 1 - dow(i.dal)), fine = i.fine < addGiorni(i.dal, 70) ? i.fine : addGiorni(i.dal, 70);
  let o = "", mese = "";
  for (let s = inizio; s <= fine; s = addGiorni(s, 7)) {
    const sett = Array.from({ length: 7 }, (_, k) => addGiorni(s, k)), visti = [...new Set(sett.filter((d) => d >= i.dal && d <= i.fine).map((d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("it-IT", { month: "long", timeZone: "UTC" })))], m = visti[visti.length - 1];
    if (m && m !== mese) { o += `<h3>${mese ? grande(m) : visti.map(grande).join(" / ")}</h3>`; mese = m; }
    o += `<div class="orSett">${sett.map((d) => { const si = scelti.some((x) => x.data === d); return prenotabile(i, d) ? `<button type="button" data-act="orGiorno" data-d="${d}" aria-pressed="${si}" aria-label="${h(giornoLungo(d))}">${Number(d.slice(8))}</button>` : `<span>${d >= i.dal && d <= i.fine ? Number(d.slice(8)) : ""}</span>`; }).join("")}</div>`;
  }
  return o;
}
const opz = (da, a, scelto) => { let o = ""; for (let m = da; m <= a; m += 30) o += `<option ${ora(m) === scelto ? "selected" : ""}>${ora(m)}</option>`; return o; };
schermi.dispoOnramp = {
  titolo: "Quando puoi venire",
  get tab() { return "altroSocio"; }, get indietro() { return S.cache.orDa === "homeSocio" ? "homeSocio" : "abbonamento"; },
  carica: async () => {
    const i = S.cache.orI = await api("onrampMia", { id: S.cache.orId });
    // riaprendo si ritrova quello che si era già inviato (solo i giorni ancora validi)
    if (!S.cache.or) S.cache.or = { date: ((i.dispo && i.dispo.stato === "INVIATA" && i.dispo.date) || []).filter((x) => prenotabile(i, x.data)), nota: (i.dispo && i.dispo.stato === "INVIATA" && i.dispo.nota) || "", fascia: 0 };
  },
  html: () => {
    stile();
    const i = S.cache.orI, s = S.cache.or, n = s.date.length, m = i.restano;
    if (!m) return `<div class="card"><p style="margin:0">Le tue lezioni sono già tutte fissate.</p></div>`;
    const chi = i.coach.length ? i.coach.join(" o ") : "Il coach";
    return `<div class="orPag"><p>Scegli gli orari che ti vanno bene, poi tocca i giorni in cui puoi: almeno <b>${m}</b>. ${h(chi)} fissa ${m === 1 ? "la lezione" : `le ${m} lezioni`} tra quelli e ti arriva la conferma.</p>
      <section><h2>Orario</h2><div class="orFasce" role="group" aria-label="Orario">${FASCE.map(([t, a, b], k) => `<button type="button" data-act="orFascia" data-k="${k}" aria-pressed="${k === s.fascia}"><b>${t}</b>${k < 5 ? `<small>${breve(a)}–${breve(b)}</small>` : ""}</button>`).join("")}</div></section>
      <section><h2>Giorni</h2><div class="orCal"><div class="orSett orNomi" aria-hidden="true">${["L", "M", "M", "G", "V", "S", "D"].map((x) => `<span>${x}</span>`).join("")}</div>${htmlMesi(i, s.date)}</div></section>
      ${n ? `<section><h2>La tua scelta</h2><div class="orScelti">${s.date.map((x) => { const o = i.orari[dow(x.data)]; return `<div><b>${h(grande(giorno(x.data)))}</b><span><label>dalle <select data-or="dalle" data-d="${x.data}" aria-label="Dalle, ${h(giorno(x.data))}">${opz(min(o[0]), min(o[1]) - i.durata, x.dalle)}</select></label><label>alle <select data-or="alle" data-d="${x.data}" aria-label="Alle, ${h(giorno(x.data))}">${opz(min(x.dalle) + i.durata, min(o[1]), x.alle)}</select></label></span><button type="button" class="orTogli" data-act="orGiorno" data-d="${x.data}" aria-label="Togli ${h(giorno(x.data))}">×</button></div>`; }).join("")}</div></section>` : ""}
      <label class="campo">Qualcosa che il coach deve sapere? <small>(facoltativo)</small><textarea id="orNota" rows="2" maxlength="300" placeholder="Es. un infortunio, o un giorno che preferisci">${h(s.nota)}</textarea></label>
      <div class="orFine"><button type="button" class="btn pri full" data-act="orInvia" ${n < m ? "disabled" : ""}>${n < m ? `Scegli ancora ${m - n} ${m - n === 1 ? "giorno" : "giorni"}` : `Invia ${n} ${n === 1 ? "giorno" : "giorni"}`}</button></div></div>`;
  },
};
const rifai = () => { const y = window.scrollY, a = document.activeElement, k = a && a.dataset && (a.dataset.d || a.dataset.k) ? `[data-act="${a.dataset.act}"][data-${a.dataset.d ? "d" : "k"}="${a.dataset.d || a.dataset.k}"]` : ""; ridisegna(); window.scrollTo(0, y); const b = k && document.querySelector(k); if (b) b.focus({ preventScroll: true }); };
azioni.orFascia = (el) => { S.cache.or.fascia = Number(el.dataset.k); vibra(); rifai(); };
azioni.orGiorno = (el) => {
  const s = S.cache.or, d = el.dataset.d, k = s.date.findIndex((x) => x.data === d);
  if (k >= 0) s.date.splice(k, 1); else { const f = FASCE[s.fascia]; s.date.push(dentro(d, f[1], f[2])); s.date.sort((a, b) => (a.data < b.data ? -1 : 1)); }
  vibra(); rifai();
};
document.addEventListener("change", (e) => {
  const t = e.target, q = t.dataset && t.dataset.or; if (!q || !S.cache.or) return;
  const x = S.cache.or.date.find((y) => y.data === t.dataset.d); if (!x) return;
  x[q] = t.value;
  if (min(x.alle) - min(x.dalle) < S.cache.orI.durata) x.alle = ora(min(x.dalle) + S.cache.orI.durata);
  const y = window.scrollY; ridisegna(); window.scrollTo(0, y);
});
document.addEventListener("input", (e) => { if (e.target.id === "orNota" && S.cache.or) S.cache.or.nota = e.target.value; });
azioni.orInvia = (el) => esegui(el, async () => {
  const s = S.cache.or, r = await api("onrampDispo", { id: S.cache.orId, date: s.date, nota: s.nota });
  segna(S.cache.orId, r.dispo); S.cache.or = null; vibra("MEDIUM");
  toast("Inviata: ti avvisiamo appena le date sono confermate");
  vai(schermi.dispoOnramp.indietro);
});

// ── proposta: una data per lezione, libera per il coach e per il cliente, possibilmente con almeno un giorno in mezzo ──
export function proponi(r, coachId, impegni, durata, quante, adesso = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 16)) {
  const presi = (r.lezioni || []).filter((l) => l.stato === "PRENOTATO" && !(r.cambio && l.id === r.cambio.id)).map((l) => l.data);
  const libera = (data, m) => !impegni.some((i) => i.data === data && (i.coachId === coachId || i.utenteId === r.utenteId) && min(i.ora) < m + durata && m < min(i.ora) + i.durata);
  const giorni = ((r.dispo && r.dispo.date) || []).filter((x) => !presi.includes(x.data)).map((x) => {
    for (let m = Math.ceil(min(x.dalle) / 30) * 30; m + durata <= min(x.alle); m += 30) if (`${x.data} ${ora(m)}` > adesso && libera(x.data, m)) return { data: x.data, ora: ora(m) };
    return null;
  }).filter(Boolean);
  const n = Math.min(quante, giorni.length), dist = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
  for (const salto of [2, 1]) {
    const o = [];
    for (const g of giorni) if (o.length < n && [...presi, ...o.map((x) => x.data)].every((d) => dist(d, g.data) >= salto)) o.push(g);
    if (o.length === n || salto === 1) return o;
  }
  return [];
}

// ── schermata del coach ──
const righe = {};   // date in corso di scelta, per richiesta
function prepara(r, q, rifalla) {
  const k = r.id;
  if (righe[k] && !rifalla) return righe[k];
  const coachId = rifalla || (r.cambio && (r.lezioni.find((l) => l.id === r.cambio.id) || {}).coachId) || (q.riceve || []).find((c) => q.coach.some((x) => x._id === c)) || (q.coach[0] || {})._id;
  const n = r.cambio ? 1 : r.restano, p = r.cambio ? [] : proponi(r, coachId, q.impegni, q.durata, n);
  return (righe[k] = { coachId, lezioni: Array.from({ length: n }, (_, i) => p[i] || (r.cambio ? { data: r.cambio.data, ora: r.cambio.ora } : { data: "", ora: "" })) });
}
function esito(r, q, w, l) {
  if (!l.data || !l.ora) return ["", r.cambio ? "" : "Nessun orario libero tra quelli indicati: scegli tu la data"];
  const d = r.dispo && r.dispo.date.find((x) => x.data === l.data), m = min(l.ora);
  const c = q.impegni.find((i) => i.data === l.data && i.coachId === w.coachId && !(r.cambio && i.id === r.cambio.id) && min(i.ora) < m + q.durata && m < min(i.ora) + i.durata);
  const nome = ((q.coach.find((x) => x._id === w.coachId) || {}).nome || "Il coach").split(" ")[0];
  if (c) return ["no", `${nome} ha ${c.cosa} alle ${c.ora}`];
  if (l.data > r.fine) return ["no", `Oltre la scadenza (${dataIt(r.fine)})`];
  if (r.cambio) return ["", ""];
  return d && m >= min(d.dalle) && m + q.durata <= min(d.alle) ? ["ok", "Va bene al cliente"] : ["att", "Fuori dalla disponibilità indicata"];
}
const tel = (t) => String(t || "").replace(/[^\d+]/g, "");
function htmlRichiesta(r, q) {
  const w = prepara(r, q), c = r.cambio;
  return `<section class="card orRic" data-r="${h(r.id)}"><div class="orChi"><div><h3>${h(r.nome)}</h3><span class="small muted">${c ? "Chiede di spostare una lezione" : `${r.restano} ${lez(r.restano)} da fissare`} · entro il ${dataIt(r.fine)}</span></div>${r.telefono ? `<a class="btn sm" href="tel:${h(tel(r.telefono))}">Chiama</a>` : ""}</div>
    ${c ? `<p style="margin:0">Ora è <b>${h(giorno(c.data))} alle ${h(c.ora)}</b>.</p><blockquote>${h(c.nota)}</blockquote>` : `<div class="orDate">${r.dispo.date.map((x) => `<span>${h(giorno(x.data))} <b>${h(x.dalle)}–${h(x.alle)}</b></span>`).join("")}</div>${r.dispo.nota ? `<blockquote>${h(r.dispo.nota)}</blockquote>` : ""}`}
    <label class="campo">Coach<select data-orc="${h(r.id)}">${q.coach.map((x) => `<option value="${h(x._id)}" ${x._id === w.coachId ? "selected" : ""}>${h(x.nome)}</option>`).join("")}</select></label>
    <div class="orRighe">${w.lezioni.map((l, i) => { const [k, t] = esito(r, q, w, l); return `<div><b>${c ? "Nuova data" : `Lezione ${r.tot - r.restano + i + 1}`}${l.data ? `<em>${h(giornoLungo(l.data))}</em>` : ""}</b><span><input type="date" data-orl="${h(r.id)}" data-i="${i}" data-c="data" value="${h(l.data)}" min="${oggi()}" max="${h(r.fine)}" aria-label="Data"><input type="time" data-orl="${h(r.id)}" data-i="${i}" data-c="ora" value="${h(l.ora)}" step="300" aria-label="Ora"></span>${t ? `<small class="${k}">${h(t)}</small>` : ""}</div>`; }).join("")}</div>
    <button type="button" class="btn pri full" data-act="orFissa" data-r="${h(r.id)}">${c ? "Sposta e avvisa il cliente" : `Conferma ${r.restano === 1 ? "la lezione" : `le ${r.restano} lezioni`}`}</button></section>`;
}
schermi.onramp = {
  titolo: "On-Ramp", tab: "pt", indietro: "pt",
  carica: async () => { S.cache.orQ = await api("onrampRichieste"); Object.keys(righe).forEach((k) => delete righe[k]); },
  html: () => {
    stile();
    const q = S.cache.orQ, admin = S.utente.ruolo === "admin";
    const fare = q.richieste.filter((r) => r.cambio || (r.restano && r.dispo && r.dispo.stato === "INVIATA")), attesa = q.richieste.filter((r) => !fare.includes(r) && r.restano), fatte = q.richieste.filter((r) => !fare.includes(r) && !r.restano);
    const riga = (r) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(r.nome)}</b><span class="small muted">${r.lezioni.filter((l) => !l.passata).map((l) => `${h(giorno(l.data))} ${h(l.ora)}${l.coach ? ` (${h(l.coach.split(" ")[0])})` : ""}`).join(" · ") || "Nessuna lezione in programma"}</span>${r.restano ? `<span class="small muted">${r.restano} da fissare · scade il ${dataIt(r.fine)}</span>` : ""}</div>${r.telefono ? `<a class="btn sm" href="tel:${h(tel(r.telefono))}">Chiama</a>` : ""}</div>`;
    return `${q.attiva ? "" : `<div class="avviso info"><div><b>Prova.</b> I clienti non vedono ancora la scelta della disponibilità.</div></div>`}
      ${fare.length ? fare.map((r) => htmlRichiesta(r, q)).join("") : `<div class="card"><p style="margin:0">Nessuna richiesta da confermare.</p></div>`}
      ${attesa.length ? `<h3>In attesa della disponibilità</h3><div class="lista">${attesa.map(riga).join("")}</div>` : ""}
      ${fatte.length ? `<h3>Già fissati</h3><div class="lista">${fatte.map(riga).join("")}</div>` : ""}
      ${admin ? `<h3>Impostazioni</h3><div class="card" style="gap:12px"><label class="riga tra" style="flex-wrap:nowrap;gap:12px;cursor:pointer"><span><b>Attiva per i clienti</b><br><span class="small muted">Chi ha un On-Ramp può indicare giorni e orari</span></span><span class="interr"><input type="checkbox" id="orAttiva" ${q.attiva ? "checked" : ""}></span></label>
        <div><b>Chi riceve le richieste</b><div class="orChiR">${q.coach.map((c) => `<label class="check"><input type="checkbox" data-orr="${h(c._id)}" ${q.riceve.includes(c._id) ? "checked" : ""}><span>${h(c.nome)}</span></label>`).join("")}</div></div></div>` : ""}`;
  },
};
const trova = (id) => S.cache.orQ.richieste.find((r) => r.id === id);
const rifaiQui = () => { const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
document.addEventListener("change", async (e) => {
  const t = e.target, d = t.dataset || {};
  if (!S.cache.orQ || S.schermo !== "onramp") return;
  if (d.orc) { prepara(trova(d.orc), S.cache.orQ, t.value); rifaiQui(); }
  else if (d.orl) { righe[d.orl].lezioni[Number(d.i)][d.c] = t.value; rifaiQui(); }
  else if (t.id === "orAttiva") {
    const si = t.checked;
    if (si && !(await conferma("Attivarla per i clienti?", "Chi ha un On-Ramp vede \"Scegli quando puoi venire\" e riceve i promemoria.", "Attiva"))) { t.checked = false; return; }
    try { Object.assign(S.cache.orQ, await api("onrampCfg", { attiva: si })); toast(si ? "Attiva per i clienti" : "Spenta"); } catch (x) { t.checked = !si; toast(x.message, true); }
    rifaiQui();
  } else if (d.orr) {
    const l = [...document.querySelectorAll("[data-orr]:checked")].map((x) => x.dataset.orr);
    try { Object.assign(S.cache.orQ, await api("onrampCfg", { coach: l })); toast("Salvato"); } catch (x) { t.checked = !t.checked; toast(x.message, true); }
  }
});
azioni.orFissa = (el) => esegui(el, async () => {
  const r = trova(el.dataset.r), q = S.cache.orQ, w = prepara(r, q);
  if (w.lezioni.some((l) => !l.data || !l.ora)) throw new Error("Scegli data e ora di ogni lezione.");
  const fuori = w.lezioni.filter((l) => esito(r, q, w, l)[0] === "att").length;
  if (fuori && !(await conferma("Confermare lo stesso?", `${fuori === 1 ? "Una lezione è" : `${fuori} lezioni sono`} fuori dagli orari indicati dal cliente.`, "Conferma"))) return;
  const x = await api("onrampFissa", { id: r.id, coachId: w.coachId, lezioni: w.lezioni, ...(r.cambio ? { sposta: r.cambio.id } : {}) });
  S.cache.soci = null; S.cache.ptAg = null; delete righe[r.id];
  toast(r.cambio ? "Lezione spostata: il cliente è avvisato" : "Lezioni confermate: il cliente è avvisato");
  if (x.avvisi && x.avvisi.length) setTimeout(() => toast(x.avvisi[0], true), 3000);
  S.cache.orQ = await api("onrampRichieste"); ridisegna();
});
export const htmlPulsantePT = (o) => (o && (o.attiva || o.n || S.utente.ruolo === "admin") ? `<button class="btn full" data-act="vai" data-to="onramp">On-Ramp da fissare${o.n ? ` <span class="badge warn">${o.n}</span>` : ""}</button>` : "");

let messo = false;
function stile() { if (messo) return; messo = true; const s = document.createElement("style"); s.id = "orStile"; s.textContent = CSS_OR; document.head.appendChild(s); }
const CSS_OR = `
.orVai{min-height:54px;border-radius:999px}.nh .orVai{font-weight:700}
.orLez{list-style:none;margin:0;padding:0}.orLez li,.orStato{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid rgba(255,255,255,.12)}.orLez b,.orStato b{display:block;font-size:16px}.orLez small,.orStato small{display:block;font-size:14px;line-height:1.3;color:#c4c4c0}.orLez .link,.orStato .link{flex:none;min-height:44px;font-size:15px}.orLez em{flex:none;font-style:normal;font-size:14px;font-weight:600;color:#ffc23d}
.orPag{display:flex;flex-direction:column;gap:22px}.orPag h2{font-size:24px;margin-bottom:10px}
.orFasce{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.orFasce button{min-height:58px;padding:6px 4px;border:2px solid #333338;border-radius:16px;background:#1a1a1d;color:#f4f4f2;font:inherit;cursor:pointer;line-height:1.2}.orFasce b{display:block;font-size:15px}.orFasce small{font-size:14px;color:#c4c4c0}.orFasce [aria-pressed="true"]{border-color:#fd7205;background:#2a1a0e}
.orCal{background:#1a1a1d;border-radius:20px;padding:12px 10px 14px}.orCal h3{margin:12px 6px 6px}.orSett{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin-bottom:4px}
.orSett>*{height:44px;display:flex;align-items:center;justify-content:center;border-radius:12px;font:700 20px/1 var(--display)}.orSett span{color:#66666b}.orNomi>*{height:22px;font-size:15px;color:#a3a3a0}
.orSett button{border:0;background:#2b2b2f;color:#f4f4f2;cursor:pointer;padding:0}.orSett button[aria-pressed="true"]{background:#fd7205;color:#111}
.orScelti{display:flex;flex-direction:column;gap:8px}.orScelti>div{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:2px 8px;background:#1a1a1d;border-radius:16px;padding:8px 8px 12px 16px}.orScelti b{font-size:16px}.orScelti span{grid-column:1/-1;grid-row:2;display:flex;gap:10px;padding-right:8px}.orScelti label{flex:1;display:flex;align-items:center;gap:8px;font-size:15px;color:#c4c4c0}.orScelti select{flex:1;min-width:0;min-height:44px}
.orTogli{width:44px;height:44px;border:0;background:none;color:#c4c4c0;font-size:26px;line-height:1;cursor:pointer}
.orFine{position:sticky;bottom:0;z-index:5;padding:10px 0 calc(10px + var(--sab));background:linear-gradient(rgba(16,16,18,0),#101012 24%)}body.nuova .orFine{bottom:calc(var(--sab) + 84px)}body:not(.nuova) .orFine{bottom:calc(var(--nav) + var(--sab))}.orFine .btn{min-height:56px;border-radius:999px;font-size:18px}.orFine .btn:disabled{opacity:1;background:#36363b;border-color:#36363b;color:#d0d0cc}
.orRic{gap:14px}.orChi{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}.orChi h3{color:var(--ink);font-size:24px}.orChi .btn{flex:none}
.orDate{display:flex;flex-wrap:wrap;gap:6px}.orDate span{padding:5px 10px;border-radius:10px;background:#2b2b2f;font-size:14px}
.orRic blockquote{margin:0;padding:10px 14px;border-radius:12px;background:#2b2b2f;overflow-wrap:anywhere}
.orRighe{display:flex;flex-direction:column;gap:12px}.orRighe b{font-size:15px;display:flex;justify-content:space-between;gap:10px}.orRighe em{font-style:normal;font-weight:600;color:#d0d0cc}.orRighe span{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:8px;margin-top:4px}.orRighe input{width:100%;min-width:0;min-height:48px}.orRighe small{display:block;margin-top:4px;font-size:14px;color:#c4c4c0}.orRighe .ok{color:#3ccf74}.orRighe .att{color:#ffc23d}.orRighe .no{color:#ff8a80}
.orChiR{display:flex;flex-direction:column;gap:2px;margin-top:6px}
body.nhPc .orPag{max-width:720px}`;
