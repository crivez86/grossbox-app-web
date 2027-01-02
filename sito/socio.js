// GrossBox App – area socio: palinsesto, prenotazioni, abbonamento con Nexi, profilo.
import { htmlSenzaCf, condividiPdf, eMinorenne, bioInfo, imgSicura, qrSvg, S, api, h, schermi, azioni, moduliInvio, vai, ridisegna, toast, popup, chiudiPopup, conferma, esegui, euro, dataIt, salvaToken, impostaNav, giornoBreve, giornoLungo, numGiorno, oggi, addGiorni, iniziali, leggiFile, apriFile, vaiANexi, htmlRicevuta, icona, htmlNews, apiVeloce, apiOffline, quandoRisposta, vibra, chiudiCambioPw, htmlApriPorta, htmlRateBarre, htmlBadge, htmlMedaglia , htmlBio , htmlCoach, caricaFotoStaff, SESSI, htmlSceltaSesso, FASCE_FIPE, htmlSceltaFascia, htmlTipoCert, scorriAllApertura, orientamentoLibero } from "/core.js?v=20261224i";
import { htmlDispoScheda, inRampa } from "/onramp.js?v=20261224i";
import { aggiornaMe } from "/app.js?v=20261224i";

// ── Palinsesto ──
schermi.palinsesto = {
  titolo: "Palinsesto", tab: "palinsesto", chiaveGiorno: "giorno",
  carica: async () => {
    caricaFotoStaff();
    if (!S.cache.giorno) S.cache.giorno = oggi();
    const [pal, news] = await Promise.all([
      apiVeloce("palinsesto", { dal: oggi(), giorni: 8 }),
      apiVeloce("news", { home: true }).catch(() => ({ news: [] })),
    ]);
    S.cache.pal = pal; S.cache.palDal = oggi(); S.cache.newsHome = news.news || [];
    // all'apertura si va al primo giorno che ha ancora classi da prenotare (oggi, o domani se oggi sono finite)
    const utile = pal.giorni.find((g) => !g.chiusura && g.classi.some((c) => !c.passata));
    S.cache.giorno = utile ? utile.data : oggi();
    S.cache.scorriPrima = true;
  },
  html: () => htmlPalinsesto(),
  // ...e, con l'ora del box, si scorre fino alla classe in corso o, se non c'è, alla prima non ancora iniziata
  dopo: () => {
    if (!S.cache.scorriPrima) return;
    S.cache.scorriPrima = false;
    const classi = [...document.querySelectorAll("#app .classe")];
    const prima = classi.find((c) => c.classList.contains("inCorso")) || classi.find((c) => !c.classList.contains("passata"));
    if (!prima || prima === classi[0]) return;
    const top = document.querySelector(".top"), striscia = document.querySelector("#app .giorni");
    const y = prima.getBoundingClientRect().top + window.scrollY - (top ? top.offsetHeight : 0) - (striscia ? striscia.offsetHeight : 0) - 12;
    if (!document.body.classList.contains("nhPc")) window.scrollTo({ top: Math.max(0, y), behavior: "auto" });   // sul PC le classi stanno in più colonne
  },
};
// banner del certificato medico: si chiude con la X e ricompare a ogni apertura dell'app (solo in memoria)
let bannerCertChiuso = false;
azioni.chiudiBannerCert = () => { bannerCertChiuso = true; ridisegna(); };
// senzaCert: la nuova Home (prova) mostra il certificato con un suo riquadro
export function htmlAvvisiSocio(senzaCert) {
  const av = S.avvisi || {}, u = S.utente || {};
  let out = "";
  if (av.daApprovare) out += `<div class="avviso info"><div><b>Account in attesa di approvazione</b><br>Lo staff deve approvare la tua iscrizione: appena fatto potrai acquistare l'abbonamento e prenotare le classi.</div></div>`;
  const ra = av.rata;
  if (ra && (ra.bloccato || ra.scaduta || ra.scad <= addGiorni(oggi(), 3))) out += `<div class="avviso ${ra.bloccato ? "bad" : "warn"}"><div><b>${ra.bloccato ? "Rata non pagata: prenotazioni e ingresso bloccati" : ra.scaduta ? "Rata scaduta" : "Rata in scadenza"}</b><br>Rata ${ra.n}/${ra.tot} di ${euro(ra.cent)} · ${ra.scaduta ? "scaduta" : "scade"} il ${dataIt(ra.scad)}${!ra.bloccato && ra.scaduta && !ra.proroga ? `. Pagala entro il ${dataIt(addGiorni(ra.bloccoDal, -1))} per non bloccare prenotazioni e ingresso.` : ""}<br><button class="btn pri sm" data-act="pagaRata" data-id="${h(ra.abbonamentoId)}" style="margin-top:6px">Paga la rata</button></div></div>`;
  if (av.tess && !av.daApprovare) {
    const t = av.tess, r = t.wellhub || t.bloccato ? null : restaTess(t), urg = t.bloccato || (r && r.urgente);
    const testo = t.bloccato ? "Appena lo paghi torni a prenotare." : t.wellhub ? "Il tuo tesseramento è da rinnovare." : `Dal ${giornoMeseTess(t.bloccoDal)} non potrai più prenotare.`;
    out += `<div class="avviso ${urg ? "bad" : "warn"}"><div class="contoL${urg ? " urg" : ""}">${r ? `<b class="contoG" data-al="${h(t.bloccoDal)}">${htmlGiorniTess(r)}</b>` : ""}<div><b>${t.bloccato ? "Tesseramento non pagato: prenotazioni bloccate" : `Tesseramento ${h(t.anno)} da pagare`}</b><br>${testo}
      <div style="margin-top:8px"><button class="btn pri sm" data-act="apriTess">Paga il tesseramento · ${euro(t.cent)}</button></div></div></div></div>`;
    if (r) avviaConto();
  }
  if (av.masterKey && av.abbonamentoScaduto) out += `<div class="avviso info"><div><b>Master key attiva</b><br>Lo staff ti ha abilitato a prenotare le classi ed entrare al box anche senza abbonamento attivo.</div></div>`;
  if (senzaCert) return out;
  if (!bannerCertChiuso && av.certificatoScaduto && !av.certificatoInVerifica) {
    const testo = av.certificatoRifiutato ? `Il certificato medico che hai caricato non è stato accettato (${h(av.certificatoRifiutato)}): caricane uno nuovo.`
      : u.certScadenza ? "Il tuo certificato medico è scaduto: carica quello nuovo." : "Non hai ancora caricato il certificato medico: caricalo per allenarti.";
    out += `<div class="avviso warn" style="position:relative;padding-right:44px"><div><b>Certificato medico</b><br>${testo}<div class="riga" style="gap:8px;flex-wrap:wrap;margin-top:6px"><button class="btn pri sm" data-act="tab" data-to="profilo">Carica il certificato</button>${bottoneElement()}</div></div>
      <button class="btn sm ghost" data-act="chiudiBannerCert" aria-label="Chiudi l'avviso" style="position:absolute;top:6px;right:6px;min-width:36px;padding:4px 8px">✕</button></div>
      ${htmlStudiConvenzionati()}`;
  } else if (!bannerCertChiuso && av.certificatoInScadenza && !av.certificatoInVerifica && u.certScadenza) {
    out += `<div class="avviso info" style="position:relative;padding-right:44px"><div><b>Certificato medico in scadenza</b><br>Il tuo certificato medico scade il ${dataIt(u.certScadenza)}: prenota per tempo la visita.<div class="riga" style="gap:8px;flex-wrap:wrap;margin-top:6px">${bottoneElement(true)}</div></div>
      <button class="btn sm ghost" data-act="chiudiBannerCert" aria-label="Chiudi l'avviso" style="position:absolute;top:6px;right:6px;min-width:36px;padding:4px 8px">✕</button></div>
      ${htmlStudiConvenzionati()}`;
  }
  return out;
}
// pulsante per prenotare online la visita da Element Medica (convenzione: non agonistica 35 €)
const ELEMENT_PRENOTA = "https://www.elementmedica.com/prenota?prestazione=cd64bc74-499c-4194-b9c9-6dc00bbedee1";
const bottoneElement = (pri) => `<a class="btn sm${pri ? " pri" : ""}" href="${ELEMENT_PRENOTA}" target="_blank" rel="noopener">Prenota la visita da Element Medica · 35 €</a>`;
// studi medici convenzionati con ASD Grossfit per la visita sportiva: si mostrano sotto l'avviso del certificato
// 23/12/2026: Element Medica è la struttura di riferimento (non agonistica 35 €): prima in lista e pulsante nell'avviso del certificato
const STUDI_CONVENZIONATI = [
  { nome: "Element Medica Poliambulatorio", indirizzo: "Via Bracciano 34 – 35030 Selvazzano Dentro (PD)", tel: "352 066 2085", prenota: "https://www.elementmedica.com/prenota?prestazione=cd64bc74-499c-4194-b9c9-6dc00bbedee1",
    prezzi: [["Non agonistica", "35 €"]] },
  { nome: "DR SPORT", indirizzo: "Via Piovese 67 – 35127 Padova", tel: "049 8023465", prenota: "http://doctorsportapp.it/cal/",
    prezzi: [["Agonistica", "70 €"], ["Non agonistica", "45 €"]] },
  { nome: "Ambulatorio San Massimo", indirizzo: "Via Madonna 2B – 35010 Villafranca Padovana", tel: "049 9051581",
    prezzi: [["Agonistica under 35", "55 €"], ["Agonistica over 35", "75 €"], ["Non agonistica", "40 €"]] },
  { nome: "FIDA Medica Poliambulatorio", indirizzo: "Piazza L. E. Cornaro Piscopia 19 – 35030 Sarmeola di Rubano (PD)", tel: "049 0990275", email: "info@fidamedica.it",
    prezzi: [["Agonistica under 35", "65 €"], ["Agonistica over 35", "75 €"], ["Non agonistica (con ECG a riposo)", "45 €"]] },
];
function htmlElencoStudi() {
  const mappa = (s) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.nome} ${s.indirizzo}`)}`;
  return `<p class="small muted" style="margin:8px 0 0">ASD Grossfit ha una convenzione con questi studi medici per le visite di idoneità sportiva. Per avere il prezzo in convenzione basta dire alla segreteria, al momento del pagamento, che sei tesserato con A.S.D. Grossfit.</p>
    ${STUDI_CONVENZIONATI.map((s) => `<div class="studio">
      <b>${h(s.nome)}</b>
      <div class="prezzi">${s.prezzi.map(([v, p]) => `<span>${h(v)}</span><b>${h(p)}</b>`).join("")}</div>
      <div class="small muted">${h(s.indirizzo)}</div>
      <div class="azioniStudio">
        <a class="btn sm" href="tel:${s.tel.replace(/\s/g, "")}">Chiama ${h(s.tel)}</a>
        ${s.prenota ? `<a class="btn sm" href="${h(s.prenota)}" target="_blank" rel="noopener">Prenota online</a>` : ""}
        ${s.email ? `<a class="btn sm" href="mailto:${h(s.email)}">Scrivi una email</a>` : ""}
        <a class="btn sm ghost" href="${mappa(s)}" target="_blank" rel="noopener">Mappa</a>
      </div>
    </div>`).join("")}`;
}
const htmlStudiConvenzionati = () => `<details class="card convenzioni"><summary><b>Dove fare la visita: studi convenzionati</b><span class="small muted">Prezzi riservati agli atleti Grossfit</span></summary>${htmlElencoStudi()}</details>`;
// Altro → Convenzioni mediche: gli stessi studi, sempre a portata di mano (31/12/2026)
schermi.convenzioni = {
  titolo: "Convenzioni mediche", tab: "altroSocio", indietro: "altroSocio",
  html: () => `<div class="card convenzioni"><h3 style="margin:0">Visita medica sportiva</h3>${htmlElencoStudi()}</div>
    <div class="card"><p style="margin:0 0 10px">Hai già fatto la visita? Carica il certificato dal tuo profilo: lo staff lo controlla e ti avvisa.</p><button class="btn full" data-act="tab" data-to="profilo">Carica il certificato</button></div>`,
};
function htmlPalinsesto() {
  const pal = S.cache.pal.giorni;
  const g = pal.find((x) => x.data === S.cache.giorno) || pal[0];
  const av = S.avvisi || {};
  const nh = S.cache.newsHome || [];
  return `${htmlAvvisiSocio()}${nh.length ? `<div class="listaNews">${htmlNews(nh.slice(0, 2), true)}</div>${nh.length > 2 ? '<button class="btn ghost sm" data-act="tab" data-to="news">Tutte le news</button>' : ""}` : ""}${av.abbonamentoScaduto && !av.daApprovare && !av.masterKey && !inRampa() ? `<div class="avviso bad"><div>Il tuo abbonamento è scaduto.<br><button class="btn pri sm" data-act="tab" data-to="abbonamento">Rinnova ora</button></div></div>` : ""}
    ${htmlNavSettimana()}
    <div class="giorni" role="group" aria-label="Scegli il giorno">${pal.map((x) => `<button class="giorno" data-act="scegliGiorno" data-d="${x.data}" aria-pressed="${x.data === g.data}"><small>${x.data === oggi() ? "Oggi" : giornoBreve(x.data)}</small><b>${numGiorno(x.data)}</b></button>`).join("")}</div>
    <h3>${h(giornoLungo(g.data))}</h3>
    ${g.chiusura ? `<div class="avviso info">Box chiuso: ${h(g.chiusura)}</div>` : !g.classi.length ? '<p class="vuoto">Nessuna classe in programma.</p>' : `<div class="stack" style="gap:8px">${g.classi.map(htmlClasse).join("")}</div>`}`;
}
// ora del box (Europe/Rome): la classe è in corso tra l'inizio e la fine della sua durata
const adessoBox = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome", hour12: false }).slice(0, 16);
function classeInCorso(c) {
  const [o, m] = String(c.ora).split(":").map(Number), t = o * 60 + m + (Number(c.durata) || 60);
  const ora = adessoBox();
  return ora >= `${c.data} ${c.ora}` && ora < `${c.data} ${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
export function htmlClasse(c) {
  const liberi = Math.max(0, c.posti - c.prenotati);
  const inCorso = classeInCorso(c);
  const codaPiena = !liberi && c.postiAttesa != null && c.attesa >= c.postiAttesa;
  let azione;
  if (c.mia && c.mia.stato === "PRENOTATO") azione = `<span class="badge ok">${icona("check", "")} Prenotato</span>${c.passata ? "" : `<button class="btn bad sm" data-act="disdici" data-id="${c.mia.id}" data-quando="${h(giornoLungo(c.data))} ${h(c.ora)}">Disdici</button>`}`;
  else if (c.mia && c.mia.stato === "ATTESA") azione = `<span class="badge warn">In attesa ${c.mia.posizione ? `(${c.mia.posizione}°)` : ""}</span><button class="btn ghost sm" data-act="disdici" data-id="${c.mia.id}" data-quando="${h(giornoLungo(c.data))} ${h(c.ora)}">Esci</button>`;
  else if (c.mia && (c.mia.stato === "PRESENTE" || c.mia.stato === "ASSENTE")) azione = `<span class="badge ok">${icona("check", "")} Prenotato</span>`;
  else if (c.passata) azione = inCorso ? '<span class="badge ok">In corso</span>' : '<span class="badge">Conclusa</span>';
  else if (c.bloccata) azione = `<span class="badge">${icona("lock", "")} Prenotazioni chiuse</span>`;
  else if (!c.aperta) azione = '<span class="badge">Non ancora aperta</span>';
  else if (codaPiena) azione = '<span class="badge">Completa</span>';
  else azione = `<button class="btn ${liberi ? "pri" : ""} sm" data-act="prenota" data-slot="${c.slotId}" data-data="${c.data}">${liberi ? "Prenota" : "Lista d'attesa"}</button>`;
  return `<div class="classe ${c.passata && !inCorso ? "passata" : ""} ${inCorso ? "inCorso" : ""}"><div class="barra" style="background:${h(c.colore)}"></div>
    <div class="info"><span class="ora">${h(c.ora)}</span><span class="tipo">${h(c.tipo)}</span>
      <span class="posti ${liberi === 0 ? "zero" : liberi <= 3 ? "pochi" : ""}">${liberi === 0 ? `Completa${c.attesa ? ` · ${c.attesa}${c.postiAttesa ? `/${c.postiAttesa}` : ""} in attesa` : c.postiAttesa ? ` · ${c.postiAttesa} posti in coda` : ""}` : `${liberi} posti liberi su ${c.posti}`}</span>${htmlCoach(c)}${htmlIscritti(c)}</div>
    <div class="azione">${azione}</div></div>`;
}
function htmlIscritti(c) {
  const isc = c.iscritti || [], est = c.esterni || 0;
  if (!isc.length && !est) return "";
  const att = isc.filter((p) => p.a).length, pren = isc.length - att + est;
  return `<button type="button" class="iscritti" data-act="vediIscritti" data-slot="${c.slotId}" data-data="${c.data}">${icona("user", "")} ${pren} ${pren === 1 ? "iscritto" : "iscritti"}${att ? ` · ${att} in attesa` : ""}</button>`;
}
// lista degli iscritti con foto e nome (tocco su "N iscritti" nel palinsesto)
const rigaIscritto = (p) => `<li class="iscr${p.a ? " attesa" : ""}${p.io ? " io" : ""}">${imgSicura(p.foto) ? `<button type="button" class="avatar avBtn" data-act="vediFoto" data-n="${h(p.io ? "Tu" : p.n)}" aria-label="Foto di ${h(p.io ? "te" : p.n)}"><img src="${imgSicura(p.foto)}" alt="" loading="lazy"></button>` : `<span class="avatar">${h(p.i || "?")}</span>`}
  <span class="nome">${h(p.io ? "Tu" : p.n)}${p.b ? ` ${htmlBadge(p.b)}` : ""}</span>${p.a ? '<span class="badge warn">Attesa</span>' : p.ap ? '<span class="badge">App Palestre</span>' : p.w ? '<span class="badge acc">Wellhub</span>' : ""}</li>`;
azioni.vediIscritti = async (el) => {
  const g = (S.cache.pal && S.cache.pal.giorni || []).find((x) => x.data === el.dataset.data);
  const c = g && g.classi.find((x) => x.slotId === el.dataset.slot);
  const titolo = c ? `${c.tipo} · ${c.ora}` : "Iscritti";
  const pop = popup({ titolo, corpo: '<p class="vuoto">Caricamento…</p>' });
  try {
    const r = await api("iscrittiClasse", { slotId: el.dataset.slot, data: el.dataset.data });
    const dentro = r.iscritti.filter((p) => !p.a), coda = r.iscritti.filter((p) => p.a);
    pop.querySelector(".corpo").innerHTML = `<p class="small muted" style="margin:0 0 8px">${h(giornoLungo(r.classe.data))} · ${dentro.length} ${dentro.length === 1 ? "iscritto" : "iscritti"}</p>
      ${dentro.length ? `<ul class="listaIscr">${dentro.map(rigaIscritto).join("")}</ul>` : '<p class="vuoto">Nessun iscritto.</p>'}
      ${coda.length ? `<h3 style="margin:12px 0 6px">Lista d'attesa</h3><ul class="listaIscr">${coda.map(rigaIscritto).join("")}</ul>` : ""}`;
  } catch (e) {
    pop.querySelector(".corpo").innerHTML = `<p class="vuoto">${h(e.message)}</p>`;
  }
};
// foto ingrandita (tocco sulla foto nella lista iscritti); si chiude toccando ovunque o con Esc
azioni.vediFoto = (el, e) => {
  if (e && e.stopPropagation) e.stopPropagation();
  const img = el.querySelector("img");
  if (!img) return;
  const v = document.createElement("div");
  v.className = "lightbox";
  v.setAttribute("role", "dialog");
  v.setAttribute("aria-label", el.dataset.n || "Foto");
  v.innerHTML = `<figure><img src="${imgSicura(img.src)}" alt=""><figcaption>${h(el.dataset.n || "")}</figcaption></figure>`;
  const chiudi = () => { v.remove(); document.removeEventListener("keydown", esc); };
  const esc = (ev) => { if (ev.key === "Escape") chiudi(); };
  v.addEventListener("click", (ev) => { ev.stopPropagation(); chiudi(); });
  document.addEventListener("keydown", esc);
  document.body.appendChild(v);
};
azioni.scegliGiorno = (el) => { S.cache.giorno = el.dataset.d; ridisegna(); };
// settimane del palinsesto: da oggi si va avanti (e indietro fino a oggi) di una settimana, o si sceglie una data
const lunediDi = (d) => addGiorni(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
const dataBreve = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
function htmlNavSettimana() {
  const giorni = S.cache.pal.giorni, dal = giorni[0].data, al = giorni[giorni.length - 1].data;
  const daOggi = dal <= oggi();
  return `<div class="riga" style="gap:8px;flex-wrap:nowrap;align-items:center;margin:2px 0 8px">
    <button class="btn sm ghost" data-act="palSettimana" data-dir="-1" ${daOggi ? "disabled" : ""} aria-label="Settimana precedente">‹</button>
    <div style="flex:1;min-width:0;text-align:center"><b>${daOggi ? "Questa settimana" : `${h(dataBreve(dal))} – ${h(dataBreve(al))}`}</b>${daOggi ? "" : ' · <button class="link" data-act="palOggi" style="background:none;border:0;padding:0;color:var(--acc,#fd7205);font:inherit;cursor:pointer">Oggi</button>'}</div>
    <label class="btn sm ghost" style="position:relative;overflow:hidden" title="Scegli una data">📅<input type="date" id="palData" min="${oggi()}" value="${h(S.cache.giorno || dal)}" aria-label="Scegli una data" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer"></label>
    <button class="btn sm ghost" data-act="palSettimana" data-dir="1" aria-label="Settimana successiva">›</button>
  </div>`;
}
async function caricaSettimanaPal(dal, giorno) {
  const inizio = dal < oggi() ? oggi() : dal;
  const pal = await api("palinsesto", { dal: inizio, giorni: inizio === oggi() ? 8 : 7 });
  S.cache.pal = pal; S.cache.palDal = inizio;
  S.cache.giorno = giorno && pal.giorni.some((g) => g.data === giorno) ? giorno : pal.giorni[0].data;
  if (S.schermo === "palinsesto") { ridisegna(); window.scrollTo({ top: 0 }); }
}
azioni.palSettimana = (el) => esegui(el, () => caricaSettimanaPal(addGiorni(lunediDi(S.cache.palDal || oggi()), Number(el.dataset.dir) * 7)));
azioni.palOggi = (el) => esegui(el, () => caricaSettimanaPal(oggi()));
document.addEventListener("click", (e) => {
  // sul computer il calendario si apre solo dall'icona: lo si apre a mano
  const i = e.target && e.target.id === "palData" ? e.target : null;
  if (i && typeof i.showPicker === "function") { try { i.showPicker(); } catch (err) { /* già aperto o non permesso */ } }
});
document.addEventListener("change", (e) => {
  if (!e.target || e.target.id !== "palData" || !e.target.value) return;
  const d = e.target.value < oggi() ? oggi() : e.target.value;
  // la settimana della data scelta, dal lunedì (o da oggi se è questa)
  caricaSettimanaPal(lunediDi(d), d).catch((err) => toast(err.message, true));
});
// schermate che mostrano le classi: palinsesto e nuova Home (prova)
const conClassi = () => S.schermo === "palinsesto" || S.schermo === "homeSocio";
async function ricaricaPalinsesto() {
  // resta sulla settimana che si sta guardando
  const dal = S.cache.palDal && S.cache.palDal > oggi() ? S.cache.palDal : oggi();
  const nuovo = await api("palinsesto", { dal, giorni: dal === oggi() ? 8 : 7 });
  S.cache.pal = S.nuova ? await S.nuova.allunga(nuovo, S.cache.pal, {}) : nuovo;
  S.cache.palDal = dal;
  if (conClassi()) ridisegna();
}
azioni.prenota = (el) => { vibra(); return esegui(el, async () => {
  try {
    const r = await api("prenota", { slotId: el.dataset.slot, data: el.dataset.data });
    toast(r.messaggio);
    (r.avvisi || []).forEach((a) => toast(a, true));
    // aggiorno subito la classe sullo schermo, poi ricarico il palinsesto in sottofondo
    const g = S.cache.pal && S.cache.pal.giorni.find((x) => x.data === el.dataset.data);
    const c = g && g.classi.find((x) => x.slotId === el.dataset.slot);
    if (c) {
      c.mia = { id: r.id, stato: r.stato, posizione: r.stato === "ATTESA" ? (c.attesa || 0) + 1 : 0 };
      if (r.stato === "ATTESA") c.attesa = (c.attesa || 0) + 1; else c.prenotati += 1;
      c.iscritti = (c.iscritti || []).concat([{ n: "", a: r.stato === "ATTESA" ? 1 : 0, io: 1 }]);
      if (conClassi()) ridisegna();
    }
    ricaricaPalinsesto().catch(() => {});
  } catch (e) {
    if (e.codice === "ABBONAMENTO") return mostraPopupScaduto("scaduto");
    if (e.codice === "RATA") return popup({ titolo: "Rata da pagare", corpo: `<div class="avviso bad"><div>${h(e.message)}</div></div>`, piede: S.avvisi && S.avvisi.rata ? `<button class="btn pri full" data-act="pagaRata" data-id="${h(S.avvisi.rata.abbonamentoId)}">Paga la rata (${euro(S.avvisi.rata.cent)})</button>` : '<button class="btn pri full" data-act="vai" data-to="abbonamento">Vai all\'abbonamento</button>' });
    if (e.codice === "TESSERAMENTO") return S.avvisi && S.avvisi.tess ? azioni.apriTess() : popup({ titolo: "Tesseramento da pagare", corpo: `<div class="avviso bad"><div>${h(e.message)}</div></div>`, piede: '<button class="btn pri full" data-act="vai" data-to="profilo">Vai al profilo</button>' });
    if (e.codice === "APPROVAZIONE") { toast(e.message, true); return; }
    throw e;
  }
}); };
azioni.disdici = async (el) => {
  vibra();
  if (!(await conferma("Disdire la prenotazione?", `Classe di ${el.dataset.quando}.`, "Sì, disdici", true))) return;
  await esegui(null, async () => {
    const r = await api("disdici", { id: el.dataset.id });
    toast(r.messaggio);
    if (S.schermo === "prenotazioni") return vai("prenotazioni");
    (S.cache.pal ? S.cache.pal.giorni : []).forEach((g) => g.classi.forEach((c) => {
      if (!c.mia || c.mia.id !== el.dataset.id) return;
      if (c.mia.stato === "ATTESA") c.attesa = Math.max(0, (c.attesa || 0) - 1); else c.prenotati = Math.max(0, c.prenotati - 1);
      c.mia = null; c.iscritti = (c.iscritti || []).filter((p) => !p.io);
    }));
    if (S.cache.mie) S.cache.mie = S.cache.mie.filter((p) => p.id !== el.dataset.id);
    if (conClassi()) ridisegna();
    ricaricaPalinsesto().catch(() => {});
  });
};

// ── Prenotazioni ──
const STATI = { PRENOTATO: ["Prenotato", "ok"], ATTESA: ["In attesa", "warn"], PRESENTE: ["Prenotato", "ok"], ASSENTE: ["Prenotato", "ok"], DISDETTO: ["Disdetto", ""] };
schermi.prenotazioni = {
  titolo: "Prenotazioni", tab: "altroSocio", indietro: "altroSocio",
  carica: async () => { S.cache.mie = (await apiVeloce("miePrenotazioni")).prenotazioni; },
  html: () => {
    const lista = S.cache.mie;
    const prossime = lista.filter((p) => !p.passata && ["PRENOTATO", "ATTESA"].includes(p.stato)).reverse();
    const storico = lista.filter((p) => p.passata || !["PRENOTATO", "ATTESA"].includes(p.stato));
    const riga = (p, futura) => `<div class="el"><div class="cosa"><b>${h(p.tipo)} · ${h(p.ora)}</b><span class="small muted">${h(giornoLungo(p.data))}</span></div>
      <span class="badge ${STATI[p.stato] ? STATI[p.stato][1] : ""}">${STATI[p.stato] ? STATI[p.stato][0] : h(p.stato)}</span>
      ${futura && !p.personal ? `<button class="btn bad sm" data-act="disdici" data-id="${p.id}" data-quando="${h(giornoLungo(p.data))} ${h(p.ora)}">Disdici</button>` : ""}</div>`;
    return `<h3>Prossime</h3>${prossime.length ? `<div class="lista">${prossime.map((p) => riga(p, true)).join("")}</div>` : '<div class="card center"><p class="muted">Nessuna classe prenotata.</p><button class="btn pri" data-act="tab" data-to="palinsesto">Vai al palinsesto</button></div>'}
      <h3>Storico</h3>${storico.length ? `<div class="lista">${storico.slice(0, 40).map((p) => riga(p, false)).join("")}</div>` : '<p class="vuoto">Ancora niente.</p>'}
      <button class="btn full" data-act="storicoPren" style="margin-top:10px">Tutto lo storico</button>`;
  },
};
// storico completo delle prenotazioni (anche quelle in archivio), 6 mesi per volta.
// Senza data-u è il proprio; lo staff lo apre dalla scheda di un utente con data-u e data-nome
const MESI_IT = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
const STATI_STORICO = { PRENOTATO: ["Prenotato", "ok"], PRESENTE: ["Prenotato", "ok"], ASSENTE: ["Prenotato", "ok"], ATTESA: ["Lista d'attesa", "warn"], DISDETTO: ["Disdetto", ""] };
let storicoAperto = null;
azioni.storicoPren = (el) => {
  storicoAperto = { utenteId: el.dataset.u || "", lista: [], prima: "", altre: true };
  popup({ titolo: el.dataset.nome ? `Storico di ${el.dataset.nome}` : "Tutto lo storico", full: true, corpo: '<div id="storicoPren"><div class="carica"><div class="spinner"></div></div></div>' });
  caricaStorico();
};
azioni.storicoAltre = (el) => esegui(el, caricaStorico);
async function caricaStorico() {
  const s = storicoAperto;
  if (!s) return;
  try {
    const r = await api("storicoPrenotazioni", { utenteId: s.utenteId || undefined, prima: s.prima || undefined });
    if (storicoAperto !== s) return;
    s.lista = s.lista.concat(r.prenotazioni); s.prima = r.dal; s.altre = r.altre;
  } catch (e) { s.errore = e.message; }
  disegnaStorico();
}
function disegnaStorico() {
  const box = document.getElementById("storicoPren"), s = storicoAperto;
  if (!box || !s) return;
  const contate = s.lista.filter((p) => ["PRENOTATO", "PRESENTE", "ASSENTE"].includes(p.stato) && p.data <= oggi());
  const perMese = {};
  s.lista.forEach((p) => { (perMese[p.data.slice(0, 7)] = perMese[p.data.slice(0, 7)] || []).push(p); });
  const mesi = Object.keys(perMese).sort().reverse();
  box.innerHTML = `${s.errore ? `<div class="avviso bad">${h(s.errore)}</div>` : ""}
    <p class="small muted" style="margin:0 0 8px">${contate.length} ${contate.length === 1 ? "classe" : "classi"} dal ${dataIt(s.prima)} a oggi${s.lista.length > contate.length ? ` · ${s.lista.length - contate.length} tra disdette, liste d'attesa e prossime` : ""}</p>
    ${mesi.length ? mesi.map((m) => {
      const l = perMese[m], n = l.filter((p) => ["PRENOTATO", "PRESENTE", "ASSENTE"].includes(p.stato) && p.data <= oggi()).length;
      return `<h3 style="margin:14px 0 6px">${MESI_IT[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)} <span class="small muted">· ${n} ${n === 1 ? "classe" : "classi"}</span></h3>
        <div class="lista">${l.map((p) => { const [st, k] = STATI_STORICO[p.stato] || [p.stato, ""]; return `<div class="el" style="cursor:default"><div class="cosa"><b>${h(p.tipo)} · ${h(p.ora)}</b><span class="small muted">${h(giornoLungo(p.data))}${p.prova ? " · prova" : ""}${p.fonte === "wellhub" ? " · Wellhub" : ""}</span></div><span class="badge ${k}">${h(st)}</span></div>`; }).join("")}</div>`;
    }).join("") : '<p class="vuoto">Nessuna prenotazione in questo periodo.</p>'}
    ${s.altre ? '<button class="btn full" data-act="storicoAltre" style="margin-top:14px">Carica i 6 mesi precedenti</button>' : `<p class="tiny muted center" style="margin-top:14px">Questo è tutto lo storico.</p>`}`;
}

// ── Abbonamento ──
schermi.abbonamento = {
  titolo: "Abbonamento", tab: "altroSocio", indietro: "altroSocio",
  pronto: () => !!(S.info && S.cache.pag),
  carica: async () => {
    const [info, pag] = await Promise.all([S.info ? Promise.resolve(S.info) : api("info"), api("mieiPagamenti"), aggiornaMe()]);
    S.info = info; S.cache.pag = pag;
  },
  html: () => {
    const av = S.avvisi || {}, a = av.abbonamento, u = S.utente;
    const sosp = av.abbonamentoSospeso && !av.abbonamentoSospeso.rata ? av.abbonamentoSospeso : null;
    const bloccoRata = av.abbonamentoSospeso && av.abbonamentoSospeso.rata ? av.abbonamentoSospeso : null;
    const stato = a ? `<div class="card ${av.abbonamentoInScadenza || sosp || bloccoRata ? "" : "acc"}"><div class="riga tra"><h2>${h(a.pianoNome)}</h2><span class="badge ${bloccoRata ? "bad" : av.abbonamentoInScadenza || sosp ? "warn" : "ok"}">${bloccoRata ? "Bloccato" : sosp ? "Sospeso" : av.abbonamentoInScadenza ? "In scadenza" : "Attivo"}</span></div>
        <dl class="kv"><dt>Dal</dt><dd>${dataIt(a.inizio)}</dd><dt>Scade il</dt><dd>${sosp && sosp.aperta ? "si allunga finché è sospeso" : dataIt(a.fine)}</dd>
        ${sosp ? `<dt>Sospeso</dt><dd>${sosp.aperta ? `dal ${dataIt(sosp.dal)}, fino a nuova comunicazione` : `fino al ${dataIt(sosp.al)}`}</dd>` : ""}
        ${bloccoRata ? `<dt>Bloccato</dt><dd>dal ${dataIt(bloccoRata.dal)}: rata ${bloccoRata.rata} non pagata</dd>` : ""}
        ${a.ingressiTot ? `<dt>Ingressi</dt><dd>${a.ingressiTot - (a.ingressiUsati || 0)} rimasti su ${a.ingressiTot}</dd>` : ""}
        ${a.settimana ? `<dt>Limite</dt><dd>${a.settimana} classi a settimana</dd>` : ""}</dl></div>`
      : av.prossimoAbbonamento ? ""
      : `<div class="avviso bad"><div><b>Nessun abbonamento attivo.</b>${av.ultimoAbbonamento ? `<br>L'ultimo (${h(av.ultimoAbbonamento.pianoNome)}) è scaduto il ${dataIt(av.ultimoAbbonamento.fine)}.` : ""}</div></div>`;
    // rinnovo già pagato che parte più avanti
    const pr = av.prossimoAbbonamento;
    const prossimo = pr ? `<div class="card ${a ? "" : "acc"}" style="gap:6px"><div class="riga tra"><h3 style="margin:0">${a ? "Rinnovo già pagato" : h(pr.pianoNome)}</h3><span class="badge ok">${a ? "Pagato" : `Dal ${dataIt(pr.inizio)}`}</span></div>
      <span class="small muted">${a ? `${h(pr.pianoNome)} · ` : ""}dal ${dataIt(pr.inizio)} al ${dataIt(pr.fine)}${a ? "" : ". Puoi già prenotare le classi da quel giorno."}</span></div>` : "";
    const tess = u.tessScadenza && u.tessScadenza >= oggi()
      ? `<span class="badge ok">Tesseramento valido fino al ${dataIt(u.tessScadenza)}</span>`
      : '<span class="badge warn">Tesseramento da rinnovare: si aggiunge al primo pagamento</span>';
    const p = S.cache.pag;
    // pacchetti Personal: crediti dei personal training, separati dall'abbonamento delle classi
    const pt = av.personal ? `<div class="card" style="gap:6px"><div class="riga tra"><h3 style="margin:0">Personal training</h3><span class="badge ${av.personal.crediti ? "ok" : "warn"}">${av.personal.crediti} ${av.personal.crediti === 1 ? "credito" : "crediti"}</span></div>
      <span class="small muted">${h(av.personal.pacchetti.join(", "))}${av.personal.fine ? ` · validi fino al ${dataIt(av.personal.fine)}` : ""}</span>${S.nuova && S.nuova.attiva() ? "" : (av.personal.dettagli || []).filter((x) => x.onramp).slice(0, 1).map(htmlDispoScheda).join("")}</div>` : "";
    return `${stato}${htmlRateSocio(av.rata, a, av.rateAuto)}${prossimo}${htmlSospensioniSocio(av.sospensioni)}${pt}${S.nuova && S.nuova.regali ? S.nuova.regali() : ""}<div>${tess}</div>
      <button class="btn pri full" data-act="apriRinnovo">${a ? "Rinnova abbonamento" : "Acquista abbonamento"}</button>
      <h3>Pagamenti e ricevute</h3>
      ${p.pagamenti.length ? `<div class="lista">${p.pagamenti.map((r) => `<button class="el" data-act="apriRicevuta" data-id="${r._id}">
        <div class="cosa"><b>${h(r.descrizione)}</b><span class="small muted">${dataIt(r.data)} · ${h(r.metodo)} · n. ${h(r.ricevuta)}</span></div>
        <b class="num">${euro(r.importoCent)}</b>${r.stato === "ANNULLATA" ? '<span class="badge bad">Annullata</span>' : ""}${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="vuoto">Nessun pagamento registrato nell\'app.</p>'}`;
  },
};

// ── Abbonamento a rate: prossima rata da pagare con Nexi (dall'app) o in segreteria ──
// annuale comprato online: le rate si addebitano da sole ogni mese sulla carta
export const testoRateAuto = (x) => (x.stato === "SOSPESO" ? "L'ultimo addebito non è riuscito: scrivi allo staff per sistemare la carta." : x.pagate >= x.tot ? "Hai pagato tutte le rate." : `Prossimo addebito ${x.prossima ? `il ${dataIt(x.prossima)}` : "a breve"}: ${euro(x.cent)}, in automatico sulla tua carta.`);
function htmlRateSocio(ra, a, auto) {
  const rate = a && a.conRate && Array.isArray(a.rate) ? a.rate : null;
  if (!ra && !rate && auto && auto.tot > 1) return `<div class="card" style="gap:10px"><div class="riga tra"><h3 style="margin:0">Rate</h3>${auto.stato === "SOSPESO" ? '<span class="badge bad">Addebito fermo</span>' : auto.pagate >= auto.tot ? '<span class="badge ok">Tutte pagate</span>' : '<span class="badge ok">In regola</span>'}</div>
    ${htmlRateBarre(auto.pagate, auto.tot, { scaduta: auto.stato === "SOSPESO" })}<span class="small muted">${h(auto.piano)}${auto.dal && auto.dal > oggi() ? ` dal ${dataIt(auto.dal)}` : ""}. ${testoRateAuto(auto)}</span></div>`;
  if (!ra && !rate) return "";
  if (!ra) return `<div class="card" style="gap:6px"><div class="riga tra"><h3 style="margin:0">Rate</h3><span class="badge ok">Tutte pagate</span></div>${htmlRateBarre(rate.length, rate.length)}</div>`;
  const stato = ra.bloccato ? '<span class="badge bad">Non pagata</span>' : ra.scaduta ? '<span class="badge warn">Scaduta</span>' : `<span class="badge">Scade il ${dataIt(ra.scad)}</span>`;
  const elenco = rate ? `<details style="margin-top:4px"><summary class="small">Tutte le rate</summary><div class="stack" style="gap:4px;margin-top:6px">${rate.map((r) => `<div class="riga tra small"><span>Rata ${r.n} · ${dataIt(r.scad)}</span><span>${euro(r.cent)} ${r.pagata ? '<span class="badge ok">Pagata</span>' : r.n === ra.n && ra.scaduta ? '<span class="badge warn">Da pagare</span>' : '<span class="badge">Da pagare</span>'}</span></div>`).join("")}</div></details>` : "";
  return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Rate</h3><span class="small muted">${ra.pagate} su ${ra.tot}</span></div>
    ${htmlRateBarre(ra.pagate, ra.tot, { scaduta: ra.scaduta })}
    <div class="riga tra"><div><b>Rata ${ra.n}/${ra.tot} · ${euro(ra.cent)}</b><br><span class="small muted">${ra.scaduta ? "Scaduta" : "Scade"} il ${dataIt(ra.scad)}</span></div>${stato}</div>
    ${ra.bloccato ? '<div class="avviso bad"><div>Finché la rata non è pagata non puoi prenotare le classi né entrare al box. Appena la paghi si sblocca tutto.</div></div>'
      : ra.scaduta ? `<div class="avviso warn"><div>${ra.proroga ? `Lo staff ti ha concesso tempo fino al ${dataIt(ra.proroga)}.` : `Pagala entro il ${dataIt(addGiorni(ra.bloccoDal, -1))}: dal giorno dopo prenotazioni e ingresso si bloccano.`}</div></div>` : ""}
    <button class="btn pri full" data-act="pagaRata" data-id="${h(ra.abbonamentoId)}">Paga la rata con Nexi (${euro(ra.cent)})</button>
    <span class="tiny muted">Puoi pagare la rata anche in anticipo, o in segreteria.</span>${elenco}</div>`;
}
azioni.pagaRata = (el) => esegui(el, async () => {
  el.textContent = "Ti porto su Nexi…";
  const r = await api("pagaRata", { abbonamentoId: el.dataset.id });
  vaiANexi(r.action, r.campi);
});

// ── Tesseramento da solo, senza aspettare il rinnovo dell'abbonamento, con il conto alla rovescia fino al blocco delle prenotazioni ──
const giornoMeseTess = (iso) => { const [a, m, g] = String(iso).split("-").map(Number); return `${g === 1 ? "1°" : g} ${new Date(a, m - 1, g).toLocaleDateString("it-IT", { month: "long" })}`; };
function restaTess(t) {
  const [a, m, g] = String(t.bloccoDal).split("-").map(Number);
  const min = Math.max(0, Math.ceil((new Date(a, m - 1, g).getTime() - Date.now()) / 60000));
  return { g: Math.floor(min / 1440), o: Math.floor((min % 1440) / 60), m: min % 60, urgente: min <= 7 * 1440 };
}
const due = (n) => String(n).padStart(2, "0");
// in Home i giorni rimasti; l'ultimo giorno le ore, nell'ultima ora i minuti
const htmlGiorniTess = (r) => (r.g ? `${r.g}<small>${r.g === 1 ? "giorno" : "giorni"}</small>` : r.o ? `${r.o}<small>${r.o === 1 ? "ora" : "ore"}</small>` : `${r.m}<small>${r.m === 1 ? "minuto" : "minuti"}</small>`);
const htmlConto = (r) => `<span><b>${r.g}</b><small>${r.g === 1 ? "giorno" : "giorni"}</small></span><span><b>${due(r.o)}</b><small>${r.o === 1 ? "ora" : "ore"}</small></span><span><b>${due(r.m)}</b><small>${r.m === 1 ? "minuto" : "minuti"}</small></span>`;
let contoTimer = 0;
function avviaConto() {
  if (contoTimer) return;
  contoTimer = setInterval(() => {
    const l = document.querySelectorAll(".conto[data-al], .contoG[data-al]");
    if (!l.length) { clearInterval(contoTimer); contoTimer = 0; return; }
    l.forEach((el) => { const r = restaTess({ bloccoDal: el.dataset.al }), nuovo = el.classList.contains("conto") ? htmlConto(r) : htmlGiorniTess(r); if (el._conto !== nuovo) { el._conto = nuovo; el.innerHTML = nuovo; } });
  }, 5000);
}
export function popupTess(t, prova) {
  const r = t.wellhub || t.bloccato ? null : restaTess(t);
  popup({ titolo: `Tesseramento ${t.anno}`, corpo: `${r ? `<p class="muted" style="margin:0;text-align:center">Tempo rimasto per pagare</p><div class="conto${r.urgente ? " urg" : ""}" data-al="${h(t.bloccoDal)}" role="timer" aria-live="off">${htmlConto(r)}</div>
      <div class="avviso ${r.urgente ? "bad" : "warn"}"><div><b>Dal ${giornoMeseTess(t.bloccoDal)} non potrai più prenotare</b><br>Senza tesseramento le prenotazioni delle classi si bloccano finché non lo paghi.</div></div>`
    : t.bloccato ? '<div class="avviso bad"><div><b>Prenotazioni bloccate</b><br>Appena paghi il tesseramento torni a prenotare le classi.</div></div>' : ""}
      <p class="small muted" style="margin:0">Il tesseramento vale fino al <b>31 dicembre ${h(t.anno)}</b>.</p>
      <div id="tessFascia">${htmlSceltaFascia((S.utente || {}).fipeFascia)}</div>
      <div class="totale"><span>Totale</span><span>${euro(t.cent)}</span></div>`,
    piede: `<button class="btn pri full" ${prova ? 'data-act="chiudiPopup"' : 'data-act="pagaTess"'}>${prova ? "Anteprima: qui si paga con Nexi" : "Paga con Nexi"}</button><p class="tiny muted" style="margin:0;text-align:center">Puoi pagarlo anche in segreteria.</p>` });
  if (r) avviaConto();
}
// all'apertura dell'app, al massimo una volta al giorno; se c'è già un altro avviso aspetta che venga chiuso
export function avvisoTessApertura(giro = 0) {
  const t = (S.avvisi || {}).tess;
  if (!t || !S.utente || S.area !== "socio" || S.avvisi.daApprovare || giro > 80) return;
  const chiave = `gb_tess_visto_${S.utente._id}`;
  try { if (localStorage.getItem(chiave) === oggi()) return; } catch (e) { /* si mostra lo stesso */ }
  if (document.getElementById("velo")) { setTimeout(() => avvisoTessApertura(giro + 1), 1500); return; }
  try { localStorage.setItem(chiave, oggi()); } catch (e) { /* niente */ }
  popupTess(t);
}
azioni.apriTess = () => { const t = (S.avvisi || {}).tess; if (t) popupTess(t); };
azioni.pagaTess = (el) => esegui(el, async () => {
  const f = document.querySelector("#tessFascia input[name=fipeFascia]:checked");
  el.textContent = "Ti porto su Nexi…";
  const r = await api("pagaTesseramento", f ? { fipeFascia: f.value } : {});
  vaiANexi(r.action, r.campi);
});

// ── Sospensione dell'abbonamento (annuale: dal socio, al massimo 2 volte) ──
function htmlSospensioniSocio(so) {
  if (!so || (!so.annuale && !so.elenco.length)) return "";
  const o = oggi();
  const riga = (s) => {
    const futura = s.dal >= o, inCorso = !futura && s.al >= o;
    const stato = s.aperta ? (futura ? "Programmata, senza data di fine" : "In corso, senza data di fine") : futura ? "Programmata" : inCorso ? "In corso" : s.terminataIl ? "Ripresa prima" : "Conclusa";
    const btn = futura ? `<button class="btn sm" data-act="terminaSospMia" data-id="${h(s.id)}" data-futura="1">Annulla</button>`
      : inCorso ? `<button class="btn sm" data-act="terminaSospMia" data-id="${h(s.id)}">Riprendi da oggi</button>` : "";
    return `<div class="riga tra" style="gap:8px;align-items:center;flex-wrap:nowrap"><div style="min-width:0"><b>${dataIt(s.dal)} – ${s.aperta ? "fino a nuova comunicazione" : dataIt(s.al)}</b><br><span class="small muted">${s.aperta ? "" : `${s.giorni} ${s.giorni === 1 ? "giorno" : "giorni"} · `}${stato}${s.da === "staff" ? " · dalla segreteria" : ""}</span></div>${btn}</div>`;
  };
  const regola = `Puoi sospendere l'abbonamento annuale al massimo ${so.max} volte, per almeno ${so.minGiorni} giorni, chiedendolo con ${so.preavvisoGiorni} giorni di preavviso. La scadenza si allunga dei giorni sospesi; in quei giorni non puoi prenotare né entrare.`;
  return `<div class="card" style="gap:10px"><div class="riga tra"><h3 style="margin:0">Sospensione</h3>${so.annuale ? `<span class="badge ${so.usate >= so.max ? "warn" : "ok"}">${so.usate} di ${so.max} usate</span>` : ""}</div>
    ${so.elenco.map(riga).join("")}
    ${so.annuale ? `<p class="small muted" style="margin:0">${regola}</p>` : ""}
    ${so.puoSospendere ? '<button class="btn full" data-act="sospendiMio">Sospendi abbonamento</button>'
      : so.annuale && so.usate >= so.max ? `<p class="small" style="margin:0"><b>Hai usato tutte le ${so.max} sospensioni</b> del tuo abbonamento.</p>` : ""}</div>`;
}
azioni.sospendiMio = () => {
  const so = S.avvisi && S.avvisi.sospensioni, a = S.avvisi && S.avvisi.abbonamento;
  if (!so || !a) return;
  const dal = addGiorni(oggi(), so.preavvisoGiorni), al = addGiorni(dal, so.minGiorni - 1);
  const restano = so.max - so.usate - 1;
  popup({
    titolo: "Sospendi abbonamento",
    corpo: `<form class="form" data-form="sospendiMio">
      <div class="date2"><label class="campo">Primo giorno<input type="date" name="dal" min="${dal}" max="${a.fine}" value="${dal}" required></label>
      <label class="campo">Ultimo giorno<input type="date" name="al" min="${al}" value="${al}" required></label></div>
      <p class="small" id="sospCalcolo" aria-live="polite"></p>
      <div class="avviso warn"><div>Le classi già prenotate in quei giorni verranno disdette. ${restano > 0 ? `Dopo questa ti resterà ${restano} sospensione.` : "È l'ultima sospensione disponibile."}</div></div>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Conferma la sospensione</button></form>`,
  });
  const f = document.querySelector('form[data-form="sospendiMio"]');
  const calcola = () => {
    const d1 = f.dal.value, d2 = f.al.value, out = document.getElementById("sospCalcolo");
    if (d1) f.al.min = addGiorni(d1, so.minGiorni - 1);
    if (!d1 || !d2 || d2 < d1) { out.textContent = ""; return; }
    const g = Math.round((Date.parse(`${d2}T12:00:00Z`) - Date.parse(`${d1}T12:00:00Z`)) / 864e5) + 1;
    out.innerHTML = `${g} giorni di sospensione${g < so.minGiorni ? ` <b>(minimo ${so.minGiorni})</b>` : ""} · nuova scadenza <b>${dataIt(addGiorni(a.fine, g))}</b>`;
  };
  f.addEventListener("input", calcola); calcola();
};
moduliInvio.sospendiMio = async (f, d) => {
  const r = await api("sospendiMioAbbonamento", { abbonamentoId: S.avvisi.sospensioni.abbonamentoId, dal: d.dal, al: d.al });
  chiudiPopup(); await aggiornaMe(); toast(r.messaggio); ridisegna();
};
azioni.terminaSospMia = async (el) => {
  const futura = !!el.dataset.futura;
  const ok = await conferma(futura ? "Annullare la sospensione?" : "Riprendere da oggi?",
    futura ? "La sospensione viene annullata e non conta più tra quelle usate. La scadenza torna com'era."
      : "L'abbonamento torna attivo da oggi e la scadenza si accorcia dei giorni non usati. La sospensione resta tra quelle usate.",
    futura ? "Annulla la sospensione" : "Riprendi da oggi");
  if (!ok) return;
  await esegui(el, async () => {
    const r = await api("terminaMiaSospensione", { abbonamentoId: S.avvisi.sospensioni.abbonamentoId, id: el.dataset.id });
    await aggiornaMe(); toast(r.messaggio); ridisegna();
  });
};

// Scelta del piano e pagamento con Nexi (pop-up a tutto schermo sul telefono)
function htmlScelta(motivo) {
  const piani = (S.info && S.info.piani) || [];
  const u = S.utente;
  const titoloMotivo = motivo === "scaduto" ? '<div class="avviso bad">Il tuo abbonamento è scaduto. Rinnovalo per continuare a prenotare.</div>'
    : motivo === "promemoria" ? `<div class="avviso warn">Il tuo abbonamento scade il ${dataIt(S.avvisi.abbonamento.fine)}. Rinnovalo ora: partirà dal giorno dopo la scadenza.</div>` : "";
  return `${titoloMotivo}<form id="formRinnovo" class="form">
    <div class="piani">${piani.map((p, i) => `<label class="piano"><input type="radio" name="piano" value="${h(p.codice)}" ${i === 0 ? "checked" : ""}>
      <span class="cosa"><b>${h(p.nome)}</b><br><span class="small muted">${p.rate ? `${p.rate} rate mensili, addebito automatico` : p.personal ? `${p.ingressi} personal training` : p.ingressi ? `${p.ingressi} ${p.ingressi === 1 ? "ingresso" : "ingressi"}` : `${p.mesi} ${p.mesi === 1 ? "mese" : "mesi"}`}${p.settimana ? ` · ${p.settimana} classi/settimana` : ""}</span></span>
      <span class="prezzo">${euro(p.prezzoCent)}${p.rate ? '<small class="tiny">/mese</small>' : ""}</span></label>`).join("") || '<p class="vuoto">Nessun abbonamento acquistabile online al momento.</p>'}</div>
    <label class="campo" id="campoData">Data di partenza<input type="date" name="dataPartenza" min="${oggi()}" max="${addGiorni(oggi(), 90)}" value="${oggi()}"></label>
    <label class="check" id="campoRic" hidden><input type="checkbox" name="consensoRicorrente"><span>Accetto l'addebito automatico delle rate mensili successive sulla stessa carta (11 rate, ognuna con la sua ricevuta).</span></label>
    <div class="campo" id="campoCodice" hidden><label for="codiceSconto">Hai un codice sconto?</label>
      <div class="riga" style="flex-wrap:nowrap;gap:8px"><input type="text" id="codiceSconto" class="maiusc" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Scrivilo qui" style="flex:1;min-width:0"><button type="button" class="btn" data-act="applicaCodice">Applica</button></div>
      <p class="small" id="esitoCodice" role="status" style="margin:0"></p></div>
    <div class="card" style="gap:6px"><div class="riga tra small"><span>Abbonamento</span><span id="tAbb"></span></div>
      <div class="riga tra small" id="rigaTess" hidden><span>Tesseramento <span class="muted">(da rinnovare, obbligatorio)</span></span><span id="tTess"></span></div>
      <div class="riga tra small" id="rigaRegalo" hidden style="color:var(--ok)"><span>Regalo di compleanno</span><b id="tRegalo"></b></div>
      <div class="riga tra small" id="rigaSconto" hidden style="color:var(--ok)"><span id="nSconto"></span><b id="tSconto"></b></div>
      <div class="sep"></div><div class="totale"><span>Totale</span><span id="tTot"></span></div></div>
    <div id="campoFascia" hidden>${htmlSceltaFascia(u.fipeFascia)}</div>
    <p class="errore" role="alert" id="errRinnovo"></p>
    <p class="tiny muted">${h(u.nome)}, verrai portato sulla pagina di pagamento sicura Nexi. La ricevuta arriva nell'app e l'abbonamento si attiva da solo.</p>
  </form>`;
}
function aggiornaTotale() {
  const f = document.getElementById("formRinnovo");
  if (!f) return;
  const piano = (S.info.piani || []).find((p) => p.codice === (f.piano && f.piano.value || (f.querySelector("input[name=piano]:checked") || {}).value));
  if (!piano) return;
  const dataP = f.dataPartenza.value || oggi();
  const u = S.utente;
  const tess = !piano.senzaTesseramento && (!u.tessScadenza || u.tessScadenza < dataP);
  const tCent = tess ? S.info.tesseramentoCent : 0;
  // codice sconto sul tesseramento: solo per gli abbonamenti che ne hanno uno attivo; cambiando abbonamento lo sconto si toglie
  // sul Drop-in il codice è quello dell'ingresso regalato da un amico: lo rende gratis
  const conCodice = piano.codice === "dropin" || (tess && (S.info.codicePiani || []).includes(piano.codice)), sc = conCodice && scontoOk && scontoOk.piano === piano.codice ? scontoOk : null;
  document.getElementById("campoCodice").hidden = !conCodice;
  document.getElementById("rigaSconto").hidden = !sc;
  if (sc) { document.getElementById("nSconto").textContent = `Codice ${sc.codiceSconto}`; document.getElementById("tSconto").textContent = `− ${euro(sc.scontoCent)}`; }
  // sconto vinto col pacco di compleanno: lo applica il server, qui si mostra
  const rg = scontoRegaloDi(piano);
  document.getElementById("rigaRegalo").hidden = !rg;
  document.getElementById("tRegalo").textContent = `− ${euro(rg)}`;
  document.getElementById("campoData").hidden = !!piano.ingressi;
  document.getElementById("campoRic").hidden = !piano.rate;
  document.getElementById("rigaTess").hidden = !tess;
  document.getElementById("campoFascia").hidden = !tess;
  document.getElementById("tAbb").textContent = euro(piano.prezzoCent) + (piano.rate ? " (1ª rata)" : "");
  document.getElementById("tTess").textContent = euro(tCent);
  document.getElementById("tTot").textContent = euro(piano.prezzoCent + tCent - rg - (sc ? sc.scontoCent : 0));
  const paga = document.querySelector('[data-act="pagaNexi"]');
  if (paga && !paga.disabled) paga.textContent = sc && sc.omaggio ? "Attiva il drop-in gratuito" : "Paga con Nexi";
}
// centesimi dello sconto del 5% ancora da usare (stesse regole di scontoRegalo sul server)
const scontoRegaloDi = (p) => (((S.avvisi && S.avvisi.regali) || []).some((r) => r.k === "sconto" && !r.usato) && !p.personal && !p.ingressi && p.codice !== "onramp" ? Math.round(p.prezzoCent * 0.05) : 0);
let scontoOk = null; // codice accettato dal server: { piano, codiceSconto, tessCent, scontoCent }
azioni.applicaCodice = (el) => esegui(el, async () => {
  const f = document.getElementById("formRinnovo"), e = document.getElementById("esitoCodice");
  const piano = f.querySelector("input[name=piano]:checked").value;
  scontoOk = null; e.textContent = ""; document.getElementById("errRinnovo").textContent = ""; aggiornaTotale();
  try {
    const r = await api("verificaCodice", { codice: document.getElementById("codiceSconto").value, piano, dataPartenza: f.dataPartenza.value });
    if (!r.codiceSconto) throw new Error("Codice non valido.");
    scontoOk = { ...r, piano };
    e.style.color = "var(--ok)"; e.textContent = r.omaggio ? "Codice valido: il drop-in è gratis!" : r.tessCent ? `Codice applicato: tesseramento a ${euro(r.tessCent)}.` : "Codice applicato: il tesseramento è gratis!";
  } catch (x) { e.style.color = "var(--bad)"; e.textContent = x.message; }
  if (document.getElementById("formRinnovo") === f) aggiornaTotale();
});
export async function mostraPopupScaduto(motivo) {
  if (S.avvisi && S.avvisi.daApprovare) {
    if (motivo === "") popup({ titolo: "Account in attesa di approvazione", corpo: '<div class="avviso info">Lo staff deve ancora approvare la tua iscrizione. Appena fatto potrai acquistare l\'abbonamento dall\'app.</div>', piede: '<button class="btn pri full" data-act="chiudiPopup">Ok</button>' });
    return;
  }
  if (!S.info) { try { S.info = await api("info"); } catch (e) { return; } }
  popup({
    titolo: motivo === "scaduto" ? "Il tuo abbonamento è scaduto" : motivo === "promemoria" ? "Abbonamento in scadenza" : "Scegli l'abbonamento",
    full: true, corpo: htmlScelta(motivo),
    piede: '<button class="btn pri full" data-act="pagaNexi">Paga con Nexi</button>',
  });
  const f = document.getElementById("formRinnovo"), cod = document.getElementById("codiceSconto");
  scontoOk = null;
  f.addEventListener("change", aggiornaTotale);
  f.addEventListener("submit", (e) => e.preventDefault());
  cod.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); document.querySelector('[data-act="applicaCodice"]').click(); } });
  // codice riscritto o abbonamento diverso: lo sconto di prima non vale più
  const azzera = () => { scontoOk = null; document.getElementById("esitoCodice").textContent = ""; aggiornaTotale(); };
  cod.addEventListener("input", azzera);
  f.querySelectorAll("input[name=piano]").forEach((x) => x.addEventListener("change", azzera));
  aggiornaTotale();
}
azioni.apriRinnovo = () => mostraPopupScaduto("");
azioni.pagaNexi = (el) => esegui(el, async () => {
  const f = document.getElementById("formRinnovo");
  const sel = f.querySelector("input[name=piano]:checked");
  if (!sel) throw new Error("Scegli un abbonamento.");
  const piano = S.info.piani.find((p) => p.codice === sel.value);
  if (piano.rate && !f.consensoRicorrente.checked) { document.getElementById("errRinnovo").textContent = "Per l'annuale serve il consenso agli addebiti mensili."; return; }
  // codice scritto ma non applicato: meglio dirlo prima di pagare il prezzo pieno
  const campoC = document.getElementById("campoCodice"), sc = !campoC.hidden && scontoOk && scontoOk.piano === piano.codice ? scontoOk : null;
  if (!campoC.hidden && !sc && document.getElementById("codiceSconto").value.trim()) { document.getElementById("errRinnovo").textContent = "Hai scritto un codice sconto: tocca Applica, oppure cancellalo per pagare il prezzo intero."; return; }
  el.textContent = sc && sc.omaggio ? "Attivo l'ingresso…" : "Ti porto su Nexi…";
  const fascia = !document.getElementById("campoFascia").hidden && f.querySelector("input[name=fipeFascia]:checked");
  const r = await api("pagaNexi", { piano: sel.value, dataPartenza: f.dataPartenza.value, consensoRicorrente: !!f.consensoRicorrente.checked, ...(fascia ? { fipeFascia: fascia.value } : {}), ...(sc ? { codice: sc.codiceSconto } : {}) });
  if (r.omaggio) return esitoOmaggio(r);
  vaiANexi(r.action, r.campi);
});
// codice di un amico: niente pagamento, l'ingresso è già sul profilo. Con un drop-in già scelto alla registrazione si prenota subito la classe
function esitoOmaggio(r) {
  S.cache.pag = null;
  if (azioni.dropinOmaggio && azioni.dropinOmaggio(r)) return;
  aggiornaMe().catch(() => {}).then(() => { chiudiPopup(); popup({ titolo: "Ingresso attivato", corpo: `<div class="avviso ok">Il tuo drop-in gratuito è attivo fino al ${dataIt(r.fine)}. Scegli la classe e ti aspettiamo!</div>`, piede: '<button class="btn pri full" data-act="vai" data-to="palinsesto">Prenota una classe</button>' }); });
}
// Ricevuta stampabile (Salva come PDF dal menu di stampa)
azioni.apriRicevuta = (el) => esegui(el, async () => {
  const r = await api("ricevuta", { id: el.dataset.id });
  popup({
    titolo: `Ricevuta ${r.ricevuta.ricevuta}`, full: true, corpo: htmlRicevuta(r.ricevuta, r.societa),
    piede: '<button class="btn pri full" data-act="stampa">Scarica PDF / Stampa</button>',
  });
});
azioni.eliminaAccount = () => popup({
  titolo: "Elimina account",
  corpo: `<div class="avviso warn">L'eliminazione è definitiva. Cancelliamo i tuoi dati personali, la firma, il certificato medico e le prenotazioni future.
    Restano solo le ricevute già emesse, che l'associazione deve conservare per legge. Un abbonamento in corso non viene rimborsato.</div>
    <form class="form" data-form="eliminaAccount"><label class="campo">Per confermare inserisci la tua password<input type="password" name="password" autocomplete="current-password" required></label>
    <p class="errore" role="alert"></p><button class="btn bad full" type="submit">Elimina definitivamente</button></form>`,
});
moduliInvio.eliminaAccount = async (f, d) => {
  await api("eliminaAccount", { password: d.password });
  salvaToken(null); S.utente = null; S.avvisi = null; S.cache = {};
  chiudiPopup(); impostaNav([]); vai("home");
  toast("Il tuo account è stato eliminato");
};

// ── Profilo ──
// QR del codice porta (vuoto se il numero non è valido)
const qrProfilo = (codice, lato = 300) => { try { return /^\d{6,20}$/.test(String(codice || "")) ? qrSvg(codice, lato) : ""; } catch (e) { return ""; } };
// Luminosità dello schermo al massimo mentre il QR è aperto (solo nell'app, se c'è il modulo ScreenBrightness)
const luce = () => { const C = window.Capacitor; return C && C.Plugins && C.Plugins.ScreenBrightness ? C.Plugins.ScreenBrightness : null; };
async function luceAlMassimo() {
  const L = luce();
  if (!L) return null;
  let prima = -1;
  try { const r = await L.getBrightness(); if (r && typeof r.brightness === "number") prima = r.brightness; } catch (e) { /* niente */ }
  try { await L.setBrightness({ brightness: 1 }); } catch (e) { return null; }
  return prima;
}
// ── Tessera nel Wallet del telefono (QR della porta sempre a portata, anche senza aprire l'app) ──
const sistema = () => {
  const p = window.Capacitor && typeof window.Capacitor.getPlatform === "function" ? window.Capacitor.getPlatform() : "";
  if (p === "ios" || p === "android") return p;
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "";
};
function htmlWallet() {
  const w = S.wallet || {}, so = sistema();
  const apple = w.apple && so !== "android", google = w.google && so !== "ios";
  if (!apple && !google) return "";
  return `<div class="walletBtns">
    ${apple ? `<button type="button" class="btnWallet" data-act="aggiungiWallet" data-tipo="apple" aria-label="Aggiungi a Apple Wallet">${icona("wallet")}<span><small>Aggiungi a</small>Apple Wallet</span></button>` : ""}
    ${google ? `<button type="button" class="btnWallet" data-act="aggiungiWallet" data-tipo="google" aria-label="Aggiungi a Google Wallet">${icona("wallet")}<span><small>Aggiungi a</small>Google Wallet</span></button>` : ""}
  </div><p class="tiny muted">Con la tessera nel Wallet il QR della porta è sempre pronto, anche senza aprire l'app.</p>`;
}
azioni.aggiungiWallet = (el) => esegui(el, async () => {
  const tipo = el.dataset.tipo;
  const r = await api("walletLink", { tipo });
  // nell'app il link esterno si apre in Safari / Chrome, che passano la tessera al Wallet
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) window.open(r.url, "_blank");
  else if (tipo === "apple") window.location.href = r.url;
  else window.open(r.url, "_blank", "noopener");
});
azioni.ingrandisciQr = async () => {
  const codice = S.utente && S.utente.codiceQr;
  if (!qrProfilo(codice)) return;
  let prima = null, chiuso = false;
  const ripristina = () => { const L = luce(); if (L && prima !== null) L.setBrightness({ brightness: prima }).catch(() => {}); };
  popup({ titolo: "Codice QR", full: true, classe: "qrLuce",
    corpo: `<div class="qrBox grande">${qrProfilo(codice, 340)}</div>
    <p class="small center">Mostralo alla fotocamera della porta, a 15–25 cm.</p>`,
    piede: '<button class="btn full" data-act="chiudiPopup">Chiudi</button>',
    onClose: () => { chiuso = true; ripristina(); } });
  prima = await luceAlMassimo();
  if (chiuso) ripristina();
};
// notifica in app di un nuovo badge: all'apertura (e quando l'app torna in primo piano) si controlla il livello
// dell'anno; se è più alto dell'ultimo già festeggiato su questo telefono, si mostra la medaglia una volta sola
const CHIAVE_BADGE_VISTO = "gb_badge_visto";
let ultimoControlloBadge = 0;
export async function controllaNuovoBadge() {
  if (!S.token || !S.utente || ["home", "nuovaPassword", "firmaDocumenti"].includes(S.schermo)) return;
  if (Date.now() - ultimoControlloBadge < 30 * 60e3) return;
  ultimoControlloBadge = Date.now();
  let b;
  try { b = await api("mioBadge"); } catch (e) { return; }
  S.cache.mioBadge = b;
  if (avvisoRipartenza(b)) return;
  if (!b || b.anno < 2027 || !b.livelloAnno || !(b.livelli || [])[b.livelloAnno - 1]) return;   // i badge 2026 sono importati: niente festa
  let visti = {};
  try { visti = JSON.parse(localStorage.getItem(CHIAVE_BADGE_VISTO) || "{}") || {}; } catch (e) { visti = {}; }
  const chiave = `${S.utente._id}|${b.anno}`;
  if ((visti[chiave] || 0) >= b.livelloAnno) return;
  if (document.getElementById("velo")) { ultimoControlloBadge = 0; return; }   // c'è già un altro avviso: si riprova la prossima volta
  visti[chiave] = b.livelloAnno;
  try { localStorage.setItem(CHIAVE_BADGE_VISTO, JSON.stringify(visti)); } catch (e) { /* niente */ }
  mostraAvvisoBadge(b.livelli[b.livelloAnno - 1], b.n, b.anno, b.prossimo);
}
// ── 01/01/2027: i badge ripartono da zero ogni anno, la medaglia dell'anno passato resta come ricordo (b.ricordo dal server) ──
const MEDAGLIE_ANNI = ["2026"];   // anni con le medaglie già disegnate in /medaglie (livello-anno.webp)
const SITO_MED = "https://www.grossbox.app/medaglie/";
const imgRicordo = (p, lato) => (MEDAGLIE_ANNI.includes(String(p.anno))
  ? `<img src="${SITO_MED}${h(p.badge.k)}-${h(p.anno)}.webp" alt="Medaglia ${h(p.badge.nome)} ${h(p.anno)}" width="${lato}" height="${Math.round((lato * 730) / 616)}" style="flex:none;display:block">`
  : htmlMedaglia(p.badge.k, { size: Math.round(lato * 0.84) }));
const clN = (n) => `${n} ${Number(n) === 1 ? "classe" : "classi"}`;
// una volta sola per telefono e per anno: si riparte da zero
function avvisoRipartenza(b) {
  if (!b || !b.ricordo || !S.utente || !(b.passati || []).length) return false;
  const chiave = `gb_ripartenza_${b.anno}_${S.utente._id}`;
  try { if (localStorage.getItem(chiave)) return false; } catch (e) { return false; }
  if (document.getElementById("velo")) { ultimoControlloBadge = 0; return true; }
  try { localStorage.setItem(chiave, "1"); } catch (e) { return false; }
  mostraRipartenza(b);
  return true;
}
export function mostraRipartenza(b) {
  const p = (b.passati || []).find((x) => x.anno === b.anno - 1 && x.badge), primo = (b.livelli || [])[0] || { nome: "Bronze", soglia: 30 };
  popup({
    titolo: `Il ${b.anno} riparte da zero`, classe: "popBadge",
    corpo: `<div class="mdlGrande">${p ? `${imgRicordo(p, 190)}<p style="font-weight:400">Nel ${p.anno} hai fatto <b>${clN(p.n)}</b> e il tuo badge è stato <b>${h(p.badge.nome)}</b>. La medaglia resta nella tua bacheca, per sempre.</p>` : htmlMedaglia(primo.k || "bronze", { size: 150, spento: true })}
      <p class="muted" style="font-weight:400">Da quest'anno si riparte tutti insieme. Primo obiettivo: <b>${h(primo.nome)}</b>, ${clN(primo.soglia)}.</p></div>`,
    piede: p ? `<button class="btn pri full" data-act="vai" data-to="profilo">Vedi la mia medaglia</button><button class="btn ghost full" data-act="condividiMedaglia" data-anno="${h(p.anno)}">Condividi</button>`
      : '<button class="btn pri full" data-act="chiudiPopup">Si parte!</button>',
  });
}
function htmlMieMedaglie(b) {
  const l = (b.passati || []).filter((p) => p.badge);
  if (!l.length) return "";
  return `<div class="card" style="gap:12px"><h3 style="margin:0">Le mie medaglie</h3>${l.map((p) => `<div class="riga" style="gap:16px;flex-wrap:nowrap;align-items:center">${imgRicordo(p, 124)}
      <div class="stack" style="gap:4px;min-width:0"><b style="font-family:var(--display);font-size:22px;text-transform:uppercase;letter-spacing:.04em">${h(p.badge.nome)} ${h(p.anno)}</b><span class="small muted">${clN(p.n)} nell'anno</span><span class="small muted">Tua per sempre</span></div></div>
    ${MEDAGLIE_ANNI.includes(String(p.anno)) ? `<button class="btn full" data-act="condividiMedaglia" data-anno="${h(p.anno)}">Condividi la medaglia</button>` : ""}`).join("")}</div>`;
}
// immagine 1080×1920 per le storie di Instagram: tutto tra 250 e 1580 px, fuori dalle zone coperte
const caricaImg = (src) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error("immagine non scaricata: controlla la connessione")); i.src = src; });
export async function storiaMedaglia(p, nome) {
  const [med, logo] = await Promise.all([caricaImg(`${SITO_MED}${p.badge.k}-${p.anno}.webp`), caricaImg(`${SITO_MED}logo.webp`),
    Promise.race([document.fonts ? document.fonts.load('700 90px "Barlow Condensed"') : 0, new Promise((r) => setTimeout(r, 2500))]).catch(() => 0)]);
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1920;
  const x = c.getContext("2d");
  x.fillStyle = "#0c0c0c"; x.fillRect(0, 0, 1080, 1920);
  x.save(); x.translate(540, 915); x.rotate((-7 * Math.PI) / 180); x.fillStyle = ["beast", "bronze"].includes(p.badge.k) ? "#f4f4f2" : "#fd7205"; x.fillRect(-700, -330, 1400, 660); x.restore();
  const lw = 420, lh = (lw * logo.naturalHeight) / logo.naturalWidth;
  x.drawImage(logo, 540 - lw / 2, 262, lw, lh);
  const mw = 540, mh = (mw * med.naturalHeight) / med.naturalWidth;
  x.drawImage(med, 540 - mw / 2, 610, mw, mh);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  const scrivi = (t, y, z, col) => { let d = z; do { x.font = `700 ${d}px "Barlow Condensed","Arial Narrow",Arial,sans-serif`; d -= 4; } while (x.measureText(t).width > 940 && d > 40); x.fillStyle = col; x.fillText(t, 540, y); };
  scrivi(String(nome || "").toUpperCase(), 1420, 124, "#f4f4f2");
  scrivi(`${clN(p.n)} nel ${p.anno}`.toUpperCase(), 1510, 76, "#fd7205");
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("immagine non creata"))), "image/jpeg", 0.93));
}
azioni.condividiMedaglia = (el) => esegui(el, async () => {
  const p = ((S.cache.mioBadge || {}).passati || []).find((y) => String(y.anno) === el.dataset.anno && y.badge);
  if (!p) throw new Error("Medaglia non trovata.");
  await condividiPdf(await storiaMedaglia(p, S.utente.nome), `GrossBox-${p.badge.nome}-${p.anno}.jpg`, "image/jpeg");
});
// passaggio di livello a tutto schermo (anche dalla prova nell'area staff): la medaglia di prima trema e si carica,
// lampo, entra quella nuova con raggi, coriandoli e stelle, poi il nome e la barra verso il livello dopo
const LIVELLI_K = ["bronze", "silver", "gold", "beast", "legend"];
const LUCE_LIV = { bronze: "#e08a4a", silver: "#cfd8e0", gold: "#ffcc33", beast: "#ff7a00", legend: "#ff6a00" };
export function mostraAvvisoBadge(liv, n, anno, prossimo) {
  const i = Math.max(0, LIVELLI_K.indexOf(liv.k)), prima = i ? htmlMedaglia(LIVELLI_K[i - 1], { size: 200 }) : htmlMedaglia(liv.k, { size: 200, spento: true });
  const colori = [LUCE_LIV[liv.k], "#fd7205", "#f4f4f2"], quanti = 30;
  const coriandoli = Array.from({ length: quanti }, (_, k) => {
    const a = (k / quanti) * Math.PI * 2 + (k % 3) * 0.14, d = 150 + ((k * 53) % 110);
    return `<i style="--x:${Math.round(Math.cos(a) * d)}px;--y:${Math.round(Math.sin(a) * d * 0.9 - 40)}px;--g:${(k * 97) % 540}deg;background:${colori[k % 3]};width:${k % 2 ? 7 : 10}px;height:${k % 2 ? 13 : 6}px"></i>`;
  }).join("");
  const perc = prossimo && Number(prossimo.mancano) >= 0 ? Math.max(4, Math.min(100, Math.round((n / (n + Number(prossimo.mancano))) * 100))) : 100;
  popup({
    titolo: "Nuovo livello", full: true, classe: "popLivello",
    corpo: `<div class="livSu" style="--luce:${LUCE_LIV[liv.k]}"><div class="livScena" aria-hidden="true"><span class="livRaggi"></span><span class="livOnda"></span>
        <span class="livPrima">${prima}</span><span class="livDopo">${htmlMedaglia(liv.k, { size: 230 })}</span><span class="livLampo"></span><span class="livCor">${coriandoli}</span></div>
      <h2 class="livNome">Sei ${h(liv.nome)}!</h2>
      <p class="livTesto">Hai raggiunto <b>${n}</b> classi nel ${anno}. Continua così!</p>
      <div class="livPoi">${prossimo ? `<div class="barraBadge"><i style="width:${perc}%"></i></div><p class="small muted">Prossimo traguardo: <b>${h(prossimo.nome)}</b>, ${prossimo.mancano === 1 ? "manca 1 classe" : `mancano ${prossimo.mancano} classi`}</p>` : '<p class="small muted">Hai raggiunto il livello più alto: sei nella storia del box.</p>'}</div></div>`,
    piede: `<button class="btn pri full" data-act="vai" data-to="profilo">Vedi il tuo badge</button><button class="btn ghost full" data-act="chiudiPopup">Chiudi</button>`,
  });
  // vibrazione insieme al lampo (solo se la finestra è ancora aperta)
  const fermo = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  setTimeout(() => { if (document.querySelector(".popLivello")) vibra("HEAVY"); }, fermo ? 0 : 1150);
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") setTimeout(controllaNuovoBadge, 1200); });
// badge annuale: attuale, barra verso il prossimo livello, badge degli anni passati
function htmlMioBadge() {
  const b = S.cache.mioBadge;
  if (!b) return "";
  const att = b.badge ? { ...b.badge, n: b.daAnnoPrec ? null : b.n, anno: b.anno } : null;
  const liv = b.livelli || [];
  const prec = b.livelloAnno > 0 ? liv[b.livelloAnno - 1].soglia : 0;
  const perc = b.prossimo ? Math.max(0, Math.min(100, Math.round(((b.n - prec) / (b.prossimo.soglia - prec)) * 100))) : 100;
  const testoAtt = att ? `${att.nome}${att.n != null ? ` – ${att.n} ${att.n === 1 ? "classe" : "classi"} nel ${att.anno}` : ""}` : "";
  return `<div class="card" style="gap:10px"><h3 style="margin:0">Il tuo badge ${b.anno}</h3>
    <div class="mioBdg">${att ? `<button type="button" class="mdlBtn" data-act="vediBadge" data-k="${h(att.k)}" data-t="${h(testoAtt)}" aria-label="Badge ${h(testoAtt)}">${htmlMedaglia(att.k, { size: 92 })}</button>` : htmlMedaglia((liv[0] && liv[0].k) || "bronze", { size: 92, spento: true })}
      <div class="stack" style="gap:4px;min-width:0"><p style="margin:0"><b class="num big">${b.n}</b> <span class="muted">${b.n === 1 ? "classe" : "classi"} nel ${b.anno}</span></p>
        ${att ? `<b style="font-family:var(--display);font-size:20px;text-transform:uppercase;letter-spacing:.04em">${h(att.nome)}</b>` : '<span class="small muted">Nessun badge ancora: il primo è il Bronze.</span>'}
        ${b.daAnnoPrec ? `<p class="small muted" style="margin:0">Il badge ${h(b.badge.nome)} viene dall'anno scorso e resta valido per tutto il ${b.anno}.</p>` : ""}</div></div>
    ${b.prossimo ? `<div class="barraBadge" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${perc}" aria-label="Verso ${h(b.prossimo.nome)}"><i style="width:${perc}%"></i></div>
      <p class="small" style="margin:0">Mancano <b>${b.prossimo.mancano}</b> ${b.prossimo.mancano === 1 ? "classe" : "classi"} a <b>${h(b.prossimo.nome)}</b> (${b.prossimo.soglia})</p>` : `<p class="small" style="margin:0">Hai raggiunto il livello più alto: <b>Legend</b>!</p>`}
    <div class="livelliBadge">${liv.map((x, i) => `<span class="${i < b.livelloAnno ? "si" : ""}">${htmlMedaglia(x.k, { size: 48, spento: i >= b.livelloAnno })}<small>${x.soglia}</small></span>`).join("")}</div>
    <p class="tiny muted" style="margin:0">Vale 1 classe al giorno (non Open Gym). Le classi di oggi si aggiungono da domani.</p>
    ${!b.ricordo && (b.passati || []).length ? `<div class="stack" style="gap:6px"><b class="small">Anni passati</b>${b.passati.map((p) => `<div class="riga tra small"><span>${p.anno} · ${p.n} classi</span>${p.badge ? htmlBadge({ ...p.badge, n: p.n, anno: p.anno }) : '<span class="muted">—</span>'}</div>`).join("")}</div>` : ""}</div>${b.ricordo ? htmlMieMedaglie(b) : ""}`;
}
schermi.profilo = {
  titolo: "Profilo", tab: "profilo",
  pronto: () => S.cache.mioBadge !== undefined && S.cache.mioCredito !== undefined && S.cache.ritmo !== undefined,
  // senza rete il profilo si apre con gli ultimi dati salvati sul telefono (codice e QR della porta compresi)
  carica: async () => {
    S.offlineIl = 0;
    await Promise.all([
      aggiornaMe().catch((e) => { if (!(e && e.codice === "RETE" && S.utente)) throw e; S.offlineIl = quandoRisposta("me") || Date.now(); }),
      apiVeloce("mioBadge").catch(() => apiOffline("mioBadge")).then((r) => { S.cache.mioBadge = r; }).catch(() => {}),
      apiVeloce("mioCredito").catch(() => apiOffline("mioCredito")).then((r) => { S.cache.mioCredito = r; }).catch(() => {}),
      apiVeloce("mioRitmo").catch(() => apiOffline("mioRitmo")).then((r) => { S.cache.ritmo = r.ritmo || null; }).catch(() => { S.cache.ritmo = null; }),
    ]);
  },
  html: () => {
    const u = S.utente, av = S.avvisi || {}, c = u.consensi || {};
    const cert = !u.certScadenza ? '<span class="badge bad">Mancante</span>' : av.certificatoScaduto ? `<span class="badge bad">Scaduto il ${dataIt(u.certScadenza)}</span>` : av.certificatoInScadenza ? `<span class="badge warn">Scade il ${dataIt(u.certScadenza)}</span>` : `<span class="badge ok">Valido fino al ${dataIt(u.certScadenza)}</span>`;
    const tess = u.tessScadenza && u.tessScadenza >= oggi() ? `<span class="badge ok">Valido fino al ${dataIt(u.tessScadenza)}</span>` : `<span class="badge warn">${u.tessScadenza ? `Scaduto il ${dataIt(u.tessScadenza)}` : "Da fare"}</span>`;
    const senzaRete = S.offlineIl ? `<div class="avviso info"><div><b>Sei senza connessione</b><br>Vedi i dati salvati sul telefono${S.offlineIl > 1e12 ? ` il ${new Date(S.offlineIl).toLocaleString("it-IT", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}: codice e QR della porta funzionano. Le modifiche si fanno quando torna la rete.</div></div>` : "";
    return `${senzaRete}<div class="card"><div class="riga"><div class="avatar" style="width:64px;height:64px;font-size:24px">${imgSicura(u.foto) ? `<img src="${imgSicura(u.foto)}" alt="">` : h(iniziali(u))}</div>
      <div class="stack" style="gap:2px;flex:1;min-width:0"><div class="riga" style="gap:8px;flex-wrap:wrap;align-items:center"><b class="big">${h(u.nome)} ${h(u.cognome)}</b><button class="btn sm ghost" data-act="modAlias" style="flex:none">${u.alias ? "Cambia alias" : "Imposta alias"}</button></div>
        <span class="small">${u.alias ? `Alias: <b>${h(u.alias)}</b>` : '<span class="muted">Nessun alias</span>'}</span>
        <span class="small muted">${h(u.email)}</span></div></div>
      <label class="btn sm ghost">Cambia foto<input type="file" accept="image/*" id="fileFoto" hidden></label></div>
    ${S.cache.ritmo ? htmlRitmoCompatto(S.cache.ritmo) : ""}
    ${htmlMioBadge()}
    ${htmlMioCredito()}
    ${u.codiceAccesso && !u.soloGare ? `<div class="card" style="gap:8px"><h3>Accesso alla palestra</h3>
      ${htmlApriPorta()}
      <p class="small">${htmlApriPorta() ? "Oppure alla porta" : "Alla porta"} digita il codice sul tastierino, compreso il # finale.</p>
      <b class="num" style="font-family:var(--display);font-size:36px;letter-spacing:.14em">${h(u.codiceAccesso)}</b>
      ${qrProfilo(u.codiceQr) ? `<p class="small">Oppure tocca l'icona del QR sullo schermo della porta e mostra questo codice alla fotocamera:</p>
      <button type="button" class="qrBox" data-act="ingrandisciQr" aria-label="Ingrandisci il codice QR">${qrProfilo(u.codiceQr, 196)}</button>
      <span class="tiny muted center">Tocca il QR per ingrandirlo.</span>` : ""}
      ${qrProfilo(u.codiceQr) ? htmlWallet() : ""}
      <p class="tiny muted">Codice e QR sono personali: non darli ad altri.</p></div>` : ""}
    <div class="card"><div class="riga tra"><h3>Certificato medico</h3>${cert}</div>
      ${u.certScadenza ? `<p class="small muted" style="margin:0">Tipo: <b>${u.certAgonistico ? "agonistico" : "non agonistico"}</b></p>` : ""}
      ${u.certDaVerificare ? `<div class="avviso info"><div>Certificato caricato (scadenza ${dataIt(u.certInAttesaScadenza)}): <b>in verifica dallo staff</b>. Sarà valido appena accettato.</div></div>` : ""}
      ${!u.certDaVerificare && u.certRifiuto && u.certRifiuto.motivo ? `<div class="avviso bad">Il certificato caricato non è stato accettato: ${h(u.certRifiuto.motivo)}. Caricane uno nuovo qui sotto.</div>` : ""}
      ${u.haCertificato ? '<button class="btn sm" data-act="vediMioCert">Vedi il certificato caricato</button>' : ""}
      <form class="form" data-form="cert">
        <label class="campo">Foto o PDF del certificato<input type="file" name="file" accept="image/*,application/pdf" required></label>
        <label class="campo">Data di scadenza<input type="date" name="scadenza" required min="${oggi()}"></label>
        ${htmlTipoCert("")}
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Carica certificato</button></form>
      <p class="tiny muted">Il certificato è valido solo dopo la verifica dello staff. Con il certificato scaduto puoi comunque prenotare, ma lo staff lo vedrà segnalato.</p></div>
    <div class="card"><div class="riga tra"><h3>Tesseramento</h3>${tess}</div>${u.tessEmissione ? `<p class="small muted">Emesso il ${dataIt(u.tessEmissione)}</p>` : ""}
      ${av.tess ? `<button class="btn pri full" data-act="apriTess">Paga il tesseramento ${h(av.tess.anno)} · ${euro(av.tess.cent)}</button>` : ""}
      ${u.fipeTessera ? `<p class="small" style="margin:0">Tessera FIPE n. <b>${h(u.fipeTessera)}</b>${u.fipeAnno ? ` · anno ${h(u.fipeAnno)}` : ""}${u.fipeFasciaTesserata ? ` · ${FASCE_FIPE[u.fipeFasciaTesserata] || ""}` : ""}</p>` : ""}
      ${Number(u.fipeAnno) >= Number(u.fipeAnnoCorrente)
        ? `<p class="small" style="margin:0">Fascia FIPE: <b>${FASCE_FIPE[u.fipeFasciaTesserata || u.fipeFascia] || "Non agonista"}</b></p><p class="tiny muted" style="margin:0">Sei già tesserato FIPE per il ${h(u.fipeAnno)}. Per passare ad agonista chiedi in segreteria: la modifica del tesseramento sul portale FIPE è a pagamento.</p>`
        : `<form class="form" data-form="fascia" style="gap:6px">${htmlSceltaFascia(u.fipeFascia)}</form>
      ${u.fipeFascia === "AG" && !(u.certAgonistico && u.certScadenza >= oggi()) ? `<div class="avviso warn"><div>Per il tesseramento da agonista carica il <b>certificato medico agonistico</b> qui sopra (spunta "agonistico"). Finché lo staff non lo accetta, la tessera FIPE non viene fatta.</div></div>` : ""}
      <p class="tiny muted" style="margin:0">Scegli la fascia prima di pagare il tesseramento: dopo, il cambio si fa solo in segreteria ed è a pagamento. La tessera FIPE viene registrata in automatico entro una settimana dal pagamento.</p>`}</div>
    <div class="card"><div class="riga tra"><h3>Dati personali</h3><button class="btn sm ghost" data-act="modDatiPersonali">Modifica</button></div><dl class="kv">
      <dt>Sesso</dt><dd>${SESSI[u.sesso] || '<span style="color:var(--warn)">da indicare</span>'}</dd>
      <dt>Nato/a</dt><dd>${dataIt(u.dataNascita)}${u.luogoNascita ? ` a ${h(u.luogoNascita)}` : ""}</dd>
      <dt>Cod. fiscale</dt><dd>${h(u.codiceFiscale || (u.senzaCf ? "non presente" : "—"))}</dd>
      <dt>Residenza</dt><dd>${h(u.via || "")} ${h(u.cap || "")} ${h(u.citta || "")}</dd></dl>
      <form class="form" data-form="profilo"><label class="campo">Cellulare<input type="tel" name="telefono" inputmode="tel" value="${h(u.telefono || "")}"></label>
        <label class="check"><input type="checkbox" name="comunicazioni" ${c.comunicazioni ? "checked" : ""}><span>Comunicazioni su eventi e promozioni via WhatsApp ed email</span></label>
        <p class="errore" role="alert"></p><button class="btn full" type="submit">Salva</button></form>
      <p class="tiny muted">Per correggere nome, cognome o email chiedi in segreteria.</p></div>
    ${htmlBio()}
    <div class="card"><h3>Password</h3><button class="btn full" data-act="mostraCambioPw">Cambia password</button>
      <form class="form" data-form="password" hidden>
      <label class="campo">Password attuale<input type="password" name="attuale" autocomplete="current-password" required></label>
      <label class="campo">Nuova password <small>(almeno 8 caratteri)</small><input type="password" name="nuova" minlength="8" autocomplete="new-password" required></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva la nuova password</button><button class="btn ghost full" type="button" data-act="annullaCambioPw">Annulla</button></form></div>
    ${["admin", "segreteria", "coach"].includes(u.ruolo) ? '<button class="btn full" data-act="cambiaArea" data-area="staff">Vai all\'area staff</button>' : ""}
    <button class="btn bad full" data-act="esci">Esci</button>
    ${window.Capacitor ? "" : '<p class="center tiny muted">Aggiungi l\'app alla schermata Home dal menu del browser per aprirla a tutto schermo.</p>'}
    <p class="center small"><a href="/privacy.html" target="_blank" rel="noopener">Privacy</a> · <button class="link" data-act="eliminaAccount">Elimina il mio account</button></p>`;
  },
  dopo: () => {
    const f = document.getElementById("fileFoto");
    if (f) f.addEventListener("change", async () => {
      try {
        const foto = await leggiFile(f.files[0], { maxLato: 320, qualita: 0.8 });
        const r = await api("aggiornaProfilo", { telefono: S.utente.telefono || "", foto });
        S.utente = r.utente; ridisegna(); toast("Foto aggiornata");
      } catch (e) { toast(e.message, true); }
    });
  },
};
moduliInvio.cert = async (f, d) => {
  const file = await leggiFile(f.file.files[0]);
  const r = await api("caricaCertificato", { file, nomeFile: f.file.files[0].name, scadenza: d.scadenza, agonistico: d.tipoCert === "AG" });
  S.utente = r.utente; await aggiornaMe(); toast("Certificato inviato: lo staff lo verificherà a breve"); ridisegna();
};
// fascia FIPE: si salva appena si tocca
document.addEventListener("change", (e) => {
  const f = e.target && e.target.form;
  if (!f || f.dataset.form !== "fascia" || e.target.name !== "fipeFascia") return;
  api("fipeFascia", { fascia: e.target.value }).then((r) => { S.utente = r.utente; toast(`Tesseramento FIPE: ${FASCE_FIPE[e.target.value].toLowerCase()}`); ridisegna(); }).catch((err) => toast(err.message, true));
});
moduliInvio.fascia = async () => {};
moduliInvio.profilo = async (f, d) => {
  const r = await api("aggiornaProfilo", { telefono: d.telefono, consensi: { comunicazioni: !!d.comunicazioni } });
  S.utente = r.utente; toast("Profilo salvato");
};
// dati personali modificabili dall'utente: sesso, nascita, codice fiscale, residenza
azioni.modDatiPersonali = () => {
  const u = S.utente;
  // minorenni: nascita e codice fiscale non si cambiano dall'app (campi spenti: non vengono inviati)
  const spento = (n) => (eMinorenne(u.dataNascita) && u[n] ? "disabled" : "");
  const campo = (n, l, tipo = "text", extra = "") => `<label class="campo">${l}<input type="${tipo}" name="${n}" value="${h(u[n] || "")}" ${extra}></label>`;
  popup({
    titolo: "Dati personali", full: true,
    corpo: `<form class="form" data-form="datiPersonali">
      ${htmlSceltaSesso(u.sesso)}
      ${campo("dataNascita", "Data di nascita", "date", `required max="${oggi()}" ${spento("dataNascita")}`)}${campo("luogoNascita", "Luogo di nascita", "text", 'required maxlength="80"')}
      ${campo("codiceFiscale", "Codice fiscale", "text", `class="maiusc" ${u.senzaCf && !u.codiceFiscale ? 'disabled placeholder="Non richiesto"' : "required"} maxlength="16" autocapitalize="characters" ${spento("codiceFiscale")}`)}
      ${spento("codiceFiscale") ? "" : htmlSenzaCf("codiceFiscale", "senzaCf", u.senzaCf && !u.codiceFiscale)}
      ${campo("via", "Via e numero civico", "text", 'required maxlength="120" autocomplete="street-address"')}${campo("citta", "Città", "text", 'required maxlength="80" autocomplete="address-level2"')}
      <div class="riga" style="gap:10px">${campo("cap", "CAP", "text", 'required inputmode="numeric" maxlength="5" pattern="[0-9]{5}"')}${campo("provincia", "Provincia (sigla)", "text", 'class="maiusc" maxlength="2" placeholder="PD"')}</div>
      <p class="tiny muted" style="margin:0">${eMinorenne(u.dataNascita) ? "Nome, cognome, email, data di nascita e codice fiscale" : "Nome, cognome ed email"} li corregge la segreteria.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
  });
};
moduliInvio.datiPersonali = async (f, d) => {
  const r = await api("aggiornaDatiPersonali", { dati: { sesso: d.sesso, dataNascita: d.dataNascita, luogoNascita: d.luogoNascita, codiceFiscale: d.senzaCf ? "" : d.codiceFiscale, ...(d.senzaCf ? { senzaCf: true } : {}), via: d.via, citta: d.citta, cap: d.cap, provincia: d.provincia } });
  S.utente = r.utente; chiudiPopup(); toast("Dati personali aggiornati"); ridisegna();
};
// alias (pulsante accanto al nome nel profilo): il nome mostrato agli altri nel palinsesto e sulla WOD TV
azioni.modAlias = () => {
  const u = S.utente;
  popup({
    titolo: u.alias ? "Cambia alias" : "Imposta alias",
    corpo: `<form class="form" data-form="alias"><p class="small muted" style="margin:0">L'alias è il nome che gli altri vedono nel <b>palinsesto</b> e sulla <b>WOD TV</b> al posto di «${h(u.nome || "")} ${h(u.cognome ? `${u.cognome.trim()[0]}.` : "")}». Può essere un soprannome, da 2 a 20 caratteri.</p>
      <label class="campo">Alias<input type="text" name="alias" maxlength="20" autocomplete="off" placeholder="es. un soprannome" value="${h(u.alias || "")}"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
      ${u.alias ? '<button class="btn ghost full" type="button" data-act="togliAlias">Togli alias e usa il mio nome</button>' : ""}</form>`,
  });
  setTimeout(() => { const i = document.querySelector('#velo input[name="alias"]'); if (i) i.focus(); }, 300);
};
moduliInvio.alias = async (f, d) => {
  const r = await api("aggiornaProfilo", { telefono: S.utente.telefono || "", alias: d.alias || "" });
  S.utente = r.utente; chiudiPopup(); toast(r.utente.alias ? `Alias salvato: ${r.utente.alias}` : "Alias tolto"); ridisegna();
};
azioni.togliAlias = (el) => esegui(el, async () => {
  const r = await api("aggiornaProfilo", { telefono: S.utente.telefono || "", alias: "" });
  S.utente = r.utente; chiudiPopup(); toast("Alias tolto: gli altri vedono il tuo nome"); ridisegna();
});
// credito del distributore e bonus coach nel profilo
function htmlMioCredito() {
  const m = S.cache.mioCredito;
  if (!m || !m.credito) return "";
  const cr = m.credito, b = m.bonus;
  return `<div class="card"><div class="riga tra" style="gap:10px"><div><span class="small muted">Credito distributore</span><div class="big">${euro(cr.saldoCent)}</div></div>
      <div class="riga" style="gap:6px"><button class="btn sm pri" data-act="vendRicarica">Ricarica</button><button class="btn sm ghost" data-act="vai" data-to="distributore">Distributore</button></div></div>
    ${cr.promoPerc ? `<div style="margin-top:8px"><span class="badge ok">+${cr.promoPerc}% su ogni ricarica</span></div>` : ""}
    ${b ? `<div class="riga tra" style="margin-top:10px"><span class="small">Bonus coach di oggi <span class="muted">(${euro(b.totaleCent)} al giorno)</span></span><b style="color:${b.restoCent ? "var(--acc)" : "inherit"}">${euro(b.restoCent)}</b></div>` : ""}</div>`;
}
moduliInvio.password = async (f, d) => { await api("cambiaPassword", { ...d, bio: (bioInfo() || {}).id || "" }); chiudiCambioPw(f); toast("Password aggiornata"); };
azioni.vediMioCert = (el) => esegui(el, async () => {
  const r = await api("mioCertificato");
  if (r.certificato) apriFile(r.certificato.file, "certificato-medico");
});

export { chiudiPopup };

// ── News ──
schermi.news = {
  titolo: "News", tab: "news",
  carica: async () => { S.cache.news = (await apiVeloce("news")).news || []; },
  html: () => (S.cache.news.length ? `<div class="listaNews">${htmlNews(S.cache.news)}</div>` : '<p class="vuoto">Ancora nessuna news.</p>'),
};

// ── Altro: abbonamento e prenotazioni ──
schermi.altroSocio = {
  titolo: "Altro", tab: "altroSocio",
  html: () => {
    const av = S.avvisi || {};
    const statoAbb = av.abbonamentoScaduto && av.prossimoAbbonamento ? `<span class="badge ok">Dal ${dataIt(av.prossimoAbbonamento.inizio)}</span>` : inRampa() ? '<span class="badge ok">On-Ramp</span>' : av.abbonamentoScaduto ? '<span class="badge bad">Scaduto</span>' : av.abbonamentoInScadenza ? '<span class="badge warn">In scadenza</span>' : "";
    return `<div class="lista">${S.nuova ? S.nuova.righe() : ""}
      <button class="el" data-act="vai" data-to="abbonamento"><span class="elIco">${icona("card")}</span><div class="cosa"><b>Abbonamento</b><span class="small muted">Il tuo abbonamento, rinnovo e pagamenti</span></div>${statoAbb}${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="prenotazioni"><span class="elIco">${icona("check")}</span><div class="cosa"><b>Prenotazioni</b><span class="small muted">Le classi prenotate e lo storico</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="convenzioni"><span class="elIco">${icona("clip")}</span><div class="cosa"><b>Convenzioni mediche</b><span class="small muted">Studi e prezzi riservati per la visita sportiva</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="distributore"><span class="elIco">${icona("distributore")}</span><div class="cosa"><b>Distributore</b><span class="small muted">Caffè, acqua, barrette: digiti il numero, paghi con l'app e il prodotto scende</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="massimali"><span class="elIco">${icona("wod")}</span><div class="cosa"><b>Massimali</b><span class="small muted">I tuoi PR: storico e grafico dei progressi</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="gare"><span class="elIco">${icona("trofeo")}</span><div class="cosa"><b>GrossCompetition${S.avvisi && S.avvisi.gareNuove ? ' <span aria-label="Nuova competizione" style="display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--bad);vertical-align:middle;margin-left:4px"></span>' : ""}</b><span class="small muted">${S.avvisi && S.avvisi.gareNuove ? "Nuova competizione: aprila per scoprirla" : "Gare del box: iscrizioni, classifica e score"}</span></div>${icona("chev", "chev")}</button>
      ${S.utente && S.utente.domoticaBox ? `<button class="el" data-act="apriDomotica"><span class="elIco">${icona("lampadina")}</span><div class="cosa"><b>Domotica Box</b><span class="small muted">Luci, finestre, riscaldamento, condizionatori, temperature e consumi</span></div>${icona("chev", "chev")}</button>` : ""}
      <button class="el" data-act="vai" data-to="timer"><span class="elIco">${icona("pt")}</span><div class="cosa"><b>Timer</b><span class="small muted">Cronometro, countdown, EMOM e Tabata</span></div>${TM.stato === "va" ? '<span class="badge ok">In corso</span>' : ""}${icona("chev", "chev")}</button>
      <a class="el" href="https://www.grossbox.app/guida.html" target="_blank" rel="noopener" style="text-decoration:none"><span class="elIco">${icona("clip")}</span><div class="cosa"><b>Guida e domande frequenti</b><span class="small muted">Come usare l'app, passo per passo</span></div>${icona("chev", "chev")}</a>
    </div>`;
  },
};

// Domotica Box per gli utenti abilitati dallo staff: la schermata è quella dello staff (si carica solo quando serve)
azioni.apriDomotica = (el) => esegui(el, async () => { await import("/staff.js?v=20261224i"); vai("box"); });

// ── Timer personale: cronometro, conto alla rovescia, EMOM, Tabata (tutto sul telefono) ──
const PREP_SEC = 10;
const MODI_TIMER = [["stopwatch", "Cronometro"], ["countdown", "Countdown"], ["emom", "EMOM"], ["tabata", "Tabata"]];
const TM = { modo: "stopwatch", stato: "fermo", inizio: 0, accumulato: 0, giri: [], ultimo: "", ciclo: null, wake: null, audio: null,
  cfg: { cdMin: 10, cdSec: 0, emomOgni: 60, emomRound: 10, tabWork: 20, tabRest: 10, tabRound: 8, prep: true } };
try { const c = JSON.parse(localStorage.getItem("gbTimer") || "{}"); if (c && typeof c === "object") { Object.assign(TM.cfg, c.cfg || {}); if (c.modo) TM.modo = c.modo; } } catch (e) { /* niente */ }
const salvaTimer = () => { try { localStorage.setItem("gbTimer", JSON.stringify({ cfg: TM.cfg, modo: TM.modo })); } catch (e) { /* niente */ } };
const trascorso = () => TM.accumulato + (TM.stato === "va" ? Date.now() - TM.inizio : 0);
function fmtTimer(ms, decimi) {
  const tot = Math.max(0, ms), s = Math.floor(tot / 1000), h2 = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const base = `${h2 ? `${h2}:${String(m).padStart(2, "0")}` : String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
  return decimi ? `${base}<small>.${Math.floor((tot % 1000) / 100)}</small>` : base;
}
// le fasi del timer scelto (countdown, EMOM, Tabata), con la preparazione iniziale
function fasiTimer() {
  const c = TM.cfg, f = [];
  if (TM.modo === "stopwatch") return f;
  if (c.prep) f.push({ nome: "Preparati", dur: PREP_SEC, tipo: "prep" });
  if (TM.modo === "countdown") f.push({ nome: "Via!", dur: Math.max(1, c.cdMin * 60 + c.cdSec), tipo: "work" });
  if (TM.modo === "emom") for (let i = 1; i <= c.emomRound; i++) f.push({ nome: `Round ${i} di ${c.emomRound}`, dur: c.emomOgni, tipo: i % 2 ? "work" : "work2" });
  if (TM.modo === "tabata") for (let i = 1; i <= c.tabRound; i++) {
    f.push({ nome: `Lavoro · round ${i} di ${c.tabRound}`, dur: c.tabWork, tipo: "work" });
    if (i < c.tabRound) f.push({ nome: `Recupero · round ${i} di ${c.tabRound}`, dur: c.tabRest, tipo: "rest" });
  }
  return f;
}
// dove siamo adesso: testo grande, fase, tempo totale che manca
function puntoTimer() {
  const ms = trascorso();
  if (TM.modo === "stopwatch") return { testo: fmtTimer(ms, true), fase: TM.stato === "va" ? "In corso" : TM.stato === "pausa" ? "In pausa" : "Pronto", tipo: "work", idx: 0, resta: 0, fine: false, sotto: TM.giri.length ? `${TM.giri.length} giri` : "" };
  const f = fasiTimer(), totale = f.reduce((a, x) => a + x.dur, 0);
  let t = ms / 1000;
  for (let i = 0; i < f.length; i++) {
    if (t < f[i].dur) {
      const resta = Math.ceil(f[i].dur - t);
      return { testo: fmtTimer(resta * 1000), fase: TM.stato === "fermo" ? "Pronto" : f[i].nome, tipo: TM.stato === "fermo" ? "work" : f[i].tipo, idx: i, resta, fine: false, sotto: `Totale ${fmtTimer(Math.ceil(totale - ms / 1000) * 1000)}` };
    }
    t -= f[i].dur;
  }
  return { testo: "00:00", fase: "Finito! 💪", tipo: "fine", idx: f.length, resta: 0, fine: true, sotto: `Durata ${fmtTimer(totale * 1000)}` };
}
// segnali: bip brevi negli ultimi 3 secondi, bip lungo al cambio di fase
function bip(lungo, volte = 1) {
  try {
    if (!TM.audio) TM.audio = new (window.AudioContext || window.webkitAudioContext)();
    const a = TM.audio;
    if (a.state === "suspended") a.resume();
    for (let k = 0; k < volte; k++) {
      const o = a.createOscillator(), g = a.createGain(), t0 = a.currentTime + k * 0.35;
      o.frequency.value = lungo ? 1046 : 784; o.type = "square";
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + (lungo ? 0.6 : 0.15));
      o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + (lungo ? 0.65 : 0.2));
    }
  } catch (e) { /* audio non disponibile */ }
}
async function schermoAcceso(si) {
  try {
    if (si && !TM.wake && navigator.wakeLock) TM.wake = await navigator.wakeLock.request("screen");
    if (!si && TM.wake) { await TM.wake.release(); TM.wake = null; }
  } catch (e) { TM.wake = null; }
}
function aggiornaTimer() {
  aggiornaPieno();
  const p = puntoTimer();
  if (TM.stato === "va" && TM.modo !== "stopwatch") {
    const chiave = `${p.idx}|${p.resta}`;
    if (chiave !== TM.ultimo) {
      const [iPrima] = TM.ultimo.split("|");
      if (TM.ultimo && Number(iPrima) !== p.idx) { bip(true, p.fine ? 3 : 1); vibra("HEAVY"); }
      else if (p.resta >= 1 && p.resta <= 3) bip(false);
      TM.ultimo = chiave;
    }
    if (p.fine) { TM.accumulato = trascorso(); TM.stato = "fine"; clearInterval(TM.ciclo); TM.ciclo = null; schermoAcceso(false); ridisegnaTimer(); return; }
  }
  const d = document.getElementById("tmTempo");
  if (!d) return;
  d.innerHTML = p.testo;
  document.getElementById("tmFase").textContent = p.fase;
  document.getElementById("tmSotto").textContent = p.sotto;
  document.getElementById("tmBox").dataset.tipo = p.tipo;
}
// ── telefono in orizzontale con il timer attivo: il timer va a schermo intero ──
// Se l'app gira con il telefono basta la larghezza dello schermo; se resta in verticale (app bloccata in verticale),
// dove il telefono dà il sensore di orientamento senza chiedere (Android) si gira il timer a mano.
let tmGiro = 0, tmGiroDa = 0, tmSensore = false, tmFirma = "";
function sensoreGiro(e) {
  if (e.beta == null || e.gamma == null) return;
  const b = Math.abs(e.beta), g = e.gamma;
  const nuovo = b > 50 ? 0 : g > 45 ? -90 : g < -45 ? 90 : tmGiro;
  if (nuovo !== tmGiro) { tmGiro = nuovo; tmGiroDa = Date.now(); setTimeout(aggiornaPieno, 700); }
}
function aggiornaPieno() {
  const suTimer = S.schermo === "timer", attivo = suTimer && TM.stato !== "fermo";
  orientamentoLibero(attivo);   // app nativa: si può girare solo con il timer avviato
  const nativo = attivo && window.innerWidth > window.innerHeight;
  const ruota = attivo && !nativo && tmGiro !== 0 && Date.now() - tmGiroDa >= 600;
  const W = ruota ? window.innerHeight : window.innerWidth, H = ruota ? window.innerWidth : window.innerHeight;
  const firma = `${nativo}|${ruota}|${tmGiro}|${W}|${H}`;
  if (firma !== tmFirma) {
    tmFirma = firma;
    const b = document.body;
    b.classList.toggle("tmPieno", nativo || ruota);
    b.classList.toggle("tmRuota", ruota);
    b.style.setProperty("--tmW", `${W}px`); b.style.setProperty("--tmH", `${H}px`); b.style.setProperty("--tmRot", `${ruota ? tmGiro : 0}deg`);
  }
  const puoSensore = typeof window.DeviceOrientationEvent !== "undefined";   // senza permesso (iPhone) gli eventi non arrivano: nessun effetto
  if (suTimer && puoSensore && !tmSensore) { window.addEventListener("deviceorientation", sensoreGiro); tmSensore = true; }
  if (!suTimer && tmSensore) { window.removeEventListener("deviceorientation", sensoreGiro); tmSensore = false; tmGiro = 0; }
}
window.addEventListener("resize", () => aggiornaPieno());
window.addEventListener("orientationchange", () => setTimeout(aggiornaPieno, 250));
const ridisegnaTimer = () => { if (S.schermo === "timer") ridisegna(); };
function avviaCiclo() { clearInterval(TM.ciclo); TM.ciclo = setInterval(aggiornaTimer, 100); }
schermi.timer = {
  titolo: "Timer", tab: "altroSocio", indietro: "altroSocio",
  html: () => {
    const p = puntoTimer(), c = TM.cfg, fermo = TM.stato === "fermo";
    const num = (k, et, min, max, passo = 1) => `<label class="campo">${et}<input type="number" inputmode="numeric" min="${min}" max="${max}" step="${passo}" value="${c[k]}" data-tm="${k}"></label>`;
    const impost = {
      stopwatch: '<p class="small muted center">Cronometro con giri: tocca “Giro” per segnare un tempo parziale.</p>',
      countdown: `<div class="date2">${num("cdMin", "Minuti", 0, 180)}${num("cdSec", "Secondi", 0, 59)}</div>`,
      emom: `<div class="date2">${num("emomOgni", "Ogni (secondi)", 10, 600, 5)}${num("emomRound", "Round", 1, 60)}</div><p class="small muted">EMOM: un round ogni ${c.emomOgni} secondi, per ${c.emomRound} round (${fmtTimer(c.emomOgni * c.emomRound * 1000)} in tutto).</p>`,
      tabata: `<div class="date2">${num("tabWork", "Lavoro (s)", 5, 300, 5)}${num("tabRest", "Recupero (s)", 0, 300, 5)}</div>${num("tabRound", "Round", 1, 50)}<p class="small muted">Classico Tabata: 20 s di lavoro e 10 s di recupero per 8 round (4 minuti).</p>`,
    }[TM.modo];
    const btnPri = TM.stato === "va" ? '<button class="btn full" data-act="tmPausa">Pausa</button>'
      : TM.stato === "pausa" ? '<button class="btn pri full" data-act="tmVai">Riprendi</button>'
      : TM.stato === "fine" ? '<button class="btn pri full" data-act="tmReset">Ricomincia</button>' : '<button class="btn pri full" data-act="tmVai">Start</button>';
    return `<div class="seg" role="group" aria-label="Tipo di timer">${MODI_TIMER.map(([k, n]) => `<button class="btn sm ${TM.modo === k ? "pri" : ""}" style="flex:1" data-act="tmModo" data-modo="${k}" aria-pressed="${TM.modo === k}" ${fermo ? "" : "disabled"}>${n}</button>`).join("")}</div>
      <div class="tmArea"><div class="timerBox" id="tmBox" data-tipo="${p.tipo}">
        <div class="timerFase" id="tmFase">${h(p.fase)}</div>
        <div class="timerTempo" id="tmTempo" aria-live="off">${p.testo}</div>
        <div class="timerSotto small" id="tmSotto">${h(p.sotto)}</div>
      </div>
      <div class="riga" style="gap:10px;flex-wrap:nowrap">${btnPri}
        ${TM.modo === "stopwatch" && TM.stato === "va" ? '<button class="btn full" data-act="tmGiro">Giro</button>' : ""}
        ${fermo ? "" : '<button class="btn ghost full" data-act="tmReset">Azzera</button>'}</div></div>
      ${fermo ? `<div class="card">${impost}${TM.modo !== "stopwatch" ? `<label class="check"><input type="checkbox" data-tm="prep" ${c.prep ? "checked" : ""}><span>10 secondi di preparazione prima di partire</span></label>` : ""}</div>` : ""}
      ${TM.modo === "stopwatch" && TM.giri.length ? `<div class="lista">${TM.giri.map((g, i) => `<div class="el" style="cursor:default"><div class="cosa"><b>Giro ${TM.giri.length - i}</b></div><span class="num">${fmtTimer(g.giro, true)}</span><span class="small muted num">${fmtTimer(g.tot, true)}</span></div>`).join("")}</div>` : ""}
      <p class="tiny muted center">Il timer funziona sul telefono anche senza connessione. Tieni il volume alto per sentire i bip.</p>`;
  },
  dopo: () => {
    document.querySelectorAll("[data-tm]").forEach((i) => i.addEventListener("change", () => {
      const k = i.dataset.tm;
      if (k === "prep") TM.cfg.prep = i.checked;
      else { const v = Math.round(Number(i.value)); TM.cfg[k] = Math.min(Number(i.max), Math.max(Number(i.min), isFinite(v) ? v : 0)); }
      salvaTimer(); ridisegna();
    }));
    if (TM.stato === "va") avviaCiclo();
    aggiornaPieno();
  },
};
azioni.tmModo = (el) => { if (TM.stato !== "fermo") return; TM.modo = el.dataset.modo; TM.giri = []; salvaTimer(); ridisegna(); };
azioni.tmVai = () => {
  bip(false, 0); // sblocca l'audio al tocco (iPhone)
  if (TM.stato === "fermo" || TM.stato === "fine") { TM.accumulato = 0; TM.giri = []; TM.ultimo = ""; }
  TM.inizio = Date.now(); TM.stato = "va"; vibra();
  schermoAcceso(true); avviaCiclo(); ridisegna();
};
azioni.tmPausa = () => { TM.accumulato = trascorso(); TM.stato = "pausa"; clearInterval(TM.ciclo); TM.ciclo = null; schermoAcceso(false); ridisegna(); };
azioni.tmReset = () => { clearInterval(TM.ciclo); TM.ciclo = null; TM.stato = "fermo"; TM.accumulato = 0; TM.giri = []; TM.ultimo = ""; schermoAcceso(false); ridisegna(); };
azioni.tmGiro = () => {
  const tot = trascorso(), prec = TM.giri.length ? TM.giri[0].tot : 0;
  TM.giri.unshift({ tot, giro: tot - prec }); vibra(); ridisegna();
};

// ── WOD della settimana (dal database dell'app, inseriti dai coach) ──
const lunediSett = (iso) => { const g = new Date(`${iso}T12:00:00Z`).getUTCDay(); return addGiorni(iso, g === 0 ? -6 : 1 - g); };
schermi.wodSoci = {
  titolo: "WOD", tab: "wodSoci",
  pronto: () => !!(S.cache.wodS && S.cache.wodSDal),
  carica: async () => {
    S.cache.wodSDal = S.cache.wodSDal || lunediSett(oggi());
    S.cache.wodS = await apiVeloce("wodSoci", { dal: S.cache.wodSDal });
  },
  html: () => {
    const w = S.cache.wodS, dal = S.cache.wodSDal, o = oggi();
    const giorni = [0, 1, 2, 3, 4, 5, 6].map((i) => addGiorni(dal, i));
    return `<div class="riga tra" style="flex-wrap:nowrap"><button class="btn sm" data-act="wodSociSett" data-dal="${addGiorni(dal, -7)}" aria-label="Settimana precedente">${icona("back")}</button>
        <b class="center">${dataIt(dal).slice(0, 5)} – ${dataIt(addGiorni(dal, 6))}</b>
        <button class="btn sm" data-act="wodSociSett" data-dal="${addGiorni(dal, 7)}" aria-label="Settimana successiva">${icona("chev")}</button></div>
      ${lunediSett(o) !== dal ? `<button class="btn ghost sm" data-act="wodSociSett" data-dal="${lunediSett(o)}">Torna a questa settimana</button>` : ""}
      ${giorni.map((d) => {
        const b = w.blocchi.filter((x) => x.data === d);
        return `<div class="card wodgiorno ${d === o ? "oggi" : ""}" style="gap:8px"><b>${h(giornoLungo(d))}${d === o ? ' <span class="badge ok">oggi</span>' : ""}</b>
          ${b.length ? b.map((x) => `<div class="blocco"><span class="sez">${h(x.sezione)}</span><pre>${h(x.contenuto)}</pre></div>`).join("") : '<span class="small muted">WOD non ancora pubblicato</span>'}</div>`;
      }).join("")}`;
  },
};
azioni.wodSociSett = (el) => { S.cache.wodSDal = el.dataset.dal; vai("wodSoci"); };
// all'apertura della settimana in corso si parte dal giorno di oggi (i giorni prima restano sopra)
schermi.wodSoci.dopo = () => { if (S.cache.wodSDal === lunediSett(oggi()) && S.cache.wodSDal !== oggi()) scorriAllApertura("wodSoci", "#app .wodgiorno.oggi"); };

// ── Ritmo: la barra motivazionale (media degli allenamenti a settimana nelle ultime 4 settimane) ──
const ZONE_RITMO = {
  due: [[0, 1.2, "bad"], [1.2, 1.7, "warn"], [1.7, 2, "ok"], [2, 2.6, "acc"]],
  open: [[0, 1.5, "bad"], [1.5, 3, "warn"], [3, 4.5, "ok"], [4.5, 6, "acc"]],
};
const TACCHE_RITMO = { due: [["0", 0], ["1", 1], ["2", 2], ["2+", 2.6]], open: [["0", 0], ["1,5", 1.5], ["3", 3], ["4,5", 4.5], ["6+", 6]] };
export const numRitmo = (v) => (v == null ? "–" : String(v).replace(".", ","));
// meno di 3 settimane di dati (giorni con abbonamento attivo da quando ci sono le presenze): la barra del socio resta grigia
const GIORNI_PIENI = 21;
export const raccolta = (r) => r.zona === "nuovo" || (r.giorniCoperti || 0) < GIORNI_PIENI;
export function barraRitmo(r, mini, grigia) {
  const z = ZONE_RITMO[r.tipo] || ZONE_RITMO.open, tot = z[z.length - 1][1], v = r.media == null ? 0 : r.media;
  return `<div class="rBarra${mini ? " mini" : ""}${grigia ? " grigia" : ""}">${z.map(([a, b, c]) => `<i class="z-${c}${c === r.zona && !grigia ? " on" : ""}" style="flex:${b - a}"></i>`).join("")}${r.media == null || grigia ? "" : `<div class="p" style="left:${Math.min(97, Math.max(3, (v / tot) * 100))}%"></div>`}</div>`
    + (mini ? "" : `<div class="rScala">${(TACCHE_RITMO[r.tipo] || TACCHE_RITMO.open).map(([t, x]) => `<span style="left:${(x / tot) * 100}%">${t}</span>`).join("")}</div>`);
}
// messaggio per il socio, in base al piano e alla zona
export function messaggioRitmo(r) {
  const due = r.tipo === "due";
  if (r.zona === "nuovo") return { ico: "🌱", t: "Stiamo conoscendo il tuo ritmo", st: "Allenati qualche giorno: dopo un paio di settimane qui vedrai come stai andando." };
  if (r.zona === "bad") return due ? { ico: "💪", t: "Ti stai perdendo qualche allenamento", st: "Prova a fissare i tuoi 2 giorni della settimana: la costanza è ciò che fa la differenza." }
    : { ico: "👋", t: "Ti vediamo poco", st: "Con l'Open puoi venire quando vuoi: punta ad almeno 3 allenamenti a settimana." };
  if (r.zona === "warn") return due ? { ico: "👊", t: "Ci sei quasi", st: "Ti manca un allenamento ogni tanto: prenota in anticipo i tuoi due giorni." }
    : { ico: "📈", t: "Buono, punta alle 3 a settimana", st: "Un allenamento in più a settimana e sei nel tuo ritmo ideale." };
  if (r.zona === "ok") return due ? { ico: "✅", t: "Bel ritmo, continua così", st: "Stai seguendo il tuo piano con costanza." } : { ico: "🏆", t: "Ottimo livello", st: "Allenamento e recupero ben bilanciati." };
  if (due) return { ico: "⭐", t: "Stai usando al massimo il tuo abbonamento", st: `${r.bloccate ? `Nelle ultime settimane hai provato ${r.bloccate === 1 ? "una volta" : `${r.bloccate} volte`} a prenotare una classe in più. ` : ""}Con l'Open ti alleni quando vuoi.` };
  return { ico: "⚠️", t: "Ricordati il recupero", st: `${r.fila >= 7 ? `Ti sei allenato ${r.fila} giorni di fila. ` : ""}Anche il riposo fa parte dell'allenamento: inserisci almeno 1–2 giorni di stop a settimana.` };
}
const ETICHETTE_SETT = ["3 sett. fa", "2 sett. fa", "1 sett. fa", "Questa"];
// messaggio mentre si raccolgono i dati
export function messaggioRaccolta(r) {
  const mancano = Math.max(1, GIORNI_PIENI - (r.giorniCoperti || 0));
  return { ico: "⏳", t: "Stiamo raccogliendo i dati", st: `Il tuo ritmo sarà pronto dopo 3 settimane di allenamenti registrati: mancano circa ${mancano} ${mancano === 1 ? "giorno" : "giorni"}.` };
}
export function htmlRitmo(r, conPulsante) {
  const grigia = conPulsante && raccolta(r);
  const m = grigia ? messaggioRaccolta(r) : messaggioRitmo(r), troppo = r.tipo === "open" ? 5 : 99;
  if (grigia) {
    return `<div class="ritmo stack" style="gap:10px">${barraRitmo(r, false, true)}
    <div class="rSett">${r.settimane.map((s, i) => `<div class="${!s.coperta ? "vuota" : ""}"><small>${ETICHETTE_SETT[i]}</small><b>${s.coperta || s.n ? s.n : "–"}</b></div>`).join("")}</div>
    <div class="rMsg m-nuovo"><span class="ico">${m.ico}</span><div>${h(m.t)}<small>${h(m.st)}</small></div></div>
    <p class="tiny muted" style="margin:0">Conta i giorni con una classe prenotata e non disdetta (dall'app o da App Palestre).</p></div>`;
  }
  return `<div class="ritmo stack" style="gap:10px">
    <div class="rVal"><b>${numRitmo(r.media)}</b><span>allenamenti a settimana<br>media delle ultime 4 settimane</span></div>
    ${barraRitmo(r)}
    <div class="rSett">${r.settimane.map((s, i) => `<div class="${!s.coperta ? "vuota" : s.n >= troppo ? "su" : s.n >= r.obiettivo ? "ok" : ""}"><small>${ETICHETTE_SETT[i]}</small><b>${s.coperta || s.n ? s.n : "–"}</b></div>`).join("")}</div>
    <div class="rMsg m-${r.zona}"><span class="ico">${m.ico}</span><div>${h(m.t)}<small>${h(m.st)}</small></div></div>
    ${r.serie >= 2 ? `<div class="small muted">🔥 <b style="color:var(--ink)">${r.serie} settimane</b> di fila con l'obiettivo raggiunto (${r.obiettivo} a settimana)</div>` : ""}
    ${conPulsante && r.tipo === "due" && r.zona === "acc" ? '<button class="btn pri full" data-act="infoOpen">Scopri l\'abbonamento Open</button>' : ""}
    <p class="tiny muted" style="margin:0">Conta i giorni con una classe prenotata e non disdetta (dall'app o da App Palestre).</p></div>`;
}
function htmlRitmoCompatto(r) {
  const grigia = raccolta(r), m = grigia ? messaggioRaccolta(r) : messaggioRitmo(r);
  return `<div class="card rCompatto" role="button" tabindex="0" data-act="apriRitmo"><div class="riga tra"><h3 style="margin:0">Il tuo ritmo</h3><span class="small muted">${r.media == null || grigia ? "" : `<b style="color:var(--ink);font-family:var(--display);font-size:20px">${numRitmo(r.media)}</b> a settimana`} ›</span></div>
    ${barraRitmo(r, true, grigia)}<span class="small${grigia ? " muted" : ""}">${m.ico} ${h(m.t)}</span></div>`;
}
azioni.apriRitmo = () => {
  const r = S.cache.ritmo;
  if (!r) return;
  popup({ titolo: "Il tuo ritmo", corpo: `<p class="small muted" style="margin:0 0 6px">${h(r.piano)} · obiettivo ${r.obiettivo} allenamenti a settimana</p>${htmlRitmo(r, true)}` });
};
azioni.infoOpen = (el) => esegui(el, async () => {
  const x = await api("infoOpen");
  chiudiPopup(); toast(x.messaggio);
});
