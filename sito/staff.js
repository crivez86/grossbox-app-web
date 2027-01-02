// GrossBox App – area staff: classi e appello, soci, cassa e rinnovi, palinsesto, impostazioni.
import { htmlRateBarre, TIPI_ABB, imgSicura, SESSI, htmlSesso, htmlSceltaSesso, FASCE_FIPE, htmlSceltaFascia, htmlTipoCert, S, api, h, schermi, azioni, moduliInvio, vai, ridisegna, toast, popup, chiudiPopup, conferma, esegui, euro, euro2, dataIt, giornoBreve, giornoLungo, numGiorno, oggi, addGiorni, iniziali, leggiFile, apriFile, icona, RUOLI, htmlRicevuta, htmlDocumento, apiVeloce, posizioneTelefono, htmlBadge, htmlMedaglia, scaricaTesto, eMinorenne, conGenitore , htmlBio, API, vibra, htmlCerca, htmlCoach, caricaFotoStaff, scorriAllApertura, VERSIONE_WEB } from "/core.js?v=20261224i";
import "/fatture.js?v=20261224i";
import { mostraAvvisoBadge, barraRitmo, numRitmo, messaggioRitmo } from "/socio.js?v=20261224i";
import { htmlErgRiposo, descSchermo } from "/gare.js?v=20261224i";
import { htmlPulsantePT } from "/onramp.js?v=20261224i";

const ruolo = () => (S.utente && S.utente.ruolo) || "";
const segr = () => ["admin", "segreteria", "coach"].includes(ruolo()); // i coach hanno le stesse funzioni della segreteria
const boxOk = () => ["admin", "coach"].includes(ruolo());
const isOpenGym = (nome) => /open\s*gym/i.test(nome || ""); // negli orari OpenGym non c'è un coach da assegnare
const admin = () => ruolo() === "admin";
// accessi dello staff decisi dall'admin (Altro → Accessi dello staff); finché il server non li manda valgono quelli del ruolo
const PERM_DEF = { gare: [1, 1], distributore: [1, 1], modPalinsesto: [1, 1], pt: [1, 1], utenti: [1, 1], modUtenti: [1, 1], cassa: [1, 1], annullaRicevute: [1, 1], certificati: [1, 1], wod: [1, 0], news: [1, 1], box: [1, 0], porta: [1, 1], classifica: [1, 1], qualificheStaff: [1, 1], statistiche: [0, 0], sospensioni: [1, 1], gestioneAbbonamenti: [0, 1], rendiconti: [0, 0], piani: [0, 0], documenti: [0, 0], impostazioni: [0, 0], regole: [0, 0], aspetto: [0, 0], wellhub: [0, 0], spazio: [0, 0], impNotifiche: [0, 0], notificheStaffTutti: [0, 0], impPorta: [0, 0], distributoreAvanzato: [0, 0], accessiStaff: [0, 0], fipe: [0, 0], cockpit: [1, 1], ckSoci: [1, 1], ckRicontatti: [0, 1], ckRate: [0, 1], ckIncassi: [0, 0], ckSalute: [0, 0] };
const puo = (k) => {
  if (admin()) return true;
  const p = S.utente && S.utente.permessi;
  if (p && typeof p[k] === "boolean") return p[k];
  const d = PERM_DEF[k];
  return !!d && !!d[ruolo() === "coach" ? 0 : 1];
};
const GIORNI = ["", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];
const METODI = ["Contanti", "POS", "Bonifico", "PayPal", "Stripe"];
const waNum = (t) => { let n = String(t || "").replace(/[^\d+]/g, "").replace(/^\+/, "").replace(/^00/, ""); if (/^3\d{8,9}$/.test(n)) n = "39" + n; return n; };

// ── Palinsesto: classi del giorno (con appello) e la settimana tipo ──
// 26/12/2026: tre viste. Calendario = i giorni veri con gli iscritti; Settimana tipo = le classi che si ripetono; Ferie = coach assenti e box chiuso
const VISTE_PAL = [["oggi", "Calendario"], ["gestPalinsesto", "Settimana tipo"], ["feriePalinsesto", "Ferie"]];
const schedePalinsesto = (attiva) => (puo("modPalinsesto") ? `<div class="seg" role="group" aria-label="Vista del palinsesto">${VISTE_PAL.map(([k, n]) => `<button class="btn sm ${attiva === k ? "pri" : ""}" style="flex:1 1 auto;padding-left:8px;padding-right:8px" data-act="vai" data-to="${k}" aria-pressed="${attiva === k}">${n}</button>`).join("")}</div>` : "");
// filtro del calendario: tutte le classi, solo quelle con il coach o solo gli OpenGym
const FILTRI_PAL = [["", "Tutte"], ["coach", "Con coach"], ["og", "OpenGym"]];
const nelFiltroPal = (c) => !S.cache.fPalTipo || (S.cache.fPalTipo === "og") === isOpenGym(c.tipo);
const htmlFiltroPal = (classi) => (classi.some((c) => isOpenGym(c.tipo)) && classi.some((c) => !isOpenGym(c.tipo)) ? `<div class="seg" role="group" aria-label="Quali classi vedere">${FILTRI_PAL.map(([k, n]) => `<button class="btn sm ghost" style="flex:1;${(S.cache.fPalTipo || "") === k ? "border-color:var(--acc);color:var(--acc)" : ""}" data-act="filtroPal" data-f="${k}" aria-pressed="${(S.cache.fPalTipo || "") === k}">${n}</button>`).join("")}</div>` : "");
azioni.filtroPal = (el) => { S.cache.fPalTipo = el.dataset.f; const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
schermi.oggi = {
  titolo: "Palinsesto", tab: "oggi", chiaveGiorno: "sGiorno",
  carica: async () => {
    caricaFotoStaff();
    caricaAlBox();
    if (!S.cache.sGiorno) S.cache.sGiorno = oggi();
    S.cache.sPal = await leggiPalStaff();
    S.cache.sScorri = true;
  },
  // con l'ora del box in primo piano la classe in corso, altrimenti la prossima
  dopo: () => { if (S.cache.sScorri) { S.cache.sScorri = false; scorriAllaClasseOra(); } },
  html: () => {
    const pal = S.cache.sPal.giorni;
    const g = pal.find((x) => x.data === S.cache.sGiorno) || pal[3];
    return `${htmlDaApprovare()}${schedePalinsesto("oggi")}${g.data === oggi() ? htmlAlBoxScheda() : ""}${htmlNavSettimanaStaff()}<div class="giorni">${pal.map((x) => `<button class="giorno" data-act="sGiorno" data-d="${x.data}" aria-pressed="${x.data === g.data}"><small>${x.data === oggi() ? "Oggi" : giornoBreve(x.data)}</small><b>${numGiorno(x.data)}</b></button>`).join("")}</div>
      <div class="riga tra"><h3>${h(giornoLungo(g.data))}</h3>${puo("modPalinsesto") && !g.chiusura && g.data >= oggi() ? `<button class="btn sm" data-act="classeUnGiorno" data-data="${g.data}">+ Classe</button>` : ""}</div>
      ${g.chiusura ? "" : htmlFiltroPal(g.classi)}
      ${g.chiusura ? `<div class="avviso info">Box chiuso: ${h(g.chiusura)}</div>` : !g.classi.length ? '<p class="vuoto">Nessuna classe.</p>' :
      `<div class="stack" style="gap:8px">${(g.classi.some(nelFiltroPal) ? g.classi.filter(nelFiltroPal) : g.classi).map((c) => {
        const st = statoOraBox(c), pieno = c.prenotati >= c.posti;
        const kids = KIDS.test(c.tipo || "") && !c.annullata;
        if (c.annullata) return `<div class="classe annullata" role="button" tabindex="0" style="cursor:pointer" data-act="apriClasse" data-slot="${c.slotId}" data-data="${c.data}">
          <div class="barra" style="background:${h(c.colore || "#ff6a00")}"></div>
          <div class="info"><span class="ora">${h(c.ora)}</span><span class="tipo">${h(c.tipo)}</span><span class="small muted">Cancellata: non conta nei compensi</span></div>
          <div class="azione"><span class="badge bad">Cancellata</span></div></div>`;
        return `<div class="classe ${st === "finita" ? "passata" : ""} ${st === "inCorso" ? "inCorso" : ""}" role="button" tabindex="0" style="cursor:pointer" data-act="apriClasse" data-slot="${c.slotId}" data-data="${c.data}" data-ora-box="${st}">
          <div class="barra" style="background:${h(c.colore || "#ff6a00")}"></div>
          <div class="info"><span class="ora">${h(c.ora)}</span><span class="tipo">${h(c.tipo)}</span>
            <span class="posti ${pieno ? "zero" : c.posti - c.prenotati <= 3 ? "pochi" : ""}">${pieno ? "Completa" : `${c.posti - c.prenotati} posti liberi su ${c.posti}`}</span>
            ${isOpenGym(c.tipo) ? "" : htmlCoach(c, "Coach da assegnare")}
            ${c.prenotati || c.attesa ? `<span class="iscritti">${icona("user", "")} ${c.prenotati} ${c.prenotati === 1 ? "iscritto" : "iscritti"}${c.attesa ? ` · ${c.attesa} in attesa` : ""}</span>` : ""}</div>
          <div class="azione">${st === "inCorso" ? '<span class="badge ok">In corso</span>' : st === "finita" ? '<span class="badge">Conclusa</span>' : `<span class="badge ${pieno ? "warn" : ""}">${c.prenotati}/${c.posti}</span>`}${c.bloccata ? `<span class="badge warn">${icona("lock", "")} Bloccata</span>` : ""}${kids ? `<button class="btn sm pri" data-act="apriAppelloKids" data-slot="${c.slotId}" data-data="${c.data}">Appello Kids</button>` : ""}${st !== "finita" && puo("modPalinsesto") ? `<button class="btn sm" data-act="postiClasse" data-slot="${c.slotId}" data-data="${c.data}" data-posti="${c.posti}" data-n="${c.prenotati}" data-attesa="${c.attesa || 0}" data-nome="${h(`${c.tipo} · ${c.ora}`)}" aria-label="Cambia i posti della classe delle ${h(c.ora)}">+ Posti</button>` : ""}</div></div>`;
      }).join("")}</div>`}`;
  },
};
// ── chi è al box adesso: entrati dalla porta nell'ultima ora e mezza + iscritti alle classi in corso ──
let alBoxIl = 0, alBoxTimer = null;
async function caricaAlBox(forza) {
  if (!forza && Date.now() - alBoxIl < 30000) return;
  alBoxIl = Date.now();
  try {
    const r = await api("alBox");
    const cambiato = JSON.stringify(r) !== JSON.stringify(S.cache.alBox);
    S.cache.alBox = r;
    if (cambiato && ["oggi", "alBox"].includes(S.schermo) && (S.schermo !== "oggi" || S.cache.sPal) && !document.querySelector(".popup")) { const y = window.scrollY; ridisegna(); window.scrollTo(0, y); }
  } catch (e) { /* si riprova al prossimo giro */ }
  clearTimeout(alBoxTimer);
  // aggiornata ogni minuto finché si guarda la schermata
  alBoxTimer = setTimeout(() => { if (["oggi", "alBox"].includes(S.schermo) && document.visibilityState === "visible") caricaAlBox(true); }, 60000);
}
const avatarAlBox = (p, lato) => `<span class="avatar" style="${lato ? `width:${lato}px;height:${lato}px;font-size:${Math.round(lato * 0.4)}px;` : ""}">${imgSicura(p.foto) ? `<img src="${imgSicura(p.foto)}" alt="" loading="lazy">` : h(p.i || "?")}</span>`;
function htmlAlBoxScheda() {
  const b = S.cache.alBox;
  if (!b) return "";
  const n = b.persone.length;
  const visti = b.persone.slice(0, 7);
  return `<div class="card" role="button" tabindex="0" data-act="vai" data-to="alBox" style="cursor:pointer;padding:12px 14px"><div style="display:flex;flex-direction:row;align-items:center;gap:12px;text-align:left">
    <div style="flex:1;min-width:0"><div class="small muted">Al box adesso</div><b style="font-size:20px">${n ? `${n} ${n === 1 ? "persona" : "persone"}` : "Nessuno"}</b></div>
    ${n ? `<div style="display:flex;align-items:center">${visti.map((p, i) => `<span style="margin-left:${i ? -12 : 0}px;border:2px solid var(--bg, #0c0c0c);border-radius:50%;display:flex">${avatarAlBox(p, 34)}</span>`).join("")}${n > visti.length ? `<span class="small muted" style="margin-left:6px">+${n - visti.length}</span>` : ""}</div>` : ""}
    ${icona("chev", "chev")}</div></div>`;
}
// quante persone vedono le telecamere (solo admin): il Raspberry conta e manda solo i numeri, mai le immagini
const ZONE_CAMERE = [["sala", "Sala"], ["corridoio", "Ingresso e corridoio"], ["soppalco", "Soppalco"], ["divano", "Zona divano"]];
// mappa della sala dall'alto: le posizioni arrivano in metri dal Raspberry (pavimento unico delle due telecamere della sala).
// Si vede solo l'ultimo conteggio, le posizioni non si conservano. Attrezzi e pareti sono disegnati dalle misure ricavate dalle foto.
const mapX = (x) => Math.round((x + 25) * 100) / 10 + 66, mapY = (y) => Math.round((y + 7) * 100) / 10 + 4;
function htmlMappa(c) {
  const pt = c.punti || [], z = c.zone || {}, n = typeof z.sala === "number" ? z.sala : null;
  const zone = [["soppalco", "Soppalco"], ["corridoio", "Ingresso"], ["divano", "Divano"]].map(([k, t], i) => {
    const q = typeof z[k] === "number" ? z[k] : null;
    return `<g transform="translate(1 ${4 + i * 65})"><rect width="58" height="60" rx="6" class="mpZona${q ? " pieno" : ""}"/><text x="29" y="17" class="mpEt">${t}</text><text x="29" y="46" class="mpNum">${q === null ? "–" : q}</text></g>`;
  }).join("");
  const attrezzi = [-16.3, -13.8, -11.2, -8.5, -6, -3.5, -1, 1.5, 4, 6.5].map((x) => `<path d="M${mapX(x)} ${mapY(-7)}v14"/>`).join("")
    + [-20.4, -17, -13.7, -10, -6.3, -2.6].map((x) => `<path d="M${mapX(x)} ${mapY(12)}v-10"/>`).join("") + `<path d="M${mapX(-16.3)} ${mapY(-5.6)}H${mapX(6.5)}M${mapX(-20.4)} ${mapY(11)}H${mapX(-2.6)}"/>`;
  const cose = [[1.3, 0.75], [1.3, 4.5], [4.8, 2.5], [4.8, 6.5]].map(([x, y]) => `<rect x="${mapX(x - 1.25)}" y="${mapY(y - 0.62)}" width="25" height="12.5" class="mpPed"/>`).join("")
    + [6, 7.1, 8.2, 9.5, 10.8].map((y) => `<rect x="${mapX(-23.6)}" y="${mapY(y) - 2.5}" width="18" height="5" rx="2.5" class="mpCosa"/>`).join("")
    + `<rect x="${mapX(-24.7)}" y="${mapY(0)}" width="21" height="24" rx="2" class="mpCosa"/><rect x="${mapX(-24.7)}" y="${mapY(-5.5)}" width="25" height="34" rx="3" class="mpCosa"/>`;
  const fuori = n !== null && n > pt.length ? n - pt.length : 0;
  return `<figure class="mappa"><svg viewBox="0 0 395 198" role="img" aria-label="Mappa della sala dall'alto: ${pt.length} ${pt.length === 1 ? "persona" : "persone"} sulla mappa">
      ${zone}<rect x="66" y="4" width="325" height="190" rx="6" class="mpSala"/><g class="mpRack">${attrezzi}</g>${cose}
      <text x="${mapX(-23.4)}" y="${mapY(-3.4)}" class="mpEt" style="font-size:9px">Row</text><text x="${mapX(-20)}" y="${mapY(8.6)}" class="mpEt" style="font-size:9px">Bike</text>
      ${n === null ? `<text x="228" y="102" class="mpEt">Sala non vista in questo giro</text>` : pt.length ? pt.map(([x, y]) => `<circle cx="${mapX(x)}" cy="${mapY(y)}" r="6" class="mpUno"/>`).join("") : `<text x="210" y="102" class="mpEt">${n ? "Posizioni al prossimo conteggio" : "Nessuno in sala"}</text>`}</svg>
    <figcaption class="tiny muted">${n ? `In sala <b style="color:var(--ink)">${n}</b>. ` : ""}Ogni punto è una persona, con uno scarto di circa un metro.${fuori && pt.length ? ` ${fuori === 1 ? "Un'altra persona è contata ma non ha" : `Altre ${fuori} sono contate ma non hanno`} una posizione sicura.` : ""}</figcaption></figure>`;
}
function htmlCamere(c) {
  if (!admin() || !c) return "";
  const testa = (x) => `<div class="riga tra" style="align-items:center"><div><div class="small muted">Viste dalle telecamere</div>${x}</div></div>`;
  if (c.totale === null) return `<div class="card" style="gap:8px">${testa('<b style="font-size:20px">In attesa del primo conteggio</b>')}</div>`;
  return `<div class="card" style="gap:10px">${testa(`<b style="font-size:26px">${c.totale ? `Circa ${c.totale} ${c.totale === 1 ? "persona" : "persone"}` : "Nessuno"}</b>`)}
    ${c.punti ? htmlMappa(c) : `<dl class="kv">${ZONE_CAMERE.map(([k, t]) => `<dt>${t}</dt><dd>${c.zone[k] === null || c.zone[k] === undefined ? "non vista" : Number(c.zone[k])}</dd>`).join("")}</dl>`}
    ${c.passaggi ? `<div class="riga tra" style="align-items:center;border-top:1px solid var(--line);padding-top:10px"><div><div class="small muted">Dall'ingresso (in prova)</div><b style="font-size:20px">${Number(c.passaggi.dentro)} dentro</b></div><span class="small muted" style="text-align:right">Oggi ${Number(c.passaggi.entrati)} in entrata, ${Number(c.passaggi.usciti)} in uscita${c.passaggi.ultimo ? `<br>Ultimo passaggio ${h(c.passaggi.ultimo)}` : ""}</span></div>` : ""}
    <span class="tiny muted">Contate alle ${h(c.ora)}, circa ogni minuto e mezzo. È una stima: bagni e spogliatoi non sono inquadrati. Nessun volto riconosciuto, nessuna immagine salvata.</span></div>`;
}
// ── occupazione ora per ora (solo admin): telecamere, e dove non hanno contato la stima dagli ingressi della porta ──
const numOcc = (n) => String(Math.round(n * 10) / 10).replace(".", ",");
let occGiro = 0;
async function caricaOccupazione(data) {
  const giro = ++occGiro;
  S.cache.occData = data;
  try {
    const r = await api("occupazione", { data });
    if (giro !== occGiro) return;
    if (!S.cache.occ || S.cache.occ.data !== r.data) S.cache.occOra = null;
    S.cache.occ = r; S.cache.occErr = "";
  } catch (e) { if (giro !== occGiro) return; S.cache.occErr = e.message; }
  const d = document.getElementById("occBox");
  if (d) d.outerHTML = htmlOccupazione();
}
function htmlOccupazione() {
  if (!admin()) return "";
  const o = S.cache.occ, data = S.cache.occData || oggi(), vecchio = !o || o.data !== data;
  const nav = `<div class="riga tra" style="flex-wrap:nowrap;gap:8px"><button type="button" class="btn sm" data-act="occGiorno" data-d="${addGiorni(data, -1)}" aria-label="Giorno prima"${o && data <= o.primoGiorno ? " disabled" : ""}>‹</button>
    <b style="text-align:center">${data === oggi() ? "Oggi" : h(giornoLungo(data))}</b><button type="button" class="btn sm" data-act="occGiorno" data-d="${addGiorni(data, 1)}" aria-label="Giorno dopo"${data >= oggi() ? " disabled" : ""}>›</button></div>`;
  const testa = `<h3 style="margin:0">Occupazione ora per ora</h3>${nav}`;
  if (vecchio) return `<div class="card" id="occBox" style="gap:12px">${testa}<p class="small muted" style="margin:0;min-height:190px">${S.cache.occErr ? h(S.cache.occErr) : "Carico…"}</p></div>`;
  const conSolito = Array.isArray(o.solito), viste = o.ore.filter((x) => x.media !== null);
  const giornoNome = giornoLungo(data).split(" ")[0].toLowerCase();
  const cima = Math.max(4, ...viste.map((x) => x.max), ...(conSolito ? o.solito : []));
  const passo = [1, 2, 5, 10, 20, 50].find((p) => cima / p <= 4) || 100, alto = Math.ceil(cima / passo) * passo;
  const perc = (n) => Math.round((n / alto) * 1000) / 10;
  const piena = viste.filter((x) => x.media > 0).sort((a, b) => b.media - a.media)[0];
  const scelta = o.ore.find((x) => x.h === S.cache.occOra) || piena || null, iS = scelta ? o.ore.indexOf(scelta) : -1;
  const ora2 = (x) => `${Number(x.h)}–${Number(x.h) + 1}`;
  const persone = (n) => `${numOcc(n)} ${n === 1 ? "persona" : "persone"}`;
  const testo = (x, i) => (x.media === null ? "nessun dato" : `in media ${persone(x.media)}, al massimo ${x.max}${x.f === "p" ? " (stima dagli ingressi)" : ""}`) + (conSolito ? `, di solito ${numOcc(o.solito[i])}` : "");
  const dettaglio = scelta ? `<div class="occDett"><span class="small muted">Ore ${ora2(scelta)}${scelta === piena && !S.cache.occOra ? " · la più piena" : ""}</span>
      <div><b>${scelta.media === null ? "—" : numOcc(scelta.media)}</b><span class="small"> in media</span>${scelta.media === null ? "" : `<span class="small muted"> · massimo ${scelta.max}</span>`}${conSolito ? `<span class="small muted"> · di solito ${numOcc(o.solito[iS])}</span>` : ""}</div></div>` : '<div class="occDett"><span class="small muted">Nessuna presenza registrata</span></div>';
  const fonti = new Set(viste.map((x) => x.f));
  return `<div class="card" id="occBox" style="gap:12px">${testa}${dettaglio}
    <div class="occ" role="group" aria-label="Persone al box ora per ora"><div class="occAsse" aria-hidden="true">${Array.from({ length: Math.round(alto / passo) + 1 }, (_, i) => `<i style="bottom:${perc(i * passo)}%"><span>${i * passo}</span></i>`).join("")}</div>
      <div class="occBarre">${o.ore.map((x, i) => `<button type="button" data-act="occOra" data-h="${x.h}" aria-pressed="${x === scelta}" aria-label="Ore ${ora2(x)}: ${testo(x, i)}">
        ${x.media ? `<i class="${x.f === "p" ? "stima" : ""}" style="height:calc((100% - 22px) * ${perc(x.media) / 100})"></i>` : ""}${conSolito && o.solito[i] > 0 ? `<u style="bottom:calc(22px + (100% - 22px) * ${perc(o.solito[i]) / 100})"></u>` : ""}<small>${Number(x.h) % 3 === 0 ? Number(x.h) : "&nbsp;"}</small></button>`).join("")}</div></div>
    <div class="occLeg small muted">${fonti.has("c") ? "<span><i></i>Telecamere</span>" : ""}${fonti.has("p") ? '<span><i class="stima"></i>Stima dagli ingressi</span>' : ""}${conSolito ? `<span><u></u>Di solito (${h(giornoNome)})</span>` : ""}</div>
    <span class="tiny muted">Media di ogni ora: tocca una colonna per i dettagli.${fonti.has("p") ? " Dove le telecamere non hanno contato c'è una stima: ogni ingresso dalla porta vale 75 minuti." : ""}</span></div>`;
}
azioni.occGiorno = (el) => { vibra(); const d = el.dataset.d; S.cache.occData = d; const b = document.getElementById("occBox"); if (b) b.outerHTML = htmlOccupazione(); caricaOccupazione(d); };
azioni.occOra = (el) => { S.cache.occOra = el.dataset.h; const b = document.getElementById("occBox"); if (b) { b.outerHTML = htmlOccupazione(); const n = document.querySelector(`#occBox [data-h="${S.cache.occOra}"]`); if (n) n.focus({ preventScroll: true }); } };
schermi.alBox = {
  titolo: "Al box adesso", tab: "oggi", indietro: "oggi",
  carica: async () => { if (admin()) caricaOccupazione(S.cache.occData || oggi()); if (!S.cache.alBox) { alBoxIl = 0; await caricaAlBox(true); } else caricaAlBox(); },
  html: () => {
    const b = S.cache.alBox;
    if (!b) return '<p class="vuoto">Non riesco a leggere chi è al box.</p><button class="btn full" data-act="alBoxAggiorna">Riprova</button>';
    const righe = b.persone.map((p) => `<li class="iscr">${imgSicura(p.foto) ? `<button type="button" class="avatar avBtn" data-act="vediFoto" data-n="${h(p.nome)}" aria-label="Foto di ${h(p.nome)}"><img src="${imgSicura(p.foto)}" alt="" loading="lazy"></button>` : `<span class="avatar">${h(p.i || "?")}</span>`}
      <span class="nome" style="flex:1;min-width:0">${h(p.nome)}<br><span class="small muted">${[p.porta ? `Entrato alle ${h(p.porta)}` : "", p.classe ? h(p.classe) : ""].filter(Boolean).join(" · ")}</span></span>
      ${p.staff ? '<span class="badge acc">Staff</span>' : p.ap ? '<span class="badge">App Palestre</span>' : ""}</li>`).join("");
    return `${htmlCamere(b.camere)}${htmlOccupazione()}<div class="card"><p class="small muted" style="margin:0">Chi è entrato dalla porta negli ultimi ${b.minuti} minuti e chi è iscritto alle classi in corso${b.classi.length ? ` (${b.classi.map(h).join(", ")})` : ""}. La porta registra solo gli ingressi: chi esce prima resta in lista fino a ${b.minuti} minuti dall'ingresso. Aggiornato alle ${h(b.aggiornato)}.</p></div>
      ${b.persone.length ? `<ul class="listaIscr stack" style="gap:10px;list-style:none;padding:0;margin:0">${righe}</ul>` : '<p class="vuoto">Nessuno al box adesso.</p>'}
      <button class="btn full" style="margin-top:12px" data-act="alBoxAggiorna">Aggiorna</button>`;
  },
};
azioni.alBoxAggiorna = (el) => esegui(el, async () => { await Promise.all([caricaAlBox(true), admin() ? caricaOccupazione(S.cache.occData || oggi()) : null]); ridisegna(); });
azioni.sGiorno = (el) => { S.cache.sGiorno = el.dataset.d; if (el.dataset.d === oggi()) S.cache.sScorri = true; ridisegna(); };
// settimane del palinsesto staff: di base da 3 giorni fa a 7 giorni avanti; con ‹ › o 📅 una settimana da lunedì a domenica (anche passata)
const lunediStaff = (d) => addGiorni(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
const dataBreveStaff = (d) => new Date(`${d}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "short" });
// nella nuova grafica (prova) la striscia dei giorni si allunga scorrendo: qui si rileggono anche i giorni aggiunti
const leggiPalStaff = async () => { const p = await apiVeloce("palinsesto", palStaffArgs()); return S.nuova ? S.nuova.allunga(p, S.cache.sPal, { staff: 1 }) : p; };
function palStaffArgs() {
  return S.cache.sPalDal ? { dal: S.cache.sPalDal, giorni: 7, staff: 1 } : { dal: addGiorni(oggi(), -3), giorni: 11, staff: 1 };
}
function htmlNavSettimanaStaff() {
  const giorni = S.cache.sPal.giorni, dal = giorni[0].data, al = giorni[giorni.length - 1].data;
  const base = !S.cache.sPalDal;
  return `<div class="riga" style="gap:8px;flex-wrap:nowrap;align-items:center;margin:8px 0">
    <button class="btn sm ghost" data-act="sPalSettimana" data-dir="-1" aria-label="Settimana precedente">‹</button>
    <div style="flex:1;min-width:0;text-align:center"><b>${base ? "Questi giorni" : `${h(dataBreveStaff(dal))} – ${h(dataBreveStaff(al))}`}</b>${base ? "" : ' · <button data-act="sPalOggi" style="background:none;border:0;padding:0;color:var(--acc,#fd7205);font:inherit;cursor:pointer">Oggi</button>'}</div>
    <label class="btn sm ghost" style="position:relative;overflow:hidden" title="Scegli una data">📅<input type="date" id="sPalData" value="${h(S.cache.sGiorno || dal)}" aria-label="Scegli una data" style="position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer"></label>
    <button class="btn sm ghost" data-act="sPalSettimana" data-dir="1" aria-label="Settimana successiva">›</button>
  </div>`;
}
async function caricaSettimanaStaff(dal, giorno) {
  S.cache.sPalDal = dal || null;
  if (S.nuova) S.cache.sPal = null;
  const pal = await leggiPalStaff();
  S.cache.sPal = pal;
  S.cache.sGiorno = giorno && pal.giorni.some((g) => g.data === giorno) ? giorno
    : !dal ? oggi() : pal.giorni.some((g) => g.data === oggi()) ? oggi() : pal.giorni[0].data;
  if (S.cache.sGiorno === oggi()) S.cache.sScorri = true;
  if (S.schermo === "oggi") { ridisegna(); if (!S.cache.sScorri) window.scrollTo({ top: 0 }); }
}
azioni.sPalSettimana = (el) => esegui(el, () => {
  const base = S.cache.sPalDal || lunediStaff(oggi());
  return caricaSettimanaStaff(addGiorni(lunediStaff(base), Number(el.dataset.dir) * 7));
});
azioni.sPalOggi = (el) => esegui(el, () => caricaSettimanaStaff(null));
document.addEventListener("click", (e) => {
  const i = e.target && e.target.id === "sPalData" ? e.target : null;
  if (i && typeof i.showPicker === "function") { try { i.showPicker(); } catch (err) { /* già aperto o non permesso */ } }
});
document.addEventListener("change", (e) => {
  if (!e.target || e.target.id !== "sPalData" || !e.target.value) return;
  caricaSettimanaStaff(lunediStaff(e.target.value), e.target.value).catch((err) => toast(err.message, true));
});
// ora del box (Europe/Rome): "AAAA-MM-GG HH:MM"
const adessoBox = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Rome", hour12: false }).slice(0, 16);
const fineClasse = (c) => { const [o, m] = c.ora.split(":").map(Number), t = o * 60 + m + (Number(c.durata) || 60); return `${c.data} ${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
function statoOraBox(c) {
  const ora = adessoBox(), inizio = `${c.data} ${c.ora}`;
  return ora < inizio ? "futura" : ora < fineClasse(c) ? "inCorso" : "finita";
}
function scorriAllaClasseOra() {
  const classi = [...document.querySelectorAll("#app .classe[data-ora-box]")];
  const qui = classi.find((x) => x.dataset.oraBox === "inCorso") || classi.find((x) => x.dataset.oraBox === "futura");
  if (!qui || qui === classi[0]) return;
  const top = document.querySelector(".top"), striscia = document.querySelector("#app .giorni");
  const y = qui.getBoundingClientRect().top + window.scrollY - (top ? top.offsetHeight : 0) - (striscia ? striscia.offsetHeight : 0) - 12;
  if (!document.body.classList.contains("nhPc")) window.scrollTo({ top: Math.max(0, y), behavior: "auto" });   // sul PC le classi stanno in più colonne
}
azioni.apriAppello = (el) => vai("appello", { slot: el.dataset.slot, data: el.dataset.data });
// ── iscritti della classe in un popup sopra il palinsesto: chiudendolo il palinsesto resta dov'era ──
const KIDS = /kids/i;
// classe su cui si lavora: quella del popup (palinsesto) o quella della pagina Classe
const classeSel = () => (S.schermo === "appello" ? { slot: S.params.slot, data: S.params.data } : S.cache.clSel || {});
const inPopupClasse = () => S.schermo !== "appello";
async function apriClasse(slot, data) {
  S.cache.clSel = { slot, data };
  const pop = popup({ titolo: "Iscritti", full: true, corpo: '<p class="vuoto">Caricamento…</p>', onClose: aggiornaPalinsestoStaff });
  try {
    S.cache.appello = await api("appello", { slotId: slot, data });
    const c = S.cache.appello.classe;
    pop.querySelector(".testa h2").textContent = `${c.tipo || "Classe"} · ${c.ora}`;
    pop.querySelector(".corpo").innerHTML = htmlAppello(S.cache.appello);
  } catch (e) { pop.querySelector(".corpo").innerHTML = `<p class="vuoto">${h(e.message)}</p>`; }
}
azioni.apriClasse = (el) => apriClasse(el.dataset.slot, el.dataset.data);
// dopo una modifica: si riapre il popup aggiornato (in pagina Classe si ridisegna)
async function dopoModificaClasse() {
  const { slot, data } = classeSel();
  if (!inPopupClasse()) { S.cache.appello = await api("appello", { slotId: slot, data }); ridisegna(); return; }
  await apriClasse(slot, data);
}
// chiuso il popup: numeri del palinsesto aggiornati senza spostare la pagina
async function aggiornaPalinsestoStaff() {
  if (S.schermo !== "oggi") return;
  try {
    S.cache.sPal = await leggiPalStaff();
    if (S.schermo === "oggi" && !document.getElementById("velo")) { const y = window.scrollY; ridisegna(); window.scrollTo(0, y); }
  } catch (e) { /* restano i numeri di prima */ }
}
azioni.apriAppelloKids = async (el) => {
  S.cache.clSel = { slot: el.dataset.slot, data: el.dataset.data };
  const ok = await esegui(el, async () => { S.cache.appello = await api("appello", { slotId: el.dataset.slot, data: el.dataset.data }); return true; });
  if (ok) azioni.appelloKids(el);
};

schermi.appello = {
  titolo: "Classe", tab: "oggi", indietro: "oggi",
  pronto: (p) => !!S.cache.appello && S.cache.appelloK === `${p.slot}|${p.data}`,
  carica: async (p) => { S.cache.appello = await api("appello", { slotId: p.slot, data: p.data }); S.cache.appelloK = `${p.slot}|${p.data}`; },
  html: () => htmlAppello(S.cache.appello),
};
function htmlAppello(a) {
  {
    const c = a.classe;
    const attivi = a.iscritti.filter((i) => i.stato !== "ATTESA"), attesa = a.iscritti.filter((i) => i.stato === "ATTESA");
    const riga = (i) => `<div class="el" style="cursor:default">
      <div class="cosa"><b>${h(i.nome)}${i.badge ? ` ${htmlBadge(i.badge)}` : ""}</b>${i.prenotatoIl ? `<span class="small muted">${i.aggiunto ? "Aggiunto dallo staff" : "Prenotato"} ${h(dataOraBox(i.prenotatoIl))}${i.promossoIl ? ` · dalla lista d'attesa ${h(dataOraBox(i.promossoIl))}` : ""}</span>` : ""}<span class="riga" style="gap:6px">${i.wellhub ? '<span class="badge acc">Wellhub</span>' : ""}${i.personal ? '<span class="badge acc">PT</span>' : ""}${i.prova ? '<span class="badge acc">Prova</span>' : `${i.certOk ? "" : '<span class="badge bad">Certificato</span>'}${i.tessOk ? "" : '<span class="badge warn">Tesseramento</span>'}`}</span></div>
      <div class="riga" style="gap:8px;flex-wrap:nowrap;flex:none">${i.stato === "ATTESA" ? `<button class="btn sm pri" data-act="faiEntrare" data-id="${i.id}" data-nome="${h(i.nome)}">Fai entrare</button>` : i.stato === "PRESENTE" ? '<span class="badge ok">Presente</span>' : i.stato === "ASSENTE" ? '<span class="badge bad">Assente</span>' : ""}<button class="btn sm bad" data-act="togliIscritto" data-id="${i.id}" data-nome="${h(i.nome)}" data-attesa="${i.stato === "ATTESA" ? 1 : ""}" data-pt="${i.personal ? 1 : ""}">Elimina</button></div></div>`;
    return `<div class="card" style="gap:8px"><h2>${h(c.ora)} · ${h(giornoLungo(c.data))}</h2><p class="muted">${attivi.length + (c.esterni || 0)} iscritti su ${c.posti} posti${c.esterni ? ` (di cui ${c.esterni} da App Palestre)` : ""}${attesa.length ? ` · ${attesa.length} in attesa` : ""}</p>
      ${c.annullata ? "" : c.kids ? `<button class="btn pri full" data-act="appelloKids">Fai l'appello dei minorenni</button><p class="small muted" style="margin:0">Classe Kids: spunta i ragazzi presenti. Chi non è in elenco si aggiunge da qui; chi era prenotato e non c'è risulta assente.</p>` : '<button class="btn pri full" data-act="aggiungiSocio">+ Aggiungi un utente alla classe</button>'}</div>
      ${attivi.length ? `<div class="lista">${attivi.map(riga).join("")}</div>` : c.esterni ? "" : '<p class="vuoto">Nessun iscritto.</p>'}
      ${c.esterni ? `<h3>Da App Palestre (${c.esterni})</h3><div class="lista">${(c.esterniNomi || []).map((n) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(n)}</b><span class="small muted">Prenotato su App Palestre</span></div></div>`).join("")}${c.esterni > (c.esterniNomi || []).length ? `<div class="el" style="cursor:default"><div class="cosa"><span class="small muted">+${c.esterni - (c.esterniNomi || []).length} senza nome (in arrivo dal robot)</span></div></div>` : ""}</div>` : ""}
      ${attesa.length ? `<h3>Lista d'attesa</h3><div class="lista">${attesa.map(riga).join("")}</div>` : ""}
      ${htmlCancellati(a)}
      ${htmlGestioneClasse(a)}`;
  }
}
// data e ora nel fuso del box, es. "gio 4/12, 21:35"
const dataOraBox = (iso) => { const t = iso ? new Date(iso) : null; return t && !Number.isNaN(t.getTime()) ? t.toLocaleString("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" }) : ""; };
const primaDi = (m) => (m == null ? "" : m < 0 ? "a classe iniziata" : m < 60 ? `${m} min prima` : m < 48 * 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""} prima` : `${Math.round(m / 1440)} giorni prima`);
// chi si è cancellato dalla classe (o è stato tolto), con data e ora di prenotazione e di cancellazione
function htmlCancellati(a) {
  const l = a.disdetti || [];
  if (!l.length) return "";
  const chi = (x) => (x.chi === "classe" ? '<span class="badge bad">Classe cancellata</span>' : x.chi === "staff" ? `<span class="badge">Tolto dallo staff${x.daNome ? ` (${h(x.daNome)})` : ""}</span>` : x.chi === "nota" ? `<span class="badge">${h(x.nota)}</span>` : '<span class="badge warn">Si è cancellato</span>');
  return `<h3>Cancellati (${l.length})</h3><div class="lista">${l.map((x) => `<div class="el" style="cursor:default;opacity:.85"><div class="cosa"><b>${h(x.nome)}</b>
    <span class="small muted">Prenotato ${h(dataOraBox(x.prenotatoIl)) || "—"}</span>
    <span class="small muted">Cancellato ${h(dataOraBox(x.disdettoIl)) || "—"}${x.minPrima != null ? ` · ${primaDi(x.minPrima)}` : ""}</span>
    <span class="riga" style="gap:6px">${chi(x)}${x.wellhub ? '<span class="badge acc">Wellhub</span>' : ""}${x.personal ? '<span class="badge acc">PT</span>' : ""}</span></div></div>`).join("")}</div>`;
}
// ── dal palinsesto, solo per questa data: coach, blocco delle prenotazioni, annullamento ──
function htmlGestioneClasse(a) {
  const c = a.classe;
  if (!puo("modPalinsesto")) return "";
  if (c.annullata) return `<div class="card" style="gap:8px"><h3>Classe cancellata</h3><p class="small muted" style="margin:0">Non compare ai soci e non conta nei compensi del coach.</p>
    <button class="btn full" data-act="classeRipristina">Ripristina la classe</button></div>`;
  return `<div class="card" style="gap:10px"><h3>Gestione della classe</h3><p class="small muted" style="margin:0">Valgono solo per ${h(giornoLungo(c.data))} alle ${h(c.ora)}. La settimana tipo non cambia.</p>
    ${isOpenGym(c.tipo) ? "" : `<div class="lista"><div class="el" style="cursor:default"><div class="cosa"><span class="small muted">Coach${c.coachCambiato ? " (cambiato per questa classe)" : ""}</span><b>${h(c.coach || "Da assegnare")}</b></div><button class="btn sm" data-act="classeCambiaCoach">Cambia</button></div></div>`}
    <div class="lista"><div class="el" style="cursor:default"><div class="cosa"><span class="small muted">Posti${c.postiBase && c.postiBase !== c.posti ? ` (di solito ${c.postiBase})` : ""}</span><b>${c.posti}</b></div><button class="btn sm" data-act="postiClasse" data-finestra="1" data-slot="${c.slotId}" data-data="${c.data}" data-posti="${c.posti}" data-n="${a.iscritti.filter((i) => i.stato !== "ATTESA").length + (c.esterni || 0)}" data-attesa="${a.iscritti.filter((i) => i.stato === "ATTESA").length}" data-nome="${h(`${c.tipo || "Classe"} · ${c.ora}`)}">Cambia</button></div></div>
    ${c.iniziata ? "" : `<button class="btn full" data-act="classeBlocca" data-b="${c.bloccata ? "" : 1}">${icona("lock", "")} ${c.bloccata ? "Sblocca le prenotazioni" : "Blocca le prenotazioni"}</button>${c.bloccata ? '<p class="small muted" style="margin:0">Bloccata: nessuno può prenotarsi. Chi è già iscritto resta; dallo staff si può ancora aggiungere.</p>' : ""}`}
    <button class="btn bad full" data-act="classeAnnulla">Cancella la classe</button></div>`;
}
// 26/12/2026: posti di una sola classe (dalla scheda nel palinsesto o dalla finestra della classe)
azioni.postiClasse = (el) => {
  const x = el.dataset, daFinestra = !!x.finestra, posti = Number(x.posti) || 1, attesa = Number(x.attesa) || 0;
  S.cache.clSel = { slot: x.slot, data: x.data };
  popup({ titolo: "Posti della classe", corpo: `<form class="form" data-form="postiClasse"><p class="small muted" style="margin:0"><b>${h(x.nome)}</b> di ${h(giornoLungo(x.data))}: ${h(x.n)} iscritti su ${posti} posti${attesa ? `, ${attesa} in attesa` : ""}.</p>
    <div class="riga" style="gap:10px;flex-wrap:nowrap;align-items:center;justify-content:center"><button class="btn" type="button" data-act="postiPiu" data-n="-1" aria-label="Un posto in meno">−</button>
      <input type="number" name="posti" id="postiN" value="${posti}" min="1" max="200" inputmode="numeric" required aria-label="Posti" style="width:90px;text-align:center;font-size:1.4rem;font-weight:700">
      <button class="btn" type="button" data-act="postiPiu" data-n="1" aria-label="Un posto in più">+</button></div>
    <p class="small muted" style="margin:0">Vale solo per questa data: la settimana tipo non cambia.${attesa ? " Con i posti in più entra subito chi è in lista d'attesa, in ordine di prenotazione, e riceve la notifica." : ""}</p>
    <input type="hidden" name="finestra" value="${daFinestra ? 1 : ""}">
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`, onClose: () => {} });
};
azioni.postiPiu = (el) => { const i = document.getElementById("postiN"); if (i) i.value = Math.min(200, Math.max(1, (Number(i.value) || 0) + Number(el.dataset.n))); };
moduliInvio.postiClasse = async (f, d) => {
  const { slot, data } = classeSel();
  const r = await api("classePosti", { slotId: slot, data, posti: Number(d.posti) });
  chiudiPopup();
  toast(`Posti: ${r.posti}${r.entrati ? ` · ${r.entrati} ${r.entrati === 1 ? "persona entrata" : "persone entrate"} dalla lista d'attesa` : ""}`);
  if (d.finestra) await dopoModificaClasse(); else await aggiornaPalinsestoStaff();
};
// dalla lista d'attesa alla classe, anche oltre i posti
azioni.faiEntrare = (el) => esegui(el, async () => {
  await api("faiEntrare", { id: el.dataset.id });
  toast(`${el.dataset.nome} è nella classe`);
  await dopoModificaClasse();
});
azioni.classeCambiaCoach = () => {
  const a = S.cache.appello, c = a.classe;
  const voci = [{ _id: "", nome: "Da assegnare" }].concat(a.staff || []);
  popup({ titolo: "Coach della classe", corpo: `<p class="small muted" style="margin:0 0 8px">${h(c.tipo || "Classe")} di ${h(giornoLungo(c.data))} alle ${h(c.ora)}. Nei compensi conta il coach scelto qui, non più ${h(c.coach || "quello di prima")}.</p>
    <div class="lista">${voci.map((u) => `<button class="el" data-act="classeCoachScelto" data-id="${h(u._id)}"><div class="cosa"><b>${h(u.nome)}</b></div>${u._id === (c.coachId || "") ? '<span class="badge ok">Attuale</span>' : ""}</button>`).join("")}</div>`, onClose: () => {} });
};
azioni.classeCoachScelto = (el) => esegui(el, async () => {
  const { slot, data } = classeSel();
  await api("classeCoach", { slotId: slot, data, coachId: el.dataset.id });
  chiudiPopup(); toast("Coach cambiato per questa classe");
  await dopoModificaClasse();
});
azioni.classeBlocca = (el) => esegui(el, async () => {
  const { slot, data } = classeSel();
  await api("classeBlocca", { slotId: slot, data, blocca: !!el.dataset.b });
  toast(el.dataset.b ? "Prenotazioni bloccate" : "Prenotazioni riaperte");
  await dopoModificaClasse();
});
azioni.classeAnnulla = async () => {
  const c = S.cache.appello.classe;
  const n = S.cache.appello.iscritti.filter((i) => ["PRENOTATO", "ATTESA"].includes(i.stato) && !i.personal).length;
  const testo = `${c.tipo || "La classe"} di ${giornoLungo(c.data)} alle ${c.ora} sparisce dal palinsesto dei soci e il coach non la conta nei compensi.${!c.iniziata && n ? ` ${n === 1 ? "La persona iscritta viene disdetta e avvisata" : `Le ${n} persone iscritte vengono disdette e avvisate`} (gli ingressi dei carnet tornano).` : ""} Si può ripristinare.`;
  if (!(await conferma("Cancellare la classe?", testo, "Cancella la classe", true))) return;
  await esegui(null, async () => {
    const { slot, data } = classeSel();
    const r = await api("classeAnnulla", { slotId: slot, data, annulla: true });
    toast(r.disdetti ? `Classe cancellata · ${r.disdetti} ${r.disdetti === 1 ? "prenotazione disdetta" : "prenotazioni disdette"}` : "Classe cancellata");
    await dopoModificaClasse();
  });
};
azioni.classeRipristina = (el) => esegui(el, async () => {
  const { slot, data } = classeSel();
  await api("classeAnnulla", { slotId: slot, data, annulla: false });
  toast("Classe ripristinata: è di nuovo prenotabile");
  await dopoModificaClasse();
});
azioni.togliIscritto = async (el) => {
  const nome = el.dataset.nome || "questa persona";
  const testo = el.dataset.pt ? `È un personal training: togliendo ${nome} dalla classe il PT viene annullato e il credito torna nel suo pacchetto Personal.`
    : `${nome} verrà tolto${el.dataset.attesa ? " dalla lista d'attesa" : " dalla classe"} e il posto si libera. Se ha un carnet, l'ingresso gli viene restituito.`;
  if (!(await conferma("Eliminare dalla classe?", testo, "Elimina", true))) return;
  await esegui(el, async () => {
    await api("togliDaClasse", { id: el.dataset.id });
    toast(`${nome} tolto dalla classe`);
    await dopoModificaClasse();
  });
};
azioni.aggiungiSocio = async () => {
  const soci = await caricaSoci();
  popup({ titolo: "Aggiungi alla classe", full: true, corpo: `<input type="search" id="cercaAgg" placeholder="Cerca per nome" autocomplete="off"><div class="lista" id="listaAgg"></div>` });
  // cerca anche lo staff, con le parole in qualsiasi ordine e senza badare ad accenti e maiuscole
  const norm = (x) => String(x || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const disegna = () => {
    const parole = norm(document.getElementById("cercaAgg").value).split(/\s+/).filter(Boolean);
    document.getElementById("listaAgg").innerHTML = soci.filter((s) => s.stato !== "DISATTIVO" && parole.every((p) => norm(`${s.nome} ${s.cognome}`).includes(p))).slice(0, 30)
      .map((s) => `<button class="el" data-act="aggiungiQuesto" data-id="${s._id}"><div class="cosa"><b>${h(s.nome)} ${h(s.cognome)}${s.ruolo && s.ruolo !== "socio" ? ` <span class="badge">${h(RUOLI[s.ruolo] || s.ruolo)}</span>` : ""}</b><span class="small muted">${h(s.abbonamento)}</span></div></button>`).join("") || '<p class="vuoto">Nessuno.</p>';
  };
  document.getElementById("cercaAgg").addEventListener("input", disegna);
  disegna();
};
azioni.aggiungiQuesto = (el) => esegui(el, async () => {
  const r = await api("aggiungiAClasse", { slotId: classeSel().slot, data: classeSel().data, utenteId: el.dataset.id });
  chiudiPopup();
  if (r.avviso) toast(r.avviso, true); else toast("Utente aggiunto");
  await dopoModificaClasse();
});

// ── Classi Kids: il coach spunta i minorenni presenti ──
azioni.appelloKids = (el) => esegui(el, async () => {
  const r = await api("minorenniKids");
  const a = S.cache.appello;
  const giaDentro = new Set(a.iscritti.filter((i) => i.utenteId && ["PRENOTATO", "PRESENTE"].includes(i.stato)).map((i) => i.utenteId));
  // anche chi è in classe ma non risulta minorenne (es. data di nascita mancante) resta in elenco
  const extra = a.iscritti.filter((i) => i.utenteId && i.stato !== "ATTESA" && !r.minorenni.some((m) => m._id === i.utenteId)).map((i) => ({ _id: i.utenteId, nome: i.nome, cognome: "", eta: null, certOk: i.certOk, genitore: true }));
  const lista = r.minorenni.concat(extra);
  S.cache.kidsSel = new Set([...giaDentro].filter((id) => lista.some((m) => m._id === id)));
  popup({
    titolo: "Appello Kids", full: true,
    corpo: `<input type="search" id="cercaKids" placeholder="Cerca per nome" autocomplete="off">
      <p class="small muted" id="contaKids"></p>
      <div class="lista" id="listaKids">${lista.length ? lista.map((m) => `<label class="el conInt" data-nome="${h(`${m.nome} ${m.cognome}`.toLowerCase())}"><span class="apri" style="cursor:pointer"><span class="cosa"><b>${h(m.nome)} ${h(m.cognome)}</b><span class="riga" style="gap:6px">${m.eta !== null ? `<span class="small muted">${m.eta} anni</span>` : ""}${m.certOk ? "" : '<span class="badge bad">Certificato</span>'}${m.genitore ? "" : '<span class="badge warn">Moduli genitore</span>'}</span></span></span><span class="interr"><input type="checkbox" data-kid="${h(m._id)}" ${S.cache.kidsSel.has(m._id) ? "checked" : ""} aria-label="Presente: ${h(m.nome)} ${h(m.cognome)}"></span></label>`).join("") : '<p class="vuoto">Nessun minorenne iscritto all\'app.</p>'}</div>`,
    piede: '<button class="btn pri full" data-act="salvaAppelloKids">Salva appello</button>',
  });
  const conta = () => { document.getElementById("contaKids").textContent = `${S.cache.kidsSel.size} presenti selezionati`; };
  document.getElementById("listaKids").addEventListener("change", (e) => {
    const id = e.target.dataset && e.target.dataset.kid;
    if (!id) return;
    if (e.target.checked) S.cache.kidsSel.add(id); else S.cache.kidsSel.delete(id);
    conta();
  });
  const norm = (x) => String(x || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  document.getElementById("cercaKids").addEventListener("input", (e) => {
    const parole = norm(e.target.value).split(/\s+/).filter(Boolean);
    document.querySelectorAll("#listaKids [data-nome]").forEach((x) => { x.hidden = !parole.every((p) => norm(x.dataset.nome).includes(p)); });
  });
  conta();
});
azioni.salvaAppelloKids = (el) => esegui(el, async () => {
  const r = await api("appelloKids", { slotId: classeSel().slot, data: classeSel().data, presenti: [...S.cache.kidsSel] });
  chiudiPopup();
  toast(`Appello salvato: ${S.cache.kidsSel.size} presenti${r.assenti ? `, ${r.assenti} assenti` : ""}`);
  if (r.avviso) setTimeout(() => toast(r.avviso, true), 1800);
  if (inPopupClasse()) { await aggiornaPalinsestoStaff(); return; }
  S.cache.appello = await api("appello", { slotId: S.params.slot, data: S.params.data });
  ridisegna();
});

// ── PT: agenda dei personal training ──
// Ogni PT scala un credito dal pacchetto Personal del cliente e, se a quell'ora c'è una classe,
// ci occupa un posto (OpenGym se c'è). I coach vedono e gestiscono solo i propri.
const DURATE_PT = [30, 45, 60, 90, 120];
const GIORNI_PT = 28;
// finestra di 4 settimane: da una settimana fa, o attorno al giorno scelto se è più lontano
function finestraPT() {
  const o = oggi(), g = S.cache.ptGiorno || o;
  let dal = addGiorni(o, -7);
  if (g < dal || g > addGiorni(dal, GIORNI_PT - 1)) dal = addGiorni(g, -7);
  return dal;
}
const caricaPT = async () => { S.cache.ptAg = await api("ptAgenda", { dal: finestraPT(), giorni: GIORNI_PT }); };
schermi.pt = {
  titolo: "PT", tab: "pt",
  carica: async () => { if (!S.cache.ptGiorno) S.cache.ptGiorno = oggi(); await caricaPT(); },
  html: () => {
    const ag = S.cache.ptAg, gs = S.cache.ptGiorno, o = oggi(), dal = finestraPT();
    const giorni = Array.from({ length: GIORNI_PT }, (_, i) => addGiorni(dal, i));
    const delGiorno = (d) => ag.pt.filter((p) => p.data === d);
    const qui = delGiorno(gs);
    return `<button class="btn pri full" data-act="nuovoPT">+ Nuovo PT</button>
      ${htmlPulsantePT(ag.onramp)}
      <div class="giorni">${giorni.map((d) => { const n = delGiorno(d).length; return `<button class="giorno" data-act="ptGiorno" data-d="${d}" aria-pressed="${d === gs}"><small>${d === o ? "Oggi" : giornoBreve(d)}</small><b>${numGiorno(d)}</b><small>${n ? `${n} PT` : "&nbsp;"}</small></button>`; }).join("")}</div>
      <h3>${h(giornoLungo(gs))}</h3>
      ${qui.length ? `<div class="lista">${qui.map((p) => `<button class="el" data-act="apriPT" data-id="${p.id}">
          <span class="ora" style="font-family:var(--display);font-size:24px;font-weight:700;min-width:62px">${h(p.ora)}</span>
          <div class="cosa"><b>${h(p.nome)}</b><span class="small muted">${h(p.coach || "Coach")} · ${p.durata}′ · ${p.classe ? `posto in ${h(p.classe)}` : "nessuna classe a quell'ora"}</span>${p.nota ? `<span class="small muted">${h(p.nota)}</span>` : ""}</div>
          ${p.self ? '<span class="badge acc">Self PT</span>' : p.crediti != null ? `<span class="badge ${p.crediti ? "" : "warn"}">${p.crediti} ${p.crediti === 1 ? "credito" : "crediti"}</span>` : ""}${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="vuoto">Nessun PT in questo giorno.</p>'}`;
  },
};
azioni.ptGiorno = async (el) => {
  const d = el.dataset.d, dalPrima = finestraPT();
  S.cache.ptGiorno = d;
  if (finestraPT() !== dalPrima) await esegui(null, caricaPT);
  ridisegna();
};
function formPT(p) {
  const ag = S.cache.ptAg, nuovo = !p.id;
  return `<form class="form" data-form="salvaPT"><input type="hidden" name="id" value="${h(p.id || "")}"><input type="hidden" name="utenteId" id="ptUtente" value="${h(p.utenteId || "")}">
    ${nuovo ? `<label class="campo">Cliente<input type="search" id="cercaPT" placeholder="Cerca per nome e cognome" autocomplete="off"></label><div id="sceltoPT"></div><div class="lista" id="listaPT"></div>`
      : `<div class="card" style="gap:2px"><b>${h(p.nome)}</b><span class="small muted">${p.pacchetto ? `${h(p.pacchetto)} · ` : ""}${p.crediti != null ? `${p.crediti} ${p.crediti === 1 ? "credito rimasto" : "crediti rimasti"}` : ""}</span>${p.telefono ? `<a class="small" href="tel:${h(p.telefono)}">${h(p.telefono)}</a>` : ""}</div>`}
    <div class="riga" style="flex-wrap:nowrap"><label class="campo" style="flex:1">Data<input type="date" name="data" value="${h(p.data || oggi())}" required></label><label class="campo" style="flex:1">Ora<input type="time" name="ora" value="${h(p.ora || "")}" step="300" required></label></div>
    <label class="campo">Durata<select name="durata">${DURATE_PT.map((m) => `<option value="${m}" ${Number(p.durata || 60) === m ? "selected" : ""}>${m} minuti</option>`).join("")}</select></label>
    <label class="campo">Coach<select name="coachId">${ag.coach.map((c) => `<option value="${c._id}" ${(p.coachId || S.utente._id) === c._id ? "selected" : ""}>${h(c.nome)}</option>`).join("")}</select></label>
    <label class="campo">Nota <small>(facoltativa)</small><input type="text" name="nota" value="${h(p.nota || "")}" maxlength="200" placeholder="es. lavoro di mobilità"></label>
    <label class="riga" style="gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" name="self" value="1" ${p.self ? "checked" : ""} style="margin-top:3px"><span><b>Self PT</b><br><span class="small muted">Resta in agenda ma non conta nel compenso del coach e non scala crediti al cliente. Il cliente non vede differenze.</span></span></label>
    <p class="small muted">Scala un credito dal pacchetto Personal del cliente (non con Self PT). Se a quell'ora c'è una classe, il cliente ci occupa un posto (OpenGym, se c'è).</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
    ${nuovo ? "" : `<button class="btn bad full" type="button" data-act="eliminaPT" data-id="${p.id}" data-nome="${h(p.nome)}">Annulla PT</button>`}</form>`;
}
azioni.nuovoPT = async (el) => {
  const soci = await esegui(el, () => caricaSoci());
  if (!soci) return;
  popup({ titolo: "Nuovo PT", full: true, corpo: formPT({ data: S.cache.ptGiorno || oggi() }) });
  const norm = (x) => String(x || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const cerca = document.getElementById("cercaPT");
  cerca.addEventListener("input", () => {
    const parole = norm(cerca.value).split(/\s+/).filter(Boolean);
    const lista = document.getElementById("listaPT");
    if (!parole.length) { lista.innerHTML = ""; return; }
    lista.innerHTML = soci.filter((s) => s.stato !== "DISATTIVO" && parole.every((x) => norm(`${s.nome} ${s.cognome}`).includes(x))).slice(0, 20)
      .map((s) => `<button type="button" class="el" data-act="sceltaPT" data-id="${s._id}" data-nome="${h(`${s.nome} ${s.cognome}`)}" data-cr="${s.creditiPersonal || 0}"><div class="cosa"><b>${h(s.nome)} ${h(s.cognome)}</b><span class="small" style="color:${s.creditiPersonal ? "var(--muted)" : "var(--bad)"}">${s.creditiPersonal ? `${s.creditiPersonal} ${s.creditiPersonal === 1 ? "credito" : "crediti"} Personal` : "Nessun credito Personal"}</span></div></button>`).join("") || '<p class="vuoto">Nessuno.</p>';
  });
};
azioni.sceltaPT = (el) => {
  const cr = Number(el.dataset.cr) || 0;
  document.getElementById("ptUtente").value = el.dataset.id;
  document.getElementById("cercaPT").value = "";
  document.getElementById("listaPT").innerHTML = "";
  document.getElementById("sceltoPT").innerHTML = `<div class="card" style="gap:2px"><b>${h(el.dataset.nome)}</b><span class="small" style="color:${cr ? "var(--ok)" : "var(--bad)"}">${cr ? `${cr} ${cr === 1 ? "credito" : "crediti"} Personal` : "Nessun credito Personal: vendi prima un pacchetto dalla Cassa, oppure spunta Self PT"}</span></div>`;
};
azioni.apriPT = (el) => {
  const p = S.cache.ptAg.pt.find((x) => x.id === el.dataset.id);
  if (p) popup({ titolo: "Modifica PT", full: true, corpo: formPT(p) });
};
moduliInvio.salvaPT = async (f, d) => {
  if (!d.id && !d.utenteId) throw new Error("Scegli il cliente dall'elenco.");
  const r = await api("salvaPT", { dati: d });
  chiudiPopup();
  S.cache.soci = null; // crediti cambiati
  S.cache.ptGiorno = d.data;
  toast(`PT salvato${r.classe ? ` · posto in ${r.classe}` : ""} · ${r.self || r.crediti == null ? "Self PT" : `${r.crediti} ${r.crediti === 1 ? "credito rimasto" : "crediti rimasti"}`}`);
  if (r.avviso) setTimeout(() => toast(r.avviso, true), 3000);
  await esegui(null, caricaPT);
  ridisegna();
};
azioni.eliminaPT = async (el) => {
  const id = el.dataset.id, nome = el.dataset.nome || "il cliente";
  const self = (S.cache.ptAg.pt.find((x) => x.id === id) || {}).self;
  if (!(await conferma("Annullare il PT?", `Il PT di ${nome} viene tolto dall'agenda e dalla classe${self ? "" : ", e il credito torna nel suo pacchetto Personal"}.`, "Annulla PT", true))) return;
  await esegui(null, async () => {
    const r = await api("eliminaPT", { id });
    S.cache.soci = null;
    toast(r.messaggio);
    await caricaPT();
    ridisegna();
  });
};

// nuovi iscritti e certificati medici da accettare: in cima al palinsesto e al Cockpit, per chi li può gestire
function htmlDaApprovare() {
  return `${puo("modUtenti") && S.daApprovare ? `<button class="avviso warn" style="width:100%;text-align:left;cursor:pointer" data-act="vai" data-to="daApprovare">👤 <b>${S.daApprovare === 1 ? "1 nuovo iscritto" : `${S.daApprovare} nuovi iscritti`} da approvare</b> · tocca per aprire</button>` : ""}${puo("certificati") && S.certDaVerificare ? `<button class="avviso warn" style="width:100%;text-align:left;cursor:pointer" data-act="vai" data-to="certVerifica">📄 <b>${S.certDaVerificare === 1 ? "1 certificato medico" : `${S.certDaVerificare} certificati medici`} da verificare</b> · tocca per aprire</button>` : ""}`;
}

// rate scadute su App Palestre (dal robot del Raspberry): nel Cockpit, per chi gestisce gli utenti
function htmlRateAp() {
  const r = S.cache.rateAp;
  if (!puo("modUtenti") || !r || !(r.lista || []).length) return "";
  const avvisati = r.lista.filter((x) => x.avviso && x.utenteId).length;
  const quando = r.aggiornato ? new Date(r.aggiornato) : null;
  const agg = quando ? `${dataIt(r.aggiornato.slice(0, 10))} alle ${quando.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}` : "";
  return `<div class="avviso warn" style="width:100%"><details style="width:100%"><summary style="cursor:pointer">💳 <b>${r.lista.length === 1 ? "1 socio" : `${r.lista.length} soci`} con rate scadute su App Palestre</b>${avvisati ? ` · ${avvisati} avvisat${avvisati === 1 ? "o" : "i"} nell'app` : ""}</summary>
    <div class="lista" style="margin-top:8px">${r.lista.map((x) => `<button class="el" ${x.utenteId ? `data-act="apriSocio" data-id="${h(x.utenteId)}"` : "disabled"}><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${euro(x.totCent)} · ${x.n === 1 ? "1 rata" : `${x.n} rate`} dal ${dataIt(x.dal)}${x.piano ? ` · ${h(x.piano)}` : ""}</span></div>${!x.utenteId ? '<span class="badge">Non trovato nell\'app</span>' : x.avviso ? '<span class="badge bad">Avvisato</span>' : `<span class="badge warn">Avviso dal ${dataIt(x.avvisoDal)}</span>`}</button>`).join("")}</div>
    <p class="tiny muted" style="margin:6px 0 0">Il socio vede un avviso a ogni apertura dell'app dopo ${r.tolleranza} giorni dalla scadenza, con l'invito a pagare su App Palestre. Prenotazioni e porta non cambiano.${agg ? ` Letto da App Palestre il ${agg}.` : ""}${r.valide ? "" : " ⚠ Dati non aggiornati: il robot di App Palestre non li manda da più di un giorno, gli avvisi sono sospesi."}</p></details></div>`;
}

// ── Soci ──
async function caricaSoci(forza) {
  if (forza || !S.cache.soci || Date.now() - S.cache.sociIl > 60000) { S.cache.soci = (await api("soci")).soci; S.cache.sociIl = Date.now(); }
  return S.cache.soci;
}
schermi.soci = {
  titolo: "Utenti", tab: "soci",
  pronto: () => !!(S.cache.soci && S.cache.fSoci),
  carica: async () => { await caricaSoci(); if (!S.cache.fSoci) S.cache.fSoci = { q: "", f: "tutti", s: "", o: "" }; },
  html: () => `${htmlCerca("cercaSoci", "Cerca nome, email, telefono, codice fiscale", S.cache.fSoci.q)}
    <div class="riga" id="barraFiltriSoci" style="gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0">${htmlBarraFiltriSoci()}</div>
    <div id="elencoSoci"></div>
    ${puo("modUtenti") ? '<button class="btn full" data-act="nuovoUtente">Nuovo utente</button>' : ""}`,
  dopo: () => {
    const c = document.getElementById("cercaSoci");
    c.addEventListener("input", () => { S.cache.fSoci.q = c.value; disegnaSoci(); });
    disegnaSoci();
  },
};
// filtri degli utenti: nascosti in un menu (bottone "Filtri"); quelli scelti restano visibili come etichette da togliere
const F_SOCI = {
  f: { titolo: "Stato", vuoto: "tutti", voci: [["tutti", "Tutti"], ["attivi", "Abbonamento attivo"], ["scaduti", "Abbonamento scaduto"], ["cert", "Attivi senza certificato"], ["staff", "Staff"]] },
  s: { titolo: "Sesso", vuoto: "", voci: [["", "Tutti"], ["M", "Uomini"], ["F", "Donne"], ["?", "Sesso mancante"]] },
  o: { titolo: "Ordina", vuoto: "", voci: [["", "A–Z"], ["vecchi", "Registrati prima"], ["recenti", "Registrati di recente"]] },
};
const valFSoci = (k) => (S.cache.fSoci[k] || F_SOCI[k].vuoto);
function htmlBarraFiltriSoci() {
  const attivi = Object.keys(F_SOCI).filter((k) => valFSoci(k) !== F_SOCI[k].vuoto);
  const chips = attivi.map((k) => {
    const v = F_SOCI[k].voci.find(([x]) => x === valFSoci(k));
    return `<button class="badge acc" data-act="togliFiltroSoci" data-k="${k}" aria-label="Togli il filtro ${h(v ? v[1] : "")}" style="border:0;cursor:pointer">${h(v ? v[1] : "")} ✕</button>`;
  }).join("");
  return `<button class="btn sm" data-act="menuFiltriSoci" aria-haspopup="dialog">${icona("list")} Filtri${attivi.length ? ` (${attivi.length})` : ""}</button>${chips}`;
}
function htmlMenuFiltriSoci() {
  return Object.entries(F_SOCI).map(([k, g]) => `<div class="stack" style="gap:6px"><b class="small">${g.titolo}</b><div class="filtri" style="flex-wrap:wrap;overflow:visible">${g.voci.map(([v, n]) => `<button class="btn sm" data-act="sceltaFiltroSoci" data-k="${k}" data-v="${v}" aria-pressed="${valFSoci(k) === v}">${n}</button>`).join("")}</div></div>`).join("");
}
function aggiornaFiltriSoci() {
  const m = document.getElementById("menuFiltriSoci"); if (m) m.innerHTML = htmlMenuFiltriSoci();
  const b = document.getElementById("barraFiltriSoci"); if (b) b.innerHTML = htmlBarraFiltriSoci();
  if (document.getElementById("elencoSoci")) disegnaSoci();
}
azioni.menuFiltriSoci = () => {
  popup({ titolo: "Filtri utenti", corpo: `<div id="menuFiltriSoci" class="stack" style="gap:14px">${htmlMenuFiltriSoci()}</div>`,
    piede: '<button class="btn ghost" data-act="azzeraFiltriSoci">Azzera</button><button class="btn pri" data-act="chiudiPopup">Fatto</button>' });
};
azioni.sceltaFiltroSoci = (el) => { S.cache.fSoci[el.dataset.k] = el.dataset.v; aggiornaFiltriSoci(); };
azioni.togliFiltroSoci = (el) => { S.cache.fSoci[el.dataset.k] = F_SOCI[el.dataset.k].vuoto; aggiornaFiltriSoci(); };
azioni.azzeraFiltriSoci = () => { Object.keys(F_SOCI).forEach((k) => { S.cache.fSoci[k] = F_SOCI[k].vuoto; }); aggiornaFiltriSoci(); };
function disegnaSoci() {
  const { q, f } = S.cache.fSoci, fs = S.cache.fSoci.s || "", t = q.toLowerCase(), ord = S.cache.fSoci.o || "";
  let lista = S.cache.soci.filter((s) => {
    if (t && !`${s.nome} ${s.cognome} ${s.email} ${s.telefono || ""}`.toLowerCase().includes(t)) return false;
    if (fs && (fs === "?" ? s.sesso : s.sesso !== fs)) return false;
    if (f === "attivi") return s.abbonamentoOk && s.ruolo === "socio";
    if (f === "scaduti") return !s.abbonamentoOk && s.ruolo === "socio";
    if (f === "cert") return s.ruolo === "socio" && s.abbonamentoOk && !s.certOk;
    if (f === "staff") return s.ruolo !== "socio";
    return true;
  });
  // per data di registrazione nell'app (a parità di giorno, per cognome); senza data in fondo
  const quando = (s) => (s.registrato ? new Date(s.registrato).getTime() : null);
  if (ord) lista = lista.slice().sort((a, b) => {
    const x = quando(a), y = quando(b);
    if (x === null || y === null) return x === null ? (y === null ? 0 : 1) : -1;
    return ord === "vecchi" ? x - y : y - x;
  });
  const dataReg = (s) => { const d = s.registrato ? new Date(s.registrato) : null; return d && !isNaN(d) ? d.toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : ""; };
  const nU = lista.filter((s) => s.sesso === "M").length, nD = lista.filter((s) => s.sesso === "F").length;
  document.getElementById("elencoSoci").innerHTML = `<p class="small muted">${lista.length} ${lista.length === 1 ? "persona" : "persone"}${lista.length ? ` · ${nU} ${nU === 1 ? "uomo" : "uomini"} · ${nD} ${nD === 1 ? "donna" : "donne"}` : ""}</p>` + (lista.length ? `<div class="lista">${lista.slice(0, 200).map((s) => `<button class="el" data-act="apriSocio" data-id="${s._id}">
    <div class="avatar">${h(iniziali(s))}</div>
    <div class="cosa"><b>${h(s.cognome)} ${h(s.nome)}${htmlSesso(s.sesso)}${s.ruolo !== "socio" ? ` <span class="badge acc">${RUOLI[s.ruolo]}</span>` : ""}${s.stato === "DISATTIVO" ? ' <span class="badge">Disattivo</span>' : ""}${s.daApprovare ? ' <span class="badge warn">Da approvare</span>' : ""}</b>
      <span class="small ${s.abbonamentoOk ? "muted" : ""}" style="${s.abbonamentoOk ? "" : "color:var(--bad)"}">${h(s.abbonamento)}</span>
      ${ord && dataReg(s) ? `<span class="tiny muted">Registrato il ${h(dataReg(s))}</span>` : ""}
      <span class="riga" style="gap:6px">${s.certDaVerificare ? '<span class="badge warn">Cert. da verificare</span>' : ""}${s.certOk ? "" : '<span class="badge bad">Certificato</span>'}${s.tessOk ? "" : '<span class="badge warn">Tesseramento</span>'}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="vuoto">Nessun risultato.</p>');
}
azioni.fSoci = (el) => { S.cache.fSoci.f = el.dataset.f; ridisegna(); };
azioni.fSociSesso = (el) => { S.cache.fSoci.s = el.dataset.s; ridisegna(); };
azioni.oSoci = (el) => { S.cache.fSoci.o = el.dataset.o; ridisegna(); };
azioni.apriSocio = (el) => vai("socio", el.dataset.da ? { id: el.dataset.id, da: el.dataset.da } : { id: el.dataset.id });
azioni.rigeneraCodice = async (el) => {
  if (!(await conferma("Cambiare il codice di accesso?", "Il codice attuale smetterà di funzionare e ne verrà creato uno nuovo. Comunicalo all'utente.", "Cambia codice"))) return;
  await esegui(el, async () => {
    const r = await api("rigeneraCodiceAccesso", { id: el.dataset.id });
    toast(`Nuovo codice di accesso: ${r.codiceAccesso}`);
    vai("socio", { id: el.dataset.id });
  });
};

// ── Tutti gli abbonamenti dell'utente, con l'annullamento (errori, rimborsi, importati sbagliati) ──
// chi può annullare o cambiare le date degli abbonamenti (admin sempre, gli altri se abilitati)
const puoDate = () => { const pServer = S.utente && S.utente.permessi; return !!pServer && typeof pServer.gestioneAbbonamenti === "boolean" && puo("gestioneAbbonamenti"); };
function htmlStoricoAbbonamenti(lista, uid) {
  if (!lista.length) return "";
  // il pulsante compare quando il server conosce la funzione (la manda tra i permessi dell'utente)
  const pServer = S.utente && S.utente.permessi;
  const o = oggi(), puoA = !!pServer && typeof pServer.gestioneAbbonamenti === "boolean" && puo("gestioneAbbonamenti");
  const riga = (a) => {
    const ann = a.stato === "ANNULLATO";
    const stato = ann ? '<span class="badge bad">Annullato</span>' : a.inizio > o ? '<span class="badge ok">Futuro</span>'
      : a.fine >= o ? '<span class="badge ok">In corso</span>' : '<span class="badge">Scaduto</span>';
    return `<div class="riga tra" style="gap:8px;align-items:center;flex-wrap:nowrap"><div style="min-width:0">
      <b${ann ? ' style="text-decoration:line-through;opacity:.7"' : ""}>${h(a.pianoNome || "Abbonamento")}</b><br>
      <span class="small muted">${dataIt(a.inizio)} – ${dataIt(a.fine)}${a.importato ? " · importato" : a.venditoDa ? ` · ${h(a.venditoDa)}` : ""}${ann && a.motivoAnnullo ? ` · ${h(a.motivoAnnullo)}` : ""}${(a.modificheInizio || []).length ? ` · attivazione modificata (era ${dataIt(a.modificheInizio[0].da)})` : ""}${(a.modificheScadenza || []).length ? ` · scadenza modificata (era ${dataIt(a.modificheScadenza[0].da)})` : ""}</span>
      ${puoA && !ann ? `<div class="riga" style="gap:6px;margin-top:6px"><button class="btn sm" data-act="scadenzaAbbStaff" data-id="${a._id}" data-uid="${uid}">Modifica date</button><button class="btn sm ghost" data-act="annullaAbbStaff" data-id="${a._id}" data-uid="${uid}">Annulla</button></div>` : ""}</div>
      ${stato}</div>`;
  };
  return `<details class="stack" style="border-top:1px solid var(--line);padding-top:10px"><summary><b>Tutti gli abbonamenti (${lista.length})</b></summary>
    <div class="stack" style="gap:10px;margin-top:10px">${lista.map(riga).join("")}</div></details>`;
}
azioni.annullaAbbStaff = (el) => {
  const a = (S.cache.scheda.abbonamenti || []).find((y) => y._id === el.dataset.id);
  if (!a) return;
  popup({
    titolo: "Annulla abbonamento",
    corpo: `<form class="form" data-form="annullaAbbStaff" data-id="${a._id}" data-uid="${el.dataset.uid}">
      <p style="margin:0"><b>${h(a.pianoNome)}</b><br><span class="small muted">dal ${dataIt(a.inizio)} al ${dataIt(a.fine)}</span></p>
      <label class="campo">Motivo<textarea name="motivo" rows="2" maxlength="300" required placeholder="Es. registrato per errore, pagato due volte, rimborso"></textarea></label>
      <div class="avviso warn"><div>L'abbonamento non varrà più per prenotare né per entrare, e le classi future prenotate con questo abbonamento verranno disdette.${a.pagamentoId ? " La ricevuta collegata resta valida: se va rimborsata annullala dalla Cassa." : ""}</div></div>
      <p class="errore" role="alert"></p><button class="btn bad full" type="submit">Annulla abbonamento</button></form>`,
  });
};
azioni.scadenzaAbbStaff = (el) => {
  const a = (S.cache.scheda.abbonamenti || []).find((y) => y._id === el.dataset.id);
  if (!a) return;
  popup({
    titolo: "Modifica date",
    corpo: `<form class="form" data-form="scadenzaAbbStaff" data-id="${a._id}" data-uid="${el.dataset.uid}">
      <p style="margin:0"><b>${h(a.pianoNome)}</b><br><span class="small muted">dal ${dataIt(a.inizio)} · scade il ${dataIt(a.fine)}</span></p>
      <label class="campo">Data di attivazione<input type="date" name="inizio" value="${a.inizio}" required></label>
      <label class="campo">Scadenza<input type="date" name="fine" min="${a.inizio}" value="${a.fine}" required></label>
      <p class="small" id="scadCalcolo" aria-live="polite"></p>
      <label class="campo">Motivo (facoltativo)<input name="motivo" maxlength="300" placeholder="Es. omaggio, correzione dati importati, chiusura box"></label>
      <p class="small muted" style="margin:0">L'utente riceve una notifica. Le classi già prenotate con questo abbonamento che restano fuori dalle nuove date vengono disdette.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva le date</button></form>`,
  });
  const f = document.querySelector('form[data-form="scadenzaAbbStaff"]');
  const calcola = () => {
    const out = document.getElementById("scadCalcolo"), v = f.fine.value;
    if (f.inizio.value) f.fine.min = f.inizio.value;
    if (!v || v === a.fine) { out.textContent = f.inizio.value && f.inizio.value !== a.inizio ? `Attivazione spostata dal ${dataIt(a.inizio)} al ${dataIt(f.inizio.value)}` : ""; return; }
    const g = Math.round((Date.parse(`${v}T12:00:00Z`) - Date.parse(`${a.fine}T12:00:00Z`)) / 864e5);
    out.innerHTML = `${g > 0 ? "Proroga di" : "Anticipa di"} <b>${Math.abs(g)} ${Math.abs(g) === 1 ? "giorno" : "giorni"}</b>: dal ${dataIt(a.fine)} al ${dataIt(v)}`;
  };
  f.addEventListener("input", calcola); calcola();
};
moduliInvio.scadenzaAbbStaff = async (f, d) => {
  const r = await api("cambiaScadenzaStaff", { id: f.dataset.id, inizio: d.inizio, fine: d.fine, motivo: d.motivo });
  chiudiPopup(); toast(r.messaggio); S.cache.soci = null; vai("socio", { id: f.dataset.uid });
};
moduliInvio.annullaAbbStaff = async (f, d) => {
  const r = await api("annullaAbbonamentoStaff", { id: f.dataset.id, motivo: d.motivo });
  chiudiPopup(); toast(r.messaggio); S.cache.soci = null; vai("socio", { id: f.dataset.uid });
};

// ── Sospensione dell'abbonamento dalla scheda utente ──
function htmlSospensioniStaff(a, info, uid) {
  const o = oggi(), lista = a.sospensioni || [], puoS = puo("sospensioni");
  const riga = (s) => {
    const futura = s.dal >= o, inCorso = !futura && s.al >= o;
    const stato = s.aperta ? (futura ? "programmata, senza data di fine" : "in corso, senza data di fine") : futura ? "programmata" : inCorso ? "in corso" : s.terminataIl ? "ripresa prima" : "conclusa";
    const et = futura ? "Annulla" : inCorso ? "Termina oggi" : "Elimina";
    const giorniTxt = s.aperta ? (futura ? "" : `${Math.max(1, Math.round((Date.parse(`${o}T12:00:00Z`) - Date.parse(`${s.dal}T12:00:00Z`)) / 864e5) + 1)} gg finora · `) : `${s.giorni} gg · `;
    return `<div class="riga tra" style="gap:8px;align-items:center;flex-wrap:nowrap"><div style="min-width:0"><b>${dataIt(s.dal)} – ${s.aperta ? "senza fine" : dataIt(s.al)}</b><br>
      <span class="small muted">${giorniTxt}${stato} · ${s.da === "socio" ? "dall'utente" : h(s.daNome || "staff")}${s.nota ? ` · ${h(s.nota)}` : ""}</span></div>
      ${puoS ? `<div class="riga" style="gap:6px;flex-wrap:nowrap;flex:none">${s.aperta ? `<button class="btn sm pri" data-act="fineSospStaff" data-abb="${a._id}" data-id="${h(s.id)}" data-uid="${uid}" data-dal="${s.dal}">Inserisci fine</button>` : ""}<button class="btn sm ghost" data-act="terminaSospStaff" data-abb="${a._id}" data-id="${h(s.id)}" data-uid="${uid}" data-tipo="${et}">${et}</button></div>` : ""}</div>`;
  };
  if (!lista.length && !puoS) return "";
  const max = info.max || 2, min = info.minGiorni || 15, pre = info.preavvisoGiorni || 15;
  const regole = info.annuale
    ? `<b>Regole.</b> Abbonamento annuale: l'utente può sospenderlo da solo dall'app al massimo <b>${max} volte</b> (contano anche quelle fatte qui), per almeno <b>${min} giorni</b> e con almeno <b>${pre} giorni di preavviso</b>.`
    : `<b>Regole.</b> Non è un annuale: da regolamento l'utente non può sospenderlo dall'app (si possono bloccare solo gli annuali).`;
  const comune = "Lo staff può sospendere qualsiasi abbonamento a tempo senza questi limiti, anche con inizio nei giorni passati. La scadenza si allunga dei giorni sospesi e slittano i rinnovi già pagati; nei giorni sospesi l'utente non prenota e non entra, e le classi già prenotate vengono disdette.";
  return `<div class="stack" style="gap:8px;border-top:1px solid var(--line);padding-top:10px">
    <div class="riga tra"><b>Sospensioni</b>${info.annuale ? `<span class="badge ${info.usate >= max ? "warn" : "ok"}">${info.usate} di ${max} usate</span>` : ""}</div>
    ${lista.map(riga).join("")}
    <p class="small muted" style="margin:0">${regole} ${comune}</p>
    ${a.fineOriginale && a.fineOriginale !== a.fine ? `<span class="small muted">Scadenza originale ${dataIt(a.fineOriginale)}, ora ${dataIt(a.fine)}.</span>` : ""}
    ${puoS ? `<button class="btn full" data-act="sospendiStaff" data-abb="${a._id}" data-uid="${uid}">Sospendi abbonamento</button>` : ""}</div>`;
}
azioni.sospendiStaff = (el) => {
  const x = S.cache.scheda, a = x.abbonamenti.find((y) => y._id === el.dataset.abb), info = (x.sospensioni || {})[el.dataset.abb] || {};
  if (!a) return;
  const dal = oggi() > a.inizio ? oggi() : a.inizio, al = addGiorni(dal, 14);
  popup({
    titolo: "Sospendi abbonamento",
    corpo: `<form class="form" data-form="sospendiStaff" data-abb="${a._id}" data-uid="${el.dataset.uid}">
      <p class="small muted" style="margin:0">${h(a.pianoNome)} · scade il ${dataIt(a.fine)}</p>
      <div class="date2 fondo"><label class="campo">Primo giorno<input type="date" name="dal" min="${a.inizio}" max="${a.fine}" value="${dal}" required></label>
      <label class="campo">Ultimo giorno<input type="date" name="al" min="${dal}" value="${al}" required></label></div>
      ${(a.sospensioni || []).some((x) => x.aperta) ? "" : `<label class="check"><input type="checkbox" name="senzaFine" value="1"><span>Senza data di fine: resta sospeso finché non inserisci l'ultimo giorno</span></label>`}
      <p class="small" id="sospCalcolo" aria-live="polite"></p>
      <label class="campo">Motivo (facoltativo)<input name="nota" maxlength="200" placeholder="Es. infortunio, certificato medico"></label>
      ${info.annuale && info.usate >= info.max ? `<div class="avviso warn"><div>L'utente ha già usato le ${info.max} sospensioni dell'annuale: puoi comunque procedere.</div></div>` : ""}
      <p class="small muted" style="margin:0">La scadenza si allunga dei giorni sospesi (e slittano i rinnovi già pagati). Le classi prenotate in quei giorni vengono disdette e l'utente riceve una notifica.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Sospendi</button></form>`,
  });
  const f = document.querySelector('form[data-form="sospendiStaff"]');
  const calcola = () => {
    const d1 = f.dal.value, d2 = f.al.value, out = document.getElementById("sospCalcolo");
    if (d1) f.al.min = d1;
    const senza = !!(f.senzaFine && f.senzaFine.checked);
    f.al.disabled = senza; f.al.required = !senza; f.al.closest(".campo").style.opacity = senza ? ".4" : "";
    if (senza) { out.innerHTML = "Sospeso a tempo indeterminato: la scadenza si allunga ogni giorno. Quando sai la data di ritorno usa <b>Inserisci fine</b>."; return; }
    if (!d1 || !d2 || d2 < d1) { out.textContent = ""; return; }
    const g = Math.round((Date.parse(`${d2}T12:00:00Z`) - Date.parse(`${d1}T12:00:00Z`)) / 864e5) + 1;
    out.innerHTML = `${g} ${g === 1 ? "giorno" : "giorni"} · nuova scadenza <b>${dataIt(addGiorni(a.fine, g))}</b>`;
  };
  f.addEventListener("input", calcola); calcola();
};
moduliInvio.sospendiStaff = async (f, d) => {
  const senzaFine = !!(f.senzaFine && f.senzaFine.checked);
  const r = await api("sospendiAbbonamentoStaff", { abbonamentoId: f.dataset.abb, dal: d.dal, al: senzaFine ? "" : d.al, senzaFine, nota: d.nota });
  chiudiPopup(); toast(r.messaggio); S.cache.soci = null; vai("socio", { id: f.dataset.uid });
};
// sospensione senza data di fine: lo staff inserisce l'ultimo giorno
azioni.fineSospStaff = (el) => {
  const x = S.cache.scheda, a = x.abbonamenti.find((y) => y._id === el.dataset.abb);
  if (!a) return;
  const dal = el.dataset.dal, al = oggi() < dal ? dal : addGiorni(oggi(), -1) < dal ? dal : addGiorni(oggi(), -1);
  popup({
    titolo: "Fine della sospensione",
    corpo: `<form class="form" data-form="fineSospStaff" data-abb="${a._id}" data-id="${h(el.dataset.id)}" data-uid="${el.dataset.uid}">
      <p class="small muted" style="margin:0">${h(a.pianoNome)} · sospeso dal ${dataIt(dal)}</p>
      <label class="campo">Ultimo giorno di sospensione<input type="date" name="al" min="${dal}" value="${al}" required></label>
      <p class="small" id="fineSospCalcolo" aria-live="polite"></p>
      <p class="small muted" style="margin:0">Dal giorno dopo l'abbonamento torna attivo. Puoi mettere anche una data già passata (es. è tornato ieri) o futura. La scadenza viene ricalcolata e l'utente riceve una notifica.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva la data di fine</button></form>`,
  });
  const f = document.querySelector('form[data-form="fineSospStaff"]');
  const calcola = () => {
    const d2 = f.al.value, out = document.getElementById("fineSospCalcolo");
    if (!d2 || d2 < dal) { out.textContent = ""; return; }
    const g = Math.round((Date.parse(`${d2}T12:00:00Z`) - Date.parse(`${dal}T12:00:00Z`)) / 864e5) + 1;
    out.innerHTML = `${g} ${g === 1 ? "giorno" : "giorni"} di sospensione · riprende il <b>${dataIt(addGiorni(d2, 1))}</b>`;
  };
  f.addEventListener("input", calcola); calcola();
};
moduliInvio.fineSospStaff = async (f, d) => {
  const r = await api("fineSospensioneStaff", { abbonamentoId: f.dataset.abb, id: f.dataset.id, al: d.al });
  chiudiPopup(); toast(r.messaggio); S.cache.soci = null; vai("socio", { id: f.dataset.uid });
};
azioni.terminaSospStaff = async (el) => {
  const t = el.dataset.tipo;
  const testo = t === "Annulla" ? "La sospensione viene annullata e la scadenza torna com'era."
    : t === "Termina oggi" ? "L'abbonamento torna attivo da oggi e la scadenza si accorcia dei giorni non usati."
      : "La sospensione già conclusa viene tolta e la scadenza si accorcia di quei giorni. Usalo solo per correggere un errore.";
  if (!(await conferma(`${t} la sospensione?`, testo, t, t === "Elimina"))) return;
  await esegui(el, async () => {
    const r = await api("terminaSospensioneStaff", { abbonamentoId: el.dataset.abb, id: el.dataset.id });
    toast(r.messaggio); S.cache.soci = null; vai("socio", { id: el.dataset.uid });
  });
};

schermi.socio = {
  titolo: "Scheda utente",
  // aperta da Altro → Utenti Gare: si torna lì
  get tab() { return S.params && S.params.da === "utentiGare" ? "altro" : S.params && S.params.da === "cockpit" ? "cockpit" : "soci"; },
  get indietro() { return S.params && S.params.da === "utentiGare" ? "utentiGare" : S.params && S.params.da === "cockpit" ? "cockpit" : "soci"; },
  pronto: (p) => !!(S.cache.scheda && S.cache.scheda.socio && S.cache.scheda.socio._id === p.id),
  carica: async (p) => { S.cache.scheda = await api("socio", { id: p.id }); },
  html: () => {
    const x = S.cache.scheda, u = x.socio, o = oggi();
    const attivo = x.abbonamenti.find((a) => a.stato !== "ANNULLATO" && a.inizio <= o && a.fine >= o);
    const badge = (ok, si, no) => `<span class="badge ${ok ? "ok" : "bad"}">${ok ? si : no}</span>`;
    const sospInfo = x.sospensioni || {};
    const abbSosp = x.abbonamenti.find((a) => sospInfo[a._id] && a.inizio <= o && a.fine >= o);
    const sospOggi = abbSosp && (abbSosp.sospensioni || []).find((s) => s.dal <= o && s.al >= o);
    // abbonamento già pagato che parte più avanti (rinnovo anticipato)
    const futuro = x.abbonamenti.filter((a) => a.stato !== "ANNULLATO" && !a.personal && a.inizio > o).sort((a, b) => (a.inizio < b.inizio ? -1 : 1))[0];
    const passati = x.abbonamenti.filter((a) => a.inizio <= o);
    return `<div class="card"><div class="riga"><div class="avatar" style="width:56px;height:56px">${imgSicura(u.foto) ? `<img src="${imgSicura(u.foto)}" alt="">` : h(iniziali(u))}</div>
      <div class="stack" style="gap:2px;flex:1;min-width:0"><b class="big">${h(u.nome)} ${h(u.cognome)}</b>${u.alias ? `<span class="small">Alias: <b>${h(u.alias)}</b></span>` : ""}<span class="small muted">${h(RUOLI[u.ruolo])}${u.stato === "DISATTIVO" ? " · disattivo" : ""}</span></div></div>
      ${["admin", "segreteria"].includes(ruolo()) ? `<div class="riga" style="gap:6px"><label class="btn sm ghost">${imgSicura(u.foto) ? "Cambia foto" : "Aggiungi foto"}<input type="file" accept="image/*" id="fileFotoSocio" hidden></label>${imgSicura(u.foto) ? '<button class="btn sm ghost" data-act="togliFotoSocio">Togli foto</button>' : ""}<button class="btn sm ghost" data-act="aliasSocio">${u.alias ? "Cambia alias" : "Aggiungi alias"}</button></div>` : ""}
      ${u.soloGare ? `<div class="avviso info" style="margin:0"><div><b>🏆 Utente gare</b><br>Si è registrato da "Iscriviti all'evento": si iscrive alle competizioni, ma non prenota classi e non acquista abbonamenti. Non compare nella lista Utenti.${puo("modUtenti") ? `<br><button class="btn pri sm" data-act="spostaInUtenti" data-id="${u._id}" data-n="${h(u.nome)} ${h(u.cognome)}" style="margin-top:6px">Sposta negli utenti</button>` : ""}</div></div>` : ""}
      ${u.accountBloccato || (u.bloccatoFino && new Date(u.bloccatoFino) > new Date()) ? `<div class="avviso ${u.accountBloccato ? "bad" : "warn"}" style="margin:0"><div><b>${u.accountBloccato ? "Account bloccato" : `Accesso sospeso fino alle ${new Date(u.bloccatoFino).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}`}</b><br>Troppe password sbagliate. Prima di sbloccarlo chiedi all'utente se era lui.<br>${S.utente.ruolo === "admin" ? `<button class="btn pri sm" data-act="sbloccaAccount" data-id="${u._id}">Sblocca</button>` : "Lo può sbloccare solo l'admin."}</div></div>` : ""}
      ${u.daApprovare && puo("modUtenti") ? `<div class="avviso warn" style="margin:0"><div><b>Iscrizione da approvare</b><br>Si è registrato dall'app: finché non lo approvi non può prenotare né acquistare. Una vendita in Cassa lo approva in automatico.<br><button class="btn pri sm" data-act="approvaIscritto" data-id="${u._id}" style="margin-top:6px">Approva iscrizione</button></div></div>` : ""}
      <div class="riga">${u.telefono ? `<a class="btn sm" href="tel:${h(u.telefono)}">Chiama</a><a class="btn sm" href="https://wa.me/${h(waNum(u.telefono))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${u.email ? `<a class="btn sm" href="mailto:${h(u.email)}">Email</a>` : ""}</div></div>
    <div class="card"><div class="riga tra"><h3>Abbonamento</h3>${sospOggi ? `<span class="badge warn">Sospeso fino al ${dataIt(sospOggi.al)}</span>` : !attivo && futuro ? `<span class="badge ok">Dal ${dataIt(futuro.inizio)}</span>` : badge(!!attivo, "Attivo", "Scaduto")}</div>
      ${puo("modUtenti") && u.ruolo === "socio" && (u.masterKey || (!attivo && !sospOggi)) ? `<div class="riga tra" style="flex-wrap:nowrap;gap:8px;align-items:center">${u.masterKey ? '<span class="badge acc">Master key attiva</span>' : '<span class="small muted">Nessun abbonamento attivo: con la master key può prenotare le classi ed entrare dalla porta lo stesso.</span>'}<button class="btn sm ${u.masterKey ? "bad" : "pri"}" style="flex:none" data-act="masterKey" data-id="${u._id}" data-attiva="${u.masterKey ? "" : "1"}">${u.masterKey ? "Disattiva" : "Master key"}</button></div>` : ""}
      ${attivo ? `<p><b>${h(attivo.pianoNome)}</b><br><span class="muted small">dal ${dataIt(attivo.inizio)} al ${dataIt(attivo.fine)}${attivo.ingressiTot ? ` · ingressi ${attivo.ingressiTot - (attivo.ingressiUsati || 0)}/${attivo.ingressiTot}` : ""}</span>${puoDate() ? `<br><button class="btn sm" data-act="scadenzaAbbStaff" data-id="${attivo._id}" data-uid="${u._id}" style="margin-top:6px">Modifica date</button>` : ""}</p>` : passati[0] ? `<p class="muted small">Ultimo: ${h(passati[0].pianoNome)}, scaduto il ${dataIt(passati[0].fine)}</p>` : futuro ? "" : '<p class="muted small">Nessun abbonamento.</p>'}
      ${futuro ? `<p style="margin:0"><span class="badge ok">${attivo ? "Rinnovo già pagato" : "Già pagato"}</span><br><b>${h(futuro.pianoNome)}</b><br><span class="muted small">dal ${dataIt(futuro.inizio)} al ${dataIt(futuro.fine)}</span>${puoDate() ? `<br><button class="btn sm" data-act="scadenzaAbbStaff" data-id="${futuro._id}" data-uid="${u._id}" style="margin-top:6px">Modifica date</button>` : ""}</p>` : ""}
      ${abbSosp ? htmlSospensioniStaff(abbSosp, sospInfo[abbSosp._id], u._id) : ""}
      ${htmlDopoScadenza(x.dopoScadenza)}
      ${puo("cassa") ? htmlRateScheda(x.abbonamenti, u._id) + htmlRateAuto(x.rateAuto) : ""}
      ${htmlStoricoAbbonamenti(x.abbonamenti, u._id)}
      ${puo("cassa") ? `<button class="btn pri full" data-act="vendi" data-id="${u._id}">Rinnova / vendi abbonamento</button>` : ""}</div>
    <div class="card"><div class="riga tra"><h3>Certificato medico</h3>${badge(u.certScadenza && u.certScadenza >= o, `Valido al ${dataIt(u.certScadenza)}`, u.certScadenza ? `Scaduto ${dataIt(u.certScadenza)}` : "Mancante")}</div>
      ${u.certDaVerificare ? `<div class="avviso warn"><div>Nuovo certificato caricato dall'utente, scadenza dichiarata ${dataIt(u.certInAttesaScadenza)}: <b>da verificare</b>.</div></div>${puo("certificati") ? `<button class="btn pri full" data-act="apriVerificaCert" data-id="${u._id}">Verifica il certificato</button>` : ""}` : ""}
      ${!u.certDaVerificare && u.certRifiuto && u.certRifiuto.motivo ? `<p class="small muted">Ultimo certificato rifiutato: ${h(u.certRifiuto.motivo)}</p>` : ""}
      ${puo("modUtenti") ? `<div class="riga">${u.haCertificato ? '<button class="btn sm" data-act="vediCert">Vedi file</button>' : ""}<button class="btn sm" data-act="caricaCertSocio">Carica</button></div>` : ""}</div>
    ${htmlCreditoScheda(x.credito)}
    <div class="card"><div class="riga tra"><h3>Tesseramento</h3>${badge(u.tessScadenza && u.tessScadenza >= o, `Valido al ${dataIt(u.tessScadenza)}`, u.tessScadenza ? `Scaduto ${dataIt(u.tessScadenza)}` : "Da fare")}</div>
      ${u.tessEmissione ? `<p class="small muted">Emesso il ${dataIt(u.tessEmissione)}</p>` : ""}
      <dl class="kv"><dt>Fascia FIPE</dt><dd>${FASCE_FIPE[u.fipeFascia] || "Non agonista (non scelta)"}</dd>
        <dt>Cert. agonistico</dt><dd>${u.certAgonistico ? (u.certScadenza >= o ? `sì, al ${dataIt(u.certScadenza)}` : `scaduto ${dataIt(u.certScadenza)}`) : "no"}</dd>
        ${u.fipeTessera ? `<dt>Tessera FIPE</dt><dd><b>${h(u.fipeTessera)}</b>${u.fipeAnno ? ` · ${h(u.fipeAnno)}` : ""}</dd>` : u.fipeAnno ? `<dt>Tessera FIPE</dt><dd>tesserato ${h(u.fipeAnno)}</dd>` : ""}</dl>
      ${puo("fipe") ? `<button class="btn sm" data-act="fipeSocio" data-id="${u._id}">Tesseramento sul portale FIPE</button>` : ""}</div>
    <div class="card"><h3>Dati</h3><dl class="kv">
      <dt>Email</dt><dd>${h(u.email || "—")}</dd><dt>Telefono</dt><dd>${h(u.telefono || "—")}</dd>
      ${u.codiceAccesso !== undefined ? `<dt>Codice accesso</dt><dd><b class="num" style="letter-spacing:.08em">${h(u.codiceAccesso || "—")}</b>${puo("modUtenti") ? ` <button class="link" data-act="rigeneraCodice" data-id="${u._id}">Cambia</button>` : ""}</dd>` : ""}
      ${!u.ridotta && !["admin", "segreteria", "coach"].includes(u.ruolo) && (u.portaBloccata || S.utente.ruolo === "admin") ? `<dt>Porta</dt><dd>${u.portaBloccata ? '<b style="color:var(--bad)">accesso tolto</b>' : "secondo l'abbonamento"}${S.utente.ruolo === "admin" ? ` <button class="link" data-act="portaUtente" data-id="${u._id}" data-blocca="${u.portaBloccata ? "" : "1"}">${u.portaBloccata ? "Ridai accesso" : "Togli accesso"}</button>` : ""}</dd>` : ""}
      <dt>Sesso</dt><dd>${SESSI[u.sesso] || '<span style="color:var(--warn)">non indicato</span>'}</dd>
      ${u.ridotta ? "" : `<dt>Nato/a</dt><dd>${dataIt(u.dataNascita) || "—"}${u.luogoNascita ? ` a ${h(u.luogoNascita)}` : ""}</dd>`}
      ${u.codiceFiscale !== undefined ? `<dt>Cod. fiscale</dt><dd>${h(u.codiceFiscale || (u.senzaCf ? "non presente (nato/a all'estero)" : "—"))}</dd><dt>Residenza</dt><dd>${h(u.via || "")} ${h(u.cap || "")} ${h(u.citta || "")}${u.provincia ? ` (${h(u.provincia)})` : ""}</dd>` : ""}
      <dt>Regolamento</dt><dd>${u.firmatoIl ? `firmato v${u.regolamentoVersione} il ${new Date(u.firmatoIl).toLocaleDateString("it-IT")}` : "non firmato"}</dd>
      ${u.ridotta ? "" : `<dt>Consensi</dt><dd>${u.consensi ? `comunicazioni ${u.consensi.comunicazioni ? "sì" : "no"} · foto/video ${u.consensi.immagini ? "sì (modulo firmato)" : "no"}` : "—"}</dd>`}
      ${u.genitore ? `<dt>Genitore</dt><dd>${h(u.genitore.nome)} ${h(u.genitore.cognome)} (${h(u.genitore.qualita)})<br><span class="small">${h(u.genitore.telefono || "")}${u.genitore.email ? ` · ${h(u.genitore.email)}` : ""}<br>C.F. ${h(u.genitore.codiceFiscale || (u.genitore.senzaCf ? "non presente" : ""))} · doc. ${h(u.genitore.documento || "")}</span>${u.minoriVersione !== undefined ? `<br><span class="small muted">scarico minorenne firmato (v${u.minoriVersione})</span>` : ""}</dd>` : eMinorenne(u.dataNascita) ? '<dt>Genitore</dt><dd><span class="badge warn">Minorenne</span> dati del genitore e scarico da firmare al prossimo accesso</dd>' : ""}
      ${u.note ? `<dt>Note</dt><dd>${h(u.note)}</dd>` : ""}</dl>
      ${puo("modUtenti") ? `<div class="riga">${x.firma ? '<button class="btn sm" data-act="apriDocFirmato">Moduli firmati</button>' : ""}<button class="btn sm" data-act="modificaSocio">Modifica dati</button><button class="btn sm" data-act="resetPw">Password temporanea</button></div>` : ""}</div>
    ${x.pagamenti.length ? `<h3>Pagamenti</h3><div class="lista">${x.pagamenti.slice(0, 20).map((r) => `<button class="el" data-act="apriRicevuta" data-id="${r._id}"><div class="cosa"><b>${h(r.descrizione)}</b><span class="small muted">${dataIt(r.data)} · ${h(r.metodo)} · n. ${h(r.ricevuta)}</span></div><b class="num">${euro(r.importoCent)}</b>${r.stato === "ANNULLATA" ? '<span class="badge bad">Annullata</span>' : ""}</button>`).join("")}</div>` : ""}
    <h3>Ultime prenotazioni</h3>${x.prenotazioni.length ? `<div class="lista">${x.prenotazioni.slice(0, 12).map((p) => `<div class="el" style="cursor:default"><div class="cosa"><b>${dataIt(p.data)} · ${h(p.ora)}</b></div><span class="badge ${p.stato === "DISDETTO" ? "" : "ok"}">${h(["PRESENTE", "ASSENTE"].includes(p.stato) ? "prenotato" : p.stato.toLowerCase())}</span></div>`).join("")}</div>` : '<p class="vuoto">Nessuna prenotazione negli ultimi 90 giorni.</p>'}
    <button class="btn full" data-act="storicoPren" data-u="${u._id}" data-nome="${h(`${u.nome || ""} ${u.cognome || ""}`.trim())}" style="margin-top:10px">Tutto lo storico prenotazioni</button>`;
  },
  // foto del cliente caricata da admin o segreteria
  dopo: () => {
    const f = document.getElementById("fileFotoSocio");
    if (f) f.addEventListener("change", async () => {
      try {
        const foto = await leggiFile(f.files[0], { maxLato: 320, qualita: 0.8 });
        await api("salvaSocio", { id: S.params.id, dati: { foto } });
        S.cache.soci = null; toast("Foto salvata"); vai("socio", S.params);
      } catch (e) { toast(e.message, true); }
    });
  },
};
azioni.togliFotoSocio = async (el) => {
  if (!(await conferma("Togliere la foto?", "La foto sparisce dal profilo, dal palinsesto e dalla WOD TV.", "Togli"))) return;
  await esegui(el, async () => { await api("salvaSocio", { id: S.params.id, dati: { foto: "" } }); S.cache.soci = null; toast("Foto tolta"); vai("socio", S.params); });
};
// credito del distributore nella scheda: saldo, movimenti e, per l'admin, modifica del credito e bonus del coach
const TIPI_MOV_S = { RICARICA: "Ricarica", SPESA: "Distributore", RIMBORSO: "Rimborso", RETTIFICA: "Modifica admin" };
function htmlCreditoScheda(cr) {
  if (!cr) return "";
  const b = cr.bonus, perCoach = S.cache.scheda.socio.bonusVendCent;
  const mov = (cr.movimenti || []).length ? `<details style="margin-top:8px"><summary class="small">Ultimi movimenti</summary><div class="lista" style="margin-top:6px">${cr.movimenti.map((m) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(TIPI_MOV_S[m.tipo] || m.tipo)}</b><span class="small muted">${new Date(m.il).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}${m.dettaglio ? ` · ${h(m.dettaglio)}` : ""}</span></div><b style="white-space:nowrap">${m.cent > 0 ? "+" : "−"}${euro(Math.abs(m.cent))}</b></div>`).join("")}</div></details>` : "";
  return `<div class="card"><div class="riga tra"><h3>Credito distributore</h3><b class="big">${euro(cr.saldoCent)}</b></div>
    ${cr.coach ? `<p class="small" style="margin:6px 0 0">Bonus giornaliero: <b>${euro(b ? b.totaleCent : 0)} al giorno</b>${perCoach !== undefined && perCoach !== null && perCoach !== "" ? " (impostato per questa persona)" : cr.usaGenerale ? " (uguale per tutti i coach)" : " (nessun bonus)"}${b ? ` · oggi restano ${euro(b.restoCent)}` : ""}</p>` : ""}
    ${mov}
    ${puo("distributoreAvanzato") ? `<div class="riga" style="gap:6px;margin-top:8px"><button class="btn sm" data-act="modCredito">Modifica credito</button>${cr.coach ? '<button class="btn sm" data-act="modBonusCoach">Bonus giornaliero</button>' : ""}</div>` : ""}</div>`;
}
azioni.modCredito = () => {
  const cr = S.cache.scheda.credito, u = S.cache.scheda.socio;
  popup({
    titolo: "Modifica credito",
    corpo: `<form class="form" data-form="modCredito"><p class="small muted" style="margin:0">Credito attuale di ${h(u.nome)}: <b>${euro(cr.saldoCent)}</b>. Aggiungi o togli un importo (es. ricarica pagata in contanti, regalo, correzione).</p>
      <label class="campo">Operazione<select name="segno"><option value="1">Aggiungi credito</option><option value="-1">Togli credito</option></select></label>
      <label class="campo">Importo (€)<input type="text" name="importo" inputmode="decimal" required pattern="[0-9]+([.,][0-9]{1,2})?" placeholder="es. 10"></label>
      <label class="campo">Nota <small>(facoltativa, la vede anche l'utente)</small><input type="text" name="nota" maxlength="120" placeholder="es. ricarica in contanti"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
  });
};
moduliInvio.modCredito = async (f, d) => {
  const cent = Math.round(Number(String(d.importo).replace(",", ".")) * 100) * Number(d.segno);
  const r = await api("creditoRettifica", { utenteId: S.params.id, deltaCent: cent, nota: d.nota });
  chiudiPopup(); toast(`Credito aggiornato: ${euro(r.saldoCent)}`); vai("socio", S.params);
};
azioni.modBonusCoach = () => {
  const cr = S.cache.scheda.credito, u = S.cache.scheda.socio;
  const perCoach = u.bonusVendCent !== undefined && u.bonusVendCent !== null && u.bonusVendCent !== "";
  popup({
    titolo: "Bonus giornaliero",
    corpo: `<form class="form" data-form="modBonusCoach"><p class="small muted" style="margin:0">Quanto può spendere ${h(u.nome)} ogni giorno al distributore. Lascia vuoto per ${cr.usaGenerale ? `usare quello di tutti i coach (${euro(cr.bonusGenerale)})` : "nessun bonus"}; 0 = nessun bonus.</p>
      <label class="campo">Bonus al giorno (€)<input type="text" name="bonus" inputmode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value="${perCoach ? (u.bonusVendCent / 100).toFixed(2).replace(".", ",") : ""}" placeholder="${cr.usaGenerale ? (cr.bonusGenerale / 100).toFixed(2).replace(".", ",") : "0,00"}"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
  });
};
moduliInvio.modBonusCoach = async (f, d) => {
  const v = String(d.bonus || "").trim();
  const cent = v === "" ? "" : Math.round(Number(v.replace(",", ".")) * 100);
  await api("bonusCoachPersona", { utenteId: S.params.id, bonusCent: cent });
  chiudiPopup(); toast(v === "" ? (S.cache.scheda.credito.usaGenerale ? "Bonus come quello di tutti i coach" : "Bonus tolto") : `Bonus impostato: ${euro(cent)} al giorno`); vai("socio", S.params);
};
schermi.docFirmato = {
  titolo: "Moduli firmati", tab: "soci", indietro: "soci",
  carica: async (p) => { S.cache.docFirmato = await api("documentoFirmato", { id: p.id }); },
  html: () => {
    const x = S.cache.docFirmato;
    if (!x.testo) return `<div class="card"><p>${x.pdf ? "Il regolamento firmato da questo utente era un PDF: lo trovi in Altro → Regolamento e privacy." : "Nessun modulo firmato da mostrare."}</p></div>`;
    return `<button class="btn sm ghost" data-act="apriSocio" data-id="${h(S.params.id)}">← Scheda di ${h(x.dati.nome || "")} ${h(x.dati.cognome || "")}</button>
      <div class="riga tra"><span class="small muted">Versione ${x.versione} · firmata il ${new Date(x.firmatoIl).toLocaleDateString("it-IT")}</span><button class="btn sm pri" data-act="stampaDoc">Stampa / salva PDF</button></div>
      <div id="stampaDoc"><div class="doc doc-carta">${htmlDocumento(x.testo, x.dati, { firma: x.firma, data: x.dataFirma })}</div>
      ${x.minori && x.minori.testo ? `<h3>Scarico di responsabilità per il minore · v${x.minori.versione}</h3><div class="doc doc-carta">${htmlDocumento(x.minori.testo, conGenitore(x.dati, x.minori.genitore, x.minori.immaginiMinore), { firma: x.firma, data: x.dataFirma })}</div>` : ""}</div>`;
  },
};
azioni.apriDocFirmato = () => vai("docFirmato", { id: S.params.id });
azioni.stampaDoc = () => window.print();
azioni.vediCert = (el) => esegui(el, async () => {
  const r = await api("certificatoSocio", { id: S.params.id });
  if (r.certificato) apriFile(r.certificato.file, "certificato"); else toast("Nessun file caricato", true);
});
azioni.caricaCertSocio = () => popup({
  titolo: "Certificato medico", corpo: `<form class="form" data-form="certSocio"><label class="campo">Foto o PDF<input type="file" name="file" accept="image/*,application/pdf" required></label>
    <label class="campo">Scadenza<input type="date" name="scadenza" required></label>${htmlTipoCert("")}<p class="errore" role="alert"></p><button class="btn pri full" type="submit">Carica</button></form>`,
});
moduliInvio.certSocio = async (f, d) => {
  const file = await leggiFile(f.file.files[0]);
  await api("caricaCertificatoSocio", { id: S.params.id, file, nomeFile: f.file.files[0].name, scadenza: d.scadenza, agonistico: d.tipoCert === "AG" });
  chiudiPopup(); toast("Certificato salvato"); S.cache.soci = null; vai("socio", S.params);
};
azioni.resetPw = () => popup({
  titolo: "Nuova password temporanea",
  corpo: "<p>L'utente dovrà cambiarla al primo accesso. Le sessioni aperte vengono chiuse.</p>",
  piede: '<button class="btn pri full" data-act="resetPwVai" data-email="1">Genera e invia per email</button><button class="btn full" data-act="resetPwVai">Genera e mostra a schermo</button>',
});
azioni.resetPwVai = (el) => esegui(el, async () => {
  const invia = !!el.dataset.email;
  const r = await api("resetPassword", { id: S.params.id, inviaEmail: invia });
  popup({
    titolo: "Password temporanea",
    corpo: r.emailInviata ? `<div class="avviso ok"><div>Password inviata a <b>${h(r.email)}</b> con un'email separata.</div></div>`
      : `${invia ? '<div class="avviso warn">Email non inviata: comunica tu la password.</div>' : ""}<p>Comunica all'utente questa password:</p><p class="big center num" style="font-size:32px;letter-spacing:.1em">${h(r.passwordTemporanea)}</p>`,
    piede: '<button class="btn pri full" data-act="chiudiPopup">Fatto</button>',
  });
});
azioni.modificaSocio = () => {
  const u = S.cache.scheda.socio;
  const campo = (n, l, tipo = "text", extra = "") => `<label class="campo">${l}<input type="${tipo}" name="${n}" value="${h(u[n] || "")}" ${extra}></label>`;
  popup({
    titolo: "Modifica dati", full: true,
    corpo: `<form class="form" data-form="salvaSocio">${campo("nome", "Nome")}${campo("cognome", "Cognome")}${campo("alias", "Alias (palinsesto e WOD TV, facoltativo)", "text", 'maxlength="20"')}${campo("email", "Email", "email")}${campo("telefono", "Telefono", "tel")}
      ${htmlSceltaSesso(u.sesso, "Non indicato", false)}
      ${campo("dataNascita", "Data di nascita", "date")}${campo("luogoNascita", "Luogo di nascita")}${campo("codiceFiscale", "Codice fiscale", "text", 'class="maiusc" maxlength="16"')}
      ${campo("via", "Via e numero")}${campo("citta", "Città")}${campo("cap", "CAP", "text", 'inputmode="numeric" maxlength="5"')}${campo("provincia", "Provincia (sigla)", "text", 'class="maiusc" maxlength="2"')}
      ${campo("tessEmissione", "Tesseramento: emissione", "date")}${campo("tessScadenza", "Tesseramento: scadenza", "date")}${campo("certScadenza", "Certificato: scadenza", "date")}
      <label class="check"><input type="checkbox" name="certAgonistico" ${u.certAgonistico ? "checked" : ""}><span>Certificato <b>agonistico</b></span></label>
      ${htmlSceltaFascia(u.fipeFascia, "fipeFascia", false)}
      <label class="campo">Note<textarea name="note">${h(u.note || "")}</textarea></label>
      <label class="campo">Stato<select name="stato"><option value="ATTIVO">Attivo</option><option value="DISATTIVO" ${u.stato === "DISATTIVO" ? "selected" : ""}>Disattivo</option></select></label>
      ${puo("accessiStaff") && !(S.utente && u._id === S.utente._id) && (admin() || u.ruolo !== "admin") ? `<label class="campo">Ruolo<select name="ruolo">${Object.entries(RUOLI).filter(([k]) => admin() || k !== "admin").map(([k, n]) => `<option value="${k}" ${u.ruolo === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        ${campo("tariffaClassi", "Tariffa oraria classi (€)", "text", 'inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"')}${campo("tariffaPersonal", "Tariffa oraria personal (€)", "text", 'inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"')}${u.ruolo && u.ruolo !== "socio" ? `<fieldset class="stack" style="border:1px solid var(--line);border-radius:10px;padding:12px;gap:10px"><legend class="small"><b>Compenso minimo al mese</b></legend>
          <p class="small muted" style="margin:0">Classi, personal, pulizia e programmazione si sommano: se il totale è più basso del minimo prende il minimo, se lo supera prende il totale.</p>
          ${campo("minimoMese", "Minimo al mese (€)", "text", 'inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"')}${campo("fissoPulizia", "Pulizia palestra al mese (€)", "text", 'inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"')}${campo("fissoProgramma", "Programmazione al mese (€)", "text", 'inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"')}</fieldset>` : ""}` : ""}
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
  });
};
// alias (pulsante in alto nella scheda, accanto alla foto): il nome mostrato nel palinsesto e sulla WOD TV
azioni.aliasSocio = () => {
  const u = S.cache.scheda.socio;
  popup({
    titolo: u.alias ? "Cambia alias" : "Aggiungi alias",
    corpo: `<form class="form" data-form="aliasSocio"><p class="small muted" style="margin:0">L'alias è il nome che compare nel <b>palinsesto</b> e sulla <b>WOD TV</b> al posto di «${h(u.nome)}»${RUOLI_STAFF_FE.includes(u.ruolo) ? ", anche nelle classi che tiene come coach" : ""}.</p>
      <label class="campo">Alias<input type="text" name="alias" maxlength="20" autocomplete="off" placeholder="es. un soprannome" value="${h(u.alias || "")}"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva alias</button>
      ${u.alias ? '<button class="btn ghost full" type="button" data-act="togliAliasSocio">Togli alias</button>' : ""}</form>`,
  });
  setTimeout(() => { const i = document.querySelector('#velo input[name="alias"]'); if (i) i.focus(); }, 300);
};
const RUOLI_STAFF_FE = ["admin", "segreteria", "coach"];
const salvaAliasSocio = async (alias) => {
  const r = await api("salvaSocio", { id: S.params.id, dati: { alias } });
  chiudiPopup(); toast(r.socio && r.socio.alias ? `Alias salvato: ${r.socio.alias}` : "Alias tolto"); S.cache.soci = null; vai("socio", S.params);
};
moduliInvio.aliasSocio = async (f, d) => salvaAliasSocio(d.alias || "");
azioni.togliAliasSocio = (el) => esegui(el, () => salvaAliasSocio(""));
moduliInvio.salvaSocio = async (f, d) => {
  await api("salvaSocio", { id: S.params.id, dati: { ...d, ...(f.certAgonistico ? { certAgonistico: !!f.certAgonistico.checked } : {}) } });
  chiudiPopup(); toast("Dati salvati"); S.cache.soci = null; vai("socio", S.params);
};
const formNuovoUtente = (staff) => `<form class="form" data-form="nuovoUtente"><label class="campo">Nome<input type="text" name="nome" required></label><label class="campo">Cognome<input type="text" name="cognome" required></label>
    <label class="campo">Email<input type="email" name="email" required></label><label class="campo">Telefono<input type="tel" name="telefono"></label>
    ${htmlSceltaSesso("", "Dal codice fiscale / non indicato", false)}
    <label class="campo">Codice fiscale<input type="text" name="codiceFiscale" class="maiusc" maxlength="16"></label>
    ${staff ? '<label class="campo">Alias nelle classi (facoltativo)<input type="text" name="alias" maxlength="20" autocomplete="off" placeholder="Vuoto = il suo nome"></label>' : ""}
    ${puo("accessiStaff") ? `<label class="campo">Ruolo<select name="ruolo"><option value="socio">Utente</option><option value="coach" ${staff ? "selected" : ""}>Coach</option><option value="segreteria">Segreteria</option>${admin() ? '<option value="admin">Admin</option>' : ""}</select></label>` : ""}
    <label class="check"><input type="checkbox" name="inviaEmail" checked><span>Genera la password e inviala per email (email separata)</span></label>
    <p class="small muted">Se togli la spunta, la password temporanea compare qui a schermo. Al primo accesso va cambiata; residenza e firma del regolamento le completa l'utente dall'app.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Crea account</button></form>`;
azioni.nuovoUtente = (el) => {
  const staff = !!(el && el.dataset.staff);
  if (staff && puo("accessiStaff")) return esegui(el, async () => { await caricaSoci(); popupNuovoStaff(); });
  popup({ titolo: staff ? "Nuovo membro dello staff" : "Nuovo utente", full: true, corpo: formNuovoUtente(staff) });
};
// Nuovo membro dello staff: un socio già iscritto (cambia solo il ruolo) oppure una persona nuova
const sociPromuovibili = () => (S.cache.soci || []).filter((s) => s.ruolo === "socio" && !/@eliminato\.invalid$/.test(s.email || ""));
let disegnaSceltaStaff = null;
function popupNuovoStaff() {
  popup({
    titolo: "Nuovo membro dello staff", full: true,
    corpo: `<div class="filtri" style="margin-bottom:12px"><button class="btn sm" type="button" data-act="modoStaff" data-modo="esistente" aria-pressed="true">Utente già iscritto</button><button class="btn sm" type="button" data-act="modoStaff" data-modo="nuovo" aria-pressed="false">Nuova persona</button></div>
    <div id="staffEsistente">
      <form class="form" data-form="promuoviStaff" id="formPromuovi">
        <label class="campo" id="campoCercaStaff">Cerca l'utente<input type="search" id="cercaStaff" placeholder="Nome, cognome o email" autocomplete="off"></label>
        <div id="sceltaStaff"></div>
        <input type="hidden" name="utenteId" value="">
        <label class="campo">Ruolo<select name="ruolo"><option value="coach">Coach</option><option value="segreteria">Segreteria</option>${admin() ? '<option value="admin">Admin</option>' : ""}</select></label>
        <label class="campo">Alias nelle classi (facoltativo)<input type="text" name="alias" maxlength="20" autocomplete="off" placeholder="Vuoto = il suo nome"></label>
        <label class="campo">Tariffa oraria classi (€)<input type="text" name="tariffaClassi" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"></label>
        <label class="campo">Tariffa oraria personal (€)<input type="text" name="tariffaPersonal" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)"></label>
        <p class="small muted">L'utente tiene il suo account, la password, l'abbonamento e le prenotazioni: cambia solo il ruolo. Per toglierlo dallo staff basta rimettere il ruolo Utente dalla sua scheda.</p>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Aggiungi allo staff</button>
      </form>
    </div>
    <div id="staffNuovo" style="display:none">${formNuovoUtente(true)}</div>`,
  });
  const c = document.getElementById("cercaStaff");
  disegnaSceltaStaff = () => {
    const f = document.getElementById("formPromuovi");
    const box = document.getElementById("sceltaStaff");
    if (!f || !box) return;
    const scelto = f.elements.utenteId.value;
    const s = scelto && sociPromuovibili().find((x) => x._id === scelto);
    document.getElementById("campoCercaStaff").style.display = s ? "none" : "";
    if (s) {
      box.innerHTML = `<div class="el" style="margin-bottom:12px"><div class="cosa"><b>${h(s.nome)} ${h(s.cognome)}</b><span class="small muted">${h(s.email || "")}</span></div><button class="btn sm" type="button" data-act="scegliStaff" data-id="">Cambia</button></div>`;
      return;
    }
    const q = c.value.trim().toLowerCase();
    if (q.length < 2) { box.innerHTML = '<p class="small muted">Scrivi almeno 2 lettere del nome, del cognome o dell\'email.</p>'; return; }
    const trovati = sociPromuovibili().filter((x) => `${x.nome} ${x.cognome} ${x.email}`.toLowerCase().includes(q)).slice(0, 8);
    box.innerHTML = trovati.length
      ? `<div class="lista" style="margin-bottom:12px">${trovati.map((x) => `<button class="el" type="button" data-act="scegliStaff" data-id="${h(x._id)}"><div class="cosa"><b>${h(x.nome)} ${h(x.cognome)}</b><span class="small muted">${h(x.email || "")}${x.stato === "DISATTIVO" ? " · disattivo" : ""}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>`
      : '<p class="small muted">Nessun utente trovato. Se è una persona nuova scegli "Nuova persona".</p>';
  };
  c.addEventListener("input", disegnaSceltaStaff);
  disegnaSceltaStaff();
}
azioni.scegliStaff = (el) => {
  const f = document.getElementById("formPromuovi");
  if (!f) return;
  f.elements.utenteId.value = el.dataset.id || "";
  if (disegnaSceltaStaff) disegnaSceltaStaff();
  if (!el.dataset.id) { const c = document.getElementById("cercaStaff"); if (c) c.focus(); }
};
azioni.modoStaff = (el) => {
  const esistente = el.dataset.modo === "esistente";
  document.getElementById("staffEsistente").style.display = esistente ? "" : "none";
  document.getElementById("staffNuovo").style.display = esistente ? "none" : "";
  el.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === el)));
};
moduliInvio.promuoviStaff = async (f, d) => {
  const s = sociPromuovibili().find((x) => x._id === d.utenteId);
  if (!s) throw new Error("Scegli prima l'utente dall'elenco.");
  await api("salvaSocio", { id: s._id, dati: { ruolo: d.ruolo, tariffaClassi: d.tariffaClassi, tariffaPersonal: d.tariffaPersonal, ...(d.alias ? { alias: d.alias } : {}) } });
  S.cache.soci = null; S.cache.scheda = null;
  chiudiPopup(); toast(`${s.nome} ${s.cognome} ora è ${RUOLI[d.ruolo] || d.ruolo}`);
  if (S.schermo === "accessiStaff") { S.cache.perm = await api("permessiStaff"); ridisegna(); return; }   // aggiunto dalla matrice: compare subito lì
  vai("socio", { id: s._id });
};
moduliInvio.nuovoUtente = async (f, d) => {
  const invia = !!d.inviaEmail;
  delete d.inviaEmail;
  const r = await api("nuovoUtente", { dati: d, inviaEmail: invia });
  S.cache.soci = null;
  if (S.schermo === "accessiStaff") { S.cache.perm = await api("permessiStaff"); ridisegna(); }   // nuovo coach: compare subito nella matrice
  const corpo = r.emailInviata
    ? `<div class="avviso ok"><div>Account creato. Abbiamo inviato a <b>${h(r.utente.email)}</b> un'email separata con la password temporanea.</div></div><p class="small muted">Al primo accesso ${h(r.utente.nome)} dovrà sceglierne una sua.</p>`
    : `${invia ? '<div class="avviso warn">Email non inviata: comunica tu la password.</div>' : ""}<p>${h(r.utente.nome)} entra con l'email <b>${h(r.utente.email)}</b> e la password temporanea:</p><p class="center num" style="font-size:32px;letter-spacing:.1em;font-weight:700">${h(r.passwordTemporanea)}</p>`;
  popup({ titolo: "Account creato", corpo, piede: `<button class="btn pri full" data-act="apriSocio" data-id="${r.utente._id}">Apri la scheda</button>` });
};

// ── Vendita / rinnovo ──
async function datiPiani() { if (!S.cache.piani) S.cache.piani = await api("piani"); return S.cache.piani; }
azioni.vendi = (el) => esegui(el, async () => {
  const { piani, tesseramentoCent, cambioFasciaCent, codicePiani } = await datiPiani();
  const id = el.dataset.id;
  codCassa = null; regaloCassa = null;
  const socio = (S.cache.scheda && S.cache.scheda.socio && S.cache.scheda.socio._id === id) ? S.cache.scheda.socio : (await caricaSoci()).find((s) => s._id === id);
  const tessOk = socio && socio.tessScadenza && socio.tessScadenza >= oggi();
  popup({
    titolo: "Rinnovo abbonamento", full: true,
    corpo: `<p><b>${h(socio ? `${socio.nome} ${socio.cognome}` : "")}</b></p>
    <form class="form" id="formVendi" data-form="vendi">
      <input type="hidden" name="utenteId" value="${h(id)}">
      <label class="campo">Abbonamento<select name="piano" required>${piani.filter((p) => p.attivo).map((p) => `<option value="${h(p.codice)}" data-prezzo="${p.prezzoCent}" data-st="${p.senzaTesseramento ? 1 : 0}" data-rate="${p.personal ? 0 : p.rate || 0}">${h(p.nome)} – ${euro(p.prezzoCent)}${p.rate ? ` (rata, ${p.rate} rate)` : ""}</option>`).join("")}<option value="solo_tesseramento" data-prezzo="0" data-st="0">Solo tesseramento</option>${puo("fipe") || segr() ? `<option value="cambio_fascia" data-prezzo="${cambioFasciaCent || 0}" data-st="1">Cambio fascia FIPE → agonista – ${euro(cambioFasciaCent || 0)}</option>` : ""}</select></label>
      <label class="campo">Data di partenza<input type="date" name="dataPartenza" value="${oggi()}"><small>Se l'utente ha un abbonamento ancora valido, il rinnovo parte dal giorno dopo la scadenza.</small></label>
      <fieldset class="stack" id="vRate" hidden style="border:1px solid var(--line);border-radius:10px;padding:10px;gap:8px"><legend class="small muted">Pagamento a rate</legend>
        <div class="stack" id="vRateCampi" style="gap:8px">
          <label class="campo">Scadenza della 1ª rata <small>(vuoto = data di partenza)</small><input type="date" name="primaRata"></label>
          <label class="campo">Rate già pagate, compresa quella di oggi<input type="number" name="ratePagate" min="1" value="1"></label>
          ${segr() ? '<label class="campo">Importo di ogni rata (facoltativo, €)<input type="text" name="rataImp" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" placeholder="prezzo di listino"></label>' : ""}
          <p class="small muted" id="vRateInfo" style="margin:0"></p></div></fieldset>
      <label class="check"><input type="checkbox" name="tesseramento"><span>Aggiungi tesseramento (${euro(tesseramentoCent)})${tessOk ? " – già valido" : " – scaduto o mancante"}</span></label>
      <label class="campo" id="vTessScad">Scadenza del tesseramento<input type="date" name="tessScadenza" value="${Number(oggi().slice(0, 4)) + (Number(oggi().slice(5, 7)) >= 10 ? 1 : 0)}-12-31" min="${oggi()}" required><small>Di base il 31/12 dell'anno in corso; da ottobre il 31/12 dell'anno dopo.</small></label>
      <div id="vFascia">${htmlSceltaFascia(socio && socio.fipeFascia)}</div>
      <label class="campo">Metodo di pagamento<select name="metodo" required>${METODI.map((m) => `<option>${m}</option>`).join("")}</select></label>
      ${segr() ? '<label class="campo">Importo diverso (facoltativo, €)<input type="text" name="importo" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" placeholder="lascia vuoto per il prezzo di listino"></label>' : ""}
      <div class="campo" id="vCodice" hidden><label for="vCod">Codice sconto (facoltativo)</label>
        <div class="riga" style="flex-wrap:nowrap;gap:8px"><input type="text" id="vCod" class="maiusc" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" style="flex:1;min-width:0"><button type="button" class="btn" data-act="codiceCassa">Applica</button></div>
        <p class="small" id="vCodEsito" role="status" style="margin:0"></p></div>
      <div class="avviso ok" id="vRegalo" hidden></div>
      <div class="totale"><span>Totale</span><span id="vTot"></span></div>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Registra pagamento e ricevuta</button></form>`,
  });
  const f = document.getElementById("formVendi");
  if (el.dataset.piano && [...f.piano.options].some((o) => o.value === el.dataset.piano)) f.piano.value = el.dataset.piano;
  const tot = () => {
    const o = f.piano.selectedOptions[0];
    const solo = f.piano.value === "solo_tesseramento";
    const conTess = solo || (f.tesseramento.checked && o.dataset.st !== "1");
    const t = conTess ? tesseramentoCent : 0;
    // la scadenza del tesseramento si chiede solo quando il tesseramento c'è
    const sc = document.getElementById("vTessScad");
    sc.hidden = !conTess; f.tessScadenza.disabled = !conTess;
    document.getElementById("vFascia").hidden = !conTess;
    const cambio = f.piano.value === "cambio_fascia";
    f.tesseramento.closest("label").hidden = cambio; f.dataPartenza.closest("label").hidden = cambio;
    const aMano = !!(f.importo && f.importo.value !== ""), conCod = !aMano && (f.piano.value === "dropin" || (conTess && !solo && (codicePiani || []).includes(f.piano.value)));
    const p = piani.find((x) => x.codice === f.piano.value), rg = regaloCassa && regaloCassa.uid === id && p && !aMano && !p.personal && !p.ingressi && p.codice !== "onramp" && p.prezzoCent > 0 ? Math.round((p.prezzoCent * regaloCassa.perc) / 100) : 0;
    const vr2 = document.getElementById("vRegalo");
    vr2.hidden = !rg; vr2.textContent = rg ? `Regalo di compleanno: sconto del ${regaloCassa.perc}% (− ${euro2(rg)}), già tolto dal totale.` : "";
    f.dataset.regalo = rg ? "1" : "";
    document.getElementById("vCodice").hidden = !conCod;
    const sconto = conCod && codCassa && codCassa.piano === f.piano.value ? codCassa.scontoCent : 0;
    const imp = aMano ? Math.round(Number(f.importo.value.replace(",", ".")) * 100) : Number(o.dataset.prezzo) + t - sconto - rg;
    document.getElementById("vTot").textContent = euro2(imp);
    // abbonamento a rate: piano delle rate mensili, la ricevuta di oggi vale come rata
    const nr = Number(o.dataset.rate) || 0, vr = document.getElementById("vRate");
    vr.hidden = !(nr > 1);
    vr.querySelectorAll("input").forEach((x) => { x.disabled = !(nr > 1); });
    if (nr > 1) {
      f.ratePagate.max = nr;
      const pg = Math.min(nr, Math.max(1, Number(f.ratePagate.value) || 1));
      const rc = f.rataImp && f.rataImp.value !== "" ? Math.round(Number(f.rataImp.value.replace(",", ".")) * 100) : Number(o.dataset.prezzo);
      const prima = f.primaRata.value || f.dataPartenza.value || oggi();
      document.getElementById("vRateInfo").innerHTML = `${nr} rate mensili da ${euro2(rc)}: la ricevuta di oggi è la rata ${pg}/${nr}.${pg < nr ? ` La prossima scade il ${dataIt(addMesiIso(prima, pg))}.` : ""} Se una rata non viene pagata entro 7 giorni dalla scadenza, prenotazioni e porta si bloccano finché non si paga.`;
    }
  };
  const cod = document.getElementById("vCod"), azzera = () => { codCassa = null; document.getElementById("vCodEsito").textContent = ""; };
  cod.addEventListener("input", azzera); f.piano.addEventListener("change", azzera);
  cod.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); document.querySelector('[data-act="codiceCassa"]').click(); } });
  f.addEventListener("input", tot); f.addEventListener("change", tot); tot();
  // sconto vinto col regalo di compleanno e non ancora usato
  api("regaloSconto", { utenteId: id }).then((r) => { regaloCassa = r.sconto ? { ...r.sconto, uid: id } : null; if (f.isConnected) tot(); }).catch(() => {});
});
let regaloCassa = null;
let codCassa = null; // codice sconto accettato dal server per questa vendita
azioni.codiceCassa = (el) => esegui(el, async () => {
  const f = document.getElementById("formVendi"), e = document.getElementById("vCodEsito"), piano = f.piano.value;
  codCassa = null; f.querySelector(".errore").textContent = "";
  try {
    const r = await api("verificaCodice", { codice: document.getElementById("vCod").value, piano, utenteId: f.utenteId.value });
    codCassa = { ...r, piano };
    e.style.color = "var(--ok)"; e.textContent = r.omaggio ? "Codice di un amico valido: il drop-in è gratis" : r.tessCent ? `Codice applicato: tesseramento a ${euro2(r.tessCent)}` : "Codice applicato: tesseramento gratis";
  } catch (x) { e.style.color = "var(--bad)"; e.textContent = x.message; }
  f.dispatchEvent(new Event("change"));
});
moduliInvio.vendi = async (f, d) => {
  const cod = !document.getElementById("vCodice").hidden && document.getElementById("vCod").value.trim();
  if (cod && !(codCassa && codCassa.piano === d.piano)) throw new Error("Hai scritto un codice sconto: tocca Applica oppure cancellalo.");
  const r = await api("vendi", {
    utenteId: d.utenteId, piano: d.piano, dataPartenza: d.dataPartenza, tesseramento: !!d.tesseramento, tessScadenza: d.tessScadenza || "", metodo: d.metodo,
    ...(document.getElementById("vFascia") && !document.getElementById("vFascia").hidden && d.fipeFascia ? { fipeFascia: d.fipeFascia } : {}),
    importoCent: d.importo ? Math.round(Number(String(d.importo).replace(",", ".")) * 100) : undefined,
    primaRata: d.primaRata || "", ratePagate: Number(d.ratePagate) || 1, ...(cod ? { codice: codCassa.codiceSconto } : {}), ...(f.dataset.regalo ? { regalo: true } : {}),
    rataCent: d.rataImp ? Math.round(Number(String(d.rataImp).replace(",", ".")) * 100) : undefined,
  });
  S.cache.soci = null; S.cache.tessEl = null;
  if (r.omaggio) { popup({ titolo: "Ingresso attivato", corpo: `<div class="avviso ok">Drop-in gratuito caricato, valido fino al ${dataIt(r.abbonamento.fine)}. Nessun pagamento e nessuna ricevuta.</div>`, piede: '<button class="btn pri full" data-act="chiudiPopupRicarica">Fatto</button>' }); return; }
  const prossima = r.abbonamento && r.abbonamento.conRate ? (r.abbonamento.rate || []).find((x) => !x.pagata) : null;
  popup({ titolo: "Registrato", corpo: `<div class="avviso ok">Ricevuta n. ${h(r.ricevuta)} emessa.${r.abbonamento ? ` Abbonamento valido dal ${dataIt(r.abbonamento.inizio)} al ${dataIt(r.abbonamento.fine)}.` : ""}${prossima ? ` Prossima rata (${prossima.n}/${r.abbonamento.rate.length}, ${euro(prossima.cent)}) il ${dataIt(prossima.scad)}: l'utente la può pagare dall'app.` : ""}</div>`, piede: `<button class="btn full" data-act="apriRicevuta" data-id="${r.ricevutaId}">Vedi / stampa ricevuta</button><button class="btn pri full" data-act="chiudiPopupRicarica">Fatto</button>` });
};
azioni.chiudiPopupRicarica = () => { chiudiPopup(); vai(S.schermo, S.params); };

// ── Cassa e ricevute ──
schermi.cassa = {
  titolo: "Cassa", tab: "altro", indietro: "altro",
  pronto: () => !!(S.cache.cassa && S.cache.fCassa),
  carica: async () => {
    if (!S.cache.fCassa) S.cache.fCassa = { dal: `${oggi().slice(0, 7)}-01`, al: oggi(), q: "", metodo: "" };
    S.cache.cassa = await api("ricevute", S.cache.fCassa);
  },
  html: () => {
    const c = S.cache.cassa, f = S.cache.fCassa;
    return `<button class="btn pri full" data-act="vendiCerca">Registra un rinnovo</button>
      <div class="card"><form class="form" data-form="fCassa" style="gap:10px"><div class="date2"><label class="campo">Dal<input type="date" name="dal" value="${f.dal}"></label><label class="campo">Al<input type="date" name="al" value="${f.al}"></label></div>
        <input type="search" name="q" placeholder="Cerca nome o numero" value="${h(f.q)}">
        <select name="metodo"><option value="">Tutti i metodi</option>${[...METODI, "Nexi online"].map((m) => `<option ${f.metodo === m ? "selected" : ""}>${m}</option>`).join("")}</select>
        <button class="btn full" type="submit">Filtra</button></form></div>
      ${c.totale !== undefined ? `<div class="card"><div class="totale"><span>Incassato</span><span>${euro2(c.totale)}</span></div>
        <div class="stack small">${Object.entries(c.perMetodo || {}).map(([m, v]) => `<div class="riga tra"><span class="muted">${h(m)}</span><b class="num">${euro2(v)}</b></div>`).join("")}</div>
        <button class="btn sm" data-act="totaliAnno">Totali per mese</button></div>` : ""}
      <p class="small muted">${c.ricevute.length} ricevute</p>
      ${c.ricevute.length ? `<div class="lista">${c.ricevute.map((r) => `<button class="el" data-act="apriRicevutaStaff" data-id="${r._id}"><div class="cosa"><b>${h(r.intestatario ? `${r.intestatario.cognome} ${r.intestatario.nome}` : "")}</b><span class="small muted">n. ${h(r.ricevuta)} · ${dataIt(r.data)} · ${h(r.metodo)}</span><span class="small">${h(r.descrizione)}</span></div>
        <b class="num">${euro(r.importoCent)}</b>${r.stato === "ANNULLATA" ? '<span class="badge bad">Annullata</span>' : ""}</button>`).join("")}</div>` : '<p class="vuoto">Nessuna ricevuta nel periodo.</p>'}
      ${puo("rendiconti") ? '<button class="btn full" data-act="esportaCsv">Esporta per il commercialista (Excel)</button>' : ""}`;
  },
};
moduliInvio.fCassa = async (f, d) => { S.cache.fCassa = { ...S.cache.fCassa, ...d }; vai("cassa"); };
azioni.vendiCerca = async () => {
  const soci = await caricaSoci();
  popup({ titolo: "Per chi?", full: true, corpo: `<input type="search" id="cercaV" placeholder="Cerca utente" autocomplete="off"><div class="lista" id="listaV"></div>` });
  const dis = () => {
    const q = document.getElementById("cercaV").value.toLowerCase();
    document.getElementById("listaV").innerHTML = soci.filter((s) => `${s.nome} ${s.cognome} ${s.email || ""}`.toLowerCase().includes(q)).slice(0, 30)
      .map((s) => `<button class="el" data-act="vendi" data-id="${s._id}"><div class="cosa"><b>${h(s.cognome)} ${h(s.nome)}</b><span class="small muted">${h(s.abbonamento)}</span></div></button>`).join("") || '<p class="vuoto">Nessuno.</p>';
  };
  document.getElementById("cercaV").addEventListener("input", dis); dis();
  document.getElementById("cercaV").focus();
};
azioni.apriRicevutaStaff = (el) => esegui(el, async () => {
  const r = await api("ricevuta", { id: el.dataset.id });
  popup({
    titolo: `Ricevuta ${r.ricevuta.ricevuta}`, full: true, corpo: htmlRicevuta(r.ricevuta, r.societa),
    piede: `<button class="btn pri full" data-act="stampa">Scarica PDF / Stampa</button>${puo("annullaRicevute") && r.ricevuta.stato !== "ANNULLATA" ? `<button class="btn bad full" data-act="annullaRic" data-id="${r.ricevuta._id}">Annulla ricevuta</button>` : ""}`,
  });
});
azioni.annullaRic = (el) => popup({
  titolo: "Annulla ricevuta", corpo: `<p class="small muted">La ricevuta resta in archivio come annullata (la numerazione non ha buchi). Poi potrai emetterne una nuova.</p>
    <form class="form" data-form="annullaRic"><input type="hidden" name="id" value="${h(el.dataset.id)}"><label class="campo">Motivo<input type="text" name="nota" required></label>
    <label class="check"><input type="checkbox" name="annullaAbbonamento"><span>Annulla anche l'abbonamento collegato</span></label>
    <p class="errore" role="alert"></p><button class="btn bad full" type="submit">Annulla ricevuta</button></form>`,
});
moduliInvio.annullaRic = async (f, d) => { await api("annullaRicevuta", { id: d.id, nota: d.nota, annullaAbbonamento: !!d.annullaAbbonamento }); chiudiPopup(); toast("Ricevuta annullata"); vai("cassa"); };
azioni.totaliAnno = (el) => esegui(el, async () => {
  const r = await api("totaliMesi", { anno: Number(S.cache.fCassa.al.slice(0, 4)) });
  const mesi = Object.keys(r.mesi).sort();
  const metodi = [...new Set(mesi.flatMap((m) => Object.keys(r.mesi[m].perMetodo)))];
  popup({ titolo: `Incassi ${r.anno}`, full: true, corpo: mesi.length ? `<div style="overflow-x:auto"><table class="tabella"><tr><th>Mese</th>${metodi.map((m) => `<th class="n">${h(m)}</th>`).join("")}<th class="n">Totale</th></tr>
    ${mesi.map((m) => `<tr><td>${m.slice(5)}/${m.slice(0, 4)}</td>${metodi.map((x) => `<td class="n">${euro2(r.mesi[m].perMetodo[x] || 0)}</td>`).join("")}<td class="n"><b>${euro2(r.mesi[m].totale)}</b></td></tr>`).join("")}
    <tr><td><b>Anno</b></td>${metodi.map((x) => `<td class="n"><b>${euro2(mesi.reduce((s, m) => s + (r.mesi[m].perMetodo[x] || 0), 0))}</b></td>`).join("")}<td class="n"><b>${euro2(mesi.reduce((s, m) => s + r.mesi[m].totale, 0))}</b></td></tr></table></div>` : '<p class="vuoto">Nessun incasso.</p>' });
});
azioni.esportaCsv = () => {
  const righe = [["Numero", "Data", "Cognome", "Nome", "Codice fiscale", "Descrizione", "Dal", "Al", "Metodo", "Importo", "Stato"]];
  S.cache.cassa.ricevute.slice().reverse().forEach((r) => {
    const i = r.intestatario || {};
    righe.push([r.ricevuta, dataIt(r.data), i.cognome, i.nome, i.codiceFiscale, r.descrizione, dataIt(r.dal), dataIt(r.al), r.metodo, (r.importoCent / 100).toFixed(2).replace(".", ","), r.stato]);
  });
  const csv = "﻿" + righe.map((r) => r.map((c) => `"${String(c == null ? "" : c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `ricevute_${S.cache.fCassa.dal}_${S.cache.fCassa.al}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
};

// ── Gestione palinsesto ──
const slotAttivi = () => S.cache.gp.slots.filter((s) => s.attivo !== false && (!s.al || s.al >= oggi()));
const tipoSlot = (s) => S.cache.gp.tipi.find((t) => t._id === s.tipoId) || {};
const nomeCoachGp = (id) => (id ? (S.cache.gp.coach.find((c) => c._id === id) || {}).nome || "—" : "Coach da assegnare");
// si ripete ogni settimana (senza data di fine e già iniziata) oppure vale solo per un giorno o un periodo
const slotFisso = (s) => !s.al && (!s.dal || s.dal <= oggi());
const testoPosti = (s) => `${s.posti} posti${s.postiAttesa != null && s.postiAttesa !== "" ? ` · attesa max ${s.postiAttesa}` : ""}`;
const testoValidita = (s) => (s.dal && s.dal === s.al ? `Solo ${giornoLungo(s.dal)}` : s.dal && s.dal > oggi() ? (s.al ? `Dal ${dataIt(s.dal)} al ${dataIt(s.al)}` : `Dal ${dataIt(s.dal)}`) : s.al ? `Fino al ${dataIt(s.al)}` : "");
const rigaSlot = (s) => {
  const t = tipoSlot(s), og = isOpenGym(t.nome), per = og ? [] : periodiVisibili(s), val = testoValidita(s);
  // un periodo che copre tutta la classe (es. classe di un giorno) è semplicemente il suo coach
  const suo = per.find((p) => s.al && p.dal <= (s.dal || p.dal) && (!p.al || p.al >= s.al));
  return `<button class="el" data-act="modSlot" data-id="${s._id}">
    <span class="ora" style="font-family:var(--display);font-size:24px;font-weight:700;min-width:62px">${h(s.ora)}</span>
    <div class="cosa"><b style="color:${h(t.colore || "inherit")}">${h(t.nome || "?")}</b>
      <span class="small muted">${og ? "" : `${h(nomeCoachGp(suo ? suo.coachId : s.coachId))} · `}${testoPosti(s)}</span>
      ${per.filter((p) => p !== suo).map((p) => `<span class="small" style="color:var(--acc)">${h(nomeCoachGp(p.coachId))} ${testoPeriodo(p)}</span>`).join("")}
      ${val ? `<span class="small" style="color:var(--acc)">${h(val)}</span>` : ""}</div>${icona("chev", "chev")}</button>`;
};
// gli OpenGym fissi con gli stessi posti stanno in una riga sola ("06:00 – 16:00 · ogni ora"): toccandola si aprono gli orari
function htmlGruppiOpenGym(lista) {
  const min = (o) => Number(o.slice(0, 2)) * 60 + Number(o.slice(3, 5));
  const gruppi = [];
  lista.forEach((s) => {
    const k = `${s.tipoId}|${s.posti}|${s.postiAttesa ?? ""}`, u = gruppi[gruppi.length - 1];
    if (u && u.k === k) u.l.push(s); else gruppi.push({ k, l: [s] });
  });
  return gruppi.map((g) => {
    if (g.l.length < 3) return `<div class="lista">${g.l.map(rigaSlot).join("")}</div>`;
    const passi = g.l.slice(1).map((s, i) => min(s.ora) - min(g.l[i].ora)), pari = passi.every((x) => x === passi[0]);
    return `<details class="card convenzioni"><summary><b>${h(g.l[0].ora)} – ${h(g.l[g.l.length - 1].ora)}</b><span class="small muted">${g.l.length} orari${pari ? ` · ogni ${passi[0] === 60 ? "ora" : `${passi[0]} minuti`}` : ""} · ${testoPosti(g.l[0])}</span></summary><div class="lista">${g.l.map(rigaSlot).join("")}</div></details>`;
  }).join("");
}
schermi.gestPalinsesto = {
  titolo: "Palinsesto", tab: "oggi",
  pronto: () => !!S.cache.gp,
  carica: async () => { S.cache.gp = await api("gestionePalinsesto"); },
  html: () => {
    const g = S.cache.gp, attivi = slotAttivi();
    // giorno della settimana scelto (1 = lunedì … 7 = domenica): di base quello di oggi
    if (!S.cache.gpGiorno) S.cache.gpGiorno = new Date().getDay() || 7;
    const gs = S.cache.gpGiorno;
    const delGiorno = (d) => attivi.filter((s) => s.giorno === d).sort((a, b) => (a.ora < b.ora ? -1 : 1));
    const conCoach = (s) => !isOpenGym(tipoSlot(s).nome);
    const qui = delGiorno(gs), fissi = qui.filter(slotFisso), guidate = fissi.filter(conCoach), og = fissi.filter((s) => !conCoach(s)), speciali = qui.filter((s) => !slotFisso(s));
    return `${schedePalinsesto("gestPalinsesto")}
      <p class="small muted" style="margin:0">Le classi che si ripetono <b>ogni settimana</b>. Per cambiare una sola data usa il Calendario.</p>
      <div class="giorni">${[1, 2, 3, 4, 5, 6, 7].map((d) => { const n = delGiorno(d).filter((s) => slotFisso(s) && conCoach(s)).length; return `<button class="giorno" data-act="gpGiorno" data-g="${d}" aria-pressed="${d === gs}"><b style="font-size:20px">${GIORNI[d].slice(0, 3)}</b><small>${n} ${n === 1 ? "classe" : "classi"}</small></button>`; }).join("")}</div>
      <div class="riga tra"><h3>Ogni ${GIORNI[gs].toLowerCase()}</h3><button class="btn pri sm" data-act="modSlot" data-giorno="${gs}" ${g.tipi.length ? "" : "disabled"}>+ Classe</button></div>
      ${guidate.length ? `<div class="lista">${guidate.map(rigaSlot).join("")}</div>` : '<p class="vuoto">Nessuna classe con coach.</p>'}
      ${og.length ? `<h3>OpenGym</h3>${htmlGruppiOpenGym(og)}` : ""}
      ${speciali.length ? `<h3>Solo per un giorno o un periodo</h3><div class="lista">${speciali.map(rigaSlot).join("")}</div>` : ""}
      <div class="riga tra" style="margin-top:12px"><h3>Tipi di classe</h3><button class="btn sm" data-act="modTipo">+ Tipo</button></div>
      ${g.tipi.length ? `<details class="card convenzioni"><summary><b>${g.tipi.length} tipi</b><span class="small muted">Nome, colore, durata e posti di partenza</span></summary><div class="lista">${g.tipi.map((t) => `<button class="el" data-act="modTipo" data-id="${t._id}"><span aria-hidden="true" style="width:12px;height:12px;border-radius:50%;flex:none;background:${h(t.colore)}"></span><div class="cosa"><b>${h(t.nome)}</b><span class="small muted">${t.durata} minuti · ${testoPosti(t)}</span></div>${icona("chev", "chev")}</button>`).join("")}</div></details>` : '<p class="muted small">Crea prima i tipi di classe (es. WOD, Skill, Open Box).</p>'}`;
  },
};
// ── Ferie: coach assenti (sostituzioni) e giorni di chiusura del box ──
schermi.feriePalinsesto = {
  titolo: "Palinsesto", tab: "oggi",
  pronto: () => !!S.cache.gp,
  carica: async () => { S.cache.gp = await api("gestionePalinsesto"); },
  html: () => {
    const g = S.cache.gp, gruppi = {};
    slotAttivi().filter((s) => !isOpenGym(tipoSlot(s).nome)).forEach((s) => periodiVisibili(s).forEach((p) => {
      if (p.coachId === (s.coachId || "") || (s.dal && s.dal === s.al)) return; // una classe di un giorno con il suo coach non è una sostituzione
      const k = `${s.coachId}|${p.coachId}|${p.dal}|${p.al || ""}`;
      (gruppi[k] = gruppi[k] || { da: s.coachId, p, l: [] }).l.push(s);
    }));
    const sost = Object.values(gruppi).sort((a, b) => (a.p.dal < b.p.dal ? -1 : 1));
    const chiusure = g.chiusure.slice().sort((a, b) => (a.data < b.data ? -1 : 1));
    return `${schedePalinsesto("feriePalinsesto")}
      <p class="small muted" style="margin:0">Coach assenti e giorni in cui il box è chiuso.</p>
      ${g.periodi ? `<div class="riga tra"><h3>Coach assenti</h3><button class="btn pri sm" data-act="modSostituzione">+ Assenza</button></div>
      ${sost.length ? `<div class="lista">${sost.map((x) => `<button class="el" ${x.l.length === 1 ? `data-act="modSlot" data-id="${x.l[0]._id}"` : 'data-act="vediSostituzione"'} data-k="${h(x.l.map((s) => s._id).join(","))}"><div class="cosa"><b>${h(nomeCoachGp(x.da))} → ${h(nomeCoachGp(x.p.coachId))}</b><span class="small muted">${testoPeriodo(x.p)} · ${x.l.length === 1 ? `${h(tipoSlot(x.l[0]).nome)} di ${GIORNI[x.l[0].giorno].toLowerCase()} ${h(x.l[0].ora)}` : `${x.l.length} classi`}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="small muted" style="margin:0">Nessuna assenza in programma.</p>'}` : ""}
      <div class="riga tra" style="margin-top:12px"><h3>Box chiuso</h3><button class="btn pri sm" data-act="modChiusura">+ Chiusura</button></div>
      ${chiusure.length ? `<div class="lista">${chiusure.map((c) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(giornoLungo(c.data))}</b><span class="small muted">${h(c.nota || "")}</span></div><button class="btn sm bad" data-act="delChiusura" data-d="${c.data}">Togli</button></div>`).join("")}</div>` : '<p class="small muted" style="margin:0">Nessuna chiusura in programma.</p>'}`;
  },
};
azioni.vediSostituzione = (el) => {
  const l = el.dataset.k.split(",").map((id) => S.cache.gp.slots.find((s) => s._id === id)).filter(Boolean).sort((a, b) => a.giorno - b.giorno || (a.ora < b.ora ? -1 : 1));
  popup({ titolo: "Classi della sostituzione", corpo: `<p class="small muted" style="margin:0 0 8px">Per cambiarla o toglierla in una classe, toccala.</p><div class="lista">${l.map((s) => `<button class="el" data-act="modSlot" data-id="${s._id}"><div class="cosa"><b>${GIORNI[s.giorno]} ${h(s.ora)}</b><span class="small muted">${h(tipoSlot(s).nome)}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>` });
};
// periodi con un coach diverso (ferie, sostituzioni) ancora in corso o futuri
const periodiVisibili = (s) => (Array.isArray(s.coachPeriodi) ? s.coachPeriodi : []).filter((p) => !p.al || p.al >= oggi());
const testoPeriodo = (p) => (p.al ? (p.al === p.dal ? `il ${dataIt(p.dal)}` : `dal ${dataIt(p.dal)} al ${dataIt(p.al)}`) : `dal ${dataIt(p.dal)}`);
const opzioniCoach = (sel, vuoto) => `${vuoto ? `<option value="">${vuoto}</option>` : ""}${S.cache.gp.coach.map((c) => `<option value="${c._id}" ${sel === c._id ? "selected" : ""}>${h(c.nome)}</option>`).join("")}`;
azioni.modSostituzione = () => {
  popup({ titolo: "Coach assente", corpo: `<form class="form" data-form="sostituisciCoach">
    <label class="campo">Coach assente<select name="da" required>${opzioniCoach("", "Scegli…")}</select></label>
    <label class="campo">Le sue classi le fa<select name="a">${opzioniCoach("", "Da assegnare")}</select></label>
    <div class="date2 fondo"><label class="campo">Dal<input type="date" name="dal" value="${oggi()}" required></label><label class="campo">Al<input type="date" name="al"></label></div>
    <p class="small muted" style="margin:0">Lascia «Al» vuoto se vale sempre.</p>
    <p class="small muted">Vale per le classi che ha come coach fisso. Il cambio si vede nel palinsesto dei soci solo nei giorni scelti.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Applica</button></form>` });
};
moduliInvio.sostituisciCoach = async (f, d) => {
  if (!d.da) throw new Error("Scegli il coach assente.");
  if (d.da === d.a) throw new Error("Scegli un coach diverso.");
  const r = await api("sostituisciCoach", { da: d.da, a: d.a, dal: d.dal, al: d.al });
  chiudiPopup(); toast(r.classi ? `Sostituzione applicata a ${r.classi} ${r.classi === 1 ? "classe" : "classi"}` : "Nessuna classe di quel coach nel periodo"); tornaAlPalinsesto();
};
function htmlPeriodiSlot() {
  const lista = S.cache.gpPer || [];
  const coach = (id) => (S.cache.gp.coach.find((c) => c._id === id) || {}).nome || "—";
  return lista.length ? `<div class="lista">${lista.map((p, i) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(p.coachId ? coach(p.coachId) : "Da assegnare")}</b><span class="small muted">${testoPeriodo(p)}</span></div><button class="btn sm bad" type="button" data-act="togliPeriodo" data-i="${i}">Togli</button></div>`).join("")}</div>` : '<p class="small muted">Nessun periodo: vale sempre il coach qui sopra.</p>';
}
azioni.togliPeriodo = (el) => {
  S.cache.gpPer.splice(Number(el.dataset.i), 1);
  document.getElementById("periodiSlot").innerHTML = htmlPeriodiSlot();
};
azioni.aggiungiPeriodo = () => {
  const f = document.querySelector('form[data-form="salvaSlot"]');
  const err = f.querySelector(".errore");
  const dal = f.pDal.value, al = f.pAl.value;
  if (!dal) { err.textContent = "Scegli da quando vale il coach del periodo."; return; }
  if (al && al < dal) { err.textContent = "La fine del periodo è prima dell'inizio."; return; }
  err.textContent = "";
  S.cache.gpPer.push({ coachId: f.pCoach.value, dal, al });
  f.pDal.value = ""; f.pAl.value = "";
  document.getElementById("periodiSlot").innerHTML = htmlPeriodiSlot();
};
azioni.modTipo = (el) => {
  const t = (el.dataset.id && S.cache.gp.tipi.find((x) => x._id === el.dataset.id)) || { colore: "#ff6a00", durata: 60, posti: 18, postiAttesa: 2 };
  popup({ titolo: t._id ? "Modifica tipo" : "Nuovo tipo di classe", corpo: `<form class="form" data-form="salvaTipo"><input type="hidden" name="_id" value="${h(t._id || "")}">
    <label class="campo">Nome<input type="text" name="nome" value="${h(t.nome || "")}" required placeholder="es. WOD"></label>
    <label class="campo">Colore<input type="color" name="colore" value="${h(t.colore)}" style="height:50px;width:100%"></label>
    <div class="riga" style="flex-wrap:nowrap"><label class="campo" style="flex:1">Durata (min)<input type="number" name="durata" value="${t.durata}" min="15" step="5"></label><label class="campo" style="flex:1">Posti<input type="number" name="posti" value="${t.posti}" min="1"></label></div>
    <label class="campo">Posti in lista d'attesa <small>(vuoto = senza limite, 0 = niente coda)</small><input type="number" name="postiAttesa" value="${t.postiAttesa ?? ""}" min="0"></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.salvaTipo = async (f, d) => { await api("salvaTipo", { dati: { ...d, _id: d._id || undefined } }); chiudiPopup(); vai("gestPalinsesto"); };
azioni.gpGiorno = (el) => { S.cache.gpGiorno = Number(el.dataset.g); ridisegna(); };
// dal Calendario: una classe in più solo per quella data (evento, festa, recupero)
azioni.classeUnGiorno = (el) => esegui(el, async () => {
  S.cache.gp = await api("gestionePalinsesto");
  apriModuloSlot({ giorno: new Date(`${el.dataset.data}T12:00:00`).getDay() || 7, ora: "18:30", posti: "", dal: el.dataset.data, al: el.dataset.data });
});
azioni.modSlot = (el) => apriModuloSlot((el.dataset.id && S.cache.gp.slots.find((x) => x._id === el.dataset.id)) || { giorno: Number(el.dataset.giorno) || 1, ora: "18:30", posti: "" });
function apriModuloSlot(s) {
  const g = S.cache.gp;
  const ripete = s.dal && s.dal === s.al ? "giorno" : slotFisso(s) ? "sempre" : "periodo";
  // classe di un giorno: il coach di quel giorno è il suo coach, non una sostituzione
  const suo = ripete === "giorno" ? periodiVisibili(s).find((p) => p.dal <= s.dal && (!p.al || p.al >= s.dal)) : null;
  if (suo) s = { ...s, coachId: suo.coachId };
  // classe nuova: si parte dal tipo con coach più usato
  if (!s.tipoId) { const n = {}; slotAttivi().forEach((x) => { if (!isOpenGym(tipoSlot(x).nome)) n[x.tipoId] = (n[x.tipoId] || 0) + 1; }); s = { ...s, tipoId: Object.keys(n).sort((a, b) => n[b] - n[a])[0] || "" }; }
  S.cache.gpPer = periodiVisibili(s).filter((p) => p !== suo).map((p) => ({ ...p }));
  const og = isOpenGym((g.tipi.find((t) => t._id === s.tipoId) || g.tipi[0] || {}).nome);
  const futura = !s.dal || s.dal > oggi();
  popup({ titolo: s._id ? "Modifica classe" : "Nuova classe", full: true, corpo: `<form class="form" data-form="salvaSlot"><input type="hidden" name="_id" value="${h(s._id || "")}">
    <label class="campo">Tipo<select name="tipoId">${g.tipi.map((t) => `<option value="${t._id}" ${s.tipoId === t._id ? "selected" : ""}>${h(t.nome)}</option>`).join("")}</select></label>
    <label class="campo" id="campoCoachSlot" ${og ? "hidden" : ""}>Coach<select name="coachId"><option value="">Da assegnare</option>${g.coach.map((c) => `<option value="${c._id}" ${s.coachId === c._id ? "selected" : ""}>${h(c.nome)}</option>`).join("")}</select></label>
    <div class="date2 fondo"><label class="campo">Ora di inizio<input type="time" name="ora" value="${h(s.ora)}" required></label><label class="campo">Posti<input type="number" name="posti" value="${h(s.posti || "")}" min="1" inputmode="numeric" placeholder="come il tipo"></label></div>
    <label class="campo">Quando c'è<select name="ripete"><option value="sempre" ${ripete === "sempre" ? "selected" : ""}>Ogni settimana</option><option value="giorno" ${ripete === "giorno" ? "selected" : ""}>Solo un giorno</option><option value="periodo" ${ripete === "periodo" ? "selected" : ""}>Ogni settimana, ma solo in un periodo</option></select></label>
    <label class="campo" data-r="giorno">Data<input type="date" name="unica" value="${h(ripete === "giorno" ? s.dal : "")}"></label>
    ${s._id ? `<label class="campo" data-r="sempre periodo">Giorno<select name="giorno">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<option value="${d}" ${s.giorno === d ? "selected" : ""}>${GIORNI[d]}</option>`).join("")}</select></label>`
    : `<div class="campo" data-r="sempre periodo"><span>Giorni</span><div class="riga" style="gap:6px 14px;flex-wrap:wrap">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<label class="check"><input type="checkbox" name="g${d}" ${s.giorno === d ? "checked" : ""}><span>${GIORNI[d].slice(0, 3)}</span></label>`).join("")}</div></div>`}
    <div class="date2 fondo" data-r="periodo"><label class="campo">Dal<input type="date" name="dal" value="${h(s.dal || "")}"></label><label class="campo">Al <small>(vuoto = senza fine)</small><input type="date" name="al" value="${h(s.al || "")}"></label></div>
    <details class="card convenzioni"><summary><b>Altre opzioni</b><span class="small muted">Lista d'attesa${g.periodi ? ", coach diverso per un periodo" : ""}</span></summary>
      <label class="campo">Posti in lista d'attesa <small>(vuoto = come il tipo, 0 = nessuna)</small><input type="number" name="postiAttesa" value="${h(s.postiAttesa ?? "")}" min="0" inputmode="numeric"></label>
      ${g.periodi ? `<div class="stack" id="campoPeriodiSlot" style="gap:8px" ${og ? "hidden" : ""}><h3>Coach diverso per un periodo</h3><p class="small muted" style="margin:0">In quei giorni la classe la fa un altro coach, poi torna quello fisso. Se un coach manca in tutte le sue classi usa Ferie → Assenza.</p>
        <div id="periodiSlot">${htmlPeriodiSlot()}</div>
        <label class="campo">Coach<select name="pCoach">${opzioniCoach("", "Da assegnare")}</select></label>
        <div class="date2 fondo"><label class="campo">Dal<input type="date" name="pDal"></label><label class="campo">Al <small>(vuoto = sempre)</small><input type="date" name="pAl"></label></div>
        <button class="btn full" type="button" data-act="aggiungiPeriodo">Aggiungi periodo</button></div>` : ""}</details>
    <p class="small muted" id="riassuntoSlot" style="margin:0"></p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
    ${s._id ? `<button class="btn bad full" type="button" data-act="delSlot" data-id="${s._id}">Togli dal palinsesto</button>` : ""}</form>` });
  const f = document.querySelector('form[data-form="salvaSlot"]');
  // si vedono solo i campi che servono, e una frase dice che cosa succede salvando
  const aggiorna = () => {
    const r = f.ripete.value, senza = isOpenGym(f.tipoId.options[f.tipoId.selectedIndex].text);
    f.querySelectorAll("[data-r]").forEach((x) => { x.hidden = !x.dataset.r.split(" ").includes(r); });
    document.getElementById("campoCoachSlot").hidden = senza;
    const per = document.getElementById("campoPeriodiSlot");
    if (per) per.hidden = senza;
    const giorni = s._id ? [Number(f.giorno.value)] : [1, 2, 3, 4, 5, 6, 7].filter((d) => f[`g${d}`].checked);
    const elenco = giorni.map((d) => GIORNI[d].toLowerCase()).join(", ");
    document.getElementById("riassuntoSlot").textContent = r === "giorno" ? (f.unica.value ? `Vale solo ${giornoLungo(f.unica.value)}.` : "Scegli la data.")
      : !elenco ? "Scegli almeno un giorno."
      : `${s._id ? "La modifica vale per" : "La classe ci sarà"} ogni ${elenco}${r === "periodo" ? `${f.dal.value ? ` dal ${dataIt(f.dal.value)}` : ""}${f.al.value ? ` al ${dataIt(f.al.value)}` : ""}` : futura && s._id ? "" : s._id ? ". Per una sola data usa il Calendario" : ", da oggi in poi"}.`;
    if (s._id && Number(f.posti.value) > Number(s.posti || 0)) document.getElementById("riassuntoSlot").textContent += " Con più posti entra subito chi è in lista d'attesa e riceve la notifica.";
  };
  f.addEventListener("change", aggiorna);
  aggiorna();
}
moduliInvio.salvaSlot = async (f, d) => {
  const og = isOpenGym((S.cache.gp.tipi.find((t) => t._id === d.tipoId) || {}).nome);
  if (og) d.coachId = "";
  const vecchio = S.cache.gp.slots.find((x) => x._id === d._id) || {};
  let giorni = d._id ? [Number(d.giorno)] : [1, 2, 3, 4, 5, 6, 7].filter((x) => d[`g${x}`]);
  let dal = d.dal || "", al = d.al || "";
  if (d.ripete === "giorno") {
    if (!d.unica) throw new Error("Scegli la data.");
    giorni = [new Date(`${d.unica}T12:00:00`).getDay() || 7]; dal = d.unica; al = d.unica;
  } else if (d.ripete === "sempre") {
    // una classe già in corso tiene la sua data di inizio; una nuova parte da oggi (i giorni passati e i compensi non cambiano)
    dal = d._id ? (vecchio.dal && vecchio.dal <= oggi() ? vecchio.dal : "") : oggi(); al = "";
  } else {
    if (!dal && !al) throw new Error("Scegli le date del periodo.");
    if (dal && al && al < dal) throw new Error("La fine del periodo è prima dell'inizio.");
    if (!dal && !d._id) dal = oggi();
  }
  if (!giorni.length) throw new Error("Scegli almeno un giorno.");
  // un periodo compilato ma non ancora aggiunto si aggiunge da solo
  if (S.cache.gp.periodi && d.pDal) { if (d.pAl && d.pAl < d.pDal) throw new Error("La fine del periodo è prima dell'inizio."); S.cache.gpPer.push({ coachId: d.pCoach, dal: d.pDal, al: d.pAl }); }
  const dati = { _id: d._id || undefined, tipoId: d.tipoId, coachId: d.coachId, ora: d.ora, posti: d.posti, postiAttesa: d.postiAttesa, dal, al };
  if (S.cache.gp.periodi) {
    // si tengono anche i periodi già finiti (il server toglie quelli vecchi di oltre 2 mesi)
    const finiti = (Array.isArray(vecchio.coachPeriodi) ? vecchio.coachPeriodi : []).filter((p) => p.al && p.al < oggi());
    dati.coachPeriodi = og ? [] : [...finiti, ...(S.cache.gpPer || [])];
  }
  let entrati = 0;
  for (const giorno of giorni) entrati += Number((await api("salvaSlot", { dati: { ...dati, giorno } })).entrati) || 0;
  chiudiPopup(); toast(giorni.length > 1 ? `${giorni.length} classi aggiunte` : `Palinsesto aggiornato${entrati ? ` · ${entrati} ${entrati === 1 ? "persona entrata" : "persone entrate"} dalla lista d'attesa` : ""}`);
  tornaAlPalinsesto();
};
// si resta nella vista da cui si è partiti, con i dati nuovi
function tornaAlPalinsesto() { S.cache.gp = null; if (S.schermo === "oggi") S.cache.sPal = null; vai(["oggi", "feriePalinsesto"].includes(S.schermo) ? S.schermo : "gestPalinsesto"); }
azioni.delSlot = async (el) => {
  const id = el.dataset.id;
  if (!(await conferma("Togliere la classe?", "Da oggi non sarà più prenotabile. Lo storico resta.", "Togli", true))) return;
  await esegui(null, async () => { await api("eliminaSlot", { id }); tornaAlPalinsesto(); });
};
azioni.modChiusura = () => popup({ titolo: "Box chiuso", corpo: `<form class="form" data-form="salvaChiusura"><label class="campo">Data<input type="date" name="data" required min="${oggi()}"></label><label class="campo">Nota<input type="text" name="nota" placeholder="es. Natale"></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
moduliInvio.salvaChiusura = async (f, d) => { await api("salvaChiusura", d); chiudiPopup(); tornaAlPalinsesto(); };
azioni.delChiusura = (el) => esegui(el, async () => { await api("salvaChiusura", { data: el.dataset.d, elimina: true }); tornaAlPalinsesto(); });

// ── Altro ──
// voci di Altro in ordine alfabetico, con la ricerca (titolo e descrizione, senza accenti)
const normAltro = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function ordinaVociAltro(htmlVoci) {
  const t = document.createElement("template");
  t.innerHTML = htmlVoci;
  const titolo = (el) => normAltro((el.querySelector(".cosa b") || el).textContent.trim());
  return [...t.content.children].sort((a, b) => titolo(a).localeCompare(titolo(b), "it")).map((el) => el.outerHTML).join("");
}
function filtraAltro() {
  const q = normAltro(S.cache.qAltro).trim();
  const voci = [...document.querySelectorAll("#listaAltro > .el")];
  let n = 0;
  voci.forEach((el) => { const ok = !q || normAltro(el.textContent).includes(q); el.hidden = !ok; if (ok) n += 1; });
  const v = document.getElementById("altroVuoto"); if (v) v.hidden = n > 0;
}
schermi.altro = {
  titolo: "Altro", tab: "altro",
  dopo: () => {
    S.cache.daCockpit = null;
    S.cache.qAltro = "";
    const c = document.getElementById("cercaAltro");
    if (c) c.addEventListener("input", () => { S.cache.qAltro = c.value; filtraAltro(); });
  },
  html: () => `${htmlCerca("cercaAltro", "Cerca in Altro", "", "margin-bottom:10px")}
    <div class="lista" id="listaAltro">${ordinaVociAltro(`
      ${puo("cassa") ? `<button class="el" data-act="vai" data-to="cassa"><span class="elIco">${icona("euro")}</span><div class="cosa"><b>Cassa</b><span class="small muted">Vendite, ricevute, totali e annullamenti</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("cassa") ? `<button class="el" data-act="vai" data-to="rate"><span class="elIco">${icona("euro")}</span><div class="cosa"><b>Rate da incassare</b><span class="small muted">Abbonamenti a rate: rate scadute, utenti bloccati, prossime scadenze</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("cassa") ? `<button class="el" data-act="vai" data-to="ricontatti"><span class="elIco">${icona("users")}</span><div class="cosa"><b>Soci da ricontattare</b><span class="small muted">Chi non ha rinnovato: WhatsApp, chiamate e messaggio automatico</span></div>${icona("chev", "chev")}</button>` : ""}
      <a class="el" href="https://www.grossbox.app/guida-coach.html" target="_blank" rel="noopener" style="text-decoration:none"><span class="elIco">${icona("clip")}</span><div class="cosa"><b>Guida per i coach</b><span class="small muted">Come usare l'area staff, con le domande frequenti</span></div>${icona("chev", "chev")}</a>
      <button class="el" data-act="vai" data-to="${puo("qualificheStaff") ? "qualificheStaff" : "qualifiche"}"><span class="elIco">${icona("medaglia")}</span><div class="cosa"><b>${puo("qualificheStaff") ? "Qualifiche coach" : "Le mie qualifiche"}</b><span class="small muted">Tesseramento FIPE, corso DAE e certificazioni</span></div>${icona("chev", "chev")}</button>
      ${puo("classifica") ? `<button class="el" data-act="vai" data-to="classifica"><span class="elIco">${icona("trofeo")}</span><div class="cosa"><b>Classifica e badge</b><span class="small muted">Presenze dell'anno, livelli, premi da consegnare</span></div>${icona("chev", "chev")}</button>` : ""}
      <button class="el" data-act="vai" data-to="${puo("distributore") ? "distributoreGestione" : "distributore"}"><span class="elIco">${icona("distributore")}</span><div class="cosa"><b>Distributore</b><span class="small muted">${puo("distributore") ? "Collegamento, spirali e giacenze, ordini e rimborsi" : "Compra dal distributore con l'app"}</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="gare"><span class="elIco">${icona("trofeo")}</span><div class="cosa"><b>GrossCompetition</b><span class="small muted">${puo("gare") ? "Crea le gare, iscritti, giudici, score, classifica TV e Utenti Gare" : "Gare del box: classifica e score da giudice"}</span></div>${icona("chev", "chev")}</button>
      ${puo("gare") ? `<button class="el" data-act="vai" data-to="rower"><span class="elIco">${icona("erg")}</span><div class="cosa"><b>GrossErg</b><span class="small muted">Raspberry degli erg: batterie (di gara o libere), WOD TV live, risultati</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("richiesteSito") ? `<button class="el" data-act="vai" data-to="richiesteSito"><span class="elIco">${icona("campana")}</span><div class="cosa"><b>Richieste dal sito</b><span class="small muted">Chi lascia i suoi dati nei moduli di asdgrossbox.com: chiama, WhatsApp, stato e note</span></div>${S.richiesteNuove ? `<span class="badge bad">${S.richiesteNuove}</span>` : ""}${icona("chev", "chev")}</button>` : ""}
      ${puo("modUtenti") ? `<button class="el" data-act="vai" data-to="daApprovare"><span class="elIco">${icona("users")}</span><div class="cosa"><b>Nuovi iscritti da approvare</b><span class="small muted">Chi si è registrato dall'app: prenota e acquista solo dopo l'approvazione</span></div>${S.daApprovare ? `<span class="badge warn">${S.daApprovare}</span>` : ""}${icona("chev", "chev")}</button>` : ""}
      ${puo("certificati") ? `<button class="el" data-act="vai" data-to="certVerifica"><span class="elIco">${icona("certOk")}</span><div class="cosa"><b>Certificati da verificare</b><span class="small muted">Certificati medici caricati dagli utenti</span></div>${S.certDaVerificare ? `<span class="badge warn">${S.certDaVerificare}</span>` : ""}${icona("chev", "chev")}</button>` : ""}
      ${puo("cassa") ? `<button class="el" data-act="vai" data-to="tesseramenti"><span class="elIco">${icona("euro")}</span><div class="cosa"><b>Tesseramenti da incassare</b><span class="small muted">Chi ha l'abbonamento ma non il tesseramento dell'anno: incasso e proroghe</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("certificati") ? `<button class="el" data-act="vai" data-to="scadenze"><span class="elIco">${icona("sveglia")}</span><div class="cosa"><b>Scadenze</b><span class="small muted">Certificati, tesseramenti e abbonamenti</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("news") ? `<button class="el" data-act="vai" data-to="newsStaff"><span class="elIco">${icona("news")}</span><div class="cosa"><b>News</b><span class="small muted">Pubblica avvisi e novità, anche in homepage</span></div>${icona("chev", "chev")}</button>` : ""}
      <button class="el" data-act="vai" data-to="raccolta"><span class="elIco">${icona("riciclo")}</span><div class="cosa"><b>Raccolta differenziata</b><span class="small muted">Calendario ETRA del box e notifica la sera prima con i rifiuti da esporre</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="vai" data-to="notificheStaff"><span class="elIco">${icona("campana")}</span><div class="cosa"><b>Notifiche staff</b><span class="small muted">${puo("notificheStaffTutti") ? "Chi riceve quali notifiche: tabella di scelta" : "Quali avvisi ricevere nell'app"}</span></div>${icona("chev", "chev")}</button>
      ${puo("news") ? `<button class="el" data-act="vai" data-to="notifiche"><span class="elIco">${icona("campana")}</span><div class="cosa"><b>Notifiche utenti</b><span class="small muted">Avvisi a tutti, canali delle notifiche (app, email, WhatsApp) e promemoria di rinnovo</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("box") ? `<button class="el" data-act="vai" data-to="box"><span class="elIco">${icona("lampadina")}</span><div class="cosa"><b>Domotica Box</b><span class="small muted">Luci, finestre, riscaldamento, condizionatori, temperature e consumi</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("statistiche") ? `<button class="el" data-act="vai" data-to="statistiche"><span class="elIco">${icona("grafico")}</span><div class="cosa"><b>Statistiche</b><span class="small muted">Vendite, utenti attivi, scadenze e proiezioni</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("statistiche") ? `<button class="el" data-act="vai" data-to="ritmo"><span class="elIco">${icona("grafico")}</span><div class="cosa"><b>Ritmo dei soci</b><span class="small muted">Quanto si allena ogni socio: pronti per l'Open, in calo, da far recuperare</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("statistiche") ? `<button class="el" data-act="vai" data-to="usoApp"><span class="elIco">${icona("cellulare")}</span><div class="cosa"><b>Chi usa l'app</b><span class="small muted">Chi ha fatto l'accesso, da quale dispositivo e quando l'ha usata</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("porta") ? `<button class="el" data-act="vai" data-to="accessi"><span class="elIco">${icona("porta")}</span><div class="cosa"><b>Porta d'ingresso</b><span class="small muted">${puo("impPorta") ? "Accessi (codice, QR, app, codici vecchi), collegamento e apertura dall'app" : "Tutti gli ingressi: codice, QR, app e codici vecchi"}</span></div>${icona("chev", "chev")}</button>` : ""}
      ${admin() ? `<button class="el" data-act="vai" data-to="contabilita"><span class="elIco">${icona("grafico")}</span><div class="cosa"><b>Contabilità</b><span class="small muted">Entrate, uscite, conti, budget ed eventi del gestionale</span></div>${icona("chev", "chev")}</button>` : ""}
      ${admin() ? `<button class="el" data-act="vai" data-to="fatture"><span class="elIco">${icona("euro")}</span><div class="cosa"><b>Fatture elettroniche</b><span class="small muted">Fatture dell'associazione: file per il portale, copia PDF e IVA da versare</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("rendiconti") ? `<button class="el" data-act="vai" data-to="rendiconti"><span class="elIco">${icona("rendiconto")}</span><div class="cosa"><b>Rendiconti staff</b><span class="small muted">Ore di classi e personal di ogni coach, compenso e PDF</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("wellhub") ? `<button class="el" data-act="vai" data-to="wellhub"><span class="elIco">${icona("pass")}</span><div class="cosa"><b>Wellhub</b><span class="small muted">Prenotazioni e check-in dei clienti Wellhub</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("spazio") ? `<button class="el" data-act="vai" data-to="spazio"><span class="elIco">${icona("database")}</span><div class="cosa"><b>Spazio dati</b><span class="small muted">Quanto è pieno il database del piano Wix</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("aspetto") ? `<button class="el" data-act="vai" data-to="aspetto"><span class="elIco">${icona("immagine")}</span><div class="cosa"><b>Logo e icone</b><span class="small muted">Logo dell'app, favicon e icona della schermata Home</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("piani") ? `<button class="el" data-act="vai" data-to="piani"><span class="elIco">${icona("euro")}</span><div class="cosa"><b>Abbonamenti e prezzi</b><span class="small muted">Piani, tesseramento</span></div>${icona("chev", "chev")}</button>` : ""}
      ${admin() ? `<button class="el" data-act="vai" data-to="regali"><span class="elIco">${icona("regalo")}</span><div class="cosa"><b>Regali di compleanno</b><span class="small muted">Accendi l'estrazione, scorte, premi usciti e da consegnare</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("fipe") ? `<button class="el" data-act="vai" data-to="fipe"><span class="elIco">${icona("medaglia")}</span><div class="cosa"><b>Tesseramento FIPE</b><span class="small muted">Robot del portale FIPE: tessere fatte, da pagare nel Carrello, da controllare</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("documenti") ? `<button class="el" data-act="vai" data-to="documenti"><span class="elIco">${icona("scudo")}</span><div class="cosa"><b>Regolamento e privacy</b><span class="small muted">Testi e versioni</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("impostazioni") ? `<button class="el" data-act="vai" data-to="impostazioni"><span class="elIco">${icona("regola")}</span><div class="cosa"><b>Impostazioni</b><span class="small muted">Dati della società</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("regole") ? `<button class="el" data-act="vai" data-to="regole"><span class="elIco">${icona("cal")}</span><div class="cosa"><b>Regole ingresso</b><span class="small muted">Prenotazioni, disdette e giorni per entrare con l'abbonamento scaduto</span></div>${icona("chev", "chev")}</button>` : ""}
      ${admin() ? `<button class="el" data-act="vai" data-to="chiavi"><span class="elIco">${icona("chiave")}</span><div class="cosa"><b>Chiavi e accessi</b><span class="small muted">Chiave Shelly, password del portale FIPE, sessione del distributore: stato e rinnovo</span></div>${icona("chev", "chev")}</button>` : ""}
      ${puo("accessiStaff") ? `<button class="el" data-act="vai" data-to="accessiStaff"><span class="elIco">${icona("chiave")}</span><div class="cosa"><b>Accessi dello staff</b><span class="small muted">Ruoli e accessi di admin, segreteria e coach</span></div>${icona("chev", "chev")}</button>
      <button class="el" data-act="nuovoUtente" data-staff="1"><span class="elIco">${icona("userPiu")}</span><div class="cosa"><b>Nuovo membro dello staff</b><span class="small muted">${admin() ? "Coach, segreteria, admin" : "Coach, segreteria"}</span></div>${icona("chev", "chev")}</button>` : ""}
    `)}</div>
    <p class="vuoto" id="altroVuoto" hidden>Nessuna voce trovata.</p>
    ${htmlBio()}
    <div class="card"><h3>La tua password</h3><button class="btn full" data-act="mostraCambioPw">Cambia password</button><form class="form" data-form="password" hidden><label class="campo">Password attuale<input type="password" name="attuale" autocomplete="current-password" required></label><label class="campo">Nuova password <small>(almeno 8 caratteri)</small><input type="password" name="nuova" minlength="8" autocomplete="new-password" required></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva la nuova password</button><button class="btn ghost full" type="button" data-act="annullaCambioPw">Annulla</button></form></div>
    <button class="btn full" data-act="cambiaArea" data-area="socio">Area utenti</button>
    <button class="btn bad full" data-act="esci">Esci</button>
    ${htmlVersioneApp()}`,
};
// versione dei file dell'app in uso (e, nell'app iPhone/Android, lo stato dell'aggiornamento automatico)
function htmlVersioneApp() {
  let v = window.GB_LOCALE || "";
  try { v = v || new URL(import.meta.url).searchParams.get("v") || ""; } catch (e) { /* niente */ }
  let extra = "";
  try {
    const L = localStorage, pr = L.getItem("gbAggPronto"), er = L.getItem("gbAggErrore");
    if (window.GB_LOCALE && pr && pr !== window.GB_LOCALE) extra += ` · pronta ${h(pr)}`;
    if (window.GB_LOCALE && er) extra += `<br>Ultimo errore di aggiornamento: ${h(er)}`;
  } catch (e) { /* niente */ }
  return `<p class="tiny muted" style="text-align:center;margin:4px 0 0">Versione ${h(v)}${window.GB_LOCALE ? " (app)" : ""}${extra}</p>`;
}

// ── Raccolta differenziata: calendario ETRA di Rubano (zona A/B) + servizi aggiuntivi per le aziende ──
const RD_COL = { S: "#8a929c", C: "#2f7fd1", P: "#f2c200", V: "#3f8f37", U: "#8a5a44", R: "#9bc46a" };
const GG_RD = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
const MESI_RD = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const ggRd = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay();
const giornoRd = (iso, oggiIso) => {
  const dom = new Date(`${oggiIso}T12:00:00Z`); dom.setUTCDate(dom.getUTCDate() + 1);
  if (iso === oggiIso) return "Oggi";
  if (iso === dom.toISOString().slice(0, 10)) return "Domani";
  return GG_RD[ggRd(iso)];
};
const chipRd = (c, tipi, extra) => `<span class="rdChip${extra ? " rdExtra" : ""}" style="--c:${RD_COL[c]}" title="${h(tipi[c].nome)}${extra ? " (servizio aggiuntivo aziende)" : ""}"><span class="rdIco" aria-hidden="true">${tipi[c].ico}</span>${h(tipi[c].nome)}${extra ? '<span class="rdAgg">agg.</span>' : ""}</span>`;
const chipsRd = (g, tipi) => g.tutti.map((c) => chipRd(c, tipi, g.extra.includes(c))).join("");
schermi.raccolta = {
  titolo: "Raccolta differenziata", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.rd = await api("raccolta"); },
  html: () => {
    const r = S.cache.rd, t = r.tipi;
    const prossimo = r.giorni.find((g) => g.data > r.oggi);
    const dom = new Date(`${r.oggi}T12:00:00Z`); dom.setUTCDate(dom.getUTCDate() + 1);
    const domani = dom.toISOString().slice(0, 10);
    const stasera = prossimo && prossimo.data === domani;
    const fineIt = `${Number(r.fine.slice(8, 10))} ${MESI_RD[Number(r.fine.slice(5, 7)) - 1]} ${r.fine.slice(0, 4)}`;
    const giorniFine = Math.round((Date.parse(`${r.fine}T12:00:00Z`) - Date.parse(`${r.oggi}T12:00:00Z`)) / 86400000);
    let mese = "";
    const righe = r.giorni.filter((g) => g.data >= r.oggi).map((g) => {
      const m = g.data.slice(0, 7);
      const testa = m !== mese ? `<li class="rdMese">${MESI_RD[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}</li>` : "";
      mese = m;
      const qd = giornoRd(g.data, r.oggi);
      return `${testa}<li class="rdRiga${g.data === domani ? " rdDomani" : ""}"><div class="rdData"><b>${h(qd)}</b><span>${Number(g.data.slice(8, 10))}/${g.data.slice(5, 7)}</span></div><div class="rdChips">${chipsRd(g, t)}</div></li>`;
    }).join("");
    return `<style>
      .rdChips{display:flex;flex-wrap:wrap;gap:6px}
      .rdChip{display:inline-flex;align-items:center;gap:6px;padding:5px 10px 5px 6px;border-radius:999px;font-size:13px;font-weight:600;background:color-mix(in srgb, var(--c) 18%, transparent);border:1.5px solid color-mix(in srgb, var(--c) 70%, transparent)}
      .rdIco{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:color-mix(in srgb, var(--c) 35%, transparent);font-size:13px}
      .rdExtra{border-style:dashed}
      .rdAgg{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;opacity:.75;margin-left:2px}
      .rdLista{list-style:none;margin:0;padding:0}
      .rdMese{font-family:var(--display);text-transform:uppercase;letter-spacing:.04em;font-size:12px;color:var(--acc,#ff6a00);padding:14px 2px 6px}
      .rdRiga{display:flex;gap:12px;align-items:center;padding:10px 2px;border-top:1px solid var(--line,#2a2a2a)}
      .rdMese + .rdRiga{border-top:0}
      .rdData{width:92px;flex:none;display:flex;flex-direction:column;line-height:1.2}
      .rdData span{font-size:12px;color:var(--muted,#999);font-variant-numeric:tabular-nums}
      .rdDomani{background:color-mix(in srgb, var(--acc,#ff6a00) 10%, transparent);border-radius:10px;padding-left:8px;padding-right:8px}
      .rdZone{display:flex;gap:6px}
    </style>
    <div class="card" style="gap:10px">
      <div class="riga tra"><h3 style="margin:0">${stasera ? "Stasera esponi" : "Prossima raccolta"}</h3><span class="badge">Zona ${h(r.zona)}${r.aggiuntivo ? " + aziende" : ""}</span></div>
      ${prossimo ? `<span class="small muted">${stasera ? "Raccolta di domani" : `${h(giornoRd(prossimo.data, r.oggi))} ${Number(prossimo.data.slice(8, 10))}/${prossimo.data.slice(5, 7)}: esponi la sera prima`}</span><div class="rdChips">${chipsRd(prossimo, t)}</div>` : `<span class="small">Nessuna raccolta nel calendario caricato.</span>`}
      ${giorniFine <= 30 ? `<span class="small" style="color:var(--warn)">Il calendario caricato finisce il ${fineIt}: serve il PDF ETRA nuovo per continuare.</span>` : ""}
    </div>
    <div class="card" style="gap:4px">
      <div class="riga tra"><h3 style="margin:0">Calendario</h3><span class="tiny muted">fino al ${fineIt}</span></div>
      <span class="tiny muted">Bordo tratteggiato e "agg." = raccolta in più del servizio ETRA per le aziende.</span>
      <ul class="rdLista">${righe || '<li class="small muted">Nessuna data.</li>'}</ul>
    </div>
    <div class="card" style="gap:10px">
      <h3 style="margin:0">Notifica</h3>
      <span class="small">La sera prima alle 18 arriva una notifica con i rifiuti da esporre. La ricevono le persone spuntate su "Raccolta differenziata" in Notifiche staff.</span>
      <span class="small muted">Ultimo invio: ${r.ultimoInvio ? `${Number(r.ultimoInvio.slice(8, 10))}/${r.ultimoInvio.slice(5, 7)} alle 18` : "nessuno"}</span>
      <div class="riga" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="vai" data-to="notificheStaff">Chi la riceve</button><button class="btn sm" data-act="rdProva">Mandami una prova</button></div>
    </div>
    ${admin() ? `<div class="card" style="gap:10px">
      <h3 style="margin:0">Impostazioni</h3>
      <div class="riga tra" style="gap:10px"><span class="small"><b>Zona</b></span><div class="rdZone">${["A", "B"].map((z) => `<button class="btn sm${r.zona === z ? " pri" : ""}" data-act="rdZona" data-z="${z}" aria-pressed="${r.zona === z}">Zona ${z}</button>`).join("")}</div></div>
      <label class="riga tra" style="gap:10px;cursor:pointer"><span class="small"><b>Servizi aggiuntivi aziende</b><br><span class="muted">Carta e vetro il giovedì, plastica il martedì, secco ogni due settimane</span></span><input type="checkbox" data-act="rdAgg" ${r.aggiuntivo ? "checked" : ""} style="width:24px;height:24px;accent-color:var(--acc,#ff6a00);flex:none"></label>
      <span class="tiny muted">Via Pitagora 16H è in zona B nell'elenco delle vie del calendario ETRA 2026.</span>
    </div>` : ""}
    <p class="tiny muted" style="text-align:center">Fonte: ${h(r.fonte.base)} e ${h(r.fonte.aggiuntivo)}.</p>`;
  },
};
const rdSalva = (el, dati) => esegui(el, async () => { S.cache.rd = await api("raccolta", dati); ridisegna(); toast("Calendario aggiornato"); });
azioni.rdZona = (el) => { if (el.dataset.z !== S.cache.rd.zona) rdSalva(el, { zona: el.dataset.z }); };
azioni.rdAgg = (el) => { const on = !S.cache.rd.aggiuntivo; setTimeout(() => { el.checked = on; }, 0); rdSalva(el, { aggiuntivo: on }); };
azioni.rdProva = (el) => esegui(el, async () => { S.cache.rd = await api("raccolta", { prova: true }); toast("Notifica di prova inviata al tuo telefono"); });

// ── Accessi dello staff: l'admin decide cosa può fare ogni coach e segreteria ──
// gruppi delle voci nella matrice (le voci nuove non elencate finiscono in "Altro")
const GRUPPI_ACC = [
  ["Menu in basso", ["utenti", "cassa", "pt", "wod", "cockpit"]],
  ["Cockpit: cosa vede", ["ckSoci", "ckRicontatti", "ckRate", "ckIncassi", "ckSalute"]],
  ["Utenti e abbonamenti", ["modUtenti", "certificati", "sospensioni", "gestioneAbbonamenti", "annullaRicevute"]],
  ["Palinsesto", ["modPalinsesto"]],
  ["Amministrazione", ["rendiconti", "piani", "fipe", "documenti", "impostazioni", "regole", "aspetto", "wellhub", "spazio", "impNotifiche", "notificheStaffTutti", "impPorta", "distributoreAvanzato", "accessiStaff"]],
];
schermi.accessiStaff = {
  titolo: "Accessi dello staff", tab: "altro", indietro: "altro",
  carica: async () => {
    const [p, d] = await Promise.all([api("permessiStaff"), api("domoticaUtenti", { q: S.cache.qDomo || "" }).catch(() => null)]);
    S.cache.perm = p; S.cache.domU = d;
  },
  dopo: () => {
    const c = document.getElementById("cercaDomo");
    if (!c) return;
    let t = null;
    c.addEventListener("input", () => {
      S.cache.qDomo = c.value;
      clearTimeout(t);
      t = setTimeout(async () => {
        const q = S.cache.qDomo;
        try { const r = await api("domoticaUtenti", { q }); if (q !== S.cache.qDomo) return; S.cache.domU = r; } catch (e) { return; }
        const box = document.getElementById("domoTrovati"); if (box) box.innerHTML = htmlDomoTrovati();
      }, 300);
    });
  },
  html: () => {
    const p = S.cache.perm;
    if (!p.staff.length) return '<p class="vuoto">Nessun membro dello staff.</p>';
    const usati = new Set(GRUPPI_ACC.flatMap(([, k]) => k));
    const gruppi = [...GRUPPI_ACC.map(([g, ks]) => [g, ks.map((k) => p.catalogo.find((c) => c.k === k)).filter(Boolean)]), ["Altro", p.catalogo.filter((c) => !usati.has(c.k))]].filter(([, v]) => v.length);
    const intest = p.staff.map((u) => `<th scope="col" class="nmCol"><button class="nmPers" data-act="ruoloStaff" data-id="${h(u._id)}" title="Ruolo e accessi di ${h(u.nome)}"><span class="nmNome">${h(u.nome)}</span><span class="nmRuolo">${h(RUOLI[u.ruolo] || u.ruolo)} ▾${u.personalizzati ? " ✱" : ""}</span></button></th>`).join("");
    const cella = (u, c) => {
      if (u.ruolo === "admin") return `<td class="nmCella"><input type="checkbox" class="nmChk" checked disabled aria-label="${h(c.nome)}: ${h(u.nome)} ${h(u.cognome)} (admin: sempre)" title="L'admin ha sempre accesso a tutto"></td>`;
      const on = !!u.permessi[c.k], diverso = on !== !!c[u.ruolo], mio = u.io && !admin();
      return `<td class="nmCella${diverso ? " nmDiv" : ""}"><input type="checkbox" class="nmChk" data-act="accToggle" data-id="${h(u._id)}" data-k="${h(c.k)}" ${on ? "checked" : ""} ${mio ? "disabled" : ""} aria-label="${h(c.nome)}: ${h(u.nome)} ${h(u.cognome)}" title="${diverso ? "Diverso dal ruolo" : "Come il ruolo"}"></td>`;
    };
    const righe = gruppi.map(([g, voci]) => `<tr class="nmGruppo"><th scope="colgroup">${h(g)}</th><td colspan="${p.staff.length}"></td></tr>` + voci.map((c) => `<tr><th scope="row" class="nmTipo"><b>${h(c.nome)}</b><span>${h(c.desc)}</span></th>${p.staff.map((u) => cella(u, c)).join("")}</tr>`).join("")).join("");
    return `<button class="btn pri full" data-act="nuovoUtente" data-staff="1" style="margin-bottom:10px">+ Aggiungi allo staff</button>
      <p class="small muted">Spunta cosa può vedere e fare ogni coach e segreteria: le modifiche valgono subito. Si parte dagli accessi del ruolo; l'admin ha sempre accesso a tutto. Tocca un nome per cambiare il ruolo (Admin, Segreteria, Coach) o toglierlo dallo staff. Chi diventa coach compare qui da solo.</p>
      <div class="nmWrap"><table class="nmTab"><thead><tr><th class="nmTipo" scope="col"><span>Menu e funzioni</span></th>${intest}</tr></thead><tbody>${righe}</tbody></table></div>
      <p class="tiny muted" style="margin-top:8px">Bordo arancione = diverso dal ruolo; ✱ = persona con accessi personalizzati. Nell'app della persona il menu si aggiorna alla prossima apertura.</p>
      ${htmlDomoticaUtenti()}`;
  },
};
// ── Domotica Box per gli utenti: soci che possono usare la Domotica Box dalla loro app (Altro → Domotica Box) ──
function htmlDomoTrovati() {
  const d = S.cache.domU, q = String(S.cache.qDomo || "").trim();
  if (!d || q.length < 2) return "";
  if (!d.trovati || !d.trovati.length) return '<p class="small muted" style="margin:0">Nessun utente trovato.</p>';
  return `<div class="lista">${d.trovati.map((u) => `<button class="el" data-act="domoAggiungi" data-id="${h(u._id)}" data-nome="${h(u.nome)}"><div class="cosa"><b>${h(u.nome)}</b>${u.email ? `<span class="small muted">${h(u.email)}</span>` : ""}</div><span class="badge ok">+ Aggiungi</span></button>`).join("")}</div>`;
}
function htmlDomoticaUtenti() {
  const d = S.cache.domU;
  if (!d) return "";
  const lista = d.utenti.length
    ? `<div class="lista">${d.utenti.map((u) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(u.nome)}</b>${u.disattivo ? '<span class="small muted">Account disattivato</span>' : ""}</div><button class="btn sm bad" data-act="domoTogli" data-id="${h(u._id)}" data-nome="${h(u.nome)}">Togli</button></div>`).join("")}</div>`
    : '<p class="small muted" style="margin:0">Nessun utente per ora.</p>';
  return `<div class="card" style="gap:10px;margin-top:16px">
    <div class="riga tra"><h3 style="margin:0">Domotica Box per gli utenti</h3><span class="badge">${d.utenti.length}</span></div>
    <span class="small muted">Gli utenti aggiunti qui trovano Domotica Box in Altro, nella loro app: luci, finestre, Riscaldamento Box, condizionatori, luce del distributore, temperature e consumi. Ricevono una notifica e il menu compare alla prossima apertura dell'app. Per lo staff vale la riga Domotica Box della tabella.</span>
    ${lista}
    ${htmlCerca("cercaDomo", "Cerca un utente da aggiungere", S.cache.qDomo || "")}
    <div id="domoTrovati">${htmlDomoTrovati()}</div>
  </div>`;
}
const ridisegnaFermo = () => { const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
azioni.domoAggiungi = (el) => esegui(el, async () => {
  S.cache.domU = await api("domoticaUtente", { utenteId: el.dataset.id, on: true, q: S.cache.qDomo || "" });
  ridisegnaFermo();
  toast(`${el.dataset.nome} ora può usare la Domotica Box`);
});
azioni.domoTogli = async (el) => {
  if (!(await conferma("Togliere l'accesso?", `${el.dataset.nome} non vedrà più Domotica Box nella sua app.`, "Togli", true))) return;
  await esegui(el, async () => {
    S.cache.domU = await api("domoticaUtente", { utenteId: el.dataset.id, on: false, q: S.cache.qDomo || "" });
    ridisegnaFermo();
    toast("Accesso alla Domotica Box tolto");
  });
};
// ruolo di una persona dello staff (tocco sul nome nella matrice)
azioni.ruoloStaff = (el) => {
  const u = S.cache.perm.staff.find((x) => x._id === el.dataset.id);
  if (!u) return;
  const ruoli = [["admin", "Admin", "Accesso a tutto, sempre"], ["segreteria", "Segreteria", "Parte dagli accessi della segreteria"], ["coach", "Coach", "Parte dagli accessi dei coach"], ["socio", "Utente", "Esce dallo staff e torna un utente normale"]];
  const blocca = (k) => u.io || ((k === "admin" || u.ruolo === "admin") && !admin());
  popup({ titolo: `${u.nome} ${u.cognome}`, corpo: `<p class="small muted" style="margin:0 0 10px">Ruolo attuale: <b>${h(RUOLI[u.ruolo] || u.ruolo)}</b>${u.io ? ". Il tuo ruolo lo può cambiare solo un altro admin." : ""}</p>
    <div class="stack" style="gap:8px">${ruoli.map(([k, n, d]) => `<button class="btn full ${u.ruolo === k ? "pri" : ""}" style="flex-direction:column;gap:2px;padding:10px" data-act="salvaRuoloStaff" data-id="${h(u._id)}" data-r="${k}" ${u.ruolo === k || blocca(k) ? "disabled" : ""}><span>${n}${u.ruolo === k ? " · attuale" : ""}</span><span class="tiny" style="font-weight:400">${d}</span></button>`).join("")}</div>
    ${u.ruolo !== "admin" ? `<button class="btn ghost full" style="margin-top:12px" data-act="vai" data-to="accessiPersona" data-id="${h(u._id)}">Accessi di ${h(u.nome)} uno per uno</button>` : ""}
    ${u.io || admin() || u.ruolo !== "admin" ? `<form class="form" data-form="aliasStaff" style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px"><input type="hidden" name="utenteId" value="${h(u._id)}">
      <label class="campo">Alias nelle classi (palinsesto e WOD TV)<input type="text" name="alias" maxlength="20" autocomplete="off" placeholder="Vuoto = ${h(u.nome)}" value="${h(u.alias || "")}"></label>
      <p class="errore" role="alert"></p><button class="btn full" type="submit">Salva alias</button></form>` : ""}` });
};
moduliInvio.aliasStaff = async (f, d) => {
  const u = S.cache.perm.staff.find((x) => x._id === d.utenteId);
  const r = await api("aliasStaff", { utenteId: d.utenteId, alias: d.alias || "" });
  if (u) u.alias = r.alias;
  if (u && u.io && S.utente) S.utente.alias = r.alias;
  chiudiPopup(); toast(r.alias ? `Alias salvato: ${r.alias}` : `Alias tolto: nelle classi c'è ${u ? u.nome : "il nome"}`);
};
azioni.salvaRuoloStaff = async (el) => {
  const u = S.cache.perm.staff.find((x) => x._id === el.dataset.id), r = el.dataset.r;
  if (!u) return;
  if (r === "socio" && !(await conferma("Togliere dallo staff?", `${u.nome} ${u.cognome} torna un utente normale: non vede più l'area staff e i suoi accessi personalizzati si azzerano.`, "Togli dallo staff", true))) return;
  await esegui(el, async () => {
    await api("cambiaRuoloStaff", { utenteId: u._id, ruolo: r });
    chiudiPopup();
    toast(r === "socio" ? `${u.nome} non è più nello staff` : `${u.nome} ora è ${RUOLI[r]}`);
    S.cache.perm = await api("permessiStaff"); S.cache.soci = null;
    const w = document.querySelector(".nmWrap"), x = w ? w.scrollLeft : 0, y = window.scrollY;
    ridisegna();
    const w2 = document.querySelector(".nmWrap"); if (w2) w2.scrollLeft = x; window.scrollTo(0, y);
  });
};
azioni.accToggle = async (el) => {
  const u = S.cache.perm.staff.find((x) => x._id === el.dataset.id);
  if (!u) return;
  const k = el.dataset.k, on = !u.permessi[k];
  setTimeout(() => { el.checked = on; }, 0);
  const r = await esegui(el, () => api("salvaPermessiStaff", { utenteId: u._id, permessi: { ...u.permessi, [k]: on } }));
  if (r) { aggiornaPermCache(u._id, r); toast(on ? "Accesso dato" : "Accesso tolto"); }
  const w = document.querySelector(".nmWrap"), x = w ? w.scrollLeft : 0, y = window.scrollY;
  ridisegna();
  const w2 = document.querySelector(".nmWrap"); if (w2) w2.scrollLeft = x; window.scrollTo(0, y);
};
schermi.accessiPersona = {
  titolo: "Accessi dello staff", tab: "altro", indietro: "accessiStaff",
  carica: async () => { if (!S.cache.perm) S.cache.perm = await api("permessiStaff"); },
  html: () => {
    const p = S.cache.perm, u = p.staff.find((x) => x._id === S.params.id);
    if (!u) return '<p class="vuoto">Membro dello staff non trovato.</p>';
    return `<div class="card"><h3>${h(u.nome)} ${h(u.cognome)}</h3><p class="small muted" style="margin:0">${h(RUOLI[u.ruolo] || u.ruolo)}. Le voci segnate "diverso dal ruolo" valgono solo per questa persona.</p></div>
      <form data-form="salvaAccessi"><input type="hidden" name="id" value="${h(u._id)}">
        <div class="lista">${p.catalogo.map((c) => `<label class="el conInt"><span class="apri" style="cursor:pointer"><span class="cosa"><b>${h(c.nome)}</b><span class="small muted">${h(c.desc)}</span>${c[u.ruolo] !== u.permessi[c.k] ? '<span class="tiny" style="color:var(--acc)">Diverso dal ruolo</span>' : ""}</span></span><span class="interr"><input type="checkbox" name="${h(c.k)}" ${u.permessi[c.k] ? "checked" : ""} aria-label="${h(c.nome)}"></span></label>`).join("")}</div>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit" style="margin-top:12px">Salva gli accessi</button></form>
      ${u.personalizzati ? `<button class="btn full" data-act="ripristinaAccessi" data-id="${h(u._id)}">Torna agli accessi del ruolo</button>` : ""}
      <p class="tiny muted">Le modifiche valgono subito sul server; nell'app della persona il menu si aggiorna alla prossima apertura.</p>`;
  },
};
function aggiornaPermCache(id, r) {
  const u = S.cache.perm && S.cache.perm.staff.find((x) => x._id === id);
  if (u) { u.permessi = r.permessi; u.personalizzati = r.personalizzati; }
}
moduliInvio.salvaAccessi = async (f, d) => {
  const permessi = {};
  S.cache.perm.catalogo.forEach((c) => { const i = f.elements[c.k]; permessi[c.k] = !!(i && i.checked); });
  const r = await api("salvaPermessiStaff", { utenteId: d.id, permessi });
  aggiornaPermCache(d.id, r); toast("Accessi salvati"); vai("accessiStaff");
};
azioni.ripristinaAccessi = (el) => esegui(el, async () => {
  const r = await api("salvaPermessiStaff", { utenteId: el.dataset.id, ripristina: true });
  aggiornaPermCache(el.dataset.id, r); toast("Tornato agli accessi del ruolo"); vai("accessiPersona", { id: el.dataset.id });
});

// ── Qualifiche dello staff: tesseramento FIPE (annuale, scade il 31/12), corso DAE, certificazioni ──
const badgeQual = (iso, giorni = 30) => !iso ? '<span class="badge bad">Mancante</span>'
  : iso < oggi() ? `<span class="badge bad">Scaduto il ${dataIt(iso)}</span>`
  : iso <= addGiorni(oggi(), giorni) ? `<span class="badge warn">Scade il ${dataIt(iso)}</span>`
  : `<span class="badge ok">Fino al ${dataIt(iso)}</span>`;
schermi.qualificheStaff = {
  titolo: "Qualifiche coach", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.qualStaff = (await api("qualificheStaff")).staff || []; },
  html: () => {
    const l = S.cache.qualStaff;
    if (!l.length) return '<p class="vuoto">Nessun membro dello staff.</p>';
    return `<p class="small muted">Tocca un nome per vedere o aggiornare tesseramento FIPE, corso DAE e certificazioni. Ogni coach può aggiornare anche da solo le proprie da Altro → Le mie qualifiche.</p>
      <div class="lista">${l.map((x) => `<button class="el" data-act="vai" data-to="qualifiche" data-id="${h(x._id)}"><div class="cosa"><b>${h(x.nome)} ${h(x.cognome)}</b>
        <span class="small muted">${h(RUOLI[x.ruolo] || x.ruolo)} · ${x.docN} certificazion${x.docN === 1 ? "e" : "i"}${x.docScadenza && x.docScadenza < oggi() ? " · una è scaduta" : ""}</span>
        <span class="riga" style="gap:6px 12px;flex-wrap:wrap"><span class="riga" style="gap:6px;flex-wrap:nowrap"><span class="tiny muted">FIPE</span>${badgeQual(x.fipeScadenza)}</span><span class="riga" style="gap:6px;flex-wrap:nowrap"><span class="tiny muted">DAE</span>${badgeQual(x.daeScadenza, 60)}</span></span></div>${icona("chev", "chev")}</button>`).join("")}</div>`;
  },
};
schermi.qualifiche = {
  titolo: "Qualifiche", tab: "altro",
  get indietro() { return puo("qualificheStaff") && S.params.id ? "qualificheStaff" : "altro"; },
  carica: async (p) => { S.cache.qual = await api("qualifiche", p.id ? { id: p.id } : {}); },
  html: () => {
    const q = S.cache.qual, s = q.staff, mio = s._id === S.utente._id;
    const docs = q.documenti || [];
    return `${mio ? "" : `<div class="card" style="gap:2px"><b class="big">${h(s.nome)} ${h(s.cognome)}</b><span class="small muted">${h(RUOLI[s.ruolo] || s.ruolo)}</span></div>`}
    <div class="card"><div class="riga tra"><h3>Tesseramento FIPE</h3>${badgeQual(s.fipeScadenza)}</div>
      <form class="form" data-form="qualFipe">
        <label class="campo">Numero tessera <small>(facoltativo)</small><input type="text" name="fipeTessera" value="${h(s.fipeTessera)}" autocomplete="off"></label>
        <div class="date2"><label class="campo">Rinnovato il<input type="date" name="fipeRinnovo" value="${h(s.fipeRinnovo)}"></label>
          <label class="campo">Scadenza<input type="date" name="fipeScadenza" value="${h(s.fipeScadenza)}"></label></div>
        <p class="tiny muted">Il tesseramento FIPE è annuale e scade il 31/12. Se lasci vuota la scadenza, viene messa al 31/12 dell'anno del rinnovo.</p>
        <p class="errore" role="alert"></p>
        <div class="riga"><button class="btn" type="button" data-act="fipeOggi">Rinnovato oggi</button><button class="btn pri" type="submit" style="flex:1">Salva</button></div>
      </form></div>
    <div class="card"><div class="riga tra"><h3>Corso DAE</h3>${badgeQual(s.daeScadenza, 60)}</div>
      <form class="form" data-form="qualDae">
        <div class="date2"><label class="campo">Data del corso<input type="date" name="daeCorso" value="${h(s.daeCorso)}"></label>
          <label class="campo">Scadenza attestato<input type="date" name="daeScadenza" value="${h(s.daeScadenza)}"></label></div>
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit">Salva</button>
      </form></div>
    <div class="card"><h3>Certificazioni</h3>
      ${docs.length ? `<div class="lista">${docs.map((x) => `<div class="el"><div class="cosa"><b>${h(x.titolo)}</b>
        <span class="small muted">Caricata il ${dataIt(x.caricatoIl)}${x.scadenza ? ` · ${x.scadenza < oggi() ? "scaduta" : "scade"} il ${dataIt(x.scadenza)}` : ""}</span></div>
        <button class="btn sm" data-act="apriQualifica" data-doc="${h(x._id)}">Apri</button>
        <button class="btn sm bad" data-act="eliminaQualifica" data-doc="${h(x._id)}">Elimina</button></div>`).join("")}</div>`
        : '<p class="small muted">Nessuna certificazione caricata.</p>'}
      <button class="btn full" data-act="nuovaQualifica">+ Carica certificazione</button></div>`;
  },
};
const idQual = () => (S.cache.qual && S.cache.qual.staff ? S.cache.qual.staff._id : undefined);
async function salvaQual(campi) {
  const r = await api("salvaQualifiche", { id: idQual(), ...campi });
  S.cache.qual.staff = r.staff; S.cache.qualStaff = null;
  toast("Salvato"); ridisegna();
}
moduliInvio.qualFipe = (f, d) => salvaQual({ fipeTessera: d.fipeTessera, fipeRinnovo: d.fipeRinnovo, fipeScadenza: d.fipeScadenza });
moduliInvio.qualDae = (f, d) => salvaQual({ daeCorso: d.daeCorso, daeScadenza: d.daeScadenza });
azioni.fipeOggi = (el) => {
  const f = el.closest("form");
  f.fipeRinnovo.value = oggi();
  f.fipeScadenza.value = `${oggi().slice(0, 4)}-12-31`;
  f.requestSubmit();
};
azioni.nuovaQualifica = () => popup({
  titolo: "Carica certificazione",
  corpo: `<form class="form" data-form="qualDoc">
    <label class="campo">Nome della certificazione<input type="text" name="titolo" required maxlength="80" placeholder="es. CrossFit Level 1, BLSD, Weightlifting"></label>
    <label class="campo">Foto o PDF<input type="file" name="file" accept="image/*,application/pdf" required></label>
    <label class="campo">Scadenza <small>(se c'è)</small><input type="date" name="scadenza"></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Carica</button></form>`,
});
moduliInvio.qualDoc = async (f, d) => {
  const scelto = f.file.files[0];
  const file = await leggiFile(scelto);
  const r = await api("caricaQualifica", { id: idQual(), titolo: d.titolo, file, nomeFile: scelto.name, scadenza: d.scadenza });
  S.cache.qual.documenti = r.documenti; S.cache.qualStaff = null;
  chiudiPopup(); toast("Certificazione caricata"); ridisegna();
};
azioni.apriQualifica = (el) => esegui(el, async () => {
  const r = await api("fileQualifica", { doc: el.dataset.doc });
  apriFile(r.file, r.titolo || "certificazione");
});
azioni.eliminaQualifica = async (el) => {
  const x = (S.cache.qual.documenti || []).find((d) => d._id === el.dataset.doc);
  if (!(await conferma("Elimina certificazione", `Eliminare "${x ? x.titolo : "questo documento"}"? Il file viene cancellato.`, "Elimina", true))) return;
  await esegui(el, async () => {
    const r = await api("eliminaQualifica", { doc: el.dataset.doc });
    S.cache.qual.documenti = r.documenti; S.cache.qualStaff = null;
    toast("Certificazione eliminata"); ridisegna();
  });
};

// ── Classifica e badge annuali ──
const LIV_TUTTI = ["", "bronze", "silver", "gold", "beast", "legend"];
async function caricaClassifica() {
  const f = S.cache.fClas || (S.cache.fClas = { anno: 0, guidate: true, livello: "", q: "" });
  S.cache.clas = await api("classifica", { anno: f.anno || undefined, guidate: f.guidate });
  if (!f.anno) f.anno = S.cache.clas.anno;
}
const filtraClassifica = () => {
  const c = S.cache.clas, f = S.cache.fClas, t = (f.q || "").toLowerCase();
  return c.lista.filter((x) => (!f.livello || (x.badge && x.badge.k === f.livello) || (f.livello === "nessuno" && !x.badge)) && (!t || x.nome.toLowerCase().includes(t)));
};
schermi.classifica = {
  titolo: "Classifica", tab: "altro", indietro: "altro",
  carica: caricaClassifica,
  html: () => {
    const c = S.cache.clas, f = S.cache.fClas;
    const anni = []; for (let a = c.annoCorr; a >= 2026; a--) anni.push(a);
    const vicini = c.lista.filter((x) => x.prossimo && x.prossimo.mancano <= 5 && x.prossimo.mancano > 0).sort((a, b) => a.prossimo.mancano - b.prossimo.mancano);
    const calo = c.lista.filter((x) => x.calo);
    const nuovi = c.lista.flatMap((x) => x.nuovi.map((n) => ({ ...n, nome: x.nome, _id: x._id, n: x.n })));
    const bdg = (x) => (x.badge ? htmlBadge({ ...x.badge, n: x.n, anno: c.anno }, false, true) : "");
    const ing = c.ingressi || {};
    return `<div class="card" style="gap:10px">
        <div class="riga" style="gap:8px;flex-wrap:wrap">
          <select id="clasAnno" aria-label="Anno">${anni.map((a) => `<option value="${a}" ${a === c.anno ? "selected" : ""}>${a}</option>`).join("")}</select>
          <select id="clasLiv" aria-label="Livello badge"><option value="">Tutti i livelli</option>${c.livelli.map((l) => `<option value="${l.k}" ${f.livello === l.k ? "selected" : ""}>${h(l.nome)} (${l.soglia}+)</option>`).join("")}<option value="nessuno" ${f.livello === "nessuno" ? "selected" : ""}>Senza badge</option></select>
          <label class="riga small" style="gap:6px"><input type="checkbox" id="clasGuid" ${c.guidate ? "checked" : ""}> Solo classi guidate</label>
        </div>
        <input type="search" id="clasCerca" placeholder="Cerca un nome" value="${h(f.q || "")}" autocomplete="off">
        <div class="riga" style="gap:8px"><button class="btn sm" data-act="clasCsv">Esporta CSV</button><button class="btn sm" data-act="clasXls">Esporta Excel</button><button class="btn sm" data-act="vai" data-to="premiBadge">Premi da consegnare</button>${puo("impostazioni") ? '<button class="btn sm" data-act="vai" data-to="impBadge">Impostazioni</button>' : ""}</div>
        ${c.anno < 2027 ? `<p class="tiny muted" style="margin:0">Il conteggio parte il ${dataIt(c.avvio)}. Per il ${c.anno} valgono le presenze importate da App Palestre (badge iniziali).</p>` : ""}
        <p class="tiny muted" style="margin:0">Ingressi dalla porta: ${ing.ultimoIl ? `ultimo invio ${new Date(ing.ultimoIl).toLocaleString("it-IT")}` : "non ancora ricevuti dal Raspberry"}.</p></div>
      <div class="livRiep">${c.perLivello.map((l) => `<button class="el" data-act="clasLivello" data-k="${l.k}" aria-label="${h(l.nome)}: ${l.soci}">${htmlMedaglia(l.k, { size: 50 })}<b class="num big">${l.soci}</b><small class="muted">${l.soglia}+</small></button>`).join("")}</div>
      ${nuovi.length ? `<h3>Nuovi badge della settimana 🎉</h3><div class="lista">${nuovi.map((x) => `<button class="el" data-act="apriSocio" data-id="${x._id}"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${new Date(x.il).toLocaleDateString("it-IT")}</span></div>${htmlBadge({ k: LIV_TUTTI[x.l], nome: c.livelli[x.l - 1].nome, n: x.n, anno: c.anno }, false, true)}</button>`).join("")}</div>` : ""}
      ${vicini.length ? `<h3>Vicini al traguardo</h3><div class="lista">${vicini.slice(0, 30).map((x) => `<button class="el" data-act="apriSocio" data-id="${x._id}"><div class="cosa"><b>${h(x.nome)} ${bdg(x)}</b><span class="small muted">${x.n} classi · mancano <b>${x.prossimo.mancano}</b> a ${h(x.prossimo.nome)}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>` : ""}
      ${calo.length ? `<h3>In calo</h3><p class="small muted">Badge con frequenza molto scesa nelle ultime 4 settimane rispetto alle 8 prima.</p><div class="lista">${calo.map((x) => `<button class="el" data-act="apriSocio" data-id="${x._id}"><div class="cosa"><b>${h(x.nome)} ${bdg(x)}</b><span class="small muted">ultime 4 settimane: ${x.ult28} · prima: ${String(x.media28).replace(".", ",")} ogni 4 settimane</span></div>${icona("chev", "chev")}</button>`).join("")}</div>` : ""}
      <h3>Classifica ${c.anno}${c.guidate ? "" : " (tutte le classi)"}</h3>
      <div id="clasLista"></div>`;
  },
  dopo: () => {
    const f = S.cache.fClas;
    const ricarica = async () => { await caricaClassifica(); const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
    document.getElementById("clasAnno").addEventListener("change", (e) => { f.anno = Number(e.target.value); ricarica(); });
    document.getElementById("clasGuid").addEventListener("change", (e) => { f.guidate = e.target.checked; ricarica(); });
    document.getElementById("clasLiv").addEventListener("change", (e) => { f.livello = e.target.value; disegnaClassifica(); });
    document.getElementById("clasCerca").addEventListener("input", (e) => { f.q = e.target.value; disegnaClassifica(); });
    disegnaClassifica();
  },
};
function disegnaClassifica() {
  const c = S.cache.clas, l = filtraClassifica();
  document.getElementById("clasLista").innerHTML = l.length ? `<div class="lista">${l.slice(0, 300).map((x) => `<button class="el" data-act="apriSocio" data-id="${x._id}">
      <span class="num" style="min-width:34px;font-family:var(--display);font-size:20px;font-weight:700">${x.pos}</span>
      <div class="cosa"><b>${h(x.nome)} ${x.badge ? htmlBadge({ ...x.badge, n: x.n, anno: c.anno }, false, true) : ""}</b>
        <span class="small muted">${x.n} ${x.n === 1 ? "classe" : "classi"}${x.prossimo ? ` · mancano ${x.prossimo.mancano} a ${h(x.prossimo.nome)}` : " · livello massimo"} · ultimi 30 gg: ${x.ult30}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>`
    : '<p class="vuoto">Nessun socio con presenze.</p>';
}
// premendo un badge: chi ha raggiunto quel livello (con la data del traguardo e il premio)
azioni.clasLivello = (el) => {
  const c = S.cache.clas, i = c.livelli.findIndex((l) => l.k === el.dataset.k);
  if (i < 0) return;
  const liv = c.livelli[i];
  const l = c.lista.filter((x) => x.livello === i + 1);
  const riga = (x) => {
    const t = (x.traguardi || []).find((y) => y.l === i + 1);
    const info = [`${x.n} ${x.n === 1 ? "classe" : "classi"}`];
    if (x.livelloAnno < i + 1) info.push(`badge dal ${c.anno - 1}`);
    else if (t && t.il) info.push(`raggiunto il ${new Date(t.il).toLocaleDateString("it-IT")}`);
    if (t && t.consegnato) info.push("premio consegnato");
    return `<button class="el" data-act="apriSocio" data-id="${x._id}"><span class="num" style="min-width:30px;font-family:var(--display);font-weight:700">${x.pos}</span><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${info.join(" · ")}</span></div>${icona("chev", "chev")}</button>`;
  };
  popup({ titolo: `${liv.nome} · ${l.length} ${l.length === 1 ? "persona" : "persone"}`,
    corpo: `<div class="riga" style="gap:12px;margin:0 0 10px">${htmlMedaglia(liv.k, { size: 58 })}<p class="small muted" style="margin:0">${liv.soglia}+ classi nel ${c.anno}${c.guidate ? "" : " (tutte le classi)"}</p></div>`
      + (l.length ? `<div class="lista">${l.map(riga).join("")}</div>` : '<p class="vuoto">Ancora nessuno ha raggiunto questo badge.</p>') });
};
function righeExport() {
  const c = S.cache.clas;
  const t = [["Posizione", "Nome", `Presenze ${c.anno}`, "Badge", "Prossimo livello", "Classi mancanti", "Ultimi 30 giorni"]];
  filtraClassifica().forEach((x) => t.push([x.pos, x.nome, x.n, x.badge ? x.badge.nome : "", x.prossimo ? x.prossimo.nome : "", x.prossimo ? x.prossimo.mancano : 0, x.ult30]));
  return t;
}
azioni.clasCsv = () => {
  const csv = righeExport().map((r) => r.map((v) => (/[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(";")).join("\r\n");
  scaricaTesto(`classifica-${S.cache.clas.anno}.csv`, "﻿" + csv, "text/csv;charset=utf-8");
};
azioni.clasXls = () => {
  const r = righeExport();
  const html = `<html><head><meta charset="utf-8"></head><body><table border="1">${r.map((x, i) => `<tr>${x.map((v) => `<${i ? "td" : "th"}>${h(v)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table></body></html>`;
  scaricaTesto(`classifica-${S.cache.clas.anno}.xls`, html, "application/vnd.ms-excel");
};
// premi fisici da consegnare a chi raggiunge un livello
schermi.premiBadge = {
  titolo: "Premi da consegnare", tab: "altro", indietro: "classifica",
  carica: async () => { S.cache.premi = await api("premiDaConsegnare"); },
  html: () => {
    const p = S.cache.premi, da = p.premi.filter((x) => !x.consegnato), fatti = p.premi.filter((x) => x.consegnato);
    const riga = (x) => `<label class="el" style="cursor:pointer"><input type="checkbox" data-act="premioSpunta" data-id="${x.id}" data-l="${x.livello}" ${x.consegnato ? "checked" : ""} style="width:22px;height:22px;flex:none">
      <div class="cosa"><b>${h(x.nome)} ${htmlBadge({ k: x.k, nome: x.badge, anno: x.anno }, false, true)}</b><span class="small muted">${h(x.premio)} · raggiunto il ${new Date(x.il).toLocaleDateString("it-IT")}${x.consegnato && x.consegnatoIl ? ` · consegnato il ${new Date(x.consegnatoIl).toLocaleDateString("it-IT")}` : ""}</span></div></label>`;
    if (!Object.keys(p.config || {}).length) return `<p class="vuoto">Nessun premio impostato.${puo("impostazioni") ? ' Scegli i premi per livello in <button class="link" data-act="vai" data-to="impBadge">Impostazioni</button>.' : " L'admin può sceglierli nelle impostazioni dei badge."}</p>`;
    return `<p class="small muted">Premi: ${Object.entries(p.config).map(([k, v]) => `${h(k[0].toUpperCase() + k.slice(1))} → ${h(v)}`).join(" · ")}</p>
      <h3>Da consegnare (${da.length})</h3>${da.length ? `<div class="lista">${da.map(riga).join("")}</div>` : '<p class="vuoto">Nessun premio da consegnare.</p>'}
      ${fatti.length ? `<h3>Consegnati</h3><div class="lista">${fatti.map(riga).join("")}</div>` : ""}`;
  },
};
azioni.premioSpunta = async (el) => {
  const si = el.checked;
  setTimeout(() => { el.checked = si; }, 0);
  await esegui(el, async () => {
    await api("premioConsegnato", { id: el.dataset.id, livello: Number(el.dataset.l), consegnato: si });
    toast(si ? "Premio segnato come consegnato" : "Premio tornato da consegnare");
    S.cache.premi = await api("premiDaConsegnare"); ridisegna();
  });
};
// impostazioni (admin): classi che contano, premi per livello, badge iniziali importati
schermi.impBadge = {
  titolo: "Impostazioni badge", tab: "altro", indietro: "classifica",
  carica: async () => { if (!S.cache.clas) await caricaClassifica(); },
  html: () => {
    const c = S.cache.clas;
    return `<form class="form card" data-form="confBadge"><h3 style="margin:0">Classi che contano come "guidate"</h3>
        <div class="stack" style="gap:6px">${c.tipi.map((t) => `<label class="riga" style="gap:8px"><input type="checkbox" name="tipo_${t._id}" ${t.guidata ? "checked" : ""}> ${h(t.nome)}</label>`).join("")}</div>
        <h3 style="margin:8px 0 0">Premi per livello (vuoto = nessun premio)</h3>
        ${c.livelli.map((l) => `<label class="campo">${h(l.nome)} (${l.soglia} classi)<input name="premio_${l.k}" maxlength="80" value="${h((c.premi || {})[l.k] || "")}" placeholder="es. Maglietta GrossBox"></label>`).join("")}
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>
      <form class="form card" data-form="importaBadge"><h3 style="margin:0">Badge iniziali da App Palestre</h3>
        <p class="small muted">Incolla una riga per socio: <b>Nome;Cognome;Classi</b> (anche separati da tabulazione, come copiati da Excel). Contano solo le classi guidate del 2026.</p>
        <label class="campo">Anno<input name="anno" type="number" value="2026" min="2020" max="2026"></label>
        <label class="campo">Elenco<textarea name="testo" rows="8" required placeholder="Mario;Rossi;104"></textarea></label>
        <p class="errore" role="alert"></p><button class="btn full" type="submit">Importa</button></form>`;
  },
};
moduliInvio.confBadge = async (f) => {
  const c = S.cache.clas;
  const tipiGuidati = c.tipi.filter((t) => f[`tipo_${t._id}`] && f[`tipo_${t._id}`].checked).map((t) => t._id);
  const premi = {}; c.livelli.forEach((l) => { premi[l.k] = f[`premio_${l.k}`].value.trim(); });
  await api("salvaConfigBadge", { tipiGuidati, premi });
  toast("Impostazioni salvate"); S.cache.clas = null; vai("classifica");
};
moduliInvio.importaBadge = async (f, d) => {
  const r = await api("importaPresenze", { anno: Number(d.anno), testo: d.testo });
  popup({ titolo: "Importazione", corpo: `<p>Importati: <b>${r.importati}</b></p>${r.nonTrovati.length ? `<p class="small">Non trovati nell'app (${r.nonTrovati.length}): ${h(r.nonTrovati.join(", "))}</p>` : ""}${r.doppi.length ? `<p class="small">Nomi uguali per più soci, da sistemare a mano (${r.doppi.length}): ${h(r.doppi.join(", "))}</p>` : ""}` });
  S.cache.clas = null;
};

// ── Certificati medici caricati dagli utenti: valgono solo dopo l'accettazione ──
// ── Nuovi iscritti da approvare ──
// ── Chi usa l'app: persone con un accesso attivo, dispositivo e ultimo utilizzo ──
const NOMI_DISP = { ios: "iPhone", android: "Android", web: "Browser" };
const quandoUso = (iso) => {
  const d = new Date(iso), adesso = new Date();
  const g = (x) => x.toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const ora = d.toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
  const gd = g(d);
  if (Date.now() - d.getTime() < 15 * 60e3) return "adesso";
  return gd === g(adesso) ? `oggi ${ora}` : gd === g(new Date(adesso.getTime() - 864e5)) ? `ieri ${ora}` : `${dataIt(gd).slice(0, 5)} ${ora}`;
};
azioni.fUso = (el) => { S.cache.fUso = el.dataset.f; ridisegna(); };
// ricerca per nome e cognome (anche al contrario, senza accenti): si aggiorna solo l'elenco, così la tastiera resta aperta
const normUso = (x) => String(x || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
function htmlListaUso() {
  const u = S.cache.usoApp;
  const filtro = S.cache.fUso || "tutti";
  const parole = normUso(S.cache.qUso).split(/\s+/).filter(Boolean);
  const lista = u.persone.filter((p) => filtro === "tutti" || (filtro === "staff" ? p.ruolo !== "socio" : filtro === "senza" ? !p.dispositivi.length : filtro === "vecchie" ? daAggiornare(p) : p.dispositivi.includes(filtro)))
    .filter((p) => { if (!parole.length) return true; const t = normUso(`${p.nome} ${p.cognome} ${p.email || ""} ${RUOLI[p.ruolo] || ""}`); return parole.every((w) => t.includes(w)); });
  return `${parole.length ? `<p class="small muted" style="margin:0 0 6px">${lista.length === 1 ? "1 persona trovata" : `${lista.length} persone trovate`}</p>` : ""}${lista.length ? `<div class="lista">${lista.map((p) => `<button class="el" data-act="apriSocio" data-id="${p._id}"><div class="cosa"><b>${h(p.cognome)} ${h(p.nome)}${p.ruolo !== "socio" ? ` <span class="badge acc">${h(RUOLI[p.ruolo] || p.ruolo)}</span>` : ""}</b><span class="small muted">${p.dispositivi.length ? p.dispositivi.map((d) => NOMI_DISP[d] || d).join(" + ") : "dispositivo non ancora rilevato"}${p.faceId ? " · Face ID" : ""}${p.primo > "2000" ? ` · primo accesso ${dataIt(p.primo.slice(0, 10)).slice(0, 5)}` : ""}</span>${htmlVersioni(p)}</div><span class="badge ${Date.now() - new Date(p.ultimo).getTime() < 864e5 ? "ok" : ""}">${quandoUso(p.ultimo)}</span></button>`).join("")}</div>` : `<p class="vuoto">${parole.length ? "Nessuno con questo nome tra chi ha fatto l'accesso." : "Nessuno."}</p>`}`;
}
// app iPhone/Android con file più vecchi di quelli pubblicati adesso (o senza versione: app di prima del 4/12)
const daAggiornare = (p) => (p.app || []).some((a) => !a.versione || a.versione < VERSIONE_WEB);
const htmlVersioni = (p) => (p.app || []).map((a) => {
  const vecchia = !a.versione || a.versione < VERSIONE_WEB;
  return `<span class="small" style="display:block;${vecchia ? "color:var(--warn,#d9a400)" : ""}">${NOMI_DISP[a.dispositivo] || a.dispositivo}${a.so ? ` ${h(a.so)}` : ""}${a.versioneApp ? ` · app ${h(a.versioneApp)}` : ""} · ${a.versione ? `file ${h(a.versione)}` : "versione vecchia (prima del 4/12)"}${vecchia ? " · da aggiornare" : ""}</span>`;
}).join("");
// quanti telefoni per ogni versione di Android (si riempie man mano che riaprono l'app)
function htmlAndroid(persone) {
  const n = {}; let senza = 0;
  persone.forEach((p) => (p.app || []).filter((a) => a.dispositivo === "android").forEach((a) => { const v = String(a.so || "").split(".")[0]; if (v) n[v] = (n[v] || 0) + 1; else senza++; }));
  const l = Object.keys(n).sort((a, b) => b - a);
  return l.length ? `<p class="small muted" style="margin-top:6px">Versioni di Android: ${l.map((v) => `<b>${h(v)}</b> (${n[v]})`).join(", ")}${senza ? `, da rilevare ${senza}` : ""}.</p>` : "";
}
schermi.usoApp = {
  titolo: "Chi usa l'app", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.usoApp = await api("usoApp"); },
  html: () => {
    const u = S.cache.usoApp;
    const filtro = S.cache.fUso || "tutti";
    const nVecchie = u.persone.filter(daAggiornare).length;
    const chip = (k, t) => `<button class="btn sm" data-act="fUso" data-f="${k}" aria-pressed="${filtro === k}">${t}</button>`;
    return `<div class="card"><h3>${u.soci} utenti su ${u.totSoci} hanno fatto l'accesso</h3>
        <p class="small muted">${u.persone.length - u.soci} dello staff · iPhone ${u.ios} · Android ${u.android} · Browser ${u.web}</p>
        <p class="small muted">Il dispositivo e l'ora si vedono da quando la persona riapre l'app con l'ultima versione; prima compare solo il giorno.</p>
        <p class="small muted" style="margin-top:6px">Versione in uso adesso: <b>${h(VERSIONE_WEB)}</b>. Per iPhone e Android si vede anche la versione dell'app installata: chi ha i file più vecchi va invitato ad aggiornare l'app dallo store.</p>${htmlAndroid(u.persone)}</div>
      <div class="filtri">${chip("tutti", "Tutti")}${chip("ios", "iPhone")}${chip("android", "Android")}${chip("web", "Browser")}${chip("staff", "Staff")}${nVecchie ? chip("vecchie", `Da aggiornare (${nVecchie})`) : ""}</div>
      <input type="search" id="cercaUso" placeholder="Cerca per nome o cognome" autocomplete="off" value="${h(S.cache.qUso || "")}" style="margin-bottom:8px">
      <div id="listaUso">${htmlListaUso()}</div>`;
  },
  dopo: () => {
    const c = document.getElementById("cercaUso");
    if (c) c.addEventListener("input", () => { S.cache.qUso = c.value; const l = document.getElementById("listaUso"); if (l) l.innerHTML = htmlListaUso(); });
  },
};

// ── Notifiche dello staff: per ogni tipo, chi la riceve (l'admin per tutti, gli altri solo per sé) ──
schermi.notificheStaff = {
  titolo: "Notifiche staff", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.notSt = await api("notificheStaff"); },
  html: () => {
    const n = S.cache.notSt, tutti = puo("notificheStaffTutti");
    const pers = n.persone;
    const gruppi = [...new Set(n.tipi.map((t) => t.gruppo))];
    // ultima colonna: Telegram (chat del box), solo per chi decide le notifiche di tutto lo staff
    const tg = n.telegram || null;
    const intest = pers.map((p) => `<th scope="col" class="nmCol"><span class="nmNome">${h(p.io ? "Tu" : p.nome)}</span><span class="nmRuolo">${h(p.io && !tutti ? "" : RUOLI[p.ruolo] || p.ruolo)}</span></th>`).join("")
      + (tg ? '<th scope="col" class="nmCol nmTg"><span class="nmNome">Telegram</span><span class="nmRuolo">chat del box</span></th>' : "");
    const cellaTg = (t) => (tg ? `<td class="nmCella nmTg"><input type="checkbox" class="nmChk" data-act="notTgToggle" data-k="${h(t.k)}" ${tg[t.k] ? "checked" : ""} aria-label="${h(t.nome)}: Telegram"></td>` : "");
    const cella = (p, t) => {
      // chi decide per tutto lo staff può accendere la notifica anche a chi non ha l'accesso collegato (casella più chiara)
      if (!p.accesso[t.k] && !tutti) return `<td class="nmCella"><span class="nmNo" title="Senza l'accesso ${h(t.permessoNome)}">–</span></td>`;
      const on = p.notifiche[t.k], senza = !p.accesso[t.k];
      return `<td class="nmCella${senza ? " nmSenza" : ""}"><input type="checkbox" class="nmChk" data-act="notStToggle" data-id="${h(p._id)}" data-k="${h(t.k)}" ${on ? "checked" : ""} aria-label="${h(t.nome)}: ${h(p.io ? "tu" : `${p.nome} ${p.cognome}`)}${senza ? ` (senza l'accesso ${h(t.permessoNome)})` : ""}"${senza ? ` title="Senza l'accesso ${h(t.permessoNome)}: riceve la notifica, ma non apre la sezione"` : ""}></td>`;
    };
    const righe = gruppi.map((g) => `<tr class="nmGruppo"><th scope="colgroup">${h(g)}</th><td colspan="${pers.length + (tg ? 1 : 0)}"></td></tr>` + n.tipi.filter((t) => t.gruppo === g).map((t) => `<tr><th scope="row" class="nmTipo"><b>${h(t.nome)}</b><span>${h(t.desc)}</span></th>${pers.map((p) => cella(p, t)).join("")}${cellaTg(t)}</tr>`).join("")).join("");
    return `<style>
      .nmWrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line,#2a2a2a);border-radius:14px;margin-top:10px}
      .nmTab{border-collapse:separate;border-spacing:0;width:100%;font-size:13px}
      .nmTab th,.nmTab td{border-bottom:1px solid var(--line,#2a2a2a)}
      .nmTab thead th{position:sticky;top:0;background:var(--surface,#171717);padding:10px 4px;vertical-align:bottom}
      .nmTipo{position:sticky;left:0;z-index:1;background:var(--surface,#171717);text-align:left;padding:10px 10px;min-width:150px;max-width:180px;font-weight:400;border-right:1px solid var(--line,#2a2a2a)}
      .nmTab thead th.nmTipo{z-index:2}
      .nmTipo b{display:block;font-size:13.5px;line-height:1.25}
      .nmTipo span{display:block;font-size:11.5px;color:var(--muted,#999);line-height:1.3;margin-top:2px}
      .nmCol{min-width:62px;text-align:center}
      .nmNome{display:block;font-weight:700;font-size:12.5px;white-space:nowrap}
      .nmRuolo{display:block;font-size:10.5px;color:var(--muted,#999);font-weight:400}
      .nmCella{text-align:center;padding:6px 4px}
      .nmChk{width:24px;height:24px;accent-color:var(--acc,#ff6a00);cursor:pointer;margin:0}
      .nmNo{color:var(--muted,#777)}
      .nmTg{border-left:1px solid var(--line,#2a2a2a)}
      .nmSenza .nmChk{opacity:.5}
      .nmCol.nmTg{min-width:80px}
      .nmTg .nmNome{color:#2aabee}
      .nmGruppo td{background:var(--bg,#111)}
      .nmGruppo th{position:sticky;left:0;z-index:1;text-align:left;background:var(--bg,#111);white-space:nowrap;padding:12px 10px 6px;font-family:var(--display);text-transform:uppercase;letter-spacing:.04em;font-size:12px;color:var(--acc,#ff6a00)}
    </style>
    <p class="small muted">${tutti ? "Spunta chi riceve ogni notifica sul telefono (serve l'app con le notifiche attive). Coach e segreteria possono cambiare solo le proprie. Nell'ultima colonna, <b>Telegram</b>, scegli quali notifiche arrivano anche nella chat Telegram del box." : "Scegli quali avvisi ricevere sul telefono (serve l'app con le notifiche attive)."}</p>
    <div class="nmWrap"><table class="nmTab"><thead><tr><th class="nmTipo" scope="col"><span>Notifica</span></th>${intest}</tr></thead><tbody>${righe}</tbody></table></div>
    <p class="tiny muted" style="margin-top:8px">${tutti ? "Casella più chiara = la persona non ha l'accesso collegato: riceve la notifica, ma toccandola non apre la sezione (l'accesso si dà in Accessi dello staff)." : "– = senza l'accesso collegato: lo può attivare l'admin."} Le modifiche valgono subito.</p>`;
  },
};
azioni.notTgToggle = async (el) => {
  const k = el.dataset.k, on = !(S.cache.notSt.telegram || {})[k];
  setTimeout(() => { el.checked = on; }, 0);
  const r = await esegui(el, () => api("salvaTelegramStaff", { tipo: k, on }));
  if (r) { S.cache.notSt = r; toast(on ? "Arriva anche su Telegram" : "Non arriva più su Telegram"); }
  const w = document.querySelector(".nmWrap"), x = w ? w.scrollLeft : 0, y = window.scrollY;
  ridisegna();
  const w2 = document.querySelector(".nmWrap"); if (w2) w2.scrollLeft = x; window.scrollTo(0, y);
};
azioni.notStToggle = async (el) => {
  const p = S.cache.notSt.persone.find((x) => x._id === el.dataset.id);
  if (!p) return;
  const on = !p.notifiche[el.dataset.k];
  setTimeout(() => { el.checked = on; }, 0);
  const r = await esegui(el, () => api("salvaNotificaStaff", { utenteId: p._id, tipo: el.dataset.k, on }));
  if (r) { S.cache.notSt = r; toast(on ? "Notifica attivata" : "Notifica spenta"); }
  const w = document.querySelector(".nmWrap"), x = w ? w.scrollLeft : 0, y = window.scrollY;
  ridisegna();
  const w2 = document.querySelector(".nmWrap"); if (w2) w2.scrollLeft = x; window.scrollTo(0, y);
};

// ── Richieste dal sito: contatti lasciati nei moduli di asdgrossbox.com e della landing (AppContatti) ──
const STATI_RICH = { NUOVO: ["Da contattare", "warn"], CONTATTATO: ["Contattato", "acc"], ISCRITTO: ["Iscritto", "ok"], ARCHIVIATO: ["Archiviato", ""] };
const quandoRich = (iso) => { const d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }); };
schermi.richiesteSito = {
  titolo: "Richieste dal sito", tab: "altro", indietro: "altro",
  carica: async () => {
    const r = await api("richiesteSito", { archivio: !!S.cache.richArchivio });
    S.cache.rich = r.richieste;
    // aperto l'elenco: le richieste sono lette, via il pallino rosso da Altro
    if (!S.cache.richArchivio && S.richiesteNuove) { S.richiesteNuove = 0; if (S.rifaiNav) S.rifaiNav(); }
  },
  html: () => {
    const l = S.cache.rich || [];
    const arch = !!S.cache.richArchivio;
    return `<p class="small muted">Chi lascia nome e telefono nei moduli del sito asdgrossbox.com (anche nella versione inglese) e della landing delle sponsorizzate. A ogni richiesta arriva la notifica nell'app e su Telegram.</p>
      <div class="seg" role="group" aria-label="Quali richieste" style="margin-bottom:10px"><button class="btn sm ${arch ? "" : "pri"}" style="flex:1" data-act="richVista" data-a="" aria-pressed="${!arch}">Da gestire</button><button class="btn sm ${arch ? "pri" : ""}" style="flex:1" data-act="richVista" data-a="1" aria-pressed="${arch}">Archiviate</button></div>
      ${l.length ? l.map((x) => {
        const [sn, sc] = STATI_RICH[x.stato] || STATI_RICH.NUOVO;
        const det = [x.obiettivo && `Obiettivo: ${h(x.obiettivo)}`, x.quando && `Quando: ${h(x.quando)}`, x.esperienza && `Esperienza: ${h(x.esperienza)}`].filter(Boolean).join(" · ");
        return `<div class="card"><div class="riga tra" style="align-items:flex-start;gap:8px;flex-wrap:nowrap"><div style="min-width:0"><b>${h(x.nome)} ${h(x.cognome)}</b>${x.nuova && !arch ? ' <span class="badge bad">Nuova</span>' : ""}<div class="small muted">${quandoRich(x.il)}${x.offerta ? ` · ${h(x.offerta)}` : ""}${/· EN$/.test(x.fonte) ? " · in inglese" : ""}</div></div><span class="badge ${sc}" style="flex:none">${sn}</span></div>
          ${det ? `<p class="small" style="margin:6px 0 0">${det}</p>` : ""}
          ${x.nota ? `<p class="small" style="margin:6px 0 0">📝 ${h(x.nota)}</p>` : ""}
          <p class="small muted" style="margin:6px 0 0">${h(x.telefono)}${x.email ? ` · ${h(x.email)}` : ""}</p>
          <div class="riga" style="gap:6px;margin-top:8px;flex-wrap:wrap">${x.telefono ? `<a class="btn sm" href="tel:${h(x.telefono)}">Chiama</a><a class="btn sm" href="https://wa.me/${h(waNum(x.telefono))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}${x.email ? `<a class="btn sm" href="mailto:${h(x.email)}">Email</a>` : ""}<button class="btn sm ghost" data-act="richStato" data-id="${h(x.id)}">Stato e nota</button></div>
          ${x.gestitaDa ? `<p class="tiny muted" style="margin:6px 0 0">Aggiornata da ${h(x.gestitaDa)}${x.gestitaIl ? `, ${quandoRich(x.gestitaIl)}` : ""}</p>` : ""}</div>`;
      }).join("") : `<p class="vuoto">${arch ? "Nessuna richiesta archiviata." : "Nessuna richiesta da gestire."}</p>`}`;
  },
};
azioni.richVista = (el) => { S.cache.richArchivio = !!el.dataset.a; S.cache.rich = null; vai("richiesteSito"); };
azioni.richStato = (el) => {
  const x = (S.cache.rich || []).find((r) => r.id === el.dataset.id);
  if (!x) return;
  popup({ titolo: `${x.nome} ${x.cognome}`.trim() || "Richiesta", corpo: `<form class="form" data-form="richStato"><input type="hidden" name="id" value="${h(x.id)}">
    <label class="campo">Stato<select name="stato">${Object.entries(STATI_RICH).map(([k, [n]]) => `<option value="${k}" ${x.stato === k ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label class="campo">Nota (facoltativa)<textarea name="nota" rows="3" maxlength="500">${h(x.nota || "")}</textarea></label>
    <p class="small muted">"Archiviato" la toglie dall'elenco Da gestire: resta tra le Archiviate.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.richStato = async (f, d) => {
  await api("richiestaSitoStato", { id: d.id, stato: d.stato, nota: d.nota || "" });
  chiudiPopup();
  toast(d.stato === "ARCHIVIATO" ? "Richiesta archiviata" : "Richiesta aggiornata");
  S.cache.rich = null;
  vai("richiesteSito");
};
schermi.daApprovare = {
  titolo: "Iscritti da approvare", tab: "altro", indietro: "altro",
  pronto: () => !!S.cache.daAppr,
  carica: async () => { S.cache.daAppr = (await api("utentiDaApprovare")).utenti; S.daApprovare = S.cache.daAppr.length; },
  html: () => {
    const l = S.cache.daAppr;
    return `<p class="small muted">Chi si registra dall'app può prenotare e acquistare solo dopo l'approvazione. Controlla i dati nella scheda prima di approvare.</p>
      ${l.length ? `<div class="lista">${l.map((u) => `<div class="el" style="cursor:default"><button class="cosa" data-act="apriSocio" data-id="${u._id}" style="background:none;border:0;padding:0;text-align:left;cursor:pointer;color:inherit"><b>${h(u.cognome)} ${h(u.nome)}${u.minorenne ? ' <span class="badge acc">Minorenne</span>' : ""}</b><span class="small muted">${h(u.email)}${u.telefono ? ` · ${h(u.telefono)}` : ""}${u.iscrittoIl ? ` · iscritto il ${dataIt(String(u.iscrittoIl).slice(0, 10))}` : ""}</span></button>
        <button class="btn sm pri" data-act="approvaIscritto" data-id="${u._id}">Approva</button></div>`).join("")}</div>` : '<p class="vuoto">Nessun iscritto da approvare.</p>'}`;
  },
};
azioni.masterKey = (el) => esegui(el, async () => {
  const attiva = !!el.dataset.attiva;
  if (!attiva && !(await conferma("Disattivare la master key?", "Senza abbonamento attivo non potrà più prenotare le classi né entrare dalla porta (entro un paio di minuti). Le prenotazioni già fatte restano.", "Disattiva", true))) return;
  await api("masterKey", { id: el.dataset.id, attiva });
  toast(attiva ? "Master key attiva: può prenotare ed entrare senza abbonamento" : "Master key disattivata");
  vai("socio", S.params);
});
azioni.sbloccaAccount = (el) => esegui(el, async () => {
  await api("sbloccaAccount", { id: el.dataset.id });
  toast("Account sbloccato: può riprovare subito");
  vai("socio", S.params);
});
azioni.portaUtente = (el) => esegui(el, async () => {
  const blocca = !!el.dataset.blocca;
  if (blocca && !(await conferma("Togliere l'accesso alla porta?", "Continua a usare l'app e a prenotare, ma non può più aprire la porta: né con codice e QR, né con la tessera nel Wallet, né dall'app. Vale entro un paio di minuti. I codici attuali vengono annullati.", "Togli accesso", true))) return;
  await api("portaUtente", { id: el.dataset.id, blocca });
  toast(blocca ? "Accesso alla porta tolto" : "Accesso alla porta ridato");
  vai("socio", S.params);
});
azioni.approvaIscritto = (el) => esegui(el, async () => {
  const r = await api("approvaUtente", { id: el.dataset.id });
  S.daApprovare = Math.max(0, (S.daApprovare || 0) - 1);
  toast(r.notifica === "inviata" ? "Iscrizione approvata: notifica inviata al cliente" : r.notifica === "notifiche non attive" ? "Iscrizione approvata (il cliente non ha le notifiche attive)" : "Iscrizione approvata: ora può prenotare e acquistare");
  if (S.schermo === "socio") vai("socio", S.params); else vai("daApprovare");
});
// ── Utenti Gare: chi si è registrato dalla home con "Iscriviti all'evento" ──
schermi.utentiGare = {
  titolo: "Utenti Gare", tab: "altro", indietro: "gare",
  carica: async () => { S.cache.uGare = (await api("utentiGare")).utenti; },
  html: () => {
    const q = String(S.cache.uGareQ || "").toLowerCase();
    const l = S.cache.uGare.filter((u) => !q || `${u.nome} ${u.cognome} ${u.email} ${u.telefono} ${u.gare.join(" ")}`.toLowerCase().includes(q));
    return `<p class="small muted">Chi si è registrato dalla home con <b>"Iscriviti all'evento"</b>. Si iscrive alle gare e lo vedono gli altri utenti per le squadre, ma non compare in Utenti e non prenota le classi finché non lo sposti negli utenti.</p>
      ${S.cache.uGare.length > 6 ? `<label class="campo"><input type="search" id="uGareQ" placeholder="Cerca nome, email o gara" value="${h(S.cache.uGareQ || "")}" autocomplete="off"></label>` : ""}
      ${l.length ? `<div class="lista">${l.map((u) => `<div class="el" style="cursor:default"><button class="cosa" data-act="apriSocio" data-id="${u._id}" data-da="utentiGare" style="background:none;border:0;padding:0;text-align:left;cursor:pointer;color:inherit"><b>${h(u.cognome)} ${h(u.nome)}${htmlSesso(u.sesso)}${u.minorenne ? ' <span class="badge acc">Minorenne</span>' : ""}</b><span class="small muted">${h(u.email)}${u.telefono ? ` · ${h(u.telefono)}` : ""}</span><span class="small muted">🏆 ${u.gare.length ? h(u.gare.join(", ")) : "nessuna gara"}${u.iscritto ? "" : " · non ancora iscritto"}${u.iscrittoIl ? ` · registrato il ${dataIt(String(u.iscrittoIl).slice(0, 10))}` : ""}</span></button>
        ${puo("modUtenti") ? `<button class="btn sm" data-act="spostaInUtenti" data-id="${u._id}" data-n="${h(u.nome)} ${h(u.cognome)}">Sposta negli utenti</button>` : ""}</div>`).join("")}</div>` : `<p class="vuoto">${q ? "Nessun risultato." : "Nessun utente gare."}</p>`}`;
  },
  dopo: () => {
    const c = document.getElementById("uGareQ");
    if (c) c.addEventListener("input", () => { S.cache.uGareQ = c.value; const pos = c.selectionStart; ridisegna(); const n = document.getElementById("uGareQ"); if (n) { n.focus(); n.setSelectionRange(pos, pos); } });
  },
};
azioni.spostaInUtenti = async (el) => {
  if (!(await conferma("Spostare negli utenti?", `${el.dataset.n} passa nella lista Utenti come un socio normale: potrà acquistare l'abbonamento e prenotare le classi. Le iscrizioni alle gare restano.`, "Sposta"))) return;
  await esegui(el, async () => {
    const r = await api("spostaInUtenti", { id: el.dataset.id });
    toast(r.notifica === "inviata" ? "Spostato negli utenti: notifica inviata" : "Spostato negli utenti");
    if (S.schermo === "socio") vai("socio", S.params); else vai("utentiGare");
  });
};
schermi.certVerifica = {
  titolo: "Certificati da verificare", tab: "altro", indietro: "altro",
  pronto: () => !!S.cache.certV,
  carica: async () => { S.cache.certV = (await api("certificatiDaVerificare")).certificati; S.certDaVerificare = S.cache.certV.length; },
  html: () => {
    const l = S.cache.certV;
    return `<p class="small muted">Controlla il file e la data di scadenza: il certificato diventa valido solo quando lo accetti. Se lo rifiuti, l'utente vede il motivo e ne carica uno nuovo.</p>
      ${l.length ? `<div class="lista">${l.map((x) => `<button class="el" data-act="apriVerificaCert" data-id="${x._id}"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${x.agonistico ? "<b>Agonistico</b> · " : ""}Scadenza dichiarata ${dataIt(x.scadenza)}${x.caricatoIl ? ` · caricato il ${new Date(x.caricatoIl).toLocaleDateString("it-IT")}` : ""}</span>
        <span class="small muted">${x.scadenzaAttuale ? `Certificato attuale: ${x.scadenzaAttuale >= oggi() ? "valido" : "scaduto"} ${dataIt(x.scadenzaAttuale)}` : "Nessun certificato valido finora"}</span></div><span class="badge warn">Da verificare</span>${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="vuoto">Nessun certificato da verificare.</p>'}`;
  },
};
azioni.apriVerificaCert = (el) => esegui(el, async () => {
  const id = el.dataset.id;
  const r = await api("certificatoSocio", { id });
  const c = r.certificato;
  if (!c) { toast("Nessun file caricato", true); return; }
  S.cache.certFile = c.file;
  const foto = /^data:image\//.test(c.file) && !!imgSicura(c.file);
  popup({
    titolo: "Verifica certificato",
    corpo: `${foto ? `<img src="${imgSicura(c.file)}" alt="Certificato" data-act="vediCertVerifica" style="width:100%;max-height:45vh;object-fit:contain;background:#000;border-radius:10px;cursor:zoom-in">` : ""}
      <button class="btn full" data-act="vediCertVerifica">${foto ? "Ingrandisci la foto" : `Apri il file (${h(c.nomeFile || "certificato")})`}</button>
      <p class="small" style="margin:0">L'utente lo ha indicato come: <b>${c.agonistico ? "agonistico" : "non agonistico"}</b>. Correggi qui sotto se non corrisponde.</p>
      <form class="form" data-form="accettaCert"><input type="hidden" name="id" value="${h(id)}">
        <label class="campo">Data di scadenza (correggila se diversa da quella sul certificato)<input type="date" name="scadenza" required value="${h(c.scadenza || "")}" min="${oggi()}"></label>
        <label class="check"><input type="checkbox" name="agonistico" ${c.agonistico ? "checked" : ""}><span>Certificato <b>agonistico</b> (vale per il tesseramento FIPE da agonista)</span></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Accetta certificato</button></form>
      <form class="form" data-form="rifiutaCert" style="margin-top:12px"><input type="hidden" name="id" value="${h(id)}">
        <label class="campo">Motivo del rifiuto (lo vede l'utente)<input type="text" name="motivo" maxlength="200" required placeholder="es. foto illeggibile, certificato scaduto, manca il timbro"></label>
        <p class="errore" role="alert"></p><button class="btn full" type="submit" style="color:var(--bad)">Rifiuta</button></form>`,
  });
});
azioni.vediCertVerifica = () => { if (S.cache.certFile) apriFile(S.cache.certFile, "certificato"); };
async function dopoVerificaCert(msg) {
  chiudiPopup(); toast(msg);
  S.cache.soci = null; S.cache.certFile = null;
  S.certDaVerificare = Math.max(0, (S.certDaVerificare || 0) - 1);
  if (S.schermo === "socio") vai("socio", S.params); else vai("certVerifica");
}
moduliInvio.accettaCert = async (f, d) => {
  await api("verificaCertificato", { id: d.id, esito: "accetta", scadenza: d.scadenza, agonistico: !!d.agonistico });
  await dopoVerificaCert("Certificato accettato");
};
moduliInvio.rifiutaCert = async (f, d) => {
  await api("verificaCertificato", { id: d.id, esito: "rifiuta", motivo: d.motivo });
  await dopoVerificaCert("Certificato rifiutato: l'utente è stato avvisato");
};

schermi.scadenze = {
  titolo: "Scadenze", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.scad = await apiVeloce("scadenze"); },
  html: () => {
    const s = S.cache.scad, o = oggi();
    const lista = (arr, vuoto) => arr.length ? `<div class="lista">${arr.map((x) => `<button class="el" data-act="apriSocio" data-id="${x._id}"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${h(x.telefono)}</span></div><span class="badge ${!x.quando || x.quando < o ? "bad" : "warn"}">${x.quando ? (x.quando < o ? "scaduto " : "scade ") + dataIt(x.quando) : "mancante"}</span></button>`).join("")}</div>` : `<p class="vuoto">${vuoto}</p>`;
    return `<h3>Abbonamenti (scaduti o entro 7 giorni)</h3>${lista(s.abbonamenti, "Nessuno.")}
      <h3>Certificati medici (scaduti o entro 30 giorni)</h3>${lista(s.certificati, "Tutti in regola.")}
      <h3>Tesseramenti (scaduti o entro 30 giorni)</h3>${lista(s.tesseramenti, "Tutti in regola.")}`;
  },
};

// ── Regali di compleanno (solo admin) ──
schermi.regali = {
  titolo: "Regali di compleanno", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.regali = await api("regaliStato"); },
  html: () => {
    const r = S.cache.regali, daDare = r.elenco.filter((x) => x.daDare), altri = r.elenco.filter((x) => !x.daDare);
    const stato = (x) => (x.usatoIl ? `<span class="badge ok">${["paracalli", "occhiali"].includes(x.k) ? "consegnato" : ["sconto", "amico"].includes(x.k) ? "usato" : "caricato"}</span>` : x.scaduto ? '<span class="badge">scaduto</span>' : '<span class="badge warn">da usare</span>');
    return `<div class="card"><div class="riga tra"><h3 style="margin:0">Estrazione</h3><label class="interr"><input type="checkbox" role="switch" data-act="regaliAttivo" ${r.attivo ? "checked" : ""} aria-label="Estrazione attiva per tutti"><span>${r.attivo ? "Attiva" : "Spenta"}</span></label></div>
        <span class="small muted">${r.attivo ? `Attiva per tutti dal ${dataIt(r.dal)}. Chi compie gli anni ha 7 giorni per aprire il pacco.` : "Per ora la vedi solo tu, in prova. Chi compie gli anni trova solo gli auguri."}</span></div>
      <div class="card"><h3>Premi del ${oggi().slice(0, 4)}</h3><div class="stack" style="gap:8px">${r.premi.map((p) => `<div class="riga tra small"><span>${h(p.nome)}</span><span class="num">${String(p.perc).replace(".", ",")}% · usciti <b>${r.usciti[p.k] || 0}</b>${p.k in r.tetti ? ` su ${r.tetti[p.k]}` : ""}</span></div>`).join("")}
        <div class="riga tra small"><span>Drop-in a chi è senza abbonamento</span><span class="num">usciti <b>${r.usciti.dropin || 0}</b></span></div></div>
        <form class="form" data-form="regaliTetti" style="margin-top:8px"><div class="date2"><label class="campo">Paracalli all'anno<input type="number" name="paracalli" min="0" max="99" value="${r.tetti.paracalli}" required></label><label class="campo">Occhiali all'anno<input type="number" name="occhiali" min="0" max="99" value="${r.tetti.occhiali}" required></label></div><p class="errore" role="alert"></p><button class="btn full" type="submit">Salva le scorte</button></form></div>
      ${daDare.length ? `<h3>Da consegnare</h3><div class="lista">${daDare.map((x) => `<div class="el"><div class="cosa"><b>${h(x.chi)}</b><span class="small muted">${h(x.nome)} · vinto il ${dataIt(x.il)}</span></div><button class="btn sm" data-act="regaloDato" data-id="${h(x.id)}">Consegnato</button></div>`).join("")}</div>` : ""}
      <h3>Premi usciti</h3>${altri.length ? `<div class="lista">${altri.map((x) => `<button class="el" data-act="apriSocio" data-id="${h(x.uid)}"><div class="cosa"><b>${h(x.chi)}</b><span class="small muted">${h(x.nome)} · ${dataIt(x.il)}${x.cod ? ` · ${h(x.cod)}` : ""}${x.usatoDa && x.usatoIl ? ` · ${h(x.usatoDa)}` : ""}</span></div>${stato(x)}</button>`).join("")}</div>` : '<p class="vuoto">Ancora nessuno.</p>'}`;
  },
};
azioni.regaliAttivo = async (el) => {
  const on = el.checked;
  el.disabled = true;
  try {
    if (on && !(await conferma("Accendere l'estrazione per tutti?", "Da oggi chi compie gli anni apre il pacco e riceve davvero il premio. Puoi spegnerla quando vuoi: i premi già vinti restano validi.", "Accendi"))) { el.checked = false; el.disabled = false; return; }
    S.cache.regali = await api("regaliSalva", { attivo: on }); S.cache.regaloMio = null; toast(on ? "Estrazione attiva per tutti" : "Estrazione spenta"); ridisegna();
  } catch (e) { el.checked = !on; el.disabled = false; toast(e.message, true); }
};
moduliInvio.regaliTetti = async (f, d) => { S.cache.regali = await api("regaliSalva", { tetti: { paracalli: Number(d.paracalli), occhiali: Number(d.occhiali) } }); toast("Scorte salvate"); ridisegna(); };
azioni.regaloDato = (el) => esegui(el, async () => { S.cache.regali = await api("regaloConsegnato", { id: el.dataset.id }); toast("Segnato come consegnato"); ridisegna(); });

schermi.piani = {
  titolo: "Abbonamenti e prezzi", tab: "altro", indietro: "altro",
  carica: async () => { [S.cache.piani, S.cache.codici] = await Promise.all([api("piani"), api("codiciSconto").catch(() => null)]); },
  html: () => {
    const p = S.cache.piani;
    return `<div class="avviso info"><div>I prezzi si cambiano qui e valgono subito per i nuovi pagamenti. Il sito asdgrossbox.com continua a usare i suoi prezzi.<br>L'interruttore <b>App</b> decide se gli utenti vedono il pacchetto e possono acquistarlo dall'app; spento, si vende solo dalla Cassa.</div></div>
      <div class="lista">${p.piani.map((x) => `<div class="el conInt"><button class="apri" data-act="modPiano" data-codice="${h(x.codice)}"><div class="cosa"><b>${h(x.nome)}${x.personal ? ' <span class="badge acc">Personal</span>' : ""}${x.attivo ? "" : ' <span class="badge">non attivo</span>'}</b><span class="small muted">${x.rate ? `${x.rate} rate` : x.ingressi ? `${x.ingressi} ingressi` : `${x.mesi} mesi`}${x.settimana ? ` · ${x.settimana}/settimana` : ""}${x.onlineAcquistabile ? "" : " · solo in segreteria"}</span></div><b class="num">${euro(x.prezzoCent)}</b></button>
        <label class="interr"><input type="checkbox" role="switch" data-act="pianoApp" data-codice="${h(x.codice)}" ${x.onlineAcquistabile ? "checked" : ""} aria-label="${h(x.nome)}: visibile e acquistabile nell'app"><span>App</span></label></div>`).join("")}</div>
      <button class="btn full" data-act="modPiano">Nuovo abbonamento</button>
      <div class="card"><form class="form" data-form="tess"><label class="campo">Tesseramento anno sportivo (€)<input type="text" name="euro" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" value="${(p.tesseramentoCent / 100).toFixed(2).replace(".", ",")}"></label><p class="errore" role="alert"></p><button class="btn full" type="submit">Salva</button></form></div>${htmlCodici()}`;
  },
};
// ── Codici sconto sul tesseramento ──
const nomePiano = (c) => (S.cache.piani.piani.find((p) => p.codice === c) || { nome: c }).nome;
function htmlCodici() {
  const k = S.cache.codici;
  if (!k || !Array.isArray(k.codici)) return "";
  return `<div class="card"><h3>Codici sconto</h3><p class="small muted">Chi compra gli abbonamenti scelti con il codice paga meno il tesseramento. Vale una volta per persona, nell'app e in Cassa.</p>
    ${k.codici.length ? `<div class="lista">${k.codici.map((c) => `<button class="el" data-act="modCodice" data-codice="${h(c.codice)}"><div class="cosa"><b>${h(c.codice)} <span class="badge ${c.vivo ? "ok" : ""}">${c.vivo ? "attivo" : c.attivo === false ? "spento" : c.al && c.al < oggi() ? "scaduto" : "esaurito"}</span></b>
      <span class="small muted">Tesseramento ${c.tessCent ? `a ${euro2(c.tessCent)}` : "gratis"} · ${c.piani.map((x) => h(nomePiano(x))).join(", ")}${c.al ? ` · fino al ${dataIt(c.al)}` : ""}</span>
      <span class="small muted">Usato ${c.usi === 1 ? "1 volta" : `${c.usi} volte`}${c.max ? ` su ${c.max}` : ""}${c.scontatoCent ? ` · ${euro2(c.scontatoCent)} scontati` : ""}</span></div>${icona("chev", "chev")}</button>`).join("")}</div>` : '<p class="vuoto">Nessun codice.</p>'}
    <button class="btn full" data-act="modCodice">Nuovo codice</button></div>`;
}
azioni.modCodice = (el) => {
  const k = S.cache.codici, v = k.codici.find((c) => c.codice === el.dataset.codice);
  const piani = S.cache.piani.piani.filter((p) => (p.attivo && !p.senzaTesseramento) || (v && v.piani.includes(p.codice)));
  const c = v || { codice: "", tessCent: 0, piani: piani.filter((p) => /on-?ramp/i.test(p.nome)).map((p) => p.codice), al: "", max: 0, attivo: true };
  popup({ titolo: v ? `Codice ${v.codice}` : "Nuovo codice sconto", full: true, corpo: `<form class="form" data-form="codice"><input type="hidden" name="nuovo" value="${v ? "" : "1"}">
    <label class="campo">Codice${v ? " <small>(non modificabile)</small>" : ""}<input type="text" class="maiusc" name="codice" value="${h(c.codice)}" ${v ? "readonly" : ""} required minlength="3" maxlength="20" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="es. ONRAMP2027"></label>
    <label class="campo">Quanto costa il tesseramento col codice (€)<input type="text" name="euro" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" value="${(c.tessCent / 100).toFixed(2).replace(".", ",")}" required><small>0 = gratis. Senza codice costa ${euro2(k.tesseramentoCent)}.</small></label>
    <fieldset class="stack" style="border:1px solid var(--line);border-radius:10px;padding:10px"><legend class="small muted">Vale comprando</legend>${piani.map((p) => `<label class="check"><input type="checkbox" name="pc_${h(p.codice)}" ${c.piani.includes(p.codice) ? "checked" : ""}><span>${h(p.nome)}</span></label>`).join("")}</fieldset>
    <label class="campo">Valido fino al <small>(vuoto = senza scadenza)</small><input type="date" name="al" value="${h(c.al || "")}"></label>
    <label class="campo">Quante persone possono usarlo <small>(0 = senza limite)</small><input type="number" name="max" min="0" max="9999" value="${c.max || 0}"></label>
    <label class="check"><input type="checkbox" name="attivo" ${c.attivo !== false ? "checked" : ""}><span>Attivo</span></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.codice = async (f, d) => {
  const r = await api("salvaCodiceSconto", { nuovo: !!d.nuovo, codice: d.codice, tessCent: Math.round(Number(String(d.euro).replace(",", ".")) * 100),
    piani: Object.keys(d).filter((k) => k.startsWith("pc_")).map((k) => k.slice(3)), al: d.al || "", max: Number(d.max) || 0, attivo: !!d.attivo });
  S.cache.codici = r; S.info = null; S.cache.piani = { ...S.cache.piani, codicePiani: [...new Set(r.codici.filter((c) => c.vivo).flatMap((c) => c.piani))] };
  chiudiPopup(); toast("Codice salvato"); ridisegna();
};
azioni.modPiano = (el) => {
  const p = (el.dataset.codice && S.cache.piani.piani.find((x) => x.codice === el.dataset.codice)) || { attivo: true, onlineAcquistabile: true, mesi: 1, ordine: 50 };
  const tipi = (S.cache.gp && S.cache.gp.tipi) || [];
  popup({ titolo: p.codice ? p.nome : "Nuovo abbonamento", full: true, corpo: `<form class="form" data-form="salvaPiano">
    <label class="campo">Codice <small>(non modificabile dopo)</small><input type="text" name="codice" value="${h(p.codice || "")}" ${p.codice ? "readonly" : ""} required pattern="[a-z0-9_]+" placeholder="es. mensile_open"></label>
    <label class="campo">Nome<input type="text" name="nome" value="${h(p.nome || "")}" required></label>
    <label class="campo">Prezzo (€)${p.rate ? " – importo della singola rata" : ""}<input type="text" name="euro" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" value="${p.prezzoCent ? (p.prezzoCent / 100).toFixed(2).replace(".", ",") : ""}" required></label>
    <div class="riga" style="flex-wrap:nowrap"><label class="campo" style="flex:1">Durata (mesi)<input type="number" name="mesi" value="${p.mesi || 0}" min="0"></label><label class="campo" style="flex:1">Ingressi <small>(0 = illimitati)</small><input type="number" name="ingressi" value="${p.ingressi || 0}" min="0"></label></div>
    <div class="riga" style="flex-wrap:nowrap"><label class="campo" style="flex:1">Classi a settimana <small>(0 = libere)</small><input type="number" name="settimana" value="${p.settimana || 0}" min="0"></label><label class="campo" style="flex:1">Rate mensili <small>(0 o 12, solo annuali)</small><input type="number" name="rate" value="${p.rate || 0}" min="0" max="12" step="12"></label></div>
    <label class="campo">Ordine in elenco<input type="number" name="ordine" value="${p.ordine || 50}"></label>
    ${tipi.length ? `<fieldset class="stack" style="border:1px solid var(--line);border-radius:10px;padding:10px"><legend class="small muted">Tipi di classe inclusi (nessuno = tutti)</legend>${tipi.map((t) => `<label class="check"><input type="checkbox" name="tipo_${t._id}" ${(p.tipiInclusi || []).includes(t._id) ? "checked" : ""}><span>${h(t.nome)}</span></label>`).join("")}</fieldset>` : ""}
    <label class="check"><input type="checkbox" name="personal" ${p.personal ? "checked" : ""}><span>Pacchetto Personal: gli ingressi sono crediti per i PT e non valgono per le classi</span></label>
    <label class="check"><input type="checkbox" name="senzaTesseramento" ${p.senzaTesseramento ? "checked" : ""}><span>Non richiede il tesseramento (es. drop-in)</span></label>
    <label class="check"><input type="checkbox" name="onlineAcquistabile" ${p.onlineAcquistabile ? "checked" : ""}><span>Acquistabile online dagli utenti</span></label>
    <label class="check"><input type="checkbox" name="attivo" ${p.attivo ? "checked" : ""}><span>Attivo</span></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
// con il server non ancora aggiornato si perderebbe l'impostazione Personal dei pacchetti
const serverPianiOk = () => !S.cache.piani.piani.length || "personal" in S.cache.piani.piani[0];
azioni.pianoApp = async (el) => {
  const p = S.cache.piani.piani.find((x) => x.codice === el.dataset.codice);
  if (!p) return;
  if (!serverPianiOk()) { toast("Pubblica prima il sito asdgrossbox.com, poi riprova.", true); return; }
  const nuovo = !p.onlineAcquistabile;
  setTimeout(() => { el.checked = nuovo; }, 0);
  await esegui(el, async () => {
    const r = await api("salvaPiano", { dati: { ...p, onlineAcquistabile: nuovo } });
    S.cache.piani = { ...S.cache.piani, piani: r.piani }; S.info = null;
    toast(nuovo ? `${p.nome}: visibile e acquistabile nell'app` : `${p.nome}: nascosto agli utenti, si vende solo dalla Cassa`);
  });
  ridisegna();
};
moduliInvio.salvaPiano = async (f, d) => {
  if (!serverPianiOk()) throw new Error("Pubblica prima il sito asdgrossbox.com, poi riprova.");
  const tipiInclusi = Object.keys(d).filter((k) => k.startsWith("tipo_")).map((k) => k.slice(5));
  const r = await api("salvaPiano", { dati: {
    codice: d.codice, nome: d.nome, prezzoCent: Math.round(Number(String(d.euro).replace(",", ".")) * 100), mesi: d.mesi, ingressi: d.ingressi, settimana: d.settimana, rate: d.rate, ordine: d.ordine,
    tipiInclusi, personal: !!d.personal, senzaTesseramento: !!d.senzaTesseramento, onlineAcquistabile: !!d.onlineAcquistabile, attivo: !!d.attivo,
  } });
  S.cache.piani = { ...S.cache.piani, piani: r.piani }; S.info = null; chiudiPopup(); toast("Abbonamento salvato"); ridisegna();
};
moduliInvio.tess = async (f, d) => { await api("salvaTesseramento", { prezzoCent: Math.round(Number(String(d.euro).replace(",", ".")) * 100) }); S.info = null; toast("Prezzo del tesseramento salvato"); };

schermi.documenti = {
  titolo: "Regolamento e privacy", tab: "altro", indietro: "altro",
  carica: async () => { [S.cache.docs, S.info] = await Promise.all([api("documenti").then((r) => r.documenti), api("info")]); },
  html: () => {
    const GEN = ["genitore_nome", "genitore_cognome", "genitore_codice_fiscale", "genitore_data_nascita", "genitore_luogo_nascita", "genitore_via", "genitore_citta", "genitore_cap", "genitore_provincia", "genitore_telefono", "genitore_email", "genitore_qualita", "genitore_documento", "genitore_rilascio", "immagini_minore"];
    const sez = (tipo, nome) => {
      const v = S.cache.docs.filter((x) => x.tipo === tipo), c = v[0];
      // scarico minorenni non ancora pubblicato: si parte dal testo del modulo cartaceo, già in uso
      const testo = c ? c.testo : tipo === "minori" && S.info && S.info.minori ? S.info.minori.testo : "";
      return `<div class="card"><div class="riga tra"><h2>${nome}</h2>${c ? `<span class="badge acc">v${c.versione} del ${dataIt(c.data)}</span>` : tipo === "minori" ? '<span class="badge acc">Modulo GrossBox in uso</span>' : '<span class="badge warn">Non pubblicato</span>'}</div>
        ${tipo === "minori" ? '<p class="small muted">Lo firma il genitore o tutore durante la registrazione di un minorenne (e al primo accesso dei minorenni già iscritti), insieme al regolamento.</p>' : ""}
        <form class="form" data-form="pubblicaDoc"><input type="hidden" name="tipo" value="${tipo}">
          <label class="campo">Testo<textarea name="testo" rows="12" id="testo_${tipo}">${h(testo)}</textarea></label>
          <details><summary class="small">Campi automatici e formattazione</summary><p class="small muted" style="margin-top:8px">Scrivi questi segnaposto nel testo: diventano i dati dell'utente che firma.<br>
            ${["nome", "cognome", "codice_fiscale", "data_nascita", "luogo_nascita", "via", "citta", "cap", "provincia", "telefono", "email", "data_odierna", "firma"].concat(tipo === "minori" ? GEN : []).map((k) => `<code>[[${k}]]</code>`).join(" ")}<br>
            <code>[[firma]]</code> riporta la firma dell'utente (firma una volta sola, vale per tutti i punti). <code># Titolo</code>, <code>## Sottotitolo</code>, <code>- elenco</code>, <code>---</code> linea, <code>**grassetto**</code>.</p></details>
          <div class="riga"><button class="btn sm" type="button" data-act="anteprimaDoc" data-tipo="${tipo}">Anteprima con i miei dati</button>${tipo === "regolamento" ? '<button class="btn sm" type="button" data-act="modelloDoc">Usa il modello GrossBox</button>' : ""}</div>
          <label class="campo">Oppure PDF <small>(facoltativo)</small><input type="file" name="pdf" accept="application/pdf"></label>
          <p class="small muted">Pubblicando una nuova versione, chi è già iscritto dovrà rileggerla e firmarla al prossimo accesso. Le versioni precedenti restano archiviate.</p>
          <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Pubblica nuova versione</button></form>
        ${v.length > 1 ? `<details><summary class="small">Versioni precedenti (${v.length - 1})</summary><div class="stack small" style="margin-top:8px">${v.slice(1).map((x) => `<span>v${x.versione} del ${dataIt(x.data)}</span>`).join("")}</div></details>` : ""}</div>`;
    };
    return `${sez("regolamento", "Regolamento")}${sez("minori", "Scarico minorenni")}${sez("privacy", "Informativa privacy")}<p class="small muted">Il testo dell'informativa conviene farlo preparare o rivedere dal consulente privacy dell'ASD.</p>`;
  },
};
const MODELLO_MODULI = "# 1. Modulo di scarico di responsabilità A.S.D. GrossFit\n\nIo sottoscritto/a [[cognome]] [[nome]], C.F. [[codice_fiscale]],\nresidente in [[via]], [[cap]] [[citta]] ([[provincia]])\n\n**DICHIARO**\n\n1. di essere in possesso di certificazione medica in corso di validità per l'idoneità all'attività sportiva non agonistica;\n2. di essere in condizioni psicofisiche idonee per l'attività;\n3. di non aver assunto e di non assumere nelle 48 ore precedenti l'attività sostanze stupefacenti e/o psicotrope, di non essere sotto l'effetto di farmaci, di non aver ecceduto nel consumo di bevande alcoliche e cibo;\n4. di essere a conoscenza dei rischi, prevedibili ed imprevedibili, connessi alla pratica dell'attività pur non potendosi considerare tale un'attività potenzialmente pericolosa.\n\n**DICHIARO INOLTRE**\n\n5. di assumermi sin da ora ogni e qualsiasi responsabilità riguardo la mia persona, per danni personali e/o procurati ad altri (e/o a cose) a causa di un mio comportamento non conforme alle norme;\n6. per me, nonché per i miei eredi e/o aventi causa, di sollevare l'A.S.D. GrossFit, i suoi collaboratori e/o dipendenti, nonché i loro eredi e/o aventi causa da ogni responsabilità per lesioni, morte e/o qualsivoglia danno (anche causato da terzi) dovesse derivare alla mia persona in occasione ed a causa dell'attività svolta presso l'Associazione e presso i locali in via Pitagora 16H, 35030 Rubano (PD);\n7. di avere attentamente letto e valutato il contenuto del presente documento e di avere compreso chiaramente il significato di ogni singolo punto prima di sottoscriverlo. Capisco e condivido pienamente gli scopi di queste norme stabilite per la mia sicurezza e che non rispettarle può porre sia me che i miei compagni in una situazione di pericolo. Agli effetti degli artt. 1341 e 1342 del Codice Civile, dichiaro di approvare specificamente i punti 1, 2, 3, 4, 5, 6, 7 della presente scrittura.\n\nPadova, [[data_odierna]] — Firma\n[[firma]]\n\n## Trattamento dei dati personali\n\nAi sensi del Decreto Legislativo 30 giugno 2003, n. 196 e del GDPR (Regolamento UE 2016/679), il sottoscritto dichiara di autorizzare l'A.S.D. GrossFit all'utilizzo in esclusiva di tutte le immagini video e fotografiche che verranno prodotte, allo scopo di divulgare la sopracitata attività sul sito Internet o brochure illustrative. Fornisce inoltre il consenso al trattamento dei propri dati personali da parte della stessa Associazione per le sue finalità istituzionali e amministrative.\n\nPadova, [[data_odierna]] — Firma\n[[firma]]\n\n---\n\n# 2. Tesseramento A.S.D. GrossFit\n\nIl/La sottoscritto/a [[cognome]] [[nome]], nato/a a [[luogo_nascita]] il [[data_nascita]],\ncodice fiscale [[codice_fiscale]],\nresidente in [[via]], [[cap]] [[citta]] ([[provincia]]),\ntelefono [[telefono]], e-mail [[email]]\n\n**CHIEDE**\n\ndi essere ammesso, dopo aver preso visione e approvato lo statuto sociale ed il regolamento interno, quale socio dell'Associazione Sportiva Dilettantistica A.S.D. GrossFit, impegnandosi a pagare la quota sociale determinata per l'anno corrente e, ricevuta l'informativa sull'utilizzazione dei propri dati personali ai sensi dell'art. 13 del Decreto Legislativo 30 giugno 2003 n. 196, consente al loro trattamento nella misura necessaria per il perseguimento degli scopi statutari. Consente anche che i dati riguardanti l'iscrizione siano comunicati agli enti e/o federazioni sportive a cui l'associazione aderisce e da questi trattati nella misura necessaria all'adempimento degli obblighi previsti dalla legge e dalle norme statutarie.\n\nFirma\n[[firma]]\n\n---\n\n# 3. Regolamento della struttura\n\nOrario di apertura: 06:00 - 22:30, tutti i giorni compresi i festivi\nAccesso: solo su prenotazione tramite l'app GrossBox\n\n## 1. Accesso ai locali\n- Ingresso riservato agli atleti tesserati e in regola con quota associativa e abbonamento.\n- Obbligatorio il certificato medico in corso di validità.\n- Vietato far entrare persone estranee o non tesserate.\n\n## 2. Prenotazione slot\n- Prenotazione obbligatoria sull'app GrossBox: senza prenotazione valida non si accede.\n- Massimo 2 slot al giorno per atleta.\n- I due slot devono essere consecutivi.\n\n## 3. Classi\n- Prenotabili da 3 giorni prima fino a 30 minuti prima dell'inizio.\n- Se non puoi partecipare, cancella in tempo e libera il posto entro 1 ora dall'inizio della classe.\n- Minimo 2 partecipanti: sotto tale numero la classe verrà annullata.\n- Classe delle 06:30: numero minimo di partecipanti da raggiungere entro le 20:30 del giorno precedente.\n\n## 4. Open Gym e classi\n- Negli orari coincidenti con le classi, gli slot disponibili per l'Open Gym sono limitati a un massimo di 6 (sei) posti.\n- I partecipanti all'Open Gym devono rimanere all'interno dello spazio dedicato all'Open Gym e limitare l'accesso all'area riservata alla classe.\n- Durante l'Open Gym ogni atleta segue esclusivamente la propria programmazione individuale. Non è consentito svolgere sedute comuni a più partecipanti, né istruire o programmare l'allenamento di altri. L'uso condiviso degli attrezzi resta libero.\n- La priorità di utilizzo degli attrezzi (Row, Bike, sbarre, bilancieri ecc.) spetta sempre alla classe in corso.\n- Il Coach gestisce spazi e attrezzi: le sue indicazioni valgono per tutti.\n\n## 5. Igiene e attrezzature\n- A fine allenamento pulisci attrezzi e spazio utilizzato, per chi viene dopo di te.\n- Vietato portare attrezzi fuori dalla struttura senza approvazione del Coach.\n- Negli spogliatoi è obbligatorio mantenere ordine e pulizia.\n- Vietato lasciare la doccia aperta a vuoto.\n\n## 6. Abbonamenti e sospensioni\n- Gli abbonamenti non sono bloccabili, ad eccezione dell'annuale.\n- Annuale: massimo 2 sospensioni in 365 giorni dalla prima attivazione.\n- Sospensione minima 15 giorni, con 15 giorni di preavviso.\n\n## 7. Comportamento\n- Comportamento corretto e rispettoso verso staff, Coach e altri atleti.\n- L'Associazione non risponde di oggetti personali lasciati incustoditi: non lasciare valori negli spogliatoi.\n- Il mancato rispetto del regolamento comporta richiamo, sospensione o esclusione senza rimborso.\n\n## 8. Safeguarding\n- Per i termini del Safeguarding fai riferimento al nostro sito internet asdgrossbox.com\n\n---\n\n**EMERGENZE** — sanitarie o di altra natura: chiama subito il 389 9275172\nNumero unico emergenze: 112\n\nGrossBox - Via Pitagora 16H, 35030 Rubano (PD) - Tel. 389 9275172\nSintesi del Regolamento Interno. Il testo integrale è disponibile su richiesta alla Direzione.\n\nCon la presente confermo di aver compreso a pieno il regolamento.\n[[firma]]\n";
azioni.modelloDoc = async () => {
  const t = document.getElementById("testo_regolamento");
  if (t.value.trim() && !(await conferma("Sostituire il testo?", "Nel riquadro metto il modello con scarico di responsabilità, tesseramento e regolamento. Non viene pubblicato niente finché non premi Pubblica.", "Sostituisci"))) return;
  t.value = MODELLO_MODULI; t.focus();
};
azioni.anteprimaDoc = (el) => {
  const t = document.getElementById(`testo_${el.dataset.tipo}`);
  const datiAnt = el.dataset.tipo === "minori" ? conGenitore(S.utente, { nome: "Nome", cognome: "Genitore", qualita: "genitore" }, true) : S.utente;
  popup({ titolo: "Anteprima", full: true, corpo: `<div class="doc doc-carta">${htmlDocumento(t.value, datiAnt)}</div><p class="small muted">Così lo vedrà l'utente, con i suoi dati. Dopo la firma, al posto dei riquadri “Firma” comparirà la sua firma.</p>` });
};
moduliInvio.pubblicaDoc = async (f, d) => {
  const file = f.pdf.files[0];
  const pdf = file ? await leggiFile(file) : "";
  if (!(await conferma("Pubblicare la nuova versione?", "Tutti gli utenti dovranno firmarla di nuovo al prossimo accesso.", "Pubblica"))) return;
  const r = await api("pubblicaDocumento", { tipo: d.tipo, testo: d.testo, pdf });
  S.info = null; toast(`Versione ${r.versione} pubblicata`); vai("documenti");
};

schermi.impostazioni = {
  titolo: "Impostazioni", tab: "altro", indietro: "altro",
  carica: async () => {
    S.cache.imp = await api("impostazioni");
  },
  html: () => {
    const s = S.cache.imp.societa;
    const c = (n, l, extra = "") => `<label class="campo">${l}<input type="text" name="${n}" value="${h(s[n] || "")}" ${extra}></label>`;
    return `<div class="card"><h2>Dati della società</h2><p class="small muted">Stampati su tutte le nuove ricevute. Quelle già emesse restano com'erano.</p>
      <form class="form" data-form="salvaSocieta">${c("denominazione", "Denominazione")}${c("indirizzo", "Indirizzo sede")}${c("citta", "CAP, città e provincia")}${c("codiceFiscale", "Codice fiscale")}${c("partitaIva", "Partita IVA")}
        ${c("federazione", "Federazione o ente (sigla)")}${c("federazioneEstesa", "Federazione o ente (nome esteso)")}${c("codiceSocieta", "Codice società")}${c("contatti", "Email e telefono")}
        <label class="campo">Dicitura in calce <small>({denominazione}, {federazione}, {federazioneEstesa}, {codiceSocieta} vengono sostituiti)</small><textarea name="dicitura">${h(s.dicitura || "")}</textarea></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva dati società</button></form></div>
`;
  },
};
// regole ingresso (prenotazioni, disdette, tolleranza della porta): voce a parte del menu Altro (il promemoria di rinnovo è in Notifiche utenti)
schermi.regole = {
  titolo: "Regole ingresso", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.regole = (await api("regole")).regole; },
  html: () => {
    const r = S.cache.regole;
    return `<div class="card"><p class="small muted" style="margin:0 0 4px">Valgono per tutti gli utenti, da subito.</p><form class="form" data-form="salvaRegole">
        <h3 style="margin:0">Prenotazioni</h3>
        <label class="campo">Le prenotazioni aprono (giorni prima)<input type="number" name="aperturaGiorni" value="${r.aperturaGiorni}" min="1" max="14" required></label>
        <label class="campo">Disdetta possibile fino a (ore prima)<input type="number" name="disdettaOre" value="${r.disdettaOre}" min="0" max="48" step="0.5" required></label>
        <h3 style="margin:8px 0 0">Ingresso dalla porta</h3>
        <label class="campo">Giorni di tolleranza con l'abbonamento scaduto<input type="number" name="tolleranzaPorta" value="${Number(r.tolleranzaPorta) || 0}" min="0" max="30" required></label>
        <p class="small muted" style="margin:-4px 0 0">Per questi giorni dopo la scadenza il codice, il QR e l'apertura dall'app fanno ancora entrare. Con 0 la porta si chiude il giorno dopo la scadenza. Le prenotazioni non cambiano: per prenotare serve sempre l'abbonamento valido.</p>
        <label class="campo">Notifica di ingresso con abbonamento scaduto: dopo quanti giorni dalla scadenza<input type="number" name="notificaScadutiGiorni" value="${Number(r.notificaScadutiGiorni) || 0}" min="0" max="60" required></label>
        <p class="small muted" style="margin:-4px 0 0">L'avviso parte quando chi è scaduto da almeno questi giorni entra (nei giorni di tolleranza) o prova a entrare: una volta al giorno per persona, al cliente e allo staff scelto in Notifiche staff. Con 0 parte dal giorno dopo la scadenza.</p>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva regole</button></form></div>
      <p class="tiny muted" style="margin-top:8px">Il promemoria di rinnovo dell'abbonamento si imposta in Altro → Notifiche utenti.</p>`;
  },
};
moduliInvio.salvaSocieta = async (f, d) => { await api("salvaImpostazioni", { societa: d }); toast("Dati della società salvati"); };
moduliInvio.salvaRegole = async (f, d) => { S.cache.regole = (await api("salvaRegole", { regole: d })).regole; toast("Regole salvate"); };

// ── WOD della settimana (nel database dell'app; la WOD TV li legge da lì) ──
const SEZIONI_WOD = ["Warm-up", "Strength", "Weightlifting", "Gymnastic", "Skill", "WOD", "Funct BB", "Cardio Sunday", "Cool down"];
// classi a cui si può assegnare un workout (diventano la sezione del blocco nell'app e sulla TV)
const CLASSI_WOD = ["CrossTraining", "Strength", "Weightlifting", "Powerlifting", "Skill Class"];
const opzioniSezioneWod = (val) => {
  const altre = SEZIONI_WOD.filter((s) => !CLASSI_WOD.includes(s));
  const extra = val && !CLASSI_WOD.includes(val) && !altre.includes(val) ? [val] : [];
  return `<optgroup label="Classe">${CLASSI_WOD.map((s) => `<option ${s === val ? "selected" : ""}>${h(s)}</option>`).join("")}</optgroup>
    <optgroup label="Altre sezioni">${altre.concat(extra).map((s) => `<option ${s === val ? "selected" : ""}>${h(s)}</option>`).join("")}</optgroup>`;
};
const lunediDi = (iso) => { const g = new Date(`${iso}T12:00:00Z`).getUTCDay(); return addGiorni(iso, g === 0 ? -6 : 1 - g); };
schermi.wod = {
  titolo: "WOD", tab: "wod",
  pronto: () => !!(S.cache.wod && S.cache.wodDal),
  carica: async () => {
    S.cache.wodDal = S.cache.wodDal || lunediDi(oggi());
    S.cache.wod = await apiVeloce("wodSettimana", { dal: S.cache.wodDal });
  },
  html: () => {
    const w = S.cache.wod, dal = S.cache.wodDal, o = oggi();
    const giorni = [0, 1, 2, 3, 4, 5, 6].map((i) => addGiorni(dal, i));
    return `<div class="riga" style="flex-wrap:nowrap;gap:8px"><button class="btn pri full" data-act="nuovoWorkout">+ Aggiungi workout</button><button class="btn full" data-act="vai" data-to="wodtv">WOD TV CONTROL</button></div>
      <div class="riga tra" style="flex-wrap:nowrap"><button class="btn sm" data-act="wodSett" data-dal="${addGiorni(dal, -7)}" aria-label="Settimana precedente">${icona("back")}</button>
        <b class="center">${dataIt(dal).slice(0, 5)} – ${dataIt(addGiorni(dal, 6))}</b>
        <button class="btn sm" data-act="wodSett" data-dal="${addGiorni(dal, 7)}" aria-label="Settimana successiva">${icona("chev")}</button></div>
      ${lunediDi(o) !== dal ? `<button class="btn ghost sm" data-act="wodSett" data-dal="${lunediDi(o)}">Torna a questa settimana</button>` : ""}
      ${giorni.map((d) => {
        const b = w.blocchi.filter((x) => x.data === d);
        return `<div class="card wodgiorno ${d === o ? "oggi" : ""}" style="gap:8px"><div class="riga tra" style="flex-wrap:nowrap"><b>${h(giornoLungo(d))}${d === o ? ' <span class="badge ok">oggi</span>' : ""}</b><button class="btn sm ${b.length ? "" : "pri"}" data-act="modWod" data-data="${d}">${b.length ? "Modifica" : "Aggiungi"}</button></div>
          ${b.length ? b.map((x) => `<div class="blocco"><span class="sez">${h(x.sezione)}</span><pre>${h(x.contenuto)}</pre></div>`).join("") : '<span class="small muted">Nessun WOD</span>'}</div>`;
      }).join("")}`;
  },
};
azioni.wodSett = (el) => { S.cache.wodDal = el.dataset.dal; vai("wod"); };
// all'apertura della settimana in corso si parte dal giorno di oggi (i giorni prima restano sopra)
schermi.wod.dopo = () => { if (S.cache.wodDal === lunediDi(oggi()) && S.cache.wodDal !== oggi()) scorriAllApertura("wod", "#app .wodgiorno.oggi"); };
const htmlBloccoWod = (b = {}) => `<div class="bloccoWod card" style="gap:8px;padding:12px">
  <div class="riga" style="flex-wrap:nowrap;gap:6px"><select class="sezWod" aria-label="Classe o sezione" style="flex:1;min-width:0">${opzioniSezioneWod(b.sezione || "CrossTraining")}</select>
  <button type="button" class="btn sm" data-act="suWod" aria-label="Sposta su">↑</button><button type="button" class="btn sm" data-act="giuWod" aria-label="Sposta giù">↓</button><button type="button" class="btn sm bad" data-act="togliWod" aria-label="Togli il blocco">✕</button></div>
  <textarea class="contWod" rows="7" placeholder="es. AMRAP 15'&#10;15 CTB&#10;12 Thruster&#10;&#10;RX 40/25 kg">${h(b.contenuto || "")}</textarea></div>`;
azioni.modWod = (el) => {
  const data = el.dataset.data;
  const b = S.cache.wod.blocchi.filter((x) => x.data === data);
  popup({ titolo: giornoLungo(data), full: true, corpo: `<form class="form" data-form="salvaWod"><input type="hidden" name="data" value="${h(data)}">
    <datalist id="sezioniWod">${SEZIONI_WOD.map((s) => `<option value="${h(s)}">`).join("")}</datalist>
    <div id="blocchiWod" class="form" style="gap:10px">${(b.length ? b : [{ sezione: "CrossTraining" }]).map(htmlBloccoWod).join("")}</div>
    <button type="button" class="btn full" data-act="aggWod">+ Aggiungi blocco</button>
    <p class="small muted">La TV e l'app mostrano i blocchi in quest'ordine. I blocchi vuoti non vengono salvati: per cancellare il WOD del giorno svuotali e salva.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
// "+ Aggiungi workout": stesso workout su uno o più giorni della settimana scelta, per la classe scelta
const NW = { dal: "", blocchi: [] };
function htmlGiorniWorkout() {
  const o = oggi(), lun = lunediDi(o);
  const giorni = [0, 1, 2, 3, 4, 5, 6].map((i) => addGiorni(NW.dal, i));
  return `<div class="riga tra" style="flex-wrap:nowrap;gap:8px"><button type="button" class="btn sm" data-act="nwSett" data-dal="${addGiorni(NW.dal, -7)}" aria-label="Settimana precedente">${icona("back")}</button>
      <b class="center">Settimana ${dataIt(NW.dal).slice(0, 5)} – ${dataIt(addGiorni(NW.dal, 6)).slice(0, 5)}</b>
      <button type="button" class="btn sm" data-act="nwSett" data-dal="${addGiorni(NW.dal, 7)}" aria-label="Settimana successiva">${icona("chev")}</button></div>
    ${NW.dal !== lun ? `<button type="button" class="btn ghost sm" data-act="nwSett" data-dal="${lun}">Torna a questa settimana</button>` : ""}
    <div class="riga" style="gap:6px">${giorni.map((d) => `<label class="check" style="flex:1 1 30%;min-width:96px"><input type="checkbox" name="giorno" value="${d}" ${d === o ? "checked" : ""}><span>${h(giornoBreve(d))} ${numGiorno(d)}${NW.blocchi.some((x) => x.data === d) ? " ·" : ""}</span></label>`).join("")}</div>
    <span class="tiny muted">Il puntino indica i giorni che hanno già un workout.</span>`;
}
azioni.nuovoWorkout = () => {
  NW.dal = S.cache.wodDal; NW.blocchi = S.cache.wod.blocchi;
  popup({ titolo: "Aggiungi workout", full: true, corpo: `<form class="form" data-form="salvaWorkout">
    <label class="campo">Classe<select name="classe">${CLASSI_WOD.map((c) => `<option>${h(c)}</option>`).join("")}</select></label>
    <div class="campo" style="display:flex;flex-direction:column;gap:8px"><span class="small muted" style="font-weight:600">Giorni</span><div id="nwGiorni" style="display:flex;flex-direction:column;gap:8px">${htmlGiorniWorkout()}</div></div>
    <label class="campo">Workout<textarea name="contenuto" rows="9" required placeholder="es. AMRAP 15'&#10;15 CTB&#10;12 Thruster&#10;&#10;RX 40/25 kg"></textarea></label>
    <p class="small muted">Il workout si aggiunge in fondo a quello già presente nei giorni scelti, con il nome della classe come titolo. Per cambiarlo o toglierlo usa "Modifica" sul giorno.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Aggiungi</button></form>` });
};
azioni.nwSett = (el) => esegui(el, async () => {
  const dal = el.dataset.dal;
  const r = dal === S.cache.wodDal ? S.cache.wod : await apiVeloce("wodSettimana", { dal });
  NW.dal = dal; NW.blocchi = r.blocchi || [];
  const box = document.getElementById("nwGiorni");
  if (box) box.innerHTML = htmlGiorniWorkout();
});
moduliInvio.salvaWorkout = async (f) => {
  const giorni = [...f.querySelectorAll('input[name="giorno"]:checked')].map((x) => x.value);
  const contenuto = f.contenuto.value.replace(/\s+$/, "");
  const classe = f.classe.value;
  if (!giorni.length) throw new Error("Scegli almeno un giorno.");
  if (!contenuto.trim()) throw new Error("Scrivi il workout.");
  for (const d of giorni) {
    const esistenti = NW.blocchi.filter((x) => x.data === d).map((x) => ({ sezione: x.sezione, contenuto: x.contenuto }));
    await api("salvaWod", { data: d, blocchi: esistenti.concat({ sezione: classe, contenuto }) });
  }
  S.cache.wodDal = NW.dal; // si torna sulla settimana in cui si è aggiunto
  chiudiPopup(); toast(giorni.length === 1 ? "Workout aggiunto" : `Workout aggiunto in ${giorni.length} giorni`); vai("wod");
};
azioni.aggWod = () => { document.getElementById("blocchiWod").insertAdjacentHTML("beforeend", htmlBloccoWod()); };
azioni.togliWod = (el) => el.closest(".bloccoWod").remove();
azioni.suWod = (el) => { const b = el.closest(".bloccoWod"); if (b.previousElementSibling) b.parentNode.insertBefore(b, b.previousElementSibling); };
azioni.giuWod = (el) => { const b = el.closest(".bloccoWod"); if (b.nextElementSibling) b.parentNode.insertBefore(b.nextElementSibling, b); };
moduliInvio.salvaWod = async (f, d) => {
  const blocchi = [...f.querySelectorAll(".bloccoWod")]
    .map((x) => ({ sezione: x.querySelector(".sezWod").value.trim(), contenuto: x.querySelector(".contWod").value.replace(/\s+$/, "") }))
    .filter((b) => b.contenuto.trim());
  if (blocchi.some((b) => !b.sezione)) throw new Error("Dai un nome a ogni blocco (es. Strength, WOD).");
  await api("salvaWod", { data: d.data, blocchi });
  chiudiPopup(); toast(blocchi.length ? "WOD salvato" : "WOD del giorno cancellato"); vai("wod");
};

// ── News (admin e segreteria) ──
let imgNews = null; // nuova immagine scelta (data URL) per il modulo aperto
schermi.newsStaff = {
  titolo: "News", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.newsStaff = (await apiVeloce("newsStaff")).news; },
  html: () => {
    const o = oggi(), l = S.cache.newsStaff;
    const stato = (n) => !n.pubblicata ? '<span class="badge">Bozza</span>'
      : n.data > o ? `<span class="badge warn">Esce il ${dataIt(n.data)}</span>`
      : n.inHome && (!n.homeFinoAl || n.homeFinoAl >= o) ? '<span class="badge ok">In homepage</span>' : '<span class="badge">Pubblicata</span>';
    return `<button class="btn pri full" data-act="modNews">Nuova news</button>
      ${l.length ? `<div class="lista">${l.map((n) => `<button class="el" data-act="modNews" data-id="${n._id}"><div class="cosa"><b>${h(n.titolo)}</b><span class="small muted">${dataIt(n.data)}${n.immagine ? " · con foto" : ""}</span></div>${stato(n)}</button>`).join("")}</div>` : '<p class="vuoto">Nessuna news. Creane una: la vedranno gli utenti nella sezione News e, se vuoi, nella homepage dell\'app.</p>'}`;
  },
};
azioni.modNews = (el) => {
  const n = (el.dataset.id && S.cache.newsStaff.find((x) => x._id === el.dataset.id)) || { data: oggi(), pubblicata: true, inHome: true };
  imgNews = null;
  popup({ titolo: n._id ? "Modifica news" : "Nuova news", full: true, corpo: `<form class="form" data-form="salvaNews"><input type="hidden" name="_id" value="${h(n._id || "")}"><input type="hidden" name="togliImmagine" value="">
    <label class="campo">Titolo<input type="text" name="titolo" value="${h(n.titolo || "")}" maxlength="120" required></label>
    <label class="campo">Testo<textarea name="testo" rows="8" maxlength="5000" required>${h(n.testo || "")}</textarea></label>
    <div class="campo" style="display:flex;flex-direction:column;gap:8px"><span class="small muted" style="font-weight:600">Foto (facoltativa)</span>
      <div id="anteprimaNews">${n.immagine ? `<img class="anteprimaImg" src="${h(n.immagine)}/v1/fill/w_720,h_360,al_c,q_80,enc_auto/news.jpg" alt="">` : ""}</div>
      <div class="riga"><label class="btn sm" style="cursor:pointer">Scegli foto<input type="file" id="fileNews" accept="image/*" hidden></label>${n.immagine ? '<button type="button" class="btn sm bad" data-act="togliImgNews">Togli foto</button>' : ""}</div></div>
    <label class="campo">Data di pubblicazione<input type="date" name="data" value="${h(n.data || oggi())}"></label>
    <label class="check"><input type="checkbox" name="pubblicata" ${n.pubblicata !== false ? "checked" : ""}><span>Pubblicata (se togli la spunta resta una bozza visibile solo allo staff)</span></label>
    <label class="check"><input type="checkbox" name="inHome" ${n.inHome ? "checked" : ""}><span>Mostra nella homepage dell'app</span></label>
    <label class="check"><input type="checkbox" name="notifica"><span>Invia anche una notifica push agli utenti (solo se pubblicata da oggi)</span></label>
    <label class="campo">In homepage fino al <small>(vuoto = sempre; dopo resta nella sezione News)</small><input type="date" name="homeFinoAl" value="${h(n.homeFinoAl || "")}"></label>
    <label class="campo">Link <small>(facoltativo, es. iscrizione a un evento)</small><input type="url" name="link" value="${h(n.link || "")}" placeholder="https://"></label>
    <label class="campo">Testo del pulsante del link<input type="text" name="linkTesto" value="${h(n.linkTesto || "")}" maxlength="40" placeholder="es. Iscriviti"></label>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
    ${n._id ? `<button class="btn bad full" type="button" data-act="delNews" data-id="${n._id}">Elimina la news</button>` : ""}</form>` });
  document.getElementById("fileNews").addEventListener("change", async (e) => {
    try {
      imgNews = await leggiFile(e.target.files[0], { maxLato: 1400, qualita: 0.78 });
      if (!/^data:image\//.test(imgNews)) { imgNews = null; throw new Error("Scegli una foto (JPG o PNG)."); }
      document.getElementById("anteprimaNews").innerHTML = `<img class="anteprimaImg" src="${imgSicura(imgNews)}" alt="">`;
    } catch (x) { toast(x.message, true); }
  });
};
azioni.togliImgNews = (el) => {
  imgNews = null;
  const f = el.closest("form");
  f.togliImmagine.value = "1";
  document.getElementById("anteprimaNews").innerHTML = '<p class="small muted">La foto verrà tolta al salvataggio.</p>';
  el.remove();
};
moduliInvio.salvaNews = async (f, d) => {
  const r = await api("salvaNews", { dati: { ...d, _id: d._id || undefined, pubblicata: !!d.pubblicata, inHome: !!d.inHome, notifica: !!d.notifica, togliImmagine: !!d.togliImmagine && !imgNews, immagine: imgNews || "" } });
  imgNews = null; chiudiPopup(); toast(r.notifica ? `News salvata · notifica: ${r.notifica}` : "News salvata", r.notifica && r.notifica !== "inviata"); vai("newsStaff");
};

// ── Notifiche push (admin e segreteria) ──
const CANALI_UT = [["app", "App"], ["email", "Email"], ["whatsapp", "WhatsApp"]];
const testoGiorno = (g) => (g === 0 ? "Il giorno stesso" : g === 1 ? "1 giorno prima" : `${g} giorni prima`);
schermi.notifiche = {
  titolo: "Notifiche utenti", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.notUt = await api("notificheUtenti"); },
  html: () => {
    const n = S.cache.notUt, mod = puo("impNotifiche");
    const gruppi = [...new Set(n.tipi.map((t) => t.gruppo))];
    const cella = (t, c) => {
      if (!t.canali.includes(c)) return `<td class="nmCella"><span class="nmNo" title="${c === "whatsapp" ? "Serve un modello di messaggio approvato da Meta" : "Non disponibile"}">–</span></td>`;
      return `<td class="nmCella"><input type="checkbox" class="nmChk" data-act="notUtToggle" data-k="${h(t.k)}" data-c="${c}" ${n.canali[t.k] && n.canali[t.k][c] ? "checked" : ""} ${mod ? "" : "disabled"} aria-label="${h(t.nome)}: ${c}"></td>`;
    };
    const righe = gruppi.map((g) => `<tr class="nmGruppo"><th scope="colgroup">${h(g)}</th><td colspan="3"></td></tr>` + n.tipi.filter((t) => t.gruppo === g).map((t) => `<tr><th scope="row" class="nmTipo"><b>${h(t.nome)}</b><span>${h(t.desc)}</span></th>${CANALI_UT.map(([c]) => cella(t, c)).join("")}</tr>`).join("")).join("");
    const u = n.ultimo;
    return `<div class="card"><h3>Avviso a tutti</h3><p class="small muted">Notifica sul telefono di chi usa l'app e ha accettato le notifiche.</p>
      <form class="form" data-form="inviaNotifica">
        <label class="campo">Titolo<input type="text" name="titolo" maxlength="60" required placeholder="es. Box chiuso sabato"></label>
        <label class="campo">Testo<textarea name="testo" rows="3" maxlength="240" required></textarea></label>
        <label class="campo">Toccandola apre<select name="schermo"><option value="">L'app</option><option value="palinsesto">Palinsesto</option><option value="wodSoci">WOD</option><option value="news">News</option><option value="abbonamento">Abbonamento</option></select></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Invia a tutti</button>
      </form></div>
    <h3 style="margin-top:6px">Notifiche automatiche</h3>
    <p class="small muted">${mod ? "Spunta su quali canali arriva ogni notifica. Le modifiche valgono subito." : "Su quali canali arriva ogni notifica (le cambia l'admin)."}</p>
    ${n.email ? "" : '<div class="avviso warn">Email: manca ancora il modello di email su Wix, quindi le email non partono anche se spuntate.</div>'}
    <div class="nmWrap"><table class="nmTab"><thead><tr><th class="nmTipo" scope="col"><span>Notifica</span></th>${CANALI_UT.map(([, t]) => `<th scope="col" class="nmCol"><span class="nmNome">${t}</span></th>`).join("")}</tr></thead><tbody>${righe}</tbody></table></div>
    <p class="tiny muted" style="margin-top:8px">App = notifica sul telefono. WhatsApp solo dove c'è un modello approvato da Meta («–» = non disponibile).</p>
    <div class="card" style="gap:10px;margin-top:14px"><h3>Promemoria di rinnovo</h3>
      <p class="small muted">Ogni mattina alle 9 a chi ha l'abbonamento in scadenza e non l'ha ancora rinnovato. Scegli quando mandarlo:</p>
      <div class="filtri" style="flex-wrap:wrap;overflow:visible">${n.giorniPossibili.map((g) => `<button class="btn sm" data-act="notUtGiorno" data-g="${g}" aria-pressed="${n.giorni.includes(g)}" ${mod ? "" : "disabled"}>${testoGiorno(g)}</button>`).join("")}</div>
      ${n.giorni.length ? "" : '<p class="small" style="color:var(--warn)">Nessun giorno scelto: il promemoria di rinnovo non parte.</p>'}
      ${u && u.giorno ? `<p class="small muted">Ultimo invio: ${dataIt(u.giorno)} · app ${u.app || 0} · email ${u.email || 0}${u.whatsapp != null ? ` · WhatsApp ${u.whatsapp}` : ""}</p>` : ""}
      ${mod ? '<button class="btn full" data-act="notUtProva">Vedi chi lo riceve</button>' : ""}</div>
    <div class="card" style="gap:8px;margin-top:14px"><b>Prova del nuovo badge</b><span class="small muted">Arriva solo a te: la notifica push di un nuovo badge e la finestra che compare dentro l'app.</span>
      <button class="btn full" data-act="provaPushBadge">Invia la notifica di prova al mio telefono</button>
      <span class="small muted">Prova il passaggio di livello in app</span><div class="seg" style="flex-wrap:wrap">${[["bronze", "Bronze"], ["silver", "Silver"], ["gold", "Gold"], ["beast", "Beast"], ["legend", "Legend"]].map(([k, t]) => `<button class="btn sm" data-act="provaAvvisoBadge" data-k="${k}">${t}</button>`).join("")}</div></div>`;
  },
};
const salvaNotUt = async (el, dati, msg) => {
  const y = window.scrollY, w = document.querySelector(".nmWrap"), x = w ? w.scrollLeft : 0;
  const r = await esegui(el, () => api("salvaNotificheUtenti", dati));
  if (r) { S.cache.notUt = r; toast(msg); }
  ridisegna();
  const w2 = document.querySelector(".nmWrap"); if (w2) w2.scrollLeft = x; window.scrollTo(0, y);
};
azioni.notUtToggle = (el) => {
  const { k, c } = el.dataset, on = !(S.cache.notUt.canali[k] || {})[c];
  setTimeout(() => { el.checked = on; }, 0);
  return salvaNotUt(el, { canali: { [k]: { [c]: on } } }, on ? "Canale attivato" : "Canale spento");
};
azioni.notUtGiorno = (el) => {
  const g = Number(el.dataset.g), cur = S.cache.notUt.giorni;
  const giorni = cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g];
  return salvaNotUt(el, { giorni }, "Giorni del promemoria salvati");
};
azioni.notUtProva = (el) => esegui(el, async () => {
  const r = await api("provaPromemoriaRinnovo");
  const canali = CANALI_UT.filter(([c]) => r.canali && r.canali[c]).map(([, t]) => t).join(", ") || "nessun canale";
  popup({ titolo: "Chi riceve il promemoria", full: true, corpo: `<p class="small muted">Con le scelte di adesso, contando le scadenze da oggi. Nessun messaggio inviato. Canali: ${h(canali)}.</p>
    ${r.gruppi.length ? r.gruppi.map((g) => `<h3>${testoGiorno(g.g)} · scade il ${dataIt(g.data)}</h3>${g.utenti.length ? `<div class="lista">${g.utenti.map((u) => `<div class="el"><div class="cosa"><b>${h(u.nome)}</b><span class="small muted">${u.telefono ? "" : "senza telefono · "}${u.email ? "" : "senza email"}</span></div></div>`).join("")}</div>` : '<p class="vuoto">Nessuno.</p>'}`).join("") : '<p class="vuoto">Nessun giorno scelto.</p>'}` });
});
azioni.provaPushBadge = (el) => esegui(el, async () => {
  await api("inviaNotifica", { utenteId: S.utente._id, titolo: "Nuovo badge: Gold! 🏅", testo: "Hai raggiunto 100 classi nel 2027: sei Gold. Continua così! (notifica di prova)", schermo: "profilo" });
  toast("Notifica di prova inviata al tuo telefono");
});
azioni.provaAvvisoBadge = (el) => {
  const l = [["bronze", "Bronze", 30], ["silver", "Silver", 60], ["gold", "Gold", 100], ["beast", "Beast", 130], ["legend", "Legend", 150]], i = Math.max(0, l.findIndex((x) => x[0] === el.dataset.k)), d = l[i + 1];
  mostraAvvisoBadge({ k: l[i][0], nome: l[i][1] }, l[i][2], new Date().getFullYear(), d ? { nome: d[1], mancano: d[2] - l[i][2] } : null);
};
moduliInvio.inviaNotifica = async (f, d) => {
  if (!(await conferma("Inviare la notifica?", "Arriva subito a tutti gli utenti con le notifiche attive.", "Invia"))) return;
  await api("inviaNotifica", { titolo: d.titolo, testo: d.testo, schermo: d.schermo });
  f.reset(); toast("Notifica inviata");
};
azioni.delNews = async (el) => {
  const id = el.dataset.id;
  if (!(await conferma("Eliminare la news?", "Sparisce dall'app per tutti. Non si può annullare.", "Elimina", true))) return;
  await esegui(null, async () => { await api("eliminaNews", { id }); vai("newsStaff"); toast("News eliminata"); });
};

// ── Statistiche (solo admin) ──
const MESI_BREVI = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const MESI_LUNGHI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
const meseBreve = (m) => MESI_BREVI[Number(m.slice(5, 7)) - 1];
const meseLungo = (m) => `${MESI_LUNGHI[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const perc = (x) => `${Math.round(x * 100)}%`;
// Grafico a colonne, una sola serie: valore all'ultima colonna e al massimo, il resto al tocco
function grafico(titolo, righe, valore, formato, sottotitolo = "") {
  const max = Math.max(1, ...righe.map(valore));
  const iMax = righe.findIndex((r) => valore(r) === max);
  return `<div class="card grafico" style="gap:8px"><div><h3 style="margin:0">${h(titolo)}</h3>${sottotitolo ? `<span class="small muted">${h(sottotitolo)}</span>` : ""}</div>
    <div class="tip small" aria-live="polite">Tocca una colonna per il valore</div>
    <div class="barre">${righe.map((r, i) => {
      const v = valore(r);
      const testo = `${meseLungo(r.mese)}: ${formato(v)}`;
      return `<button type="button" class="colonna" data-tip="${h(testo)}" aria-label="${h(testo)}"><span class="barra" style="height:${Math.max(1, Math.round((v / max) * 100))}%">${i === righe.length - 1 || i === iMax ? `<span class="val">${h(formato(v))}</span>` : ""}</span></button>`;
    }).join("")}</div>
    <div class="etic">${righe.map((r) => `<span>${meseBreve(r.mese)}</span>`).join("")}</div></div>`;
}
// soci abbonati = tutte le persone con un abbonamento attivo, lo stesso numero in Cockpit e Statistiche; chi è solo sospeso non conta
export const testoAltri = (r) => {
  const v = TIPI_ABB.filter((x) => r[x[0]]);
  return `${v.length > 1 ? v.map((x) => `${r[x[0]]} ${x[2]}`).join(", ") : ""}${r.sospesi ? `${v.length > 1 ? " · " : ""}non contati: ${r.sospesi} ${r.sospesi === 1 ? "sospeso" : "sospesi"}` : ""}`;
};
schermi.statistiche = {
  titolo: "Statistiche", get tab() { return daCockpit("statistiche") ? "cockpit" : "altro"; }, get indietro() { return daCockpit("statistiche") ? "cockpit" : "altro"; },
  carica: async () => {
    S.cache.statMesi = S.cache.statMesi || 12;
    // "cruscotto" dà le entrate scritte solo in Contabilità (Wellhub, quote a mano, eventi): il totale è lo stesso del Cockpit
    [S.cache.stat, S.cache.statBoiler, S.cache.statCr] = await Promise.all([api("statistiche", { mesi: S.cache.statMesi }), api("boilerAccensione", { giorni: 30 }).catch(() => null), puo("cockpit") && puo("ckIncassi") ? api("cruscotto").catch(() => null) : null]);
  },
  html: () => {
    const st = S.cache.stat, k = st.kpi, nM = S.cache.statMesi;
    const delta = k.incassoMesePrecCent ? (k.incassoMeseCent - k.incassoMesePrecCent) / k.incassoMesePrecCent : null;
    const tasso = k.tassoRinnovo === null ? "—" : perc(k.tassoRinnovo);
    const cr = S.cache.statCr, bu = cr && cr.budget, mese = MESI_LUNGHI[Number(st.oggi.slice(5, 7)) - 1];
    const altre = bu && bu.ok && typeof bu.entrateAltre === "number" ? bu.entrateAltre : null;   // null = non si sa: resta il solo incasso dell'app
    const maxPiano = Math.max(1, ...st.perPiano.map((p) => p.incassoCent));
    return `<div class="seg" role="group" aria-label="Periodo">${[6, 12, 24].map((n) => `<button class="btn sm ${n === nM ? "pri" : ""}" data-act="statPeriodo" data-n="${n}">${n} mesi</button>`).join("")}</div>
      <div class="kpi">
        ${k.ripartizione ? `<div><span class="small muted">Soci abbonati</span><b>${k.ripartizione.soci}</b><span class="tiny muted">${testoAltri(k.ripartizione)}</span></div>` : `<div><span class="small muted">Utenti con abbonamento attivo</span><b>${k.attiviOggi}</b><span class="tiny muted">su ${k.sociRegistrati} registrati</span></div>`}
        ${altre !== null ? `<div><span class="small muted">Entrate di ${mese}</span><b>${euro(k.incassoMeseCent + altre)}</b><span class="tiny muted">di cui dall'app ${euro(k.incassoMeseCent)}</span></div>`
          : `<div><span class="small muted">Incasso dall'app di ${mese}</span><b>${euro(k.incassoMeseCent)}</b><span class="tiny muted">${delta === null ? "mese scorso: —" : `${delta >= 0 ? "▲" : "▼"} ${perc(Math.abs(delta))} sul mese scorso`}</span></div>`}
        <div><span class="small muted">Abbonamenti venduti nel mese</span><b>${k.venditeMese}</b><span class="tiny muted">di cui ${k.nuoviMese} ${k.nuoviMese === 1 ? "nuovo utente" : "nuovi utenti"}</span></div>
        <div><span class="small muted">In scadenza nei prossimi 30 giorni</span><b>${k.scadenze30}</b><span class="tiny muted">tasso di rinnovo ${tasso}</span></div>
      </div>
      ${htmlStatBoiler()}
      ${grafico("Utenti con abbonamento attivo", st.serie, (r) => r.attiviNelMese, (v) => String(v), "Utenti con almeno un giorno di abbonamento nel mese")}
      ${grafico("Incasso abbonamenti", st.serie, (r) => r.abbonamentiCent, (v) => euro(v), "Ricevute valide con un abbonamento, per mese")}
      <div class="card" style="gap:8px"><h3 style="margin:0">Mese per mese</h3><div class="scorri"><table class="tab">
        <thead><tr><th>Mese</th><th>Attivi</th><th>Nuovi</th><th>Rinnovi</th><th>Incasso app</th></tr></thead>
        <tbody>${st.serie.slice().reverse().map((r) => `<tr><td>${meseBreve(r.mese)} ${r.mese.slice(2, 4)}</td><td>${r.attiviNelMese}</td><td>${r.nuovi}</td><td>${r.rinnovi}</td><td>${euro(r.incassoCent)}</td></tr>`).join("")}</tbody></table></div>
        <span class="tiny muted">Attivi: utenti con un abbonamento valido almeno un giorno del mese. Incasso app: tutte le ricevute valide fatte dall'app, tesseramenti compresi. Wellhub, quote a mano ed eventi sono in Contabilità.</span></div>
      <div class="card" style="gap:10px"><h3 style="margin:0">Vendite per abbonamento <span class="small muted">· ultimi ${nM} mesi</span></h3>
        ${st.perPiano.length ? st.perPiano.map((p) => `<div class="pianoStat"><div class="riga tra"><b>${h(p.nome)}</b><span>${euro(p.incassoCent)}</span></div>
          <div class="traccia"><span style="width:${Math.max(1, Math.round((p.incassoCent / maxPiano) * 100))}%"></span></div>
          <span class="tiny muted">${p.vendite} vendut${p.vendite === 1 ? "o" : "i"} · ${p.attivi} attiv${p.attivi === 1 ? "o" : "i"} oggi</span></div>`).join("") : '<p class="vuoto">Nessuna vendita nel periodo.</p>'}</div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Proiezione delle scadenze</h3>
        <span class="small muted">${k.tassoRinnovo === null
          ? `Stima con un tasso di rinnovo del 75%: servono almeno 5 abbonamenti scaduti negli ultimi 6 mesi per calcolare il vostro (ora ${k.campioneRinnovo}).`
          : `Stima con il vostro tasso di rinnovo: ${perc(k.tassoRinnovo)}, su ${k.campioneRinnovo} abbonamenti scaduti negli ultimi 6 mesi.`} Gli annuali a rate e i nuovi utenti non sono conteggiati.</span>
        <div class="scorri"><table class="tab"><thead><tr><th>Mese</th><th>In scadenza</th><th>Rinnovi attesi</th><th>Incasso atteso</th><th>Attivi a fine mese</th></tr></thead>
        <tbody>${st.proiezione.map((r) => `<tr><td>${meseBreve(r.mese)} ${r.mese.slice(2, 4)}</td><td>${r.scadenze}</td><td>${r.rinnoviAttesi}</td><td>${euro(r.incassoAttesoCent)}</td><td>${r.attiviPrevistiFineMese}</td></tr>`).join("")}</tbody></table></div></div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Scadenze per settimana</h3>
        ${st.settimane.map((w) => `<div class="riga tra settStat"><span class="small">${dataIt(w.dal).slice(0, 5)} – ${dataIt(w.al).slice(0, 5)}</span><div class="traccia" style="flex:1"><span style="width:${w.scadenze ? Math.max(4, Math.round((w.scadenze / Math.max(1, ...st.settimane.map((x) => x.scadenze))) * 100)) : 0}%"></span></div><b class="num">${w.scadenze}</b></div>`).join("")}</div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Chi scade nei prossimi 30 giorni</h3>
        ${st.prossimeScadenze.length ? `<div class="lista">${st.prossimeScadenze.map((x) => `<button class="el" data-act="apriSocio" data-id="${x.utenteId}"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${h(x.piano)}</span></div><span class="badge ${x.fine <= addGiorni(oggi(), 7) ? "warn" : ""}">${dataIt(x.fine)}</span></button>`).join("")}</div>` : '<p class="vuoto">Nessuna scadenza nei prossimi 30 giorni.</p>'}</div>`;
  },
  dopo: () => {
    document.querySelectorAll(".grafico .colonna").forEach((c) => {
      const mostra = () => {
        const g = c.closest(".grafico");
        g.querySelectorAll(".colonna.sel").forEach((x) => x.classList.remove("sel"));
        c.classList.add("sel");
        g.querySelector(".tip").textContent = c.dataset.tip;
      };
      c.addEventListener("click", mostra);
      c.addEventListener("mouseenter", mostra);
    });
    schedeCollassabili();
  },
};
// Boiler 800: tempo di accensione degli ultimi 30 giorni (colonne per giorno)
function htmlStatBoiler() {
  const b = S.cache.statBoiler;
  if (!b) return "";
  const titolo = `<div><h3 style="margin:0">Boiler 800 · tempo di accensione</h3><span class="small muted">Quanto è rimasto acceso il relè del boiler, giorno per giorno${b.acceso ? " · acceso adesso" : ""}</span></div>`;
  if (!b.attivo) return `<div class="card" style="gap:8px">${titolo}<p class="small muted" style="margin:0">Il conteggio parte con la prima lettura del relè del boiler: i dati compaiono a breve.</p></div>`;
  const g = b.giorni, somma = (n) => g.slice(-n).reduce((s, x) => s + x.minuti, 0);
  const max = Math.max(1, ...g.map((x) => x.minuti)), iMax = g.findIndex((x) => x.minuti === max);
  const valido = g.filter((x) => x.data >= b.dalGiorno);
  const media = valido.length ? somma(valido.length) / valido.length : 0;
  return `<div class="card grafico" style="gap:8px">${titolo}
    <div class="kpi" style="margin:0">
      <div><span class="small muted">Oggi (finora)</span><b>${durata(g[g.length - 1].minuti)}</b><span class="tiny muted">${g[g.length - 1].accensioni} ${g[g.length - 1].accensioni === 1 ? "accensione" : "accensioni"}</span></div>
      <div><span class="small muted">Ieri</span><b>${durata(g[g.length - 2].minuti)}</b><span class="tiny muted">${g[g.length - 2].accensioni} ${g[g.length - 2].accensioni === 1 ? "accensione" : "accensioni"}</span></div>
      <div><span class="small muted">Ultimi 7 giorni</span><b>${durata(somma(7))}</b><span class="tiny muted">media ${durata(media)} al giorno</span></div>
      <div><span class="small muted">Ultimi 30 giorni</span><b>${durata(somma(30))}</b><span class="tiny muted">${g.reduce((s, x) => s + x.accensioni, 0)} accensioni</span></div>
    </div>
    <div class="tip small" aria-live="polite">Tocca una colonna per il valore</div>
    <div class="barre">${g.map((x, i) => {
      const testo = `${dataIt(x.data)}: ${durata(x.minuti)} · ${x.accensioni} ${x.accensioni === 1 ? "accensione" : "accensioni"}`;
      return `<button type="button" class="colonna" data-tip="${h(testo)}" aria-label="${h(testo)}"><span class="barra" style="height:${x.minuti ? Math.max(1, Math.round((x.minuti / max) * 100)) : 0}%">${i === g.length - 1 || i === iMax ? `<span class="val">${h(durata(x.minuti).replace(" min", "′").replace(" h ", "h"))}</span>` : ""}</span></button>`;
    }).join("")}</div>
    <div class="etic">${g.map((x, i) => `<span>${i % 5 === 4 || i === g.length - 1 ? Number(x.data.slice(8, 10)) : ""}</span>`).join("")}</div>
    <span class="tiny muted">Registrato dal ${dataIt(b.dalGiorno)}. Il relè si controlla ogni 2 minuti.</span></div>`;
}
azioni.statPeriodo = (el) => { S.cache.statMesi = Number(el.dataset.n); vai("statistiche"); };

// ── Porta d'ingresso (solo admin): stato del Raspberry e abbinamento ──
// ── Box: luci, finestre e sensori via Shelly Cloud (solo admin) ──
const STATI_FINESTRE = { open: "Aperte", closed: "Chiuse", opening: "In apertura…", closing: "In chiusura…", stopped: "Ferme a metà", calibrating: "In calibrazione…" };
const unDec = (x) => (x == null ? "–" : x.toFixed(1).replace(".", ","));
const caricaBox = async () => { S.cache.box = await api("shellyStato", { forza: true }); S.cache.boxRicevuto = Date.now(); };
// 26/12/2026: gli ultimi valori restano sul telefono: riaprendo la Domotica si vedono subito (in grigio e senza comandi) mentre arrivano quelli nuovi
const CHIAVE_BOX = "gbapp-box";
function salvaBox() {
  const b = S.cache.box;
  if (!b || b.errore || !S.utente) return;
  try { localStorage.setItem(CHIAVE_BOX, JSON.stringify({ u: S.utente._id, t: S.cache.boxRicevuto, box: b, clima: S.cache.clima || null, luce: S.cache.luce || null })); } catch (e) { console.warn("spazio esaurito"); }
}
function boxPronto() {
  if (!S.cache.box || S.cache.box.errore) {
    let x = null;
    try { x = JSON.parse(localStorage.getItem(CHIAVE_BOX) || "null"); } catch (e) { x = null; }
    if (!x || !x.box || !S.utente || x.u !== S.utente._id || Date.now() - x.t > 24 * 3600e3) return false;
    Object.assign(S.cache, { box: x.box, clima: x.clima, luce: x.luce, boxRicevuto: x.t });
  }
  if (Date.now() - (S.cache.boxRicevuto || 0) > 30000) S.cache.boxVecchio = true;
  return true;
}
const htmlBoxVecchio = () => (S.cache.boxVecchio ? `<style>#app>.card,#app>.btn{opacity:.55;pointer-events:none}</style><p class="small muted" role="status" style="margin:0">Valori delle ${new Date(S.cache.boxRicevuto).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" })}: sto aggiornando…</p>` : "");
// storico per giorno (si scorre con le frecce): oggi si rilegge al massimo ogni 5 minuti, i giorni passati restano in memoria
const giornoBox = () => S.cache.boxGiorno || oggi();
const datiGiorno = () => (S.cache.boxGiorni || {})[giornoBox()] || null;
const caricaStorico = async (forza) => {
  const g = giornoBox();
  S.cache.boxGiorni = S.cache.boxGiorni || {};
  const c = S.cache.boxGiorni[g];
  const passato = c && c.data !== c.oggi;
  if (c && (passato || (!forza && Date.now() - (c.letto || 0) < 300000))) return;
  try { const r = await api("shellyGiorno", { data: g }); r.letto = Date.now(); S.cache.boxGiorni[r.data] = r; }
  catch (e) { if (!c) S.cache.boxGiorni[g] = { data: g, oggi: oggi(), punti: [], kwhOre: [], errore: e.message }; }
};
// serie: indice nel punto [minuti, temp, umidità, ACS, W, Wh contatore], unità, decimali, trasformazione
const SERIE_BOX = {
  temp: { nome: "Temperatura", breve: "Temp.", i: 1, u: "°", dec: 1 },
  umid: { nome: "Umidità", breve: "Umid.", i: 2, u: "%", dec: 0 },
  acs: { nome: "ACS", i: 3, u: "°", dec: 1 },
  kw: { nome: "Consumo", i: 4, u: " kW", dec: 2, f: (w) => w / 1000 },
  spog: { nome: "Spogliatoi", breve: "Spogl.", i: 6, u: " kW", dec: 2, f: (w) => w / 1000 },
};
const numIt = (v, dec) => v.toFixed(dec).replace(".", ",");
const oraIt = (ms) => new Date(ms).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
const puntiSerie = (def, gd) => (gd ? gd.punti : []).map((p) => ({ t: p[0] * 60000, v: p[def.i] == null ? null : (def.f ? def.f(p[def.i]) : p[def.i]) }))
  .filter((p) => p.v != null && p.t >= gd.inizio && p.t < gd.fine);
// grafico a linea del giorno scelto, dalle 00:00 alle 24:00 (SVG); "sel" = indice del punto evidenziato (tocco o mouse)
function grafico24(chiave, sel) {
  const def = SERIE_BOX[chiave], gd = datiGiorno();
  if (!gd) return '<div class="carica"><div class="spinner"></div></div>';
  if (gd.errore) return `<p class="small muted" style="margin:8px 0">${h(gd.errore)}</p>`;
  const da = gd.inizio, ora = gd.fine;
  const punti = puntiSerie(def, gd);
  if (punti.length < 2) return `<p class="small muted" style="margin:8px 0">${gd.data === gd.oggi ? "Lo storico si sta raccogliendo: un punto ogni 10 minuti. Il grafico compare tra poco." : "Nessuna lettura registrata in questo giorno."}</p>`;
  const W = 340, H = 150, sx = 36, dx = 8, sy = 10, gy = 22;
  let min = Math.min(...punti.map((p) => p.v)), max = Math.max(...punti.map((p) => p.v));
  const kwSerie = chiave === "kw" || chiave === "spog";
  const marg = Math.max((max - min) * 0.15, kwSerie ? 0.1 : 1);
  min = kwSerie || chiave === "umid" ? Math.max(0, min - marg) : min - marg; max += marg;
  const X = (t) => sx + ((t - da) / (ora - da)) * (W - sx - dx), Y = (v) => sy + (1 - (v - min) / (max - min)) * (H - sy - gy);
  // la linea si interrompe se mancano dati per più di 25 minuti
  let d = "", area = "", tratto = [];
  const chiudi = () => { if (tratto.length > 1) area += `M${tratto[0][0]} ${H - gy}L${tratto.map((q) => q.join(" ")).join("L")}L${tratto[tratto.length - 1][0]} ${H - gy}Z`; tratto = []; };
  punti.forEach((p, k) => {
    const x = X(p.t).toFixed(1), y = Y(p.v).toFixed(1);
    const salto = k > 0 && p.t - punti[k - 1].t > 25 * 60000;
    if (k === 0 || salto) { chiudi(); d += `M${x} ${y}`; } else d += `L${x} ${y}`;
    tratto.push([x, y]);
  });
  chiudi();
  const griglia = [0, 0.5, 1].map((f) => { const v = min + f * (max - min), y = Y(v).toFixed(1); return `<line class="gr-griglia" x1="${sx}" x2="${W - dx}" y1="${y}" y2="${y}"/><text class="gr-asse" x="${sx - 6}" y="${(+y + 4).toFixed(1)}" text-anchor="end">${numIt(v, chiave === "kw" ? 1 : 0)}</text>`; }).join("");
  // tacche ogni 6 ore (00, 06, 12, 18, 24)
  const tacche = [0, 6, 12, 18, 24].map((hh) => `<text class="gr-asse" x="${X(da + hh * 3600e3).toFixed(1)}" y="${H - 6}" text-anchor="${hh === 0 ? "start" : hh === 24 ? "end" : "middle"}">${String(hh).padStart(2, "0")}:00</text>`).join("");
  let evid = "";
  const ultimo = punti[punti.length - 1];
  const p = sel != null && punti[sel] ? punti[sel] : null;
  if (p) {
    const x = X(p.t), y = Y(p.v), testo = `${oraIt(p.t)} · ${numIt(p.v, def.dec)}${def.u}`;
    const tx = Math.min(Math.max(x, sx + 46), W - dx - 46);
    evid = `<line class="gr-croce" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${sy}" y2="${H - gy}"/><circle class="gr-punto" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"/>
      <rect class="gr-etich" x="${(tx - 46).toFixed(1)}" y="0" width="92" height="18" rx="9"/><text class="gr-etich-t" x="${tx.toFixed(1)}" y="13" text-anchor="middle">${testo}</text>`;
  }
  const valori = punti.map((q) => q.v);
  const riassunto = `${def.nome} del ${dataIt(gd.data)}: minimo ${numIt(Math.min(...valori), def.dec)}${def.u}, massimo ${numIt(Math.max(...valori), def.dec)}${def.u}, ultimo ${numIt(ultimo.v, def.dec)}${def.u} alle ${oraIt(ultimo.t)}`;
  return `<svg class="gr24" viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(riassunto)}" data-serie="${chiave}" data-da="${da}" data-ora="${ora}">
    ${griglia}${tacche}<path class="gr-area" d="${area}"/><path class="gr-linea" d="${d}"/>${p ? "" : `<circle class="gr-punto" cx="${X(ultimo.t).toFixed(1)}" cy="${Y(ultimo.v).toFixed(1)}" r="3.5"/>`}${evid}</svg>
    <div class="riga tra small muted"><span>min ${numIt(Math.min(...valori), def.dec)}${def.u} · max ${numIt(Math.max(...valori), def.dec)}${def.u}</span><span>${punti.length} letture</span></div>`;
}
// consumo del giorno in kWh: totale e barre ora per ora
function htmlKwh(fonte) {
  // fonte "spogliatoi": il secondo canale dello Shelly EM (luci, phon, aspiratori e condizionatori degli spogliatoi)
  const gd0 = datiGiorno();
  const gd = fonte ? (gd0 && !gd0.errore && gd0[fonte] ? { ...gd0, ...gd0[fonte] } : null) : gd0;
  if (!gd || gd.errore || gd.kwh == null) return "";
  const ore = gd.kwhOre || [], maxOra = Math.max(0.001, ...ore);
  const W = 340, H = 90, sx = 4, dx = 4, gy = 16, lb = (W - sx - dx) / 24;
  const barre = ore.map((v, k) => {
    const hb = v > 0 ? Math.max(2, (v / maxOra) * (H - gy - 4)) : 0;
    return hb ? `<rect class="gr-barra" x="${(sx + k * lb + 1).toFixed(1)}" y="${(H - gy - hb).toFixed(1)}" width="${(lb - 2).toFixed(1)}" height="${hb.toFixed(1)}" rx="2"><title>${String(k).padStart(2, "0")}:00 · ${numIt(v, 2)} kWh</title></rect>` : "";
  }).join("");
  const tacche = [0, 6, 12, 18].map((hh) => `<text class="gr-asse" x="${(sx + hh * lb + lb / 2).toFixed(1)}" y="${H - 3}" text-anchor="middle">${String(hh).padStart(2, "0")}</text>`).join("");
  const oraMax = ore.indexOf(Math.max(...ore));
  return `<div class="stack" style="gap:6px;margin-top:12px">
    <div class="riga tra"><b>Consumo${fonte ? " spogliatoi" : ""} ${gd.data === gd.oggi ? "di oggi (finora)" : "del giorno"}</b><b class="num big">${numIt(gd.kwh, 1)} kWh</b></div>
    ${gd.kwh > 0 ? `<svg class="grKwh" viewBox="0 0 ${W} ${H}" role="img" aria-label="${h(`Consumo ora per ora: totale ${numIt(gd.kwh, 1)} kWh, ora con più consumo ${String(oraMax).padStart(2, "0")}:00 con ${numIt(ore[oraMax] || 0, 2)} kWh`)}">${barre}${tacche}</svg>` : ""}
    <span class="tiny muted">${gd.metodo === "contatore" ? "Dal contatore del misuratore Shelly, ora per ora." : "Stimato dalle letture della potenza ogni 10 minuti."}</span></div>`;
}
// durata in minuti → "2 h 05 min"
const durata = (m) => { m = Math.round(m || 0); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`; };
// tempo di accensione del Boiler 800 nel giorno scelto (scheda ACS)
function htmlBoilerGiorno() {
  const gd = datiGiorno();
  if (!gd || gd.errore) return "";
  const b = gd.boiler;
  if (!b) return '<p class="tiny muted" style="margin:12px 0 0">Tempo di accensione del boiler: il conteggio parte con la prima lettura del relè.</p>';
  if (gd.data < b.dal) return `<p class="tiny muted" style="margin:12px 0 0">Tempo di accensione del boiler registrato dal ${dataIt(b.dal)}.</p>`;
  return `<div class="riga tra" style="margin-top:12px"><b>Boiler acceso ${gd.data === gd.oggi ? "oggi (finora)" : "nel giorno"}</b><b class="num">${durata(b.minuti)}</b></div>
    <span class="tiny muted">${b.accensioni} ${b.accensioni === 1 ? "accensione" : "accensioni"}${b.acceso ? " · acceso adesso" : ""}</span>`;
}
function htmlStorico() {
  const k = S.cache.boxSerie || "temp", gd = datiGiorno(), g = giornoBox(), o = oggi();
  const titolo = g === o ? "Oggi" : g === addGiorni(o, -1) ? "Ieri" : giornoLungo(g);
  const primoG = (gd && gd.primoGiorno) || addGiorni(o, -1);
  return `<div class="card"><div class="riga tra" style="flex-wrap:nowrap;gap:8px">
      <button class="btn sm" data-act="boxGiorno" data-d="-1" aria-label="Giorno precedente" ${g <= primoG ? "disabled" : ""}>‹</button>
      <h3 style="margin:0;text-align:center;flex:1">${h(titolo)}</h3>
      <button class="btn sm" data-act="boxGiorno" data-d="1" aria-label="Giorno successivo" ${g >= o ? "disabled" : ""}>›</button></div>
    <div class="seg" role="group" aria-label="Sensore" style="margin-top:10px">${Object.entries(SERIE_BOX).map(([c, x]) => `<button class="btn sm ${c === k ? "pri" : ""}" style="flex:1;padding-left:6px;padding-right:6px" data-act="boxSerie" data-s="${c}" aria-pressed="${c === k}">${x.breve || x.nome}</button>`).join("")}</div>
    <div id="grafico24">${grafico24(k, S.cache.boxSel)}</div>${k === "kw" ? htmlKwh() : ""}${k === "spog" ? htmlKwh("spogliatoi") : ""}${k === "acs" ? htmlBoilerGiorno() : ""}</div>`;
}
azioni.boxSerie = (el) => { S.cache.boxSerie = el.dataset.s; S.cache.boxSel = null; const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
azioni.boxGiorno = async (el) => {
  const o = oggi(), g = addGiorni(giornoBox(), Number(el.dataset.d));
  if (g > o) return;
  S.cache.boxGiorno = g; S.cache.boxSel = null;
  const y = window.scrollY; ridisegna(); window.scrollTo(0, y);
  await caricaStorico(false);
  if (S.schermo === "box" && giornoBox() === g) { const y2 = window.scrollY; ridisegna(); window.scrollTo(0, y2); }
};
// tocco o mouse sul grafico: si evidenzia la lettura più vicina (resta anche quando la schermata si aggiorna)
function collegaGrafico() {
  const box = document.getElementById("grafico24");
  if (!box || box.dataset.collegato) return;
  box.dataset.collegato = "1";
  const scegli = (e) => {
    const svg = box.querySelector("svg.gr24");
    if (!svg) return;
    const r = svg.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const def = SERIE_BOX[svg.dataset.serie], da = Number(svg.dataset.da), ora = Number(svg.dataset.ora);
    const t = da + ((cx / r.width) * 340 - 36) / (340 - 36 - 8) * (ora - da);
    const punti = puntiSerie(def, datiGiorno());
    if (!punti.length) return;
    let best = 0;
    punti.forEach((p, k) => { if (Math.abs(p.t - t) < Math.abs(punti[best].t - t)) best = k; });
    if (S.cache.boxSel === best) return;
    S.cache.boxSel = best;
    box.innerHTML = grafico24(svg.dataset.serie, best);
  };
  box.addEventListener("pointermove", scegli);
  box.addEventListener("pointerdown", scegli);
  box.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { S.cache.boxSel = null; const svg = box.querySelector("svg.gr24"); if (svg) box.innerHTML = grafico24(svg.dataset.serie, null); } });
}
// puntino verde se l'ultimo aggiornamento è di al massimo 10 secondi fa, rosso se è più vecchio
const boxFresco = () => Date.now() - (S.cache.boxRicevuto || 0) <= 10000;
const puntoBox = (fresco) => `<span id="boxPunto" class="punto ${fresco ? "ok" : "ko"}" role="img" aria-label="${fresco ? "Dati aggiornati" : "Dati non aggiornati da oltre 10 secondi"}" title="${fresco ? "Dati aggiornati" : "Dati non aggiornati da oltre 10 secondi"}"></span>`;
// indicatore a semicerchio: valore nel range min-max, testo al centro, limiti sotto le estremità
// soglie: { basso, alto } → sotto "basso" diventa blu, sopra "alto" rosso (con la scritta, non solo il colore)
function gauge(titolo, valore, min, max, testo, avviso = "", sotto = "", soglie = {}) {
  const r = 46, cx = 60, cy = 58;
  const livello = valore == null ? "" : soglie.basso != null && valore < soglie.basso ? "basso" : soglie.alto != null && valore > soglie.alto ? "alto" : "";
  const f = valore == null ? 0 : Math.min(0.9999, Math.max(0, (valore - min) / (max - min)));
  const phi = Math.PI * (1 - f);
  const x = (cx + r * Math.cos(phi)).toFixed(1), y = (cy - r * Math.sin(phi)).toFixed(1);
  const scritta = livello === "basso" ? "Basso" : livello === "alto" ? "Alto" : "";
  return `<div class="gauge${livello ? ` g-${livello}` : ""}" role="img" aria-label="${h(titolo)}: ${h(testo)}${scritta ? `, ${scritta.toLowerCase()}` : ""} (scala da ${min} a ${max})">
    <svg viewBox="0 0 120 74" aria-hidden="true"><path class="g-fondo" d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${cx + r} ${cy}"/>${valore == null ? "" : `<path class="g-valore" d="M${cx - r} ${cy} A${r} ${r} 0 0 1 ${x} ${y}"/>`}
      <text class="g-num" x="${cx}" y="${cy - 4}">${h(testo)}</text><text class="g-lim" x="${cx - r}" y="73">${min}</text><text class="g-lim" x="${cx + r}" y="73">${max}</text></svg>
    <b>${h(titolo)}</b>${scritta ? `<span class="g-stato">${scritta}</span>` : ""}${avviso}${sotto ? `<span class="small muted">${sotto}</span>` : ""}</div>`;
}
// Domotica Box si apre anche dall'area utenti (utenti abilitati in Accessi dello staff): torna ad Altro dell'area in cui si è
const tabAltro = () => (S.area === "staff" ? "altro" : "altroSocio");
// le chiavi dei servizi collegati si rinnovano solo in Altro → Chiavi e accessi (admin)
const htmlVaiChiavi = (testo) => (admin() ? `<button class="btn full" data-act="vai" data-to="chiavi">${icona("chiave")} ${testo}</button>` : "");
// ── CHIAVI E ACCESSI (solo admin): un posto solo per rinnovare le chiavi dei servizi collegati. I valori vanno nei Segreti di Wix e non tornano mai nell'app. ──
schermi.chiavi = {
  titolo: "Chiavi e accessi", tab: "altro", indietro: "altro",
  carica: async () => {
    const [sh, ve] = await Promise.all([
      api("shellyStato", { forza: 1 }).then(() => ({ ok: true }), (e) => ({ ok: false, errore: e.message })),
      api("vendingGestione", {}).then((g) => ({ sessione: g.sessione || {}, credenziali: !!g.credenziali }), (e) => ({ errore: e.message })),
    ]);
    S.cache.chiavi = { sh, ve };
  },
  html: () => {
    if (!admin()) return '<p class="vuoto">Solo per l\'admin.</p>';
    const { sh, ve } = S.cache.chiavi, ss = ve.sessione || {}, vOk = ss.stato === "ok";
    const badge = (ok, si, no) => `<span class="badge ${ok ? "ok" : "bad"}">${ok ? si : no}</span>`;
    return `<p class="small muted" style="margin:0 0 4px">Qui rinnovi le chiavi quando scadono o vengono rigenerate. Vanno nei Segreti di Wix: lo staff non le vede e l'app non le mostra più dopo il salvataggio.</p>
      <div class="card"><div class="riga tra"><h3 style="margin:0">Shelly Cloud</h3>${badge(sh.ok, "Funziona", "Da rinnovare")}</div>
        <p class="small muted" style="margin:6px 0 0">Luci, finestre, sensori e consumi del box.${sh.ok ? "" : ` ${h(sh.errore || "")}`}</p>
        <details ${sh.ok ? "" : "open"} style="margin-top:8px"><summary class="small" style="cursor:pointer">Inserisci una chiave nuova</summary>
        <form class="form" data-form="shellyChiave" autocomplete="off" style="margin-top:10px">
          <p class="small muted" style="margin:0">Nell'app Shelly apri Impostazioni utente → <b>Chiave cloud di autorizzazione</b> (Authorization cloud key), rigenerala e incollala qui.</p>
          <label class="campo">Nuova chiave<input type="password" name="chiave" autocomplete="new-password" required spellcheck="false"></label>
          <label class="campo">Server (solo se cambia)<input type="text" name="server" autocomplete="off" spellcheck="false" placeholder="es. shelly-12-eu.shelly.cloud"><small>Lo trovi sotto la chiave, alla voce Server. Vuoto = resta quello attuale.</small></label>
          <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva e prova</button>
        </form></details></div>
      <div class="card"><div class="riga tra"><h3 style="margin:0">Distributore</h3>${ve.errore ? '<span class="badge">Da verificare</span>' : ss.stato ? badge(vOk, "Collegato", "Sessione scaduta") : '<span class="badge">Da verificare</span>'}</div>
        <p class="small muted" style="margin:6px 0 0">Sessione del portale del distributore (tw.smshj.com): serve per comprare dall'app.${ve.errore ? ` ${h(ve.errore)}` : ` Utente e password ${ve.credenziali ? "sono salvati: per rinnovare basta il codice dell'immagine" : "non sono salvati: al rinnovo vanno scritti"}.`}</p>
        <div class="riga" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn sm ${vOk ? "" : "pri"}" data-act="vendRinnova">Rinnova sessione</button>${ve.credenziali ? '<button class="btn sm ghost" data-act="vendDimentica">Togli utente e password salvati</button>' : ""}</div></div>
      <div class="card"><h3 style="margin:0">Portale FIPE</h3>
        <p class="small muted" style="margin:6px 0 0">Password del portale tesseramento, usata dal robot. Quando il portale chiede di cambiarla, il robot si ferma e ti avvisa: cambiala sul portale e scrivi qui la nuova.</p>
        <details style="margin-top:8px"><summary class="small" style="cursor:pointer">Inserisci la password nuova</summary>
        <form class="form" data-form="fipePassword" autocomplete="off" style="margin-top:10px">
          <label class="campo">Nuova password<input type="password" name="password" autocomplete="new-password" required></label>
          <label class="campo">Utente (solo se cambia)<input type="text" name="utente" autocomplete="off" placeholder="lascia vuoto per tenere quello attuale"></label>
          <p class="errore" role="alert"></p><button class="btn full" type="submit">Salva e prova l'accesso</button>
        </form></details></div>
      <p class="small muted">Le altre chiavi (Nexi, notifiche, condizionatori, Wellhub, Spotify, Wallet) non scadono da sole e restano nei Segreti di Wix.</p>`;
  },
};
moduliInvio.shellyChiave = async (f, d) => {
  const r = await api("shellySalvaChiave", { chiave: f.chiave.value, server: d.server || "" });
  f.chiave.value = "";
  toast(r.messaggio, !r.ok);
  vai("chiavi");
};
schermi.box = {
  titolo: "Domotica Box", get tab() { return tabAltro(); }, get indietro() { return tabAltro(); },
  pronto: boxPronto,
  carica: async () => { try { await Promise.all([caricaBox(), caricaClima().catch(() => { S.cache.clima = null; }), caricaLuce().catch(() => { S.cache.luce = null; })]); await caricaStorico(true); salvaBox(); } catch (e) { S.cache.box = { errore: e.message }; } S.cache.boxVecchio = false; },
  html: () => {
    const b = S.cache.box;
    if (b.errore) return `<div class="avviso bad">${h(b.errore)}</div><button class="btn full" data-act="boxAggiorna">Riprova</button>${htmlVaiChiavi("Rinnova la chiave in Chiavi e accessi")}`;
    const off = ' <span class="badge warn">offline</span>';
    const riga = (nome, valore, online) => `<div class="el" style="cursor:default"><div class="cosa"><b>${nome}${online ? "" : off}</b></div><b class="num">${valore}</b></div>`;
    const w = b.consumo.w;
    const sp = b.spogliatoi || null, ws = sp ? sp.w : null;
    const spOggi = ((S.cache.boxGiorni || {})[oggi()] || {}).spogliatoi;
    // del Boiler 800 si mostra solo la sonda dell'acqua calda (non "Mix" né "Boil 2")
    const acs = b.boiler.temps.find((t) => !/^(mix|boil\s*2)$/i.test(String(t.nome).trim())) || null;
    const pos = b.finestre.pos != null && !["open", "closed"].includes(b.finestre.stato) ? ` (${b.finestre.pos}% aperte)` : "";
    return `${htmlBoxVecchio()}<div class="riga" style="justify-content:flex-end">${puntoBox(boxFresco())}</div>
      ${htmlTermostato(b, off)}
      ${htmlAcs(b, off)}
      ${htmlClima(off)}
      ${htmlLuceVending()}
      <button class="btn full" data-act="vai" data-to="logImpianti">Storico accensioni: riscaldamento, condizionatori e luce distributore</button>
      <div class="card"><h3>Sensori</h3><div class="gauges">
        ${gauge("Temperatura box", b.box.t, 5, 40, b.box.t == null ? "–" : `${unDec(b.box.t)}°`, b.box.online ? "" : off, b.box.rh != null ? `Umidità ${Math.round(b.box.rh)}%` : "", { basso: 10, alto: 34 })}
        ${gauge("ACS", acs ? acs.t : null, 35, 70, acs ? `${unDec(acs.t)}°` : "–", b.boiler.online ? "" : off, b.boiler.acceso == null ? "" : b.boiler.acceso ? "Boiler acceso" : "Boiler spento", { basso: 45, alto: 63 })}
        ${gauge("Consumo", w == null ? null : w / 1000, 0, 7, w == null ? "–" : `${(w / 1000).toFixed(2).replace(".", ",")} kW`, b.consumo.online ? "" : off, (S.cache.boxGiorni || {})[oggi()] && S.cache.boxGiorni[oggi()].kwh != null ? `Oggi ${numIt(S.cache.boxGiorni[oggi()].kwh, 1)} kWh` : "", { alto: 5.5 })}
        ${sp ? gauge("Spogliatoi", ws == null ? null : ws / 1000, 0, 4, ws == null ? "–" : `${(ws / 1000).toFixed(2).replace(".", ",")} kW`, sp.online ? "" : off, spOggi && spOggi.kwh != null ? `Oggi ${numIt(spOggi.kwh, 1)} kWh` : "", { alto: 3.5 }) : ""}
      </div></div>
      ${htmlStorico()}
      <div class="card"><h3>Luci</h3><div class="lista">${b.luci.map((l) => rigaLuce(l, off)).join("")}</div></div>
      ${(b.fari || []).length ? `<div class="card"><h3>Fari esterni</h3><div class="lista">${b.fari.map((l) => rigaLuce(l, off, true)).join("")}</div></div>` : ""}
      <div class="card"><div class="riga tra"><h3 style="margin:0">Finestre Box${b.finestre.online ? "" : off}</h3><span class="small muted">${h(STATI_FINESTRE[b.finestre.stato] || b.finestre.stato || "")}${pos}</span></div>
        <div class="riga" style="gap:8px;flex-wrap:nowrap"><button class="btn" style="flex:1" data-act="boxFinestre" data-a="open" ${b.finestre.online ? "" : "disabled"}>Apri</button><button class="btn" style="flex:1" data-act="boxFinestre" data-a="stop" ${b.finestre.online ? "" : "disabled"}>Stop</button><button class="btn" style="flex:1" data-act="boxFinestre" data-a="close" ${b.finestre.online ? "" : "disabled"}>Chiudi</button></div></div>`;
  },
  dopo: () => { aggiornaBoxOgniSecondo(); collegaGrafico(); schedeCollassabili(); },
};
// ── schede collassabili: un tocco sul titolo chiude o apre la scheda; quelle chiuse restano chiuse (su questo telefono) ──
const CHIAVE_CHIUSE = "gbapp-box-chiuse";
const schedeChiuse = () => { try { return JSON.parse(localStorage.getItem(CHIAVE_CHIUSE) || "[]"); } catch (e) { return []; } };
// (le schede della Domotica Box tengono le chiavi di prima; le altre schermate hanno davanti il nome della schermata)
const chiaveScheda = (card, h3) => (S.schermo === "box" ? "" : S.schermo + ":") + (card.querySelector("#grafico24") ? "storico" : [...h3.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim().toLowerCase().replace(/\s+/g, " ").slice(0, 40));
const SCHERMI_COLL = ["box", "statistiche", "ritmo"];
function schedeCollassabili() {
  const chiuse = schedeChiuse();
  document.querySelectorAll("#app > .card").forEach((card) => {
    const h3 = card.querySelector("h3");
    if (!h3) return;
    const k = chiaveScheda(card, h3);
    let testa = h3;
    while (testa.parentElement && testa.parentElement !== card) testa = testa.parentElement;
    testa.classList.add("coll-testa");
    card.classList.add("coll");
    card.dataset.coll = k;
    const chiusa = chiuse.includes(k);
    card.classList.toggle("chiusa", chiusa);
    h3.classList.add("coll-h");
    h3.setAttribute("role", "button");
    h3.setAttribute("tabindex", "0");
    h3.setAttribute("aria-expanded", String(!chiusa));
    if (!h3.querySelector(".coll-freccia")) h3.insertAdjacentHTML("afterbegin", '<span class="coll-freccia" aria-hidden="true">▾</span>');
  });
}
function giraScheda(h3) {
  const card = h3.closest(".card.coll");
  if (!card) return;
  const k = card.dataset.coll;
  const chiuse = schedeChiuse().filter((x) => x !== k);
  const chiudi = !card.classList.contains("chiusa");
  if (chiudi) chiuse.push(k);
  try { localStorage.setItem(CHIAVE_CHIUSE, JSON.stringify(chiuse)); } catch (e) { /* senza memoria: vale fino al prossimo aggiornamento */ }
  card.classList.toggle("chiusa", chiudi);
  h3.setAttribute("aria-expanded", String(!chiudi));
}
document.addEventListener("click", (e) => { const h3 = e.target.closest && e.target.closest("h3.coll-h"); if (h3 && SCHERMI_COLL.includes(S.schermo)) giraScheda(h3); });
document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches("h3.coll-h")) { e.preventDefault(); giraScheda(e.target); } });
// ── tirando giù la pagina dall'alto: aggiornamento forzato di tutta la Domotica Box ──
let tiro = null, aggiornandoBox = false;
const segnoTiro = () => document.getElementById("tiroBox") || (() => { const d = document.createElement("div"); d.id = "tiroBox"; d.setAttribute("aria-hidden", "true"); d.innerHTML = '<span class="tiro-giro">↻</span><span class="tiro-testo"></span>'; document.body.appendChild(d); return d; })();
const TIRO_SOGLIA = 70;
document.addEventListener("touchstart", (e) => {
  tiro = null;
  if (S.schermo !== "box" || aggiornandoBox || e.touches.length !== 1 || window.scrollY > 0 || document.getElementById("velo")) return;
  if (e.target.closest("input, select, textarea, svg.gr24, #grafico24")) return;
  // gli ascoltatori vanno sull'elemento toccato: il ridisegno ogni secondo lo toglie dalla pagina e i tocchi non salirebbero più
  const el = e.target;
  tiro = { y: e.touches[0].clientY, x: e.touches[0].clientX, dy: 0, attivo: false, el };
  el.addEventListener("touchmove", muoviTiro, { passive: false });
  el.addEventListener("touchend", fineTiro);
  el.addEventListener("touchcancel", fineTiro);
}, { passive: true });
function muoviTiro(e) {
  if (!tiro) return;
  const dy = e.touches[0].clientY - tiro.y, dx = e.touches[0].clientX - tiro.x;
  if (!tiro.attivo) {
    if (dy < 8 || Math.abs(dx) > dy || window.scrollY > 0) { if (dy < -4 || Math.abs(dx) > 12) tiro = null; return; }
    tiro.attivo = true;
  }
  if (e.cancelable) e.preventDefault();
  tiro.dy = dy;
  const t = Math.min(110, dy * 0.5), s = segnoTiro();
  s.style.transition = "none";
  s.style.opacity = String(Math.min(1, dy / TIRO_SOGLIA));
  s.style.transform = `translate(-50%, ${t}px)`;
  s.querySelector(".tiro-giro").style.transform = `rotate(${dy * 2}deg)`;
  s.querySelector(".tiro-testo").textContent = dy >= TIRO_SOGLIA ? "Rilascia per aggiornare" : "Tira per aggiornare";
}
async function aggiornaBoxForzato() {
  if (aggiornandoBox) return;
  aggiornandoBox = true;
  const s = segnoTiro();
  s.classList.add("gira");
  s.querySelector(".tiro-testo").textContent = "Aggiorno…";
  try {
    await Promise.all([caricaBox(), caricaClima(true).catch(() => {}), caricaLuce(true).catch(() => {}), caricaStorico(true).catch(() => {})]);
    if (S.schermo === "box") ridisegna();
    vibra("LIGHT");
    toast("Domotica Box aggiornata");
  } catch (e) { toast(e.message); }
  aggiornandoBox = false;
  s.classList.remove("gira");
  s.style.transition = "transform .25s, opacity .25s"; s.style.opacity = "0"; s.style.transform = "translate(-50%, -10px)";
}
function fineTiro(e) {
  const t = tiro; tiro = null;
  if (e && e.currentTarget) { e.currentTarget.removeEventListener("touchmove", muoviTiro); e.currentTarget.removeEventListener("touchend", fineTiro); e.currentTarget.removeEventListener("touchcancel", fineTiro); }
  if (!t || !t.attivo) return;
  if (t.dy >= TIRO_SOGLIA) { const s = segnoTiro(); s.style.transition = "transform .2s"; s.style.transform = "translate(-50%, 40px)"; aggiornaBoxForzato(); }
  else { const s = segnoTiro(); s.style.transition = "transform .25s, opacity .25s"; s.style.opacity = "0"; s.style.transform = "translate(-50%, -10px)"; }
}
// con la schermata Box aperta (e l'app in primo piano) i valori si rileggono ogni secondo
let boxTimer = null, boxOccupato = false;
function aggiornaBoxOgniSecondo() {
  if (boxTimer) return;
  boxTimer = setInterval(async () => {
    if (S.schermo !== "box") { clearInterval(boxTimer); boxTimer = null; return; }
    const p = document.getElementById("boxPunto");
    if (p) p.outerHTML = puntoBox(boxFresco());
    const cd = document.getElementById("termoCountdown");
    if (cd && cd.dataset.fino) cd.textContent = termoRestano(cd.dataset.fino);
    if (document.hidden || boxOccupato || document.getElementById("velo")) return;
    boxOccupato = true;
    try {
      // condizionatori: si rileggono ogni 15 secondi, anche se la lettura degli Shelly non riesce
      const clima = Date.now() - climaLetto > 15000 && !climaOccupato ? caricaClima().catch(() => {}) : null;
      const luce = Date.now() - luceLetta > 30000 && !luceOccupata ? caricaLuce().catch(() => {}) : null;
      if (luce) await luce;
      const r = await api("shellyStato", { forza: true }).catch(() => null);
      await caricaStorico(false).catch(() => {});
      if (clima) await clima;
      if (S.schermo === "box" && !boxOccupatoComando && !aggiornandoBox && !(tiro && tiro.attivo) && (r || clima)) { if (r) { S.cache.box = r; S.cache.boxRicevuto = Date.now(); } const y = window.scrollY; ridisegna(); window.scrollTo(0, y); }
    } catch (e) { /* si riprova al giro dopo */ } finally { boxOccupato = false; }
  }, 1000);
}
let boxOccupatoComando = false;
// ── termostato: comanda il relè dello Shelly della temperatura box (si accende a impostata − isteresi, si spegne all'impostata) ──
let termoBozza = null, termoTimer = null;
const termoOra = (iso) => new Date(iso).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
const termoGiorno = (iso) => {
  const g = new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const domani = new Date(Date.now() + 864e5).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  return g === oggi() ? "oggi" : g === domani ? "domani" : new Date(iso).toLocaleDateString("it-IT", { timeZone: "Europe/Rome", weekday: "short", day: "numeric", month: "numeric" });
};
let termoDurata = 15;
// tempo che resta a un'accensione (mm:ss, oppure h:mm:ss) e tempo che manca alla prossima
const termoRestano = (iso) => {
  const s = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60, p2 = (n) => String(n).padStart(2, "0");
  return hh ? `${hh}:${p2(mm)}:${p2(ss)}` : `${p2(mm)}:${p2(ss)}`;
};
const termoTra = (iso) => {
  const min = Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 60000));
  if (min >= 24 * 60) return "";
  if (min < 60) return `tra ${min} min`;
  const hh = Math.floor(min / 60), mm = min % 60;
  return `tra ${hh} h${mm ? ` ${String(mm).padStart(2, "0")} min` : ""}`;
};
const ICONA_INGRANAGGIO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
function htmlTermostato(b, off) {
  const tt = b.termostato || { attivo: false, set: 18, isteresi: 2 };
  const set = termoBozza != null ? termoBozza : tt.set;
  const isteresi = tt.isteresi || 2;
  const durate = tt.durate || [10, 15, 30];
  const programmi = tt.programmi || [];
  const rele = b.box.rele;
  const stato = !b.box.online ? "Shelly offline" : rele == null ? "Stato del relè sconosciuto" : rele ? "Riscaldamento acceso" : "Riscaldamento spento";
  const manuale = tt.manuale ? `<div class="riga tra" style="margin-top:6px;flex-wrap:nowrap;gap:10px"><div style="display:flex;flex-direction:column;gap:2px"><span class="small">Acceso ${tt.manuale.da === "programma" ? "da programma" : "a mano"} · si spegne tra</span><b id="termoCountdown" class="num" data-fino="${h(tt.manuale.fino)}" style="font-size:28px;line-height:1;color:var(--acc, #ff6a00)" role="timer" aria-label="Tempo rimasto">${termoRestano(tt.manuale.fino)}</b><span class="small muted">fino alle ${termoOra(tt.manuale.fino)}</span></div><button class="btn sm bad" style="flex:none" data-act="termoStop">Spegni ora</button></div>` : "";
  return `<div class="card"><div class="riga tra"><h3 style="margin:0">Riscaldamento Box${b.box.online ? "" : off}</h3>
      <div class="riga" style="gap:10px;flex-wrap:nowrap;align-items:center"><button class="btn sm ghost" style="padding:6px 8px;line-height:0" data-act="termoImpostazioni" aria-label="Impostazioni di Riscaldamento Box" title="Impostazioni">${ICONA_INGRANAGGIO}</button>
      <label class="interr"><input type="checkbox" role="switch" data-act="termoOnOff" ${tt.attivo ? "checked" : ""} aria-label="Riscaldamento Box attivo"><span>${tt.attivo ? "ON" : "OFF"}</span></label></div></div>
    <div class="riga" style="justify-content:center;gap:18px;margin:12px 0;flex-wrap:nowrap">
      <button class="btn" style="min-width:52px;font-size:22px" data-act="termoSet" data-d="-0.5" aria-label="Abbassa la temperatura" ${set <= 5 ? "disabled" : ""}>−</button>
      <div style="text-align:center"><b id="termoSet" class="num" style="font-size:30px" aria-live="polite">${numIt(set, 1)}°</b><div class="small muted">temperatura impostata</div></div>
      <button class="btn" style="min-width:52px;font-size:22px" data-act="termoSet" data-d="0.5" aria-label="Alza la temperatura" ${set >= 30 ? "disabled" : ""}>+</button></div>
    <div class="riga tra" style="align-items:center"><span class="badge ${rele ? "ok" : ""}">${stato}</span>${b.box.t == null ? "" : `<div style="text-align:right;line-height:1.05"><div class="small muted">ora nel box</div><b class="num" style="font-size:34px">${unDec(b.box.t)}°</b></div>`}</div>
    <p class="small muted" style="margin:8px 0 0">${tt.attivo ? `Si accende quando la temperatura scende a ${numIt(set - isteresi, 1)}° e si spegne a ${numIt(set, 1)}° (isteresi ${numIt(isteresi, isteresi % 1 ? 1 : 0)}°).` : "Riscaldamento Box spento: il riscaldamento si accende solo a mano o con le accensioni programmate."}</p>
    ${b.box.online && rele == null ? `<div class="avviso warn" style="margin-top:8px">Lo Shelly della temperatura box non riporta un relè: Riscaldamento Box non può comandare il generatore.</div>` : ""}
    <h4 style="margin:16px 0 6px">Accensione per un tempo</h4>${manuale}
    <div class="riga" style="gap:8px;flex-wrap:nowrap;margin-top:6px">
      <div class="seg" role="group" aria-label="Durata dell'accensione" style="flex:1">${durate.map((m) => `<button class="btn sm ${m === termoDurata ? "pri" : ""}" style="flex:1" data-act="termoDurata" data-m="${m}" aria-pressed="${m === termoDurata}">${m} min</button>`).join("")}</div>
      <button class="btn sm pri" data-act="termoAccendi" ${b.box.online ? "" : "disabled"}>Accendi ora</button></div>
    <div class="riga tra" style="margin:16px 0 6px"><h4 style="margin:0">Accensioni programmate</h4><button class="btn sm" data-act="termoNuovoProgramma" ${programmi.length >= 6 ? "disabled" : ""}>+ Programma</button></div>
    ${programmi.length ? `<div class="lista">${programmi.map((p) => `<div class="el" style="cursor:default"><div class="cosa"><b>${p.ripeti ? "Ogni giorno" : termoGiorno(p.prossimo).replace(/^./, (c) => c.toUpperCase())} alle ${h(p.ora)}</b><span class="small muted">Acceso per ${p.minuti} minuti${p.ripeti ? ` · prossima ${termoGiorno(p.prossimo)}` : ""}${termoTra(p.prossimo) ? ` · <b>${termoTra(p.prossimo)}</b>` : ""}</span></div><button class="btn sm bad" data-act="termoTogli" data-id="${h(p.id)}" aria-label="Togli l'accensione delle ${h(p.ora)}">Togli</button></div>`).join("")}</div>` : '<p class="small muted" style="margin:0">Nessuna accensione programmata.</p>'}
    ${htmlCarburante(b)}
  </div>`;
}
// ── acqua calda sanitaria: termostato del Boiler 800 (relè dello Shelly del boiler), fasce orarie e shock antilegionella ──
const ACS_NOMI = { feriali: "Lunedì–venerdì", sabato: "Sabato", domenica: "Domenica", weekend: "Sabato e domenica", festivi: "Festivi" };
// temperatura fuori dalle fasce (null = caldaia spenta) e classi della domenica e dei festivi
const acsBaseApp = (a) => (a.base === undefined || a.base === null || a.base === "" ? null : Number(a.base));
const acsClassiApp = (a) => ({ attivo: false, t: 53, primaMin: 60, dopoMin: 60, ...(a.classiFestivi || {}) });
const ACS_MODI = [["spento", "Spento"], ["sempre", "Sempre"], ["programma", "Programma"]];
let acsBozza = null, acsTimer = null;
const acsSondaApp = (b) => { const t = ((b.boiler || {}).temps || []).find((x) => !/^(mix|boil\s*2)$/i.test(String(x.nome).trim())); return t ? t.t : null; };
const acsGiornoIt = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric", month: "numeric" });
function htmlAcs(b, off) {
  const a = b.acs;
  if (!a) return "";
  const t = acsSondaApp(b), rele = b.boiler.acceso, L = a.legionella || {};
  const set = acsBozza != null ? acsBozza : a.set;
  const stato = !b.boiler.online ? "Shelly offline" : rele == null ? "Stato del relè sconosciuto" : rele ? "Caldaia in chiamata" : "Caldaia ferma";
  const ob = a.obiettivo;
  let spiega;
  if (a.shock) spiega = a.shock.raggiunto ? `Shock antilegionella: ${L.t}° raggiunti, li tiene fino alle ${termoOra(new Date(Date.parse(a.shock.raggiunto) + L.minuti * 60000).toISOString())}.` : `Shock antilegionella in corso: l'acqua sale a ${L.t}° (iniziato alle ${termoOra(a.shock.dal)}).`;
  else if (a.modo === "spento") spiega = "Termostato ACS spento: l'app non comanda il boiler.";
  else if (a.modo === "sempre") spiega = `Tiene l'acqua a ${set}°: la caldaia parte a ${set - a.isteresi}° e si ferma a ${set}°.`;
  else if (ob && ob.t != null && /^fascia /.test(ob.perche)) spiega = `Adesso: ${ACS_NOMI[ob.tipo].toLowerCase()}, fascia ${ob.perche.replace("fascia ", "").replace("-", "–")} → acqua a ${ob.t}° (riparte a ${ob.t - a.isteresi}°).`;
  else if (ob && ob.t != null && /^fuori fascia/.test(ob.perche)) spiega = `Adesso fuori fascia (${ACS_NOMI[ob.tipo].toLowerCase()}) → acqua a ${ob.t}° (riparte a ${ob.t - a.isteresi}°).`;
  else if (ob && ob.t != null) spiega = `Adesso: ${h(ob.perche)} → acqua a ${ob.t}° (riparte a ${ob.t - a.isteresi}°)${ob.fino ? ` fino alle ${h(ob.fino)}` : ""}.`;
  else spiega = `Adesso fuori fascia (${ACS_NOMI[(ob || {}).tipo || "feriali"].toLowerCase()}): caldaia spenta.`;
  const oggiTxt = a.oggi.festa ? `Oggi è festivo: ${h(a.oggi.festa)}` : `Oggi vale ${ACS_NOMI[a.oggi.tipo].toLowerCase()}`;
  const fasce = (tipo) => {
    const l = (a.fasce || {})[tipo] || [];
    return `<div style="margin-top:10px"><div class="riga tra"><b>${ACS_NOMI[tipo]}${a.oggi.tipo === tipo ? ' <span class="badge acc">oggi</span>' : ""}</b><button class="btn sm" data-act="acsNuovaFascia" data-tipo="${tipo}" ${l.length >= 4 ? "disabled" : ""}>+ Fascia</button></div>
      ${l.length ? `<div class="lista" style="margin-top:6px">${l.map((f, i) => `<div class="el" style="cursor:default"><div class="cosa"><b class="num">${h(f.da)}–${h(f.a)}</b><span class="small muted">acqua a ${f.t}°</span></div><button class="btn sm bad" data-act="acsTogliFascia" data-tipo="${tipo}" data-i="${i}" aria-label="Togli la fascia ${h(f.da)}–${h(f.a)}">Togli</button></div>`).join("")}</div>` : `<p class="small muted" style="margin:4px 0 0">${acsBaseApp(a) == null ? "Nessuna fascia: caldaia spenta tutto il giorno." : `Nessuna fascia: acqua a ${acsBaseApp(a)}° tutto il giorno.`}</p>`}</div>`;
  };
  const ps = a.prossimoShock;
  const esito = L.esito ? `<span class="small ${L.esito.ok ? "muted" : ""}">Ultimo: ${dataIt(L.esito.il.slice(0, 10))} · ${L.esito.ok ? "fatto" : `non riuscito (${h(L.esito.motivo || "")})`}</span>` : "";
  return `<div class="card"><div class="riga tra"><h3 style="margin:0">Acqua calda (ACS)${b.boiler.online ? "" : off}</h3>
      <button class="btn sm ghost" style="padding:6px 8px;line-height:0" data-act="acsImpostazioni" aria-label="Impostazioni dell'acqua calda" title="Impostazioni">${ICONA_INGRANAGGIO}</button></div>
    <div class="seg" role="group" aria-label="Funzionamento dell'acqua calda" style="margin-top:10px">${ACS_MODI.map(([k, n]) => `<button class="btn sm ${a.modo === k ? "pri" : ""}" style="flex:1" data-act="acsModo" data-m="${k}" aria-pressed="${a.modo === k}">${n}</button>`).join("")}</div>
    ${a.modo === "sempre" ? `<div class="riga" style="justify-content:center;gap:18px;margin:12px 0 0;flex-wrap:nowrap">
      <button class="btn" style="min-width:52px;font-size:22px" data-act="acsSet" data-d="-1" aria-label="Abbassa la temperatura dell'acqua" ${set <= 35 ? "disabled" : ""}>−</button>
      <div style="text-align:center"><b id="acsSet" class="num" style="font-size:30px" aria-live="polite">${set}°</b><div class="small muted">temperatura impostata</div></div>
      <button class="btn" style="min-width:52px;font-size:22px" data-act="acsSet" data-d="1" aria-label="Alza la temperatura dell'acqua" ${set >= 70 ? "disabled" : ""}>+</button></div>` : ""}
    <div class="riga tra" style="align-items:center;margin-top:12px"><span class="badge ${rele ? "ok" : ""}">${stato}</span>${t == null ? "" : `<div style="text-align:right;line-height:1.05"><div class="small muted">acqua nel boiler</div><b class="num" style="font-size:34px">${unDec(t)}°</b></div>`}</div>
    <p class="small muted" style="margin:8px 0 0">${spiega}</p>
    ${a.modo === "programma" ? `<h4 style="margin:16px 0 0">Programma settimanale</h4><p class="small muted" style="margin:2px 0 0">${oggiTxt}. ${acsBaseApp(a) == null ? "Fuori dalle fasce la caldaia resta spenta." : `Fuori dalle fasce l'acqua resta a ${acsBaseApp(a)}°.`} Festivi: Capodanno, Epifania, Pasqua e Pasquetta, 25 aprile, 1° maggio, 2 giugno, Ferragosto, Ognissanti, Immacolata, Natale e Santo Stefano.</p>
      <div class="riga tra" style="align-items:center;margin-top:10px;gap:8px"><div><b>Fuori dalle fasce</b><div class="small muted">${acsBaseApp(a) == null ? "caldaia spenta" : `acqua a ${acsBaseApp(a)}°`}</div></div><button class="btn sm" data-act="acsBase">Cambia</button></div>
      ${fasce("feriali")}${fasce("sabato")}${fasce("domenica")}${fasce("festivi")}
      <div class="riga tra" style="align-items:center;margin-top:12px;gap:8px"><div><b>Classi la domenica e nei festivi</b><div class="small muted">${acsClassiApp(a).attivo ? `acqua a ${acsClassiApp(a).t}° da ${acsClassiApp(a).primaMin} min prima a ${acsClassiApp(a).dopoMin} min dopo ogni classe con prenotati (no OpenGym e personal)` : "spento: valgono solo le fasce"}</div></div><button class="btn sm" data-act="acsClassiFestivi">Imposta</button></div>
      ${a.festivi && a.festivi.length ? `<p class="tiny muted" style="margin:8px 0 0">Prossimi festivi: ${a.festivi.map((f) => `${acsGiornoIt(f.data)} ${h(f.nome)}`).join(" · ")}</p>` : ""}` : ""}
    <div class="riga tra" style="margin:16px 0 4px"><h4 style="margin:0">Shock antilegionella</h4><span class="badge ${a.shock ? "warn" : L.attivo ? "ok" : ""}">${a.shock ? "In corso" : L.attivo ? "Attivo" : "Spento"}</span></div>
    <p class="small muted" style="margin:0">${L.attivo ? `Ogni mese il giorno ${L.giorno} alle ${h(L.ora)}: acqua a ${L.t}° per ${L.minuti} minuti.${ps ? ` Prossimo: ${ps.inRitardo ? "appena possibile" : `${dataIt(ps.data)} alle ${h(ps.ora)}`}.` : ""}` : `Spento. Quando lo attivi, una volta al mese porta l'acqua a ${L.t}° per ${L.minuti} minuti (anche con il termostato spento).`}</p>
    ${esito ? `<div style="margin-top:4px">${esito}</div>` : ""}
    <div class="riga" style="gap:8px;flex-wrap:nowrap;margin-top:8px"><button class="btn sm" style="flex:1" data-act="acsLegionella">Imposta</button>${a.shock ? '<button class="btn sm bad" style="flex:1" data-act="acsShockStop">Ferma lo shock</button>' : `<button class="btn sm" style="flex:1" data-act="acsShockOra" ${b.boiler.online ? "" : "disabled"}>Avvia ora</button>`}</div>
  </div>`;
}
// ── generatore Master BV 290 E: gasolio stimato dalle ore di accensione e ore per giorno ──
const durataOre = (sec) => {
  const m = Math.floor((Number(sec) || 0) / 60), hh = Math.floor(m / 60), mm = m % 60;
  return hh ? `${hh} h ${String(mm).padStart(2, "0")} min` : `${mm} min`;
};
const ICONA_GRAFICO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="M8 17v-5M13 17V8M18 17v-8"/></svg>';
const datiBruciatore = () => (((S.cache.box || {}).termostato || {}).bruciatore) || null;
// verde sopra il 40%, giallo dal 15% al 40%, rosso sotto il 15%
const coloreCarburante = (pct) => (pct < 15 ? "#e5484d" : pct < 40 ? "#f5c518" : "#30a46c");
// nella scheda del termostato: solo la barra del gasolio e il pulsante Rifornimento; il resto nel dettaglio (icona del grafico)
function htmlCarburante(b) {
  const br = (b.termostato || {}).bruciatore;
  if (!br) return "";
  const c = br.carburante;
  const pct = c.litri == null ? 0 : Math.max(0, Math.min(100, (c.litri / c.serbatoio) * 100));
  const col = coloreCarburante(pct);
  return `<div class="riga tra" style="margin:18px 0 6px;align-items:center"><h4 style="margin:0">Gasolio generatore</h4>
      <button class="btn sm ghost" style="padding:6px 8px;line-height:0" data-act="bruDettagli" aria-label="Ore di accensione e consumi" title="Ore di accensione e consumi">${ICONA_GRAFICO}</button></div>
    ${c.litri == null ? '<p class="small muted" style="margin:0 0 8px">Livello non impostato: segna quanti litri ci sono nel serbatoio.</p>' : `
    <div class="riga tra" style="align-items:flex-end"><div><b class="num" style="font-size:22px;line-height:1">≈ ${numIt(c.litri, c.litri % 1 ? 1 : 0)} L</b><span class="small muted"> su ${c.serbatoio} L</span></div><b class="num" style="color:${col}">${Math.round(pct)}%</b></div>
    <div role="meter" aria-label="Gasolio stimato nel serbatoio" aria-valuemin="0" aria-valuemax="${c.serbatoio}" aria-valuenow="${c.litri}" style="height:16px;border-radius:8px;background:var(--line, #2a2a2a);overflow:hidden;margin:8px 0 10px"><div style="height:100%;width:${pct.toFixed(1)}%;background:${col};border-radius:8px;transition:width .4s,background .4s"></div></div>`}
    <button class="btn pri full" data-act="bruRifornimento">Rifornimento</button>`;
}
azioni.bruDettagli = () => {
  const br = datiBruciatore();
  if (!br) return;
  const c = br.carburante, lh = c.consumoStima;
  const pct = c.litri == null ? 0 : Math.max(0, Math.min(100, (c.litri / c.serbatoio) * 100));
  const maxSec = Math.max(3600, ...br.ultimi.map((g) => g.sec));
  const nomeG = (g) => (g === oggi() ? "Oggi" : new Date(`${g}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "short", day: "numeric" }).replace(/^./, (x) => x.toUpperCase()));
  const rif = c.rifornimento;
  popup({ titolo: "Generatore e gasolio", corpo: `
    <div class="riga tra" style="align-items:center"><div><div class="small muted">Acceso oggi</div><b class="num" style="font-size:24px">${durataOre(br.oggiSec)}</b></div><div style="text-align:right"><span class="badge ${br.acceso ? "ok" : ""}">${br.acceso ? "Generatore acceso" : "Generatore spento"}</span><div class="small muted" style="margin-top:4px">≈ ${numIt((br.oggiSec / 3600) * lh, 1)} L oggi</div></div></div>
    ${c.litri == null ? "" : `<p class="small" style="margin:12px 0 0">Nel serbatoio ≈ <b>${numIt(c.litri, c.litri % 1 ? 1 : 0)} L</b> (${Math.round(pct)}%) · autonomia ≈ <b>${durataOre(c.autonomiaMin * 60)}</b> di accensione</p>`}
    <h4 style="margin:16px 0 6px">Ore di accensione · ultimi 7 giorni</h4>
    <div class="lista">${br.ultimi.map((g) => `<button type="button" class="el" data-act="bruGiorno" data-g="${g.data}" data-sec="${g.sec}" aria-label="Accensioni di ${nomeG(g.data)}" style="gap:10px;width:100%;text-align:left"><span class="small" style="width:58px;flex:none">${nomeG(g.data)}</span><div style="flex:1;height:8px;border-radius:4px;background:var(--line, #2a2a2a);overflow:hidden"><div style="height:100%;width:${((g.sec / maxSec) * 100).toFixed(1)}%;background:var(--acc, #ff6a00);border-radius:4px"></div></div><span class="small num" style="flex:none;text-align:right;white-space:nowrap">${durataOre(g.sec)} · ${numIt((g.sec / 3600) * lh, 1)} L</span>${icona("chev", "chev")}</button>`).join("")}</div>
    <p class="small muted" style="margin:8px 0 0">Tocca un giorno per vedere le singole accensioni.</p>
    <p class="small muted" style="margin:12px 0 0">Stima: ${numIt(c.consumo, 1)} L/h del costruttore + 10% = ${numIt(lh, 2)} L/h, dalle ore in cui il relè del riscaldamento è acceso.${rif ? ` Ultimo rifornimento ${dataIt(rif.il.slice(0, 10)).slice(0, 5)} alle ${termoOra(rif.il)}${rif.chi ? ` (${h(rif.chi)})` : ""}: ${numIt(rif.litri, rif.litri % 1 ? 1 : 0)} L.` : ""}</p>` });
};
// tocco su un giorno del generatore: elenco delle accensioni di quel giorno (dallo storico accensioni), con la durata di ciascuna
azioni.bruGiorno = (el) => esegui(el, async () => {
  const g = el.dataset.g, secTot = Number(el.dataset.sec) || 0;
  const lh = (((datiBruciatore() || {}).carburante) || {}).consumoStima || 0;
  const mesi = [g.slice(0, 7)];
  const prima = addGiorni(g, -1).slice(0, 7);
  if (prima !== mesi[0]) mesi.unshift(prima); // un'accensione partita la sera prima e finita dopo mezzanotte
  S.cache.logBru = S.cache.logBru || {};
  const voci = [];
  for (const m of mesi) {
    const c = S.cache.logBru[m];
    const r = c && Date.now() - c.t < 60000 ? c.r : await api("logImpianti", { mese: m });
    S.cache.logBru[m] = { t: Date.now(), r };
    voci.push(...(r.prima || []), ...(r.voci || []));
  }
  const giornoDi = (iso) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
  const acc = [];
  let on = null;
  voci.filter((v) => v.tipo === "riscaldamento").sort((a, b) => (a.il < b.il ? -1 : 1)).forEach((v) => {
    if (v.on) { if (!on) on = v; return; }
    if (on) { acc.push({ dal: on.il, al: v.il, perche: on.perche || "" }); on = null; }
  });
  if (on) acc.push({ dal: on.il, al: null, perche: on.perche || "" });
  // accensioni che toccano il giorno scelto; la durata conta solo la parte dentro il giorno
  const inizio = Date.parse(`${g}T00:00:00`), fine = Date.parse(`${addGiorni(g, 1)}T00:00:00`);
  const delGiorno = acc.filter((a) => giornoDi(a.dal) === g || (a.al ? giornoDi(a.al) === g : g === oggi()))
    .map((a) => { const da = Math.max(Date.parse(a.dal), inizio), a2 = Math.min(a.al ? Date.parse(a.al) : Date.now(), fine); return { ...a, sec: Math.max(0, (a2 - da) / 1000) }; });
  const somma = delGiorno.reduce((s, a) => s + a.sec, 0);
  const nome = g === oggi() ? "oggi" : new Date(`${g}T12:00:00Z`).toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  popup({ titolo: `Accensioni ${nome}`, corpo: `
    <div class="riga tra" style="align-items:center"><div><div class="small muted">Acceso in tutto</div><b class="num" style="font-size:24px">${durataOre(secTot)}</b></div><div class="small muted" style="text-align:right">${delGiorno.length} accension${delGiorno.length === 1 ? "e" : "i"}${lh ? `<br>≈ ${numIt((secTot / 3600) * lh, 1)} L` : ""}</div></div>
    ${delGiorno.length ? `<div class="lista" style="margin-top:12px">${delGiorno.map((a) => `<div class="el" style="cursor:default"><div class="cosa"><b class="num">${termoOra(a.dal)} → ${a.al ? termoOra(a.al) : "in corso"}</b><span class="small muted">${h(a.perche.replace(/^./, (x) => x.toUpperCase()))}</span></div><b class="num small">${durataOre(a.sec)}</b></div>`).join("")}</div>`
      : '<p class="small muted" style="margin:12px 0 0">Nessuna accensione registrata nello storico per questo giorno.</p>'}
    ${Math.abs(secTot - somma) > 300 ? `<p class="small muted" style="margin:10px 0 0">Lo storico delle accensioni copre ${durataOre(somma)} su ${durataOre(secTot)}: alcune accensioni di questo giorno non sono state registrate una per una.</p>` : ""}`,
    piede: '<button class="btn ghost full" data-act="bruDettagli">‹ Torna agli ultimi 7 giorni</button>' });
});
azioni.bruRifornimento = () => {
  const c = (datiBruciatore() || {}).carburante || { serbatoio: 105, litri: null };
  const iniz = c.litri == null ? 0 : Math.round(c.litri);
  const pop = popup({ titolo: "Rifornimento gasolio", corpo: `
    <p class="small muted" style="margin-top:0">Ora nel serbatoio: ${c.litri == null ? "livello non impostato" : `≈ ${numIt(c.litri, c.litri % 1 ? 1 : 0)} L su ${c.serbatoio} L`}.</p>
    <button class="btn pri full" type="button" data-act="bruPieno">Ho fatto il pieno (${c.serbatoio} L)</button>
    <form class="form" data-form="bruRifornimento" style="margin-top:14px">
      <label class="campo">Litri aggiunti<input type="text" name="aggiungi" inputmode="decimal" autocomplete="off" placeholder="es. 40,55" required></label>
      <p class="errore" role="alert"></p><button class="btn full" type="submit">Aggiungi</button></form>
    <h4 style="margin:18px 0 6px">Correggi il livello attuale</h4>
    <div class="riga tra" style="align-items:flex-end"><b id="bruLivVal" class="num" style="font-size:26px;line-height:1">${iniz} L</b><b id="bruLivPct" class="num" style="color:${coloreCarburante((iniz / c.serbatoio) * 100)}">${Math.round((iniz / c.serbatoio) * 100)}%</b></div>
    <input id="bruLivello" type="range" min="0" max="${c.serbatoio}" step="1" value="${iniz}" aria-label="Livello del gasolio in litri" style="width:100%;margin:12px 0 4px;accent-color:${coloreCarburante((iniz / c.serbatoio) * 100)}">
    <div class="riga tra small muted"><span>Vuoto</span><span>½</span><span>Pieno</span></div>
    <button class="btn full" style="margin-top:10px" data-act="bruLivello">Imposta questo livello</button>
    <p class="small muted">Da qui la stima riparte dal nuovo livello. Le ore di accensione dei giorni restano.</p>` });
  const r = pop.querySelector("#bruLivello");
  r.addEventListener("input", () => {
    const v = Number(r.value), pct = (v / c.serbatoio) * 100, col = coloreCarburante(pct);
    pop.querySelector("#bruLivVal").textContent = `${v} L`;
    const p = pop.querySelector("#bruLivPct"); p.textContent = `${Math.round(pct)}%`; p.style.color = col;
    r.style.accentColor = col;
  });
};
azioni.bruLivello = (el) => esegui(el, () => salvaCarburante({ livello: Number(document.getElementById("bruLivello").value) }));
const salvaCarburante = async (dati) => {
  const r = await api("carburante", dati);
  S.cache.box.termostato = r.termostato;
  chiudiPopup();
  const l = r.termostato.bruciatore.carburante.litri;
  toast(`Gasolio: ≈ ${numIt(l, l % 1 ? 1 : 0)} L nel serbatoio`);
  ridisegna();
};
azioni.bruPieno = (el) => esegui(el, () => salvaCarburante({ pieno: true }));
moduliInvio.bruRifornimento = async (f, d) => {
  // come li scrive il distributore: con la virgola o il punto, anche con 2 decimali (es. 40,55)
  const n = Number(String(d.aggiungi || "").trim().replace(/\s|L$/gi, "").replace(",", "."));
  const max = ((datiBruciatore() || {}).carburante || {}).serbatoio || 105;
  if (!(n > 0)) throw new Error("Scrivi i litri aggiunti, es. 40,55.");
  if (n > max) throw new Error(`Al massimo ${max} litri (la capienza del serbatoio).`);
  return salvaCarburante({ aggiungi: Math.round(n * 100) / 100 });
};
// ── condizionatori Hisense (ConnectLife): acceso/spento, modalità, temperatura, swing, eco e accensione automatica dalle prenotazioni ──
let climaLetto = 0, climaOccupato = false, climaTimer = null;
const climaBozza = {};
const MODI_CLIMA = [["auto", "Auto"], ["freddo", "Freddo"], ["caldo", "Caldo"], ["deumidifica", "Deum."], ["ventola", "Vent."]];
const NOMI_MODO = { auto: "Auto", freddo: "Freddo", caldo: "Caldo", deumidifica: "Deumidifica", ventola: "Ventola" };
const ICONE_MODO = { auto: "🔄", freddo: "❄️", caldo: "☀️", deumidifica: "💧", ventola: "🌀" };
const caricaClima = async (forza) => { S.cache.clima = (await api("clima", forza ? { forza: true } : {})).clima; climaLetto = Date.now(); };
function testoAutomatico(c) {
  const regola = `si accendono tutti ${c.anticipo} minuti prima di ogni classe con almeno un prenotato (30 minuti prima per quelle delle 6:30; personal compresi). Per l'OpenGym invece si accende quello dello spogliatoio di chi entra dalla porta (codice, QR o app), anche se arriva in anticipo; se di chi entra non si sa il sesso, si accendono tutti. Si spengono 30 minuti dopo la fine, o restano accesi se la classe dopo inizia entro un'ora. Sabato e domenica si accendono solo per le classi e i personal: niente OpenGym e niente mantenimento a 18 °C. Nel weekend e nei festivi per le classi partono un'ora prima.`;
  return c.automatico ? `Automatico: ${regola}` : `Con Automatico ON ${regola}`;
}
// spiegazione dell'automatico: nascosta, si apre col pulsante (i) accanto al titolo
let climaInfo = false;
azioni.climaInfo = () => { climaInfo = !climaInfo; const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
const SESSI_CLIMA = [["", "Tutti"], ["M", "Uomini"], ["F", "Donne"]];
function prossimaClima(d) {
  if (d.autoAcceso) return `Acceso dall'automatico fino alle ${termoOra(d.autoAcceso.spegni)}.`;
  const p = d.prossima;
  if (!p) return "Oggi nessun'altra classe con prenotati.";
  const k = p.classi[0];
  if (p.alIngresso && !p.accendi) return `${h(k.nome)} delle ${h(k.ora)}: si accende quando entra dalla porta ${d.imp.sesso === "M" ? "un uomo" : d.imp.sesso === "F" ? "una donna" : "qualcuno"} · spegnimento alle ${termoOra(p.spegni)}.`;
  return `Prossima accensione alle <b>${termoOra(p.accendi)}</b> (${h(k.nome)} delle ${h(k.ora)})${p.alIngresso ? ", ingresso dalla porta" : ""} · spegnimento alle ${termoOra(p.spegni)}.`;
}
azioni.climaSesso = (el) => {
  const d = climaDi(el.dataset.puid); if (!d) return;
  const v = el.dataset.s || "";
  if ((d.imp.sesso || "") === v) return;
  return comandoClima(el, { puid: d.puid, imp: { sesso: v } }, `${d.nome}: si accende per ${v === "M" ? "gli uomini" : v === "F" ? "le donne" : "tutti"}`);
};
function htmlClima(off) {
  const c = S.cache.clima;
  if (!c) return "";
  const intest = `<div class="riga tra"><h3 style="margin:0;display:flex;align-items:center;gap:8px">Condizionatori <button type="button" data-act="climaInfo" aria-expanded="${climaInfo}" aria-label="Come funziona l'accensione automatica" title="Come funziona l'accensione automatica" style="width:26px;height:26px;min-height:0;min-width:0;padding:0;border-radius:50%;border:1.5px solid ${climaInfo ? "var(--acc, #ff6a00)" : "currentColor"};background:none;color:${climaInfo ? "var(--acc, #ff6a00)" : "inherit"};opacity:${climaInfo ? 1 : 0.7};font:italic 700 13px Georgia, serif;display:inline-flex;align-items:center;justify-content:center;cursor:pointer">i</button></h3>
    <label class="interr" title="Accensione automatica dalle prenotazioni"><span class="small muted" style="margin-right:6px">Automatico</span><input type="checkbox" role="switch" data-act="climaAuto" ${c.automatico ? "checked" : ""} ${c.configurato ? "" : "disabled"} aria-label="Accensione automatica dalle prenotazioni"><span>${c.automatico ? "ON" : "OFF"}</span></label></div>`;
  if (!c.configurato) return `<div class="card">${intest}<div class="avviso warn" style="margin-top:8px">Collegamento a ConnectLife da completare.</div></div>`;
  const spiega = `${climaInfo ? `<p class="small muted" style="margin:8px 0 0">${testoAutomatico(c)}</p>` : ""}
    <div class="riga tra" style="margin-top:10px;gap:10px;align-items:center"><span class="small" style="flex:1;min-width:0"><b>Spegnimento alle ${h(c.oraSpegni || "21:00")}</b><br><span class="muted">${c.spegni21 !== false ? "Ogni sera si spengono tutti, anche quelli accesi a mano o dal telecomando." : "Spento: la sera restano come sono."}</span></span>
      <label class="interr" title="Spegnimento forzato alle ${h(c.oraSpegni || "21:00")}"><input type="checkbox" role="switch" data-act="climaSpegni21" ${c.spegni21 !== false ? "checked" : ""} aria-label="Spegnimento forzato alle ${h(c.oraSpegni || "21:00")}"><span>${c.spegni21 !== false ? "ON" : "OFF"}</span></label></div>`;
  if (c.errore) return `<div class="card">${intest}${spiega}<div class="avviso bad" style="margin-top:8px">${h(c.errore)}</div><button class="btn sm" style="margin-top:8px" data-act="climaRiprova">Riprova</button></div>`;
  const schede = c.condizionatori.map((d) => {
    const imp = { ...d.imp, ...(climaBozza[d.puid] || {}) };
    const stato = !d.online ? "Offline" : d.acceso ? `Acceso · ${NOMI_MODO[d.modo] || "–"}${d.modo !== "ventola" && d.temp != null ? ` ${d.temp}°` : ""}${d.swing ? " · Swing" : ""}${d.eco ? " · Eco" : ""}` : "Spento";
    const dis = d.online ? "" : "disabled";
    return `<div class="clima-ac" style="border-top:1px solid var(--bordo, #2a2a2a);padding-top:12px;margin-top:12px">
      <div class="riga tra" style="flex-wrap:nowrap;gap:10px"><div style="min-width:0"><b>${h(d.nome)}${d.online ? "" : off}</b><div class="small" style="margin-top:2px"><span class="badge ${d.acceso && d.online ? "ok" : ""}">${stato}</span></div>${d.stanza != null ? `<div class="small muted" style="margin-top:2px">Temperatura ambiente ${d.stanza}°</div>` : ""}</div>
        <label class="interr"><input type="checkbox" role="switch" data-act="climaOnOff" data-puid="${h(d.puid)}" ${d.acceso ? "checked" : ""} ${dis} aria-label="Accendi ${h(d.nome)}"><span>${d.acceso ? "ON" : "OFF"}</span></label></div>
      <button class="btn full climaModoBtn" style="margin-top:10px;justify-content:space-between" data-puid="${h(d.puid)}" aria-label="Modalità di ${h(d.nome)}: ${NOMI_MODO[imp.modo] || "–"}. Tieni premuto per cambiarla" ${dis}><span class="small muted">Modalità</span><b>${ICONE_MODO[imp.modo] || ""} ${NOMI_MODO[imp.modo] || "–"}</b></button>
      <div class="riga" style="justify-content:space-between;align-items:center;margin-top:10px;flex-wrap:nowrap;gap:10px">
        <div class="riga" style="gap:10px;flex-wrap:nowrap;align-items:center"><button class="btn" style="min-width:44px;font-size:20px" data-act="climaTemp" data-puid="${h(d.puid)}" data-d="-1" aria-label="Abbassa la temperatura" ${imp.temp <= c.tempMin || imp.modo === "ventola" ? "disabled" : dis}>−</button>
          <b class="num" id="climaT-${h(d.puid)}" style="font-size:26px;min-width:52px;text-align:center${imp.modo === "ventola" ? ";opacity:.4" : ""}" aria-live="polite">${imp.temp}°</b>
          <button class="btn" style="min-width:44px;font-size:20px" data-act="climaTemp" data-puid="${h(d.puid)}" data-d="1" aria-label="Alza la temperatura" ${imp.temp >= c.tempMax || imp.modo === "ventola" ? "disabled" : dis}>+</button></div>
        <div class="riga" style="gap:6px;flex-wrap:nowrap">${d.ha.swing ? `<button class="btn sm ${imp.swing ? "pri" : ""}" data-act="climaFlag" data-puid="${h(d.puid)}" data-k="swing" aria-pressed="${!!imp.swing}" ${dis}>Swing</button>` : ""}${d.ha.eco ? `<button class="btn sm ${imp.eco ? "pri" : ""}" data-act="climaFlag" data-puid="${h(d.puid)}" data-k="eco" aria-pressed="${!!imp.eco}" ${dis}>Eco</button>` : ""}</div></div>
      <label class="riga" style="gap:8px;margin-top:8px;align-items:center;cursor:pointer"><input type="checkbox" data-act="climaIncluso" data-puid="${h(d.puid)}" ${imp.auto ? "checked" : ""}><span class="small">Si accende con l'automatico</span></label>
      ${imp.auto ? `<div class="riga" style="gap:8px;margin-top:8px;align-items:center;flex-wrap:wrap"><span class="small muted" style="flex:none">Spogliatoio (per l'OpenGym)</span><div class="riga" style="gap:6px;flex-wrap:nowrap" role="group" aria-label="Per chi si accende ${h(d.nome)}">${SESSI_CLIMA.map(([k, t]) => `<button class="btn sm ${(imp.sesso || "") === k ? "pri" : ""}" data-act="climaSesso" data-puid="${h(d.puid)}" data-s="${k}" aria-pressed="${(imp.sesso || "") === k}">${t}</button>`).join("")}</div></div>
      ${c.automatico ? `<p class="small muted" style="margin:6px 0 0">${prossimaClima(d)}</p>` : ""}` : ""}</div>`;
  }).join("");
  return `<div class="card">${intest}${spiega}${schede || '<p class="small muted" style="margin:8px 0 0">Nessun condizionatore nell\'account ConnectLife.</p>'}
    <p class="small muted" style="margin:12px 0 0">Le impostazioni valgono subito se il condizionatore è acceso e a ogni accensione.</p></div>`;
}
// ── luce del distributore: dal portale del produttore, con lo stesso automatico dei condizionatori ──
let luceLetta = 0, luceOccupata = false, luceInfo = false;
const caricaLuce = async (forza) => { S.cache.luce = (await api("luceVending", forza ? { forza: true } : {})).luce; luceLetta = Date.now(); };
azioni.luceInfo = () => { luceInfo = !luceInfo; const y = window.scrollY; ridisegna(); window.scrollTo(0, y); };
const orariLuce = (l) => (l || []).map((o) => `${o.da}–${o.a}`).join(", ");
function htmlLuceVending() {
  const l = S.cache.luce;
  if (!l) return "";
  const intest = `<div class="riga tra"><h3 style="margin:0;display:flex;align-items:center;gap:8px">Luce distributore <button type="button" data-act="luceInfo" aria-expanded="${luceInfo}" aria-label="Come funziona l'accensione automatica della luce" title="Come funziona l'accensione automatica" style="width:26px;height:26px;min-height:0;min-width:0;padding:0;border-radius:50%;border:1.5px solid ${luceInfo ? "var(--acc, #ff6a00)" : "currentColor"};background:none;color:${luceInfo ? "var(--acc, #ff6a00)" : "inherit"};opacity:${luceInfo ? 1 : 0.7};font:italic 700 13px Georgia, serif;display:inline-flex;align-items:center;justify-content:center;cursor:pointer">i</button></h3>
    <label class="interr" title="Accensione automatica dalle prenotazioni"><span class="small muted" style="margin-right:6px">Automatico</span><input type="checkbox" role="switch" data-act="luceAuto" ${l.automatico ? "checked" : ""} ${l.errore && !l.automatico ? "disabled" : ""} aria-label="Accensione automatica della luce dalle prenotazioni"><span>${l.automatico ? "ON" : "OFF"}</span></label></div>`;
  const regola = `si accende ${l.anticipo} minuti prima di ogni classe con almeno un prenotato (30 minuti prima per quelle delle 6:30; personal compresi) e per l'OpenGym quando entra qualcuno dalla porta. Si spegne ${l.dopo} minuti dopo la fine, o resta accesa se la classe dopo inizia entro un'ora. Un comando a mano vale fino al prossimo cambio dell'automatico.`;
  const distr = l.orarioDistributore && l.orarioDistributore.length ? ` Con Automatico OFF torna l'orario del distributore (${orariLuce(l.orarioDistributore)}).` : "";
  const info = luceInfo ? `<p class="small muted" style="margin:8px 0 0">${l.automatico ? `Automatico: ${regola}${distr}` : `Con Automatico ON ${regola}`}</p>` : "";
  const sera = l.automatico ? `<div class="riga tra" style="margin-top:10px;gap:10px;align-items:center"><span class="small" style="flex:1;min-width:0"><b>Spegnimento alle ${h(l.oraSpegni)}</b><br><span class="muted">${l.spegni21 ? "Ogni sera si spegne, anche se accesa a mano." : "Spento: la sera resta come è."}</span></span>
      <label class="interr" title="Spegnimento alle ${h(l.oraSpegni)}"><input type="checkbox" role="switch" data-act="luceSpegni21" ${l.spegni21 ? "checked" : ""} aria-label="Spegnimento della luce alle ${h(l.oraSpegni)}"><span>${l.spegni21 ? "ON" : "OFF"}</span></label></div>` : "";
  if (l.errore) return `<div class="card">${intest}${info}${sera}<div class="avviso bad" style="margin-top:8px">${h(l.errore)}</div><button class="btn sm" style="margin-top:8px" data-act="luceRiprova">Riprova</button></div>`;
  const modo = l.modo === 1 ? "sempre accesa" : l.modo === 0 ? "sempre spenta" : `a orari (${orariLuce(l.orari) || "nessuna fascia"})`;
  const p = l.prossima;
  const prossima = !l.automatico ? "" : l.periodo ? `Accesa dall'automatico fino alle ${termoOra(l.periodo.spegni)}.`
    : !p ? "Oggi nessun'altra classe con prenotati."
    : p.alIngresso && !p.accendi ? `${h(p.classe.nome)} delle ${h(p.classe.ora)}: si accende quando entra qualcuno dalla porta · spegnimento alle ${termoOra(p.spegni)}.`
    : `Prossima accensione alle <b>${termoOra(p.accendi)}</b> (${h(p.classe.nome)} delle ${h(p.classe.ora)}) · spegnimento alle ${termoOra(p.spegni)}.`;
  const od = l.orarioDistributore && l.orarioDistributore.length ? orariLuce(l.orarioDistributore) : "";
  const rimetti = !l.automatico && l.modo !== 2 && od ? `<button class="btn full" style="margin-top:10px" data-act="luceOrario">Rimetti l'orario del distributore (${h(od)})</button>` : "";
  const nota = !l.automatico && l.modo === 2 ? `<p class="small muted" style="margin:8px 0 0">Con ON/OFF a mano la luce resta così finché non rimetti l'orario del distributore con il pulsante che compare qui.</p>` : "";
  const ua = l.ultimaAzione ? `Ultimo comando: ${l.ultimaAzione.on ? "accesa" : "spenta"} alle ${termoOra(l.ultimaAzione.il)} (${h(l.ultimaAzione.perche || "")})` : "";
  return `<div class="card">${intest}${info}${sera}
    <div class="riga tra" style="flex-wrap:nowrap;gap:10px;border-top:1px solid var(--bordo, #2a2a2a);padding-top:12px;margin-top:12px"><div style="min-width:0"><b>💡 Luce</b><div class="small" style="margin-top:2px"><span class="badge ${l.accesa ? "ok" : ""}">${l.accesa ? "Accesa" : "Spenta"}</span> <span class="muted">· ${h(modo)}</span></div></div>
      <label class="interr"><input type="checkbox" role="switch" data-act="luceOnOff" ${l.accesa ? "checked" : ""} aria-label="Accendi la luce del distributore"><span>${l.accesa ? "ON" : "OFF"}</span></label></div>
    ${prossima ? `<p class="small muted" style="margin:8px 0 0">${prossima}</p>` : ""}${nota}${rimetti}${ua ? `<p class="small muted" style="margin:6px 0 0">${ua}</p>` : ""}</div>`;
}
async function comandoLuce(el, dati, messaggio) {
  luceOccupata = true; boxOccupatoComando = true;
  await esegui(el, async () => {
    const r = await api("luceVending", dati);
    S.cache.luce = r.luce; luceLetta = Date.now();
    if (messaggio) toast(messaggio);
  });
  luceOccupata = false; boxOccupatoComando = false;
  ridisegna();
}
azioni.luceRiprova = (el) => esegui(el, async () => { await caricaLuce(true); ridisegna(); });
azioni.luceAuto = (el) => {
  const attivo = !(S.cache.luce || {}).automatico;
  setTimeout(() => { el.checked = attivo; }, 0);
  return comandoLuce(el, { automatico: attivo }, attivo ? "Luce del distributore: automatico attivo" : "Luce del distributore: torna l'orario del distributore");
};
azioni.luceSpegni21 = (el) => {
  const attivo = !(S.cache.luce || {}).spegni21;
  setTimeout(() => { el.checked = attivo; }, 0);
  return comandoLuce(el, { spegni21: attivo }, attivo ? "Spegnimento della luce alle 21 attivo" : "Spegnimento serale della luce spento");
};
azioni.luceOrario = (el) => comandoLuce(el, { orario: true }, "Luce del distributore: rimesso l'orario del distributore");
azioni.luceOnOff = (el) => {
  const on = !(S.cache.luce || {}).accesa;
  setTimeout(() => { el.checked = on; }, 0);
  return comandoLuce(el, { accendi: on }, on ? "Luce del distributore accesa" : "Luce del distributore spenta");
};
async function comandoClima(el, dati, messaggio) {
  climaOccupato = true; boxOccupatoComando = true;
  await esegui(el, async () => {
    const r = await api("clima", dati);
    S.cache.clima = r.clima; climaLetto = Date.now();
    if (messaggio) toast(messaggio);
  });
  climaOccupato = false; boxOccupatoComando = false;
  ridisegna();
}
const climaDi = (puid) => ((S.cache.clima || {}).condizionatori || []).find((x) => x.puid === puid);
azioni.climaRiprova = (el) => esegui(el, async () => { await caricaClima(true); ridisegna(); });
azioni.climaAuto = (el) => {
  const attivo = !(S.cache.clima || {}).automatico;
  setTimeout(() => { el.checked = attivo; }, 0);
  return comandoClima(el, { automatico: attivo }, attivo ? "Accensione automatica attiva" : "Accensione automatica spenta");
};
azioni.climaSpegni21 = (el) => {
  const attivo = (S.cache.clima || {}).spegni21 === false;
  setTimeout(() => { el.checked = attivo; }, 0);
  return comandoClima(el, { spegni21: attivo }, attivo ? `Spegnimento alle ${(S.cache.clima || {}).oraSpegni || "21:00"} attivo` : "Spegnimento serale spento");
};
azioni.climaOnOff = (el) => {
  const d = climaDi(el.dataset.puid); if (!d) return;
  const on = !d.acceso;
  setTimeout(() => { el.checked = on; }, 0);
  return comandoClima(el, { puid: d.puid, accendi: on }, `${d.nome} ${on ? "acceso" : "spento"}`);
};
azioni.climaModo = (el) => { chiudiPopup(); return comandoClima(el, { puid: el.dataset.puid, imp: { modo: el.dataset.m } }, `Modalità: ${NOMI_MODO[el.dataset.m]}`); };
// modalità: un solo pulsante; tenendolo premuto si apre la scelta, un tocco breve ricorda come si fa
function sceltaModoClima(puid) {
  const d = climaDi(puid); if (!d) return;
  const att = { ...d.imp, ...(climaBozza[puid] || {}) }.modo;
  popup({ titolo: `Modalità · ${d.nome}`, corpo: `<div class="stack" style="gap:8px">${MODI_CLIMA.map(([k]) => `<button class="btn full ${att === k ? "pri" : ""}" data-act="climaModo" data-puid="${h(puid)}" data-m="${k}" aria-pressed="${att === k}">${ICONE_MODO[k]} ${NOMI_MODO[k]}${att === k ? " · attuale" : ""}</button>`).join("")}</div>` });
}
let timerModo = null, modoFatto = false;
const pulsanteModo = (t) => (t && t.closest ? t.closest("button.climaModoBtn") : null);
const fermaModo = () => { clearTimeout(timerModo); document.querySelectorAll("button.climaModoBtn.premuto").forEach((b) => b.classList.remove("premuto")); };
document.addEventListener("pointerdown", (e) => {
  const b = pulsanteModo(e.target);
  fermaModo();
  modoFatto = false;
  if (!b || b.disabled) return;
  b.classList.add("premuto");
  timerModo = setTimeout(() => { modoFatto = true; b.classList.remove("premuto"); vibra("MEDIUM"); sceltaModoClima(b.dataset.puid); }, 550);
});
["pointerup", "pointercancel", "pointerleave"].forEach((t) => document.addEventListener(t, fermaModo));
document.addEventListener("pointermove", (e) => { if (timerModo && Math.abs(e.movementX) + Math.abs(e.movementY) > 6) fermaModo(); });
document.addEventListener("click", (e) => {
  const b = pulsanteModo(e.target);
  if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (modoFatto) { modoFatto = false; return; }
  toast("Tieni premuto per cambiare la modalità");
}, true);
document.addEventListener("contextmenu", (e) => { if (pulsanteModo(e.target)) e.preventDefault(); });
azioni.climaFlag = (el) => {
  const d = climaDi(el.dataset.puid); if (!d) return;
  const k = el.dataset.k, v = !d.imp[k];
  return comandoClima(el, { puid: d.puid, imp: { [k]: v } }, `${k === "eco" ? "Eco" : "Swing"} ${v ? "attivo" : "spento"}`);
};
azioni.climaIncluso = (el) => {
  const d = climaDi(el.dataset.puid); if (!d) return;
  const v = !d.imp.auto;
  setTimeout(() => { el.checked = v; }, 0);
  return comandoClima(el, { puid: d.puid, imp: { auto: v } }, v ? `${d.nome} si accende con l'automatico` : `${d.nome} escluso dall'automatico`);
};
// i tocchi su − e + si sommano e si inviano insieme dopo un attimo
azioni.climaTemp = (el) => {
  const d = climaDi(el.dataset.puid); if (!d) return;
  const c = S.cache.clima;
  const b = climaBozza[d.puid] || (climaBozza[d.puid] = {});
  const base = b.temp != null ? b.temp : d.imp.temp;
  b.temp = Math.min(c.tempMax, Math.max(c.tempMin, base + Number(el.dataset.d)));
  const v = document.getElementById(`climaT-${d.puid}`);
  if (v) v.textContent = `${b.temp}°`;
  climaOccupato = true; boxOccupatoComando = true;
  clearTimeout(climaTimer);
  climaTimer = setTimeout(async () => {
    const temp = b.temp;
    try {
      const r = await api("clima", { puid: d.puid, imp: { temp } });
      S.cache.clima = r.clima; climaLetto = Date.now();
      toast(`${d.nome}: ${temp}°`);
    } catch (e) { toast(e.message); }
    if (b.temp !== temp) return;
    delete climaBozza[d.puid];
    climaOccupato = false; boxOccupatoComando = false;
    ridisegna();
  }, 900);
};
// comando al termostato: sospende l'aggiornamento ogni secondo finché lo Shelly non ha risposto
async function comandoTermo(el, dati, messaggio) {
  boxOccupatoComando = true;
  await esegui(el, async () => {
    const r = await api("termostato", dati);
    S.cache.box.termostato = r.termostato;
    if (messaggio) toast(typeof messaggio === "function" ? messaggio(r.termostato) : messaggio);
    await new Promise((res) => setTimeout(res, 1200)); // il tempo che lo Shelly aggiorni il suo stato nel cloud
    await caricaBox();
  });
  boxOccupatoComando = false;
  ridisegna();
}
azioni.termoImpostazioni = () => {
  const tt = S.cache.box.termostato || { isteresi: 2, set: 18 };
  const ist = Number(tt.isteresi) || 2;
  const valori = []; for (let v = 0.5; v <= 5; v += 0.5) valori.push(v);
  popup({ titolo: "Impostazioni Riscaldamento Box", corpo: `<form class="form" data-form="termoImpostazioni">
    <label class="campo">Isteresi<select name="isteresi">${valori.map((v) => `<option value="${v}" ${v === ist ? "selected" : ""}>${numIt(v, v % 1 ? 1 : 0)} °C</option>`).join("")}</select></label>
    <p class="small muted">È lo scarto tra spegnimento e riaccensione: con ${numIt(Number(tt.set) || 18, 1)}° impostati e isteresi ${numIt(ist, ist % 1 ? 1 : 0)}° il riscaldamento si spegne a ${numIt(Number(tt.set) || 18, 1)}° e si riaccende a ${numIt((Number(tt.set) || 18) - ist, 1)}°. Più è piccola, più la temperatura resta costante ma il riscaldamento si accende e spegne più spesso.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.termoImpostazioni = async (f, d) => {
  const r = await api("termostato", { isteresi: Number(d.isteresi) });
  S.cache.box.termostato = r.termostato;
  chiudiPopup();
  toast(`Isteresi impostata a ${numIt(r.termostato.isteresi, r.termostato.isteresi % 1 ? 1 : 0)} °C`);
  ridisegna();
};
azioni.termoDurata = (el) => { termoDurata = Number(el.dataset.m); ridisegna(); };
azioni.termoAccendi = (el) => comandoTermo(el, { accendiPer: termoDurata }, (tt) => `Riscaldamento acceso fino alle ${termoOra(tt.manuale.fino)}`);
azioni.termoStop = (el) => comandoTermo(el, { stopManuale: true }, "Accensione fermata");
azioni.termoTogli = (el) => comandoTermo(el, { togliProgramma: el.dataset.id }, "Accensione programmata tolta");
azioni.termoNuovoProgramma = () => {
  const durate = (S.cache.box.termostato || {}).durate || [10, 15, 30];
  popup({ titolo: "Programma accensione", corpo: `<form class="form" data-form="termoProgramma">
    <label class="campo">Quando<select name="ripeti"><option value="">Una volta</option><option value="1">Ogni giorno</option></select></label>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end"><label class="campo">Giorno<input type="date" name="data" value="${oggi()}" min="${oggi()}"></label><label class="campo">Ora<input type="time" name="ora" required></label></div>
    <p class="small muted" style="margin-top:-6px">Con "Ogni giorno" conta solo l'ora.</p>
    <label class="campo">Acceso per<select name="minuti">${durate.map((m) => `<option value="${m}" ${m === termoDurata ? "selected" : ""}>${m} minuti</option>`).join("")}</select></label>
    <p class="small muted">All'ora scelta il riscaldamento si accende per il tempo indicato, anche con Riscaldamento Box spento; poi torna il funzionamento automatico.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Programma</button></form>` });
};
moduliInvio.termoProgramma = async (f, d) => {
  const ripeti = d.ripeti === "1";
  if (!d.ora) throw new Error("Scegli l'ora.");
  if (!ripeti && !d.data) throw new Error("Scegli il giorno.");
  const r = await api("termostato", { programma: { ripeti, data: ripeti ? null : d.data, ora: d.ora, minuti: Number(d.minuti) } });
  S.cache.box.termostato = r.termostato;
  chiudiPopup();
  toast(ripeti ? `Accensione programmata ogni giorno alle ${d.ora}` : "Accensione programmata");
  ridisegna();
};
azioni.termoOnOff = async (el) => {
  const tt = S.cache.box.termostato || {};
  const attivo = !tt.attivo;
  setTimeout(() => { el.checked = attivo; }, 0);
  boxOccupatoComando = true;
  await esegui(el, async () => {
    const r = await api("termostato", { attivo });
    S.cache.box.termostato = r.termostato;
    toast(attivo ? "Riscaldamento Box acceso" : "Riscaldamento Box spento: riscaldamento spento");
    await new Promise((res) => setTimeout(res, 1200));
    await caricaBox();
  });
  boxOccupatoComando = false;
  ridisegna();
};
// i tocchi su − e + si sommano e si inviano insieme dopo un attimo
azioni.termoSet = (el) => {
  const tt = S.cache.box.termostato || { set: 18 };
  const base = termoBozza != null ? termoBozza : Number(tt.set);
  termoBozza = Math.min(30, Math.max(5, Math.round((base + Number(el.dataset.d)) * 2) / 2));
  const v = document.getElementById("termoSet");
  if (v) v.textContent = `${numIt(termoBozza, 1)}°`;
  boxOccupatoComando = true;
  clearTimeout(termoTimer);
  termoTimer = setTimeout(async () => {
    const set = termoBozza;
    try {
      const r = await api("termostato", { set });
      S.cache.box.termostato = r.termostato;
      toast(`Temperatura impostata: ${numIt(set, 1)}°`);
      await caricaBox();
    } catch (e) { toast(e.message); }
    if (termoBozza !== set) return;      // altri tocchi nel frattempo: li invia il prossimo giro
    termoBozza = null;
    boxOccupatoComando = false;
    ridisegna();
  }, 900);
};
azioni.boxAggiorna = (el) => esegui(el, async () => { await caricaBox(); ridisegna(); });
// ── acqua calda (ACS): comandi ──
async function comandoAcs(el, dati, messaggio) {
  boxOccupatoComando = true;
  await esegui(el, async () => {
    const r = await api("acsTermostato", dati);
    S.cache.box.acs = r.acs;
    if (messaggio) toast(typeof messaggio === "function" ? messaggio(r.acs) : messaggio);
    await new Promise((res) => setTimeout(res, 1200)); // il tempo che lo Shelly aggiorni il suo stato nel cloud
    await caricaBox();
  });
  boxOccupatoComando = false;
  ridisegna();
}
azioni.acsModo = (el) => {
  const m = el.dataset.m;
  if ((S.cache.box.acs || {}).modo === m) return;
  comandoAcs(el, { modo: m }, m === "spento" ? "Termostato ACS spento: l'app non comanda più il boiler" : m === "sempre" ? "Acqua calda: sempre in temperatura" : "Acqua calda: funziona col programma");
};
// i tocchi su − e + si sommano e si inviano insieme dopo un attimo
azioni.acsSet = (el) => {
  const a = S.cache.box.acs || { set: 55 };
  const base = acsBozza != null ? acsBozza : Number(a.set);
  acsBozza = Math.min(70, Math.max(35, base + Number(el.dataset.d)));
  const v = document.getElementById("acsSet");
  if (v) v.textContent = `${acsBozza}°`;
  boxOccupatoComando = true;
  clearTimeout(acsTimer);
  acsTimer = setTimeout(async () => {
    const set = acsBozza;
    try {
      const r = await api("acsTermostato", { set });
      S.cache.box.acs = r.acs;
      toast(`Acqua calda impostata a ${set}°`);
      await caricaBox();
    } catch (e) { toast(e.message); }
    if (acsBozza !== set) return;
    acsBozza = null;
    boxOccupatoComando = false;
    ridisegna();
  }, 900);
};
const opzioniGradi = (da, a, sel) => { const o = []; for (let v = da; v <= a; v++) o.push(`<option value="${v}" ${v === Number(sel) ? "selected" : ""}>${v} °C</option>`); return o.join(""); };
azioni.acsNuovaFascia = (el) => {
  const a = S.cache.box.acs || {};
  const tipo = el.dataset.tipo;
  popup({ titolo: `Fascia · ${ACS_NOMI[tipo]}`, corpo: `<form class="form" data-form="acsFascia"><input type="hidden" name="tipo" value="${tipo}">
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end"><label class="campo">Dalle<input type="time" name="da" required></label><label class="campo">Alle<input type="time" name="a" required></label></div>
    <p class="small muted" style="margin-top:-6px">Per arrivare a mezzanotte scrivi 00:00 in "Alle".</p>
    <label class="campo">Temperatura dell'acqua<select name="t">${opzioniGradi(35, 70, a.set || 55)}</select></label>
    <p class="small muted">Nella fascia la caldaia tiene l'acqua alla temperatura scelta; ${acsBaseApp(a) == null ? "fuori dalle fasce resta spenta." : `fuori dalle fasce l'acqua resta a ${acsBaseApp(a)}°.`}</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Aggiungi</button></form>` });
};
moduliInvio.acsFascia = async (f, d) => {
  const a = S.cache.box.acs || {};
  if (!d.da || !d.a) throw new Error("Scegli l'inizio e la fine.");
  const fine = d.a === "00:00" ? "24:00" : d.a;
  if (fine <= d.da) throw new Error("La fascia deve finire dopo l'inizio.");
  const fasce = JSON.parse(JSON.stringify(a.fasce || {}));
  fasce[d.tipo] = [...(fasce[d.tipo] || []), { da: d.da, a: fine, t: Number(d.t) }];
  const r = await api("acsTermostato", { fasce });
  S.cache.box.acs = r.acs;
  chiudiPopup();
  toast(`Fascia ${d.da}–${fine} aggiunta`);
  ridisegna();
};
azioni.acsTogliFascia = (el) => {
  const a = S.cache.box.acs || {};
  const fasce = JSON.parse(JSON.stringify(a.fasce || {}));
  fasce[el.dataset.tipo] = (fasce[el.dataset.tipo] || []).filter((_, i) => i !== Number(el.dataset.i));
  comandoAcs(el, { fasce }, "Fascia tolta");
};
// temperatura fuori dalle fasce
azioni.acsBase = () => {
  const a = S.cache.box.acs || {};
  const b = acsBaseApp(a);
  popup({ titolo: "Fuori dalle fasce", corpo: `<form class="form" data-form="acsBase">
    <label class="campo">Acqua calda fuori dalle fasce<select name="base"><option value="" ${b == null ? "selected" : ""}>Caldaia spenta</option>${opzioniGradi(35, 70, b == null ? -1 : b)}</select></label>
    <p class="small muted">Vale nelle ore senza fascia e nei giorni senza fasce (per esempio la domenica e i festivi).</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.acsBase = async (f, d) => {
  const r = await api("acsTermostato", { base: d.base === "" ? null : Number(d.base) });
  S.cache.box.acs = r.acs;
  chiudiPopup();
  toast(acsBaseApp(r.acs) == null ? "Fuori dalle fasce: caldaia spenta" : `Fuori dalle fasce: acqua a ${acsBaseApp(r.acs)}°`);
  ridisegna();
};
// classi della domenica e dei festivi: l'acqua sale prima della classe e resta su fino a dopo
azioni.acsClassiFestivi = () => {
  const k = acsClassiApp(S.cache.box.acs || {});
  const minuti = (sel) => [0, 15, 30, 45, 60, 90, 120, 180, 240].map((v) => `<option value="${v}" ${v === Number(sel) ? "selected" : ""}>${v} min</option>`).join("");
  popup({ titolo: "Classi la domenica e nei festivi", corpo: `<form class="form" data-form="acsClassiFestivi">
    <label class="campo">Funzione<select name="attivo"><option value="1" ${k.attivo ? "selected" : ""}>Attiva</option><option value="0" ${k.attivo ? "" : "selected"}>Spenta</option></select></label>
    <label class="campo">Temperatura dell'acqua<select name="t">${opzioniGradi(35, 70, k.t)}</select></label>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end"><label class="campo">Prima della classe<select name="primaMin">${minuti(k.primaMin)}</select></label><label class="campo">Dopo la fine<select name="dopoMin">${minuti(k.dopoMin)}</select></label></div>
    <p class="small muted">La domenica e nei festivi, per ogni classe con almeno un prenotato (esclusi OpenGym e personal), l'acqua sale a questa temperatura per il tempo scelto prima e dopo la classe.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.acsClassiFestivi = async (f, d) => {
  const r = await api("acsTermostato", { classiFestivi: { attivo: d.attivo === "1", t: Number(d.t), primaMin: Number(d.primaMin), dopoMin: Number(d.dopoMin) } });
  S.cache.box.acs = r.acs;
  chiudiPopup();
  const k = acsClassiApp(r.acs);
  toast(k.attivo ? `Classi nei festivi: acqua a ${k.t}°` : "Classi nei festivi: funzione spenta");
  ridisegna();
};
azioni.acsImpostazioni = () => {
  const a = S.cache.box.acs || { isteresi: 5, set: 55 };
  const ist = Number(a.isteresi) || 5;
  const valori = []; for (let v = 1; v <= 10; v++) valori.push(v);
  popup({ titolo: "Impostazioni acqua calda", corpo: `<form class="form" data-form="acsImpostazioni">
    <label class="campo">Isteresi<select name="isteresi">${valori.map((v) => `<option value="${v}" ${v === ist ? "selected" : ""}>${v} °C</option>`).join("")}</select></label>
    <p class="small muted">È lo scarto tra spegnimento e riaccensione della caldaia: con ${a.set}° e isteresi ${ist}° la caldaia si ferma a ${a.set}° e riparte a ${a.set - ist}°. Più è piccola, più l'acqua resta costante ma la caldaia si accende più spesso.</p>
    <p class="small muted">Il termostato usa la sonda dell'acqua calda del boiler e il relè del suo Shelly. Se nell'app Shelly ci sono azioni che accendono o spengono quel relè in base alla temperatura, vanno tolte, altrimenti i due comandi si contraddicono.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.acsImpostazioni = async (f, d) => {
  const r = await api("acsTermostato", { isteresi: Number(d.isteresi) });
  S.cache.box.acs = r.acs;
  chiudiPopup();
  toast(`Isteresi acqua calda: ${r.acs.isteresi} °C`);
  ridisegna();
};
azioni.acsLegionella = () => {
  const L = (S.cache.box.acs || {}).legionella || { attivo: false, t: 65, minuti: 30, giorno: 1, ora: "02:00" };
  const giorni = []; for (let g = 1; g <= 28; g++) giorni.push(`<option value="${g}" ${g === Number(L.giorno) ? "selected" : ""}>${g}</option>`);
  const durate = [15, 20, 30, 45, 60, 90, 120];
  popup({ titolo: "Shock antilegionella", corpo: `<form class="form" data-form="acsLegionella">
    <label class="campo">Shock mensile<select name="attivo"><option value="1" ${L.attivo ? "selected" : ""}>Attivo</option><option value="" ${L.attivo ? "" : "selected"}>Spento</option></select></label>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end"><label class="campo">Giorno del mese<select name="giorno">${giorni.join("")}</select></label><label class="campo">Ora di inizio<input type="time" name="ora" value="${h(L.ora)}" required></label></div>
    <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end"><label class="campo">Temperatura<select name="t">${opzioniGradi(60, 75, L.t)}</select></label><label class="campo">Tenuta per<select name="minuti">${durate.map((m) => `<option value="${m}" ${m === Number(L.minuti) ? "selected" : ""}>${m} minuti</option>`).join("")}</select></label></div>
    <p class="small muted">All'ora scelta la caldaia porta l'acqua alla temperatura indicata; il tempo si conta da quando la sonda la raggiunge. Se non ci arriva entro 4 ore lo shock si ferma e arriva una notifica. Meglio di notte, quando nessuno fa la doccia: con la valvola termostatica delle docce a 40° l'acqua in uscita resta comunque limitata.</p>
    <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>` });
};
moduliInvio.acsLegionella = async (f, d) => {
  if (!d.ora) throw new Error("Scegli l'ora.");
  const r = await api("acsTermostato", { legionella: { attivo: d.attivo === "1", giorno: Number(d.giorno), ora: d.ora, t: Number(d.t), minuti: Number(d.minuti) } });
  S.cache.box.acs = r.acs;
  chiudiPopup();
  toast(r.acs.legionella.attivo ? `Shock antilegionella: ogni mese il ${r.acs.legionella.giorno} alle ${r.acs.legionella.ora}` : "Shock antilegionella spento");
  ridisegna();
};
azioni.acsShockOra = async (el) => {
  const L = (S.cache.box.acs || {}).legionella || {};
  if (!(await conferma("Avviare lo shock antilegionella?", `L'acqua del boiler sale a ${L.t}° e resta così per ${L.minuti} minuti. Meglio quando nessuno fa la doccia.`, "Avvia lo shock"))) return;
  await comandoAcs(el, { shockOra: true }, "Shock antilegionella avviato");
};
azioni.acsShockStop = (el) => comandoAcs(el, { shockStop: true }, "Shock antilegionella fermato");
function rigaLuce(l, off, faro) {
  return `<div class="el conInt"><div class="apri" style="cursor:default"><div class="cosa"><b>${h(l.nome)}${l.online ? "" : off}</b><span class="small muted">${l.on == null ? "Stato sconosciuto" : faro ? (l.on ? "Acceso" : "Spento") : l.on ? "Accese" : "Spente"}</span></div></div>
        <label class="interr"><input type="checkbox" role="switch" data-act="boxLuce" data-k="${l.k}" ${l.on ? "checked" : ""} ${l.online ? "" : "disabled"} aria-label="${h(l.nome)}"><span>${l.on ? "ON" : "OFF"}</span></label></div>`;
}
azioni.boxLuce = async (el) => {
  const l = [...S.cache.box.luci, ...(S.cache.box.fari || [])].find((x) => x.k === el.dataset.k);
  if (!l) return;
  const on = !l.on;
  setTimeout(() => { el.checked = on; }, 0);
  boxOccupatoComando = true;
  await esegui(el, async () => {
    await api("shellyComando", { k: l.k, on });
    toast(`${l.nome}: ${/^faro/.test(l.k) ? (on ? "acceso" : "spento") : on ? "accese" : "spente"}`);
    await new Promise((r) => setTimeout(r, 1200)); // il tempo che lo Shelly aggiorni il suo stato nel cloud
    await caricaBox();
  });
  boxOccupatoComando = false;
  ridisegna();
};
azioni.boxFinestre = async (el) => {
  const a = el.dataset.a;
  boxOccupatoComando = true;
  await esegui(el, async () => {
    await api("shellyComando", { k: "finestre", azione: a });
    toast(a === "open" ? "Finestre: apertura inviata" : a === "close" ? "Finestre: chiusura inviata" : "Finestre: stop");
    await new Promise((r) => setTimeout(r, 1500));
    await caricaBox();
  });
  boxOccupatoComando = false;
  ridisegna();
};

// la sezione "Porta d'ingresso" ha due schede: Accessi (segreteria in su) e Collegamento (solo admin)
const schedePorta = (attiva) => (puo("impPorta") ? `<div class="seg" role="group" aria-label="Porta d'ingresso" style="margin-bottom:12px">
  <button class="btn sm ${attiva === "accessi" ? "pri" : ""}" style="flex:1" data-act="vai" data-to="accessi" aria-pressed="${attiva === "accessi"}">Accessi</button>
  <button class="btn sm ${attiva === "porta" ? "pri" : ""}" style="flex:1" data-act="vai" data-to="porta" aria-pressed="${attiva === "porta"}">Collegamento e apertura</button></div>` : "");
schermi.porta = {
  titolo: "Porta d'ingresso", tab: "altro", indietro: "altro",
  pronto: () => !!S.cache.porta,
  carica: async () => {
    const [p, c] = await Promise.all([apiVeloce("portaStato"), admin() ? api("contaPersone").catch(() => null) : null]);
    S.cache.porta = p; S.cache.conta = c;
  },
  html: () => {
    const p = S.cache.porta;
    const minuti = p.ultimoContatto ? Math.round((Date.now() - new Date(p.ultimoContatto).getTime()) / 60000) : null;
    const [cls, etichetta] = !p.collegata ? ["warn", "Non collegata"] : minuti !== null && minuti <= 10 ? ["ok", "Collegata"] : ["bad", "Raspberry non raggiungibile"];
    return `${schedePorta("porta")}<div class="card" style="gap:8px">
        <div class="riga tra"><h3 style="margin:0">Stato</h3><span class="badge ${cls}">${etichetta}</span></div>
        <dl class="kv"><dt>Ultimo contatto</dt><dd>${p.ultimoContatto ? (minuti < 1 ? "adesso" : minuti < 60 ? `${minuti} min fa` : dataOraIt(p.ultimoContatto)) : "mai"}</dd>
        <dt>Autorizzati</dt><dd>${p.utenti || 0} persone</dd>${p.esito ? `<dt>Ultimo giro</dt><dd>${h(p.esito)}</dd>` : ""}</dl>
        <span class="tiny muted">Ogni 2 minuti il Raspberry della palestra carica sulla porta lo staff e gli utenti con abbonamento attivo, ciascuno con il suo codice di accesso.</span>
      </div>
      ${htmlAperturaApp(p)}
      ${htmlVocePorta(p)}
      ${htmlCodiciPorta(p)}
      ${htmlNvr(p)}
      ${htmlApStato(p.ap)}
      ${p.inAttesa ? `<div class="card" style="gap:10px"><h3 style="margin:0">Conferma il Raspberry</h3>
        <span class="small">Il Raspberry${p.inAttesa.nome ? ` «${h(p.inAttesa.nome)}»` : ""} chiede di collegarsi. Scrivi il codice di 6 caratteri che vedi sul suo schermo.</span>
        <form class="form" data-form="confermaPorta"><label class="campo">Codice<input name="codice" required maxlength="7" autocomplete="off" autocapitalize="characters" spellcheck="false" style="font-family:var(--display);font-size:26px;letter-spacing:.2em;text-transform:uppercase"></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Conferma</button></form></div>`
      : `<div class="card" style="gap:8px"><h3 style="margin:0">${p.collegata ? "Ricollegare il Raspberry" : "Collegare il Raspberry"}</h3>
        <span class="small">Sul Raspberry esegui l'installazione; quando mostra il codice, premi "Aggiorna" qui sotto e scrivilo.</span>
        <code class="small" style="word-break:break-all">curl -fsSL https://www.grossbox.app/porta/installa.txt | bash</code>
        <button class="btn full" data-act="vai" data-to="porta">Aggiorna</button></div>`}`;
  },
};
// ── Accessi della porta: registro giornaliero (porta Hikvision + aperture dall'app) ──
const TIPI_ACC = { app: ["", "App"], staff: ["acc", "Staff"], vecchio: ["warn", "Codice vecchio"], ignoto: ["bad", "Senza nome"] };
schermi.accessi = {
  titolo: "Porta d'ingresso", tab: "altro", indietro: "altro",
  carica: async (p) => { S.cache.acc = await api("accessiPorta", { data: (p && p.data) || (S.cache.acc && S.cache.acc.data) || oggi() }); },
  html: () => {
    const a = S.cache.acc, f = S.cache.fAcc || (S.cache.fAcc = { q: "", soloVecchi: false, soloNo: false });
    return `${schedePorta("accessi")}<div class="card" style="gap:10px">
        <button class="btn full" data-act="accAggiorna">${icona("aggiorna")} Aggiorna dalla porta</button>
        <div class="riga" style="flex-wrap:nowrap;gap:8px;align-items:center"><button class="btn sm" data-act="accGiorno" data-d="${addGiorni(a.data, -1)}" aria-label="Giorno prima">‹</button>
          <input type="date" id="accData" value="${h(a.data)}" max="${oggi()}" style="flex:1;min-width:0"><button class="btn sm" data-act="accGiorno" data-d="${addGiorni(a.data, 1)}" ${a.data >= oggi() ? "disabled" : ""} aria-label="Giorno dopo">›</button></div>
        <input type="search" id="accCerca" placeholder="Cerca un nome o un codice" value="${h(f.q)}" autocomplete="off">
        <div class="riga" style="gap:14px;flex-wrap:wrap"><label class="riga small" style="gap:6px"><input type="checkbox" id="accVecchi" ${f.soloVecchi ? "checked" : ""}> Solo codici vecchi</label><label class="riga small" style="gap:6px"><input type="checkbox" id="accNo" ${f.soloNo ? "checked" : ""}> Solo rifiutati</label></div>
        <span class="tiny muted">${a.primoGiorno ? `Registro disponibile dal ${dataIt(a.primoGiorno)}.` : "Il registro parte quando il Raspberry della porta si aggiorna."} ${a.ultimoInvio ? `Ultimo invio dalla porta: ${dataOraIt(a.ultimoInvio)}.` : ""}</span></div>
      <div id="accLista"></div>`;
  },
  dopo: () => {
    const f = S.cache.fAcc;
    document.getElementById("accData").addEventListener("change", (e) => { if (e.target.value) vai("accessi", { data: e.target.value }); });
    document.getElementById("accCerca").addEventListener("input", (e) => { f.q = e.target.value; disegnaAccessi(); });
    document.getElementById("accVecchi").addEventListener("change", (e) => { f.soloVecchi = e.target.checked; disegnaAccessi(); });
    document.getElementById("accNo").addEventListener("change", (e) => { f.soloNo = e.target.checked; disegnaAccessi(); });
    disegnaAccessi();
  },
};
function disegnaAccessi() {
  const a = S.cache.acc, f = S.cache.fAcc, q = (f.q || "").toLowerCase();
  const l = a.righe.filter((r) => (!q || r.nome.toLowerCase().includes(q)) && (!f.soloVecchi || r.tipo === "vecchio") && (!f.soloNo || !r.ok));
  const ok = a.righe.filter((r) => r.ok).length;
  document.getElementById("accLista").innerHTML = `<p class="small muted">${ok} ${ok === 1 ? "accesso" : "accessi"}${a.righe.length - ok ? ` · ${a.righe.length - ok} rifiutati` : ""}</p>`
    + (l.length ? `<div class="lista">${l.map((r) => { const [k, e] = TIPI_ACC[r.tipo] || ["", ""];
      // foto scattata dalla porta all'apertura (solo admin, solo ingressi dalla porta: le aperture dall'app non hanno i secondi)
      const foto = admin() && r.ok && r.metodo !== "App" && /^\d{2}:\d{2}:\d{2}$/.test(r.ora || "") ? `<button class="btn sm" data-act="accFoto" data-ora="${h(r.ora)}">${icona("immagine")} Foto</button>` : "";
      const esito = `<span class="badge ${r.ok ? "ok" : "bad"}">${r.ok ? "Entrato" : r.esito === "SCADUTA" ? "Nessuna risposta" : "Rifiutato"}</span>`; return `<div class="el accRiga"><span class="accOra">${h(r.ora.slice(0, 5))}</span>
      <div class="cosa"><div class="accTesta"><b>${h(r.ok && r.tipo === "ignoto" ? "Codice master o antirapina" : r.nome)}</b>${esito}</div><span class="small muted">${h(r.metodo)}${r.tipo === "vecchio" ? ` · n. porta <b>${h(r.numero)}</b>${r.utenteId ? (r.nomePorta && r.nomePorta !== r.nome ? ` (${h(r.nomePorta)})` : "") : " · non collegato all'app"}` : ""}${r.evento && !r.ok ? ` · evento ${r.evento}` : ""}</span>${e || r.tipo === "vecchio" || foto ? `<div class="accSotto">${e ? `<span class="badge ${k}">${e}</span>` : ""}${r.tipo === "vecchio" ? `<button class="btn sm" data-act="accCollega" data-num="${h(r.numero)}" data-nome="${h(r.nomePorta || "")}">${r.utenteId ? "Cambia" : "Collega"}</button>` : ""}${foto}</div>` : ""}</div></div>`; }).join("")}</div>`
      : '<p class="vuoto">Nessun accesso registrato.</p>');
}
azioni.accGiorno = (el) => vai("accessi", { data: el.dataset.d });
// chiede al Raspberry di inviare subito gli accessi della porta (e ricaricare gli utenti), poi ricarica l'elenco
azioni.accAggiorna = async (el) => {
  el.disabled = true;
  const prima = S.cache.acc.ultimoInvio || "";
  let r;
  try { r = await api("portaAggiornaOra"); } catch (e) { el.disabled = false; toast(e.message, true); return; }
  if (!r.raggiungibile) { el.disabled = false; toast("Il Raspberry della porta non risponde: controlla che sia acceso e collegato a internet.", true); return; }
  el.textContent = "Aggiornamento in corso…";
  if (r.versionePi && r.versionePi < r.versioneServer) toast("Il Raspberry si sta aggiornando: la prima volta può volerci qualche minuto.");
  for (let i = 0; i < 24; i++) { // fino a 2 minuti
    await new Promise((x) => setTimeout(x, 5000));
    if (S.schermo !== "accessi") return;
    const a = await api("accessiPorta", { data: S.cache.acc.data }).catch(() => null);
    if (a && (a.ultimoInvio || "") !== prima) { S.cache.acc = a; toast("Accessi aggiornati"); ridisegna(); return; }
  }
  el.disabled = false; el.textContent = "Aggiorna dalla porta";
  toast("Nessun accesso nuovo dalla porta.");
};
// foto dell'ingresso (solo admin): se non è già nell'app la chiede al Raspberry della porta, che la cerca attorno a quell'ora
azioni.accFoto = async (el) => {
  const data = S.cache.acc.data, ora = el.dataset.ora;
  const pop = popup({ titolo: `Foto delle ${ora.slice(0, 5)}`, corpo: `<div id="accFotoBox" class="small muted" style="min-height:140px;display:grid;place-items:center;text-align:center;gap:8px">Cerco la foto sulla porta…</div>` });
  const box = pop.querySelector("#accFotoBox");
  for (let i = 0; i < 25; i++) {
    let r;
    try { r = await api("portaFotoIngresso", { data, ora }); } catch (e) { if (box.isConnected) box.textContent = e.message; return; }
    if (!box.isConnected) return;
    if (r.url) {
      box.innerHTML = `<img src="${h(r.url)}" alt="Foto dell'ingresso delle ${h(ora)}" style="width:100%;max-height:70vh;object-fit:contain;border-radius:12px;background:#000"><span class="tiny muted">${h(dataIt(data))} alle ${h(ora)}</span>`;
      return;
    }
    if (r.nessuna) { box.textContent = "Per questo ingresso la porta non ha una foto."; return; }
    await new Promise((x) => setTimeout(x, 3000));
  }
  if (box.isConnected) box.textContent = "La porta non ha risposto: riprova tra poco.";
};
// collega un codice vecchio della porta a un utente dell'app (ricerca per nome)
azioni.accCollega = (el) => {
  const num = el.dataset.num;
  const pop = popup({ titolo: `Codice porta n. ${num}`, corpo: `<p class="small muted" style="margin:0 0 8px">${el.dataset.nome ? `Sulla porta: <b>${h(el.dataset.nome)}</b>. ` : ""}Scegli l'utente dell'app a cui appartiene questo codice.</p>
    <input type="search" id="accCercaU" placeholder="Nome o cognome" autocomplete="off" value="${h((el.dataset.nome || "").split(" ")[0] || "")}"><div id="accRisU" class="lista" style="margin-top:8px"></div>
    <button class="btn sm ghost" data-act="accScollega" data-num="${h(num)}" style="margin-top:10px">Togli il collegamento</button>` });
  const cerca = async () => {
    const q = pop.querySelector("#accCercaU").value.trim();
    const box = pop.querySelector("#accRisU");
    if (q.length < 2) { box.innerHTML = ""; return; }
    const r = await api("soci", { q });
    box.innerHTML = r.soci.slice(0, 15).map((s) => `<button class="el" data-act="accScegli" data-num="${h(num)}" data-u="${s._id}"><div class="cosa"><b>${h(s.nome)} ${h(s.cognome)}</b><span class="small muted">${h(s.email || "")}</span></div></button>`).join("") || '<p class="vuoto">Nessun utente trovato.</p>';
  };
  let timer = null;
  pop.querySelector("#accCercaU").addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(cerca, 300); });
  cerca();
};
azioni.accScegli = (el) => esegui(el, async () => {
  await api("collegaCodicePorta", { numero: el.dataset.num, utenteId: el.dataset.u });
  chiudiPopup(); toast("Codice collegato"); vai("accessi", { data: S.cache.acc.data });
});
azioni.accScollega = (el) => esegui(el, async () => {
  await api("collegaCodicePorta", { numero: el.dataset.num, utenteId: null });
  chiudiPopup(); toast("Collegamento tolto"); vai("accessi", { data: S.cache.acc.data });
});
// ── Wellhub: impostazioni, prova del collegamento, ultimi eventi ──
const ETICHETTE_WH = { prenotata: ["ok", "Prenotata"], disdetta: ["", "Disdetta"], "check-in": ["ok", "Check-in"], rifiutata: ["warn", "Rifiutata"], errore: ["bad", "Errore"], ignorato: ["", "Ignorato"], rifiutato: ["bad", "Rifiutato"] };
schermi.wellhub = {
  titolo: "Wellhub", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.wh = await api("wellhubStato"); },
  html: () => {
    const w = S.cache.wh, c = w.config;
    const pronto = c.attiva && c.gymId && c.productId && w.segreti.token && w.segreti.segreto;
    const [cls, et] = pronto ? ["ok", "Attiva"] : c.attiva ? ["warn", "Attiva ma incompleta"] : ["", "Spenta"];
    return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Stato</h3><span class="badge ${cls}">${et}</span></div>
        <dl class="kv"><dt>Ambiente</dt><dd>${c.ambiente === "produzione" ? "Produzione" : "Sandbox (prove)"}</dd>
        <dt>Token API</dt><dd>${w.segreti.token ? "presente" : "manca WELLHUB_TOKEN"}</dd><dt>Chiave webhook</dt><dd>${w.segreti.segreto ? "presente" : "manca WELLHUB_SEGRETO"}</dd>
        <dt>Classi su Wellhub</dt><dd>${w.classiCreate} tipi · ${w.slotPubblicati} lezioni pubblicate</dd>
        <dt>Ultima sincronizzazione</dt><dd>${w.ultimoSync ? dataOraIt(w.ultimoSync) : "mai"}${w.esitoSync && w.esitoSync.errori ? ` · ${w.esitoSync.errori} errori` : ""}</dd>
        <dt>Prenotazioni Wellhub</dt><dd>${w.prenotazioniFuture} da oggi in poi</dd></dl>
        <span class="tiny muted">Indirizzo dei webhook da comunicare a Wellhub (prenotazione, disdetta, disdetta tardiva, check-in):</span>
        <code class="small" style="word-break:break-all">${h(w.webhook)}</code>
        <span class="tiny muted">Finché App Palestre è collegata a Wellhub lascia l'integrazione spenta: gli eventi che arrivano vengono solo annotati.</span></div>
      <form class="form card" data-form="salvaWellhub"><h3 style="margin:0">Impostazioni</h3>
        <label class="riga" style="gap:8px"><input type="checkbox" name="attiva" ${c.attiva ? "checked" : ""}> Integrazione attiva</label>
        <label class="campo">Ambiente<select name="ambiente"><option value="sandbox" ${c.ambiente !== "produzione" ? "selected" : ""}>Sandbox (prove)</option><option value="produzione" ${c.ambiente === "produzione" ? "selected" : ""}>Produzione</option></select></label>
        <label class="campo">Gym ID<input name="gymId" inputmode="numeric" value="${h(c.gymId || "")}" placeholder="dato da Wellhub"></label>
        <label class="campo">Product ID<input name="productId" inputmode="numeric" value="${h(c.productId || "")}" placeholder="vedi Prova collegamento"></label>
        <label class="campo">Giorni pubblicati su Wellhub<input name="giorni" type="number" min="1" max="14" value="${c.giorni || 7}"></label>
        <b class="small">Classi prenotabili da Wellhub</b>
        <div class="stack" style="gap:6px">${w.tipi.map((t) => `<label class="riga" style="gap:8px"><input type="checkbox" name="tipo_${t._id}" ${t.attivo ? "checked" : ""}> ${h(t.nome)}</label>`).join("")}</div>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>
      <div class="card" style="gap:8px"><h3 style="margin:0">Collegamento</h3>
        <div class="riga" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="whProva">Prova collegamento</button><button class="btn sm" data-act="whSync">Sincronizza ora</button></div>
        <div id="whEsito" class="small"></div></div>
      <h3>Ultimi eventi</h3>
      ${w.log.length ? `<div class="lista">${w.log.map((x) => { const [k, e] = ETICHETTE_WH[x.tipo] || ["", x.tipo]; return `<div class="el" style="cursor:default"><div class="cosa"><b class="small">${h(x.testo)}</b><span class="tiny muted">${dataOraIt(x.il)}</span></div><span class="badge ${k}">${h(e)}</span></div>`; }).join("")}</div>` : '<p class="vuoto">Nessun evento ricevuto.</p>'}`;
  },
};
moduliInvio.salvaWellhub = async (f, d) => {
  const w = S.cache.wh;
  const tipi = w.tipi.filter((t) => f[`tipo_${t._id}`] && f[`tipo_${t._id}`].checked).map((t) => t._id);
  await api("salvaWellhub", { attiva: f.attiva.checked, ambiente: d.ambiente, gymId: d.gymId, productId: d.productId, giorni: Number(d.giorni), tipi });
  toast("Impostazioni Wellhub salvate"); vai("wellhub");
};
azioni.whProva = (el) => esegui(el, async () => {
  const r = await api("wellhubProva");
  document.getElementById("whEsito").innerHTML = `<p style="margin:0">API: <b>${h(r.salute)}</b></p>${r.prodotti.length ? `<p style="margin:0">Prodotti della palestra (usa l'ID nel campo Product ID):</p><ul style="margin:0">${r.prodotti.map((p) => `<li><b>${h(p.id)}</b> · ${h(p.nome)}${p.virtuale ? " (virtuale)" : ""}</li>`).join("")}</ul>` : `<p style="margin:0" class="muted">Prodotti non letti${r.erroreProdotti ? `: ${h(r.erroreProdotti)}` : ""}</p>`}`;
});
azioni.whSync = (el) => esegui(el, async () => {
  const r = await api("wellhubSincronizza");
  const e = r.esito || {};
  toast(e.saltato ? `Non sincronizzato: ${e.saltato}` : `Wellhub: ${e.creati || 0} lezioni pubblicate, ${e.aggiornati || 0} aggiornate, ${e.tolti || 0} tolte${e.errori ? `, ${e.errori} errori` : ""}`);
  S.cache.wh = await api("wellhubStato"); ridisegna();
});
// ── saluto vocale all'ingresso: il Raspberry dice il nome di chi entra (cassa USB, jack o Bluetooth); solo l'admin lo imposta ──
const USCITE_VOCE = [["auto", "Automatica (Bluetooth se abbinata, poi USB, poi jack)"], ["usb", "Cassa USB"], ["jack", "Jack audio del Raspberry"], ["bt", "Cassa Bluetooth"]];
function htmlVocePorta(p) {
  if (!admin() || !p.voce) return "";
  const v = p.voce;
  const stato = String(p.esito || "").split(" · voce: ")[1] || "";
  const suona = v.attiva && /^attiva/.test(stato);
  return `<div class="card" style="gap:10px">
    <div class="riga tra"><h3 style="margin:0">Saluto vocale</h3><span class="badge ${!v.attiva ? "" : suona ? "ok" : "warn"}">${!v.attiva ? "Spento" : suona ? "Attivo" : "Acceso"}</span></div>
    <span class="small">A ogni ingresso riuscito il Raspberry saluta per nome: «Buongiorno Giulia, buon allenamento!» (buon pomeriggio dalle 13, buonasera dalle 18).${stato ? ` Ora: <b>${h(stato)}</b>.` : ""}</span>
    <form class="form" data-form="vocePorta">
      <label class="check"><input type="checkbox" name="attiva" ${v.attiva ? "checked" : ""}><span>Saluto vocale acceso</span></label>
      <label class="campo">Volume <b id="voceVolTxt">${v.volume}%</b><input id="voceVol" type="range" name="volume" min="0" max="100" step="5" value="${v.volume}" style="width:100%" aria-label="Volume del saluto"></label>
      ${v.motore ? `<label class="campo">Voce<select name="motore"><option value="serena" ${v.motore === "serena" ? "selected" : ""}>Serena (sul Raspberry, gratis)</option><option value="speko" ${v.motore === "speko" ? "selected" : ""}>Naturale (online, con la voce interna di riserva)</option><option value="piper" ${v.motore === "piper" ? "selected" : ""}>Paola (sul Raspberry, la più semplice)</option></select></label>` : ""}<label class="campo">Uscita audio<select name="uscita">${USCITE_VOCE.map(([k, t]) => `<option value="${k}" ${v.uscita === k ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <p class="errore" role="alert"></p><button class="btn full" type="submit">Salva</button></form>
    <button class="btn ghost full" data-act="provaVoce">Fai una prova</button>
    ${v.motore === "serena" ? `<span class="tiny muted">Voce «it_IT-serena-high» di Marco Baccarani, Committa · licenza CC BY 4.0</span>` : ""}
    <span class="tiny muted" id="voceProva">Le modifiche arrivano al Raspberry entro 30 secondi. Il Raspberry Pi 5 non ha il jack: lì serve la cassa USB o Bluetooth.</span>
    ${Number(p.versionePi) >= 18 ? `<div style="display:grid;gap:10px;margin-top:8px"><div><h4 style="margin:0 0 6px">Cassa Bluetooth</h4><span class="small muted">Metti la cassa in abbinamento (di solito si tiene premuto il tasto Bluetooth finché la luce lampeggia), vicino al Raspberry della porta, poi cercala da qui. Si collega a un solo apparecchio: scollegala prima dal telefono.</span></div>
      <button type="button" class="btn full" data-act="btCerca">Cerca casse Bluetooth</button>
      <div id="btEsito" aria-live="polite">${htmlCasseBt()}</div>
      <button type="button" class="btn ghost full" data-act="btTogli">Dimentica la cassa abbinata</button></div>` : ""}
  </div>`;
}
// cassa Bluetooth: ricerca e abbinamento li fa il Raspberry (versione 18), con la stessa strada della prova voce
function htmlCasseBt() {
  const l = S.cache.casseBt;
  if (!l) return "";
  if (!l.length) return '<p class="small muted" style="margin:0">Nessuna cassa trovata: controlla che sia in abbinamento e riprova.</p>';
  return `<div class="lista">${l.map((c) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(c.nome || "Senza nome")}</b><span class="small muted">${c.collegata ? "Collegata" : c.abbinata ? "Già abbinata" : "Nuova"} · ${h(c.mac.slice(-5))}</span></div><button type="button" class="btn sm ${c.collegata ? "" : "pri"}" data-act="btCollega" data-mac="${h(c.mac)}" aria-label="Collega ${h(c.nome || "cassa")}">Collega</button></div>`).join("")}</div>`;
}
const btScrivi = (t, errore) => { const d = document.getElementById("btEsito"); if (d) d.innerHTML = `<p class="${errore ? "errore" : "small muted"}" style="margin:0;display:block">${h(t)}</p>`; };
// manda la richiesta al Raspberry e aspetta la risposta (fino a circa due minuti)
async function btChiedi(tipo) {   // la usano anche le telecamere (nvr:…)
  const { richiesta } = await api("diagChiedi", { pi: "porta", tipo });
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const x = await api("diagRisultato", { pi: "porta" });
    if (x.richiesta && x.richiesta.id !== richiesta.id) throw new Error("È partita un'altra richiesta al Raspberry: riprova.");
    if (x.pronta && x.risposta && x.risposta.id === richiesta.id) {
      if (!x.risposta.ok) { const m = /^errore: \w+\((['"])([\s\S]*)\1,?\)$/.exec(x.risposta.testo || ""); throw new Error(m ? m[2].replace(/\\'/g, "'") : x.risposta.testo || "Operazione non riuscita."); }
      return x.risposta.testo;
    }
  }
  throw new Error("Il Raspberry non ha risposto: riprova tra poco.");
}
azioni.btCerca = (el) => esegui(el, async () => {
  btScrivi("Cerco per circa 30 secondi…");
  try {
    S.cache.casseBt = JSON.parse(await btChiedi("bt:CERCA")).casse || [];
    const d = document.getElementById("btEsito"); if (d) d.innerHTML = htmlCasseBt();
  } catch (e) { btScrivi(e.message, true); }
});
azioni.btCollega = (el) => esegui(el, async () => {
  btScrivi("Collego la cassa: può servire un minuto…");
  try {
    await btChiedi(`bt:COLLEGA=${el.dataset.mac}`);
    const r = await api("portaVoce", { uscita: "bt" });
    if (S.cache.porta) S.cache.porta.voce = r.voce;
    S.cache.casseBt = null;
    toast("Cassa collegata: tra 30 secondi fai una prova");
    if (S.schermo === "porta") ridisegna();
  } catch (e) { btScrivi(e.message, true); }
});
azioni.btTogli = (el) => esegui(el, async () => {
  if (!(await conferma("Dimenticare la cassa Bluetooth?", "La voce torna sull'uscita automatica (USB o jack).", "Dimentica"))) return;
  try {
    await btChiedi("bt:TOGLI");
    const r = await api("portaVoce", { uscita: "auto" });
    if (S.cache.porta) S.cache.porta.voce = r.voce;
    S.cache.casseBt = null; toast("Cassa dimenticata");
    if (S.schermo === "porta") ridisegna();
  } catch (e) { btScrivi(e.message, true); }
});
// ── codici speciali del terminale (master e antirapina): si cifrano qui e li può aprire solo il Raspberry della porta (versione 33) ──
const CODICI_PORTA = {
  master: ["Codice master", "Apre la porta senza allarme. Nel registro non compare chi lo usa."],
  antirapina: ["Codice antirapina", "Apre la porta come un codice normale, ma fa scattare l'allarme antirapina del terminale. Serve solo per le emergenze."],
};
function htmlCodiciPorta(p) {
  if (!admin() || !p.collegata) return "";
  const c = S.cache.codPorta;
  const testa = `<h3 style="margin:0">Codici speciali del terminale</h3>`;
  if (Number(p.versionePi) < 33) return `<div class="card" style="gap:8px">${testa}<span class="small muted">Il Raspberry si sta aggiornando: riapri questa pagina tra qualche minuto.</span></div>`;
  if (!c) return `<div class="card" style="gap:10px">${testa}<span class="small muted">Codici che aprono la porta senza il nome di chi entra.</span><div id="codEsito" aria-live="polite"></div><button type="button" class="btn" data-act="codLeggi">Controlla i codici</button></div>`;
  return `<div class="card" style="gap:12px">${testa}
    ${Object.entries(CODICI_PORTA).map(([k, [nome, desc]]) => `<div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px"><div class="riga tra"><b>${nome}</b><span class="badge ${c[k] ? (k === "master" ? "warn" : "ok") : ""}">${c[k] ? "Attivo" : "Non attivo"}</span></div>
      <span class="tiny muted">${desc}</span>
      <form class="form" data-form="codSalva" autocomplete="off"><input type="hidden" name="quale" value="${k}">
        <label class="campo">Nuovo codice (7 o 8 cifre)<input type="password" name="codice" inputmode="numeric" required minlength="7" maxlength="8" pattern="[0-9]{7,8}" title="7 o 8 cifre" autocomplete="new-password"></label>
        <label class="campo">Ripeti il codice<input type="password" name="ripeti" inputmode="numeric" required minlength="7" maxlength="8" pattern="[0-9]{7,8}" title="7 o 8 cifre" autocomplete="new-password"></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">${c[k] ? "Cambia" : "Attiva"}</button></form>
      ${c[k] ? `<button type="button" class="btn sm ghost" data-act="codTogli" data-k="${k}" style="justify-self:start">Togli il ${nome.toLowerCase()}</button>` : ""}</div>`).join("")}
    <div id="codEsito" aria-live="polite"></div>
    <span class="tiny muted">Il codice viene cifrato su questo telefono e va solo alla porta: l'app non lo conserva e non può mostrarlo.</span></div>`;
}
const codScrivi = (t, errore) => { const d = document.getElementById("codEsito"); if (d) d.innerHTML = t ? `<p class="${errore ? "errore" : "small muted"}" style="margin:0;display:block">${h(t)}</p>` : ""; };
// codici troppo facili: tutte cifre uguali, in fila o a coppie ripetute
const codFacile = (c) => /^(\d)\1+$/.test(c) || /^(\d\d)\1+\d?$/.test(c) || "01234567890123456789".includes(c) || "98765432109876543210".includes(c);
async function codManda(quale, codice) {
  const { chiave } = JSON.parse(await btChiedi("cod:CHIAVE"));
  const k = await crypto.subtle.importKey("spki", Uint8Array.from(atob(chiave), (c) => c.charCodeAt(0)), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
  const cifrato = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, k, new TextEncoder().encode(JSON.stringify([quale, codice]))))));
  codScrivi("La porta salva la modifica…");
  S.cache.codPorta = JSON.parse(await btChiedi(`cod:SALVA=${cifrato}`));
}
azioni.codLeggi = (el) => esegui(el, async () => {
  codScrivi("Chiedo alla porta…");
  try { S.cache.codPorta = JSON.parse(await btChiedi("cod:INFO")); if (S.schermo === "porta") ridisegna(); } catch (e) { codScrivi(e.message, true); }
});
moduliInvio.codSalva = async (f, d) => {
  const codice = String(d.codice || "");
  if (!/^\d{7,8}$/.test(codice)) throw new Error("Il codice deve avere 7 o 8 cifre.");
  if (codice !== String(d.ripeti || "")) throw new Error("I due codici non sono uguali.");
  if (codFacile(codice)) throw new Error("Questo codice è troppo facile da indovinare: scegline un altro.");
  codScrivi("Preparo il collegamento con la porta…");
  try { await codManda(d.quale, codice); } catch (e) { codScrivi(""); throw e; }
  f.reset(); toast("Codice salvato sulla porta: provalo sul terminale");
  if (S.schermo === "porta") ridisegna();
};
azioni.codTogli = (el) => esegui(el, async () => {
  const k = el.dataset.k, nome = CODICI_PORTA[k][0].toLowerCase();
  if (!(await conferma(`Togliere il ${nome}?`, "Chi lo usa non potrà più aprire la porta con quel codice.", "Togli"))) return;
  codScrivi("Preparo il collegamento con la porta…");
  try { await codManda(k, ""); toast(`Fatto: ${nome} tolto`); if (S.schermo === "porta") ridisegna(); } catch (e) { codScrivi(e.message, true); }
});
// ── telecamere (NVR): i dati di accesso si cifrano qui e li può aprire solo il Raspberry della porta (versione 21) ──
function htmlNvr(p) {
  if (!admin() || !p.collegata) return "";
  const n = S.cache.nvr;
  const testa = `<div class="riga tra"><h3 style="margin:0">Telecamere (NVR)</h3>${n ? `<span class="badge ${n.ok ? "ok" : "warn"}">${n.ok ? "Collegato" : "Non collegato"}</span>` : ""}</div>`;
  if (Number(p.versionePi) < 21) return `<div class="card" style="gap:8px">${testa}<span class="small muted">Il Raspberry si sta aggiornando: riapri questa pagina tra qualche minuto.</span></div>`;
  return `<div class="card" style="gap:10px">${testa}
    <span class="small">Il Raspberry della porta legge le telecamere del box. Sull'NVR può cambiare solo la regola intrusione di D2, D3 e D8.</span>
    <form class="form" data-form="nvrSalva" autocomplete="off">
      <label class="campo">Indirizzo dell'NVR<input type="text" name="ip" inputmode="decimal" value="${h((n && n.ip) || "192.168.1.117")}" required maxlength="15" pattern="[0-9]{1,3}([.][0-9]{1,3}){3}" title="Per esempio 192.168.1.117" autocomplete="off"></label>
      <label class="campo">Nome utente<input type="text" name="utente" value="${h((n && n.utente) || "")}" required maxlength="32" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <label class="campo">Password<input type="password" name="password" required maxlength="64" autocomplete="new-password"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva e collega</button></form>
    <span class="tiny muted">La password viene cifrata su questo telefono e resta solo sul Raspberry: l'app non la conserva e non può mostrarla.</span>
    ${Number(p.versionePi) >= 23 && S.cache.conta ? `<div style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px"><label class="check"><input type="checkbox" id="contaPersone" ${S.cache.conta.attiva ? "checked" : ""}><span>Conta le persone al box</span></label>
      <span class="tiny muted">Ogni minuto e mezzo dalle 5:30 alle 23:00, con BOX PTZ, BOX 3, INT1, BOX INGRESSO, SOPPALCO ed ENTRATA SPOGLIATOIO UOMINI. Le immagini restano nella memoria del Raspberry fino al conteggio dopo, poi spariscono: all'app arrivano solo i numeri. Li vedi in «Al box adesso».</span></div>` : ""}
    ${Number(p.versionePi) >= 26 && S.cache.conta && S.cache.conta.cortile ? htmlCortile(S.cache.conta.cortile) : ""}
    <div id="nvrEsito" aria-live="polite">${htmlNvrEsito()}</div>
    <div class="riga" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" data-act="nvrProva">Prova il collegamento</button><button type="button" class="btn sm ghost" data-act="nvrTogli">Dimentica i dati</button></div>
  </div>`;
}
// avviso cortile di notte (porta versione 26): telecamera ESTERNO, fari e notifica a chi lo accende
function htmlCortile(c) {
  return `<div id="avvisoCortileBox" style="display:grid;gap:8px;border-top:1px solid var(--line);padding-top:12px"><label class="check"><input type="checkbox" id="avvisoCortile" ${c.attiva ? "checked" : ""}><span>Avviso notturno all'esterno</span></label>
      <span class="tiny muted">Dalle 22:45 alle 5:00, quando si riconosce una persona nel cortile (D2) o qualcosa di grande si muove all'entrata (D3) o all'uscita posteriore (D8), i fari lampeggiano per 30 secondi e ti arriva una notifica. Non scatta nei 15 minuti dopo un ingresso. È un deterrente: non sostituisce l'allarme.</span>
      ${c.ultimi.length ? `<div class="small muted">${c.ultimi.map((u) => `${h(u.giorno.slice(8, 10))}/${h(u.giorno.slice(5, 7))} alle ${h(u.ora)}: ${u.dove ? h(u.dove) : "cortile"}${u.prova ? " (prova)" : ""}`).join("<br>")}</div>` : ""}
      <button type="button" class="btn sm" data-act="cortileProva" style="justify-self:start">Prova adesso (3 minuti)</button></div>`;
}
azioni.cortileProva = (el) => esegui(el, async () => {
  if (!(await conferma("Provare l'avviso?", "Per 3 minuti, se c'è una persona nel cortile, all'entrata o all'uscita posteriore, i fari lampeggiano e ti arriva la notifica.", "Inizia la prova"))) return;
  await api("avvisoCortile", { prova: true });
  await btChiedi("nvr:PROVACORTILE");
  toast("Prova iniziata: cammina davanti alle telecamere");
});
document.addEventListener("change", async (e) => {
  const c = e.target;
  if (!c || c.id !== "avvisoCortile") return;
  c.disabled = true;
  try { S.cache.conta.cortile = await api("avvisoCortile", { attiva: c.checked }); toast(c.checked ? "Avviso acceso, dalle 22:45 alle 5:00" : "Avviso spento"); }
  catch (x) { c.checked = !c.checked; toast(x.message, true); }
  c.disabled = false;
});
function htmlNvrEsito() {
  const n = S.cache.nvr;
  if (!n || !n.ok) return "";
  return `<p class="small" style="margin:0 0 6px">${n.modello ? `NVR <b>${h(n.modello)}</b> · ` : ""}${n.telecamere.length} ${n.telecamere.length === 1 ? "telecamera" : "telecamere"}</p>${n.telecamere.length ? `<div class="lista">${n.telecamere.map((t) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(t.nome)}</b><span class="small muted">Canale ${Number(t.n) || ""}</span></div>${t.collegata === null ? "" : `<span class="badge ${t.collegata ? "ok" : "bad"}">${t.collegata ? "In linea" : "Scollegata"}</span>`}</div>`).join("")}</div>` : ""}`;
}
document.addEventListener("change", async (e) => {
  const c = e.target;
  if (!c || c.id !== "contaPersone") return;
  c.disabled = true;
  try { S.cache.conta = await api("contaPersone", { attiva: c.checked }); toast(c.checked ? "Conteggio acceso: il primo numero arriva tra pochi minuti" : "Conteggio spento"); }
  catch (x) { c.checked = !c.checked; toast(x.message, true); }
  c.disabled = false;
});
const nvrScrivi = (t, errore) => { const d = document.getElementById("nvrEsito"); if (d) d.innerHTML = `<p class="${errore ? "errore" : "small muted"}" style="margin:0;display:block">${h(t)}</p>`; };
moduliInvio.nvrSalva = async (f, d) => {
  const ip = String(d.ip || "").trim(), utente = String(d.utente || "").trim(), password = String(d.password || "");
  // eslint-disable-next-line no-control-regex
  if (!/^[\x20-\x7e]+$/.test(utente + password)) throw new Error("Utente e password non possono avere lettere accentate o emoji.");
  const testo = new TextEncoder().encode(JSON.stringify([ip, utente, password]));
  if (testo.length > 190) throw new Error("Utente e password sono troppo lunghi.");
  nvrScrivi("Preparo il collegamento con il Raspberry…");
  try {
    const { chiave } = JSON.parse(await btChiedi("nvr:CHIAVE"));
    const k = await crypto.subtle.importKey("spki", Uint8Array.from(atob(chiave), (c) => c.charCodeAt(0)), { name: "RSA-OAEP", hash: "SHA-256" }, false, ["encrypt"]);
    const cifrato = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.encrypt({ name: "RSA-OAEP" }, k, testo))));
    nvrScrivi("Il Raspberry prova ad entrare nell'NVR…");
    S.cache.nvr = JSON.parse(await btChiedi(`nvr:SALVA=${cifrato}`));
  } catch (e) { nvrScrivi(""); throw e; }
  if (f.elements.password) f.elements.password.value = "";
  toast("NVR collegato");
  if (S.schermo === "porta") ridisegna();
};
azioni.nvrProva = (el) => esegui(el, async () => {
  nvrScrivi("Chiedo al Raspberry…");
  try { S.cache.nvr = JSON.parse(await btChiedi("nvr:PROVA")); if (S.schermo === "porta") ridisegna(); } catch (e) { nvrScrivi(e.message, true); }
});
azioni.nvrTogli = (el) => esegui(el, async () => {
  if (!(await conferma("Dimenticare i dati dell'NVR?", "Il Raspberry cancella indirizzo, utente e password e non legge più le telecamere.", "Dimentica"))) return;
  try { await btChiedi("nvr:TOGLI"); S.cache.nvr = null; toast("Dati dell'NVR cancellati"); if (S.schermo === "porta") ridisegna(); } catch (e) { nvrScrivi(e.message, true); }
});
document.addEventListener("input", (e) => {
  if (e.target && e.target.id === "voceVol") { const s = document.getElementById("voceVolTxt"); if (s) s.textContent = `${e.target.value}%`; }
});
moduliInvio.vocePorta = async (f, d) => {
  const r = await api("portaVoce", { attiva: !!f.attiva.checked, volume: Number(d.volume), uscita: d.uscita, ...(d.motore ? { motore: d.motore } : {}) });
  if (S.cache.porta) S.cache.porta.voce = r.voce;
  toast("Salvato: arriva al Raspberry entro 30 secondi"); vai("porta");
};
azioni.provaVoce = (el) => esegui(el, async () => {
  const out = document.getElementById("voceProva");
  const scrivi = (t) => { if (out) out.textContent = t; };
  const { richiesta } = await api("diagChiedi", { pi: "porta", tipo: "voce:PROVA" });
  scrivi("Prova chiesta al Raspberry…");
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const x = await api("diagRisultato", { pi: "porta" });
    if (x.pronta && x.risposta && richiesta && x.risposta.id === richiesta.id) { scrivi(`Raspberry: ${x.risposta.testo}`); return; }
  }
  scrivi("Il Raspberry non ha risposto entro un minuto: riprova tra poco.");
});
// "Apri la porta" dall'app: collegamento veloce del Raspberry, posizione della porta e ultime aperture
const STATI_APERTURA = { APERTA: ["ok", "Aperta"], ERRORE: ["bad", "Errore"], SCADUTA: ["warn", "Nessuna risposta"], ATTESA: ["", "In attesa"], INVIATO: ["", "Inviata"] };
function htmlAperturaApp(p) {
  const g = p.gps || {};
  const sec = p.veloceIl ? Math.round((Date.now() - new Date(p.veloceIl).getTime()) / 1000) : null;
  const attivo = sec !== null && sec <= 90;
  const daAggiornare = p.collegata && (!p.veloceIl || (p.versionePi || 0) < (p.versionePorta || 0));
  const ore = (iso) => new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  return `<div class="card" style="gap:10px">
    <div class="riga tra"><h3 style="margin:0">Apri dall'app</h3><span class="badge ${attivo ? "ok" : "bad"}">${attivo ? "Attivo" : "Non attivo"}</span></div>
    <span class="small">Il pulsante "Apri la porta" funziona solo entro ${g.raggio || 100} m dal box. Utenti con abbonamento attivo dalle ${h(g.dalle || "")} alle ${h(g.alle || "")}, staff sempre.</span>
    ${daAggiornare && !attivo ? `<span class="small"><b>Aggiorna il programma sul Raspberry</b> (dalla rete della palestra), poi si aggiornerà da solo:</span>
      <code class="small" style="word-break:break-all">cd ~/grossbox-porta && curl -fsSL -o porta.py https://www.grossbox.app/porta/porta.txt && sudo systemctl restart grossbox-porta</code>` : ""}
    <form class="form" data-form="portaGps">
      <label class="campo">Raggio dalla porta (metri)<input name="raggio" type="number" min="30" max="500" step="10" value="${h(g.raggio || 100)}" required></label>
      <div class="riga" style="gap:8px"><label class="campo" style="flex:1">Utenti dalle<input name="dalle" type="time" value="${h(g.dalle || "05:45")}" required></label>
      <label class="campo" style="flex:1">alle<input name="alle" type="time" value="${h(g.alle || "22:30")}" required></label></div>
      <p class="errore" role="alert"></p><button class="btn full" type="submit">Salva raggio e orario</button></form>
    <button class="btn ghost full" data-act="gpsPortaQui">Imposta qui la posizione della porta</button>
    <span class="tiny muted">Per la posizione: stai davanti alla porta, all'aperto, con il GPS acceso. Posizione attuale: ${g.lat ? `${Number(g.lat).toFixed(5)}, ${Number(g.lon).toFixed(5)}` : "—"}.</span>
    ${(p.aperture || []).length ? `<details><summary class="small"><b>Ultime aperture dall'app</b></summary><div class="lista" style="margin-top:8px">${p.aperture.map((a) => {
      const [c, t] = STATI_APERTURA[a.stato] || ["", a.stato];
      return `<div class="el" style="cursor:default"><div class="cosa"><b>${h(a.nome)}</b><span class="small muted">${ore(a.il)} · ${a.distanza != null ? `${a.distanza} m` : ""}${a.errore ? ` · ${h(a.errore)}` : ""}</span></div><span class="badge ${c}">${t}</span></div>`;
    }).join("")}</div></details>` : ""}
  </div>`;
}
moduliInvio.portaGps = async (f, d) => {
  await api("portaGps", { raggio: Number(d.raggio), dalle: d.dalle, alle: d.alle });
  toast("Salvato"); vai("porta");
};
azioni.gpsPortaQui = (el) => esegui(el, async () => {
  if (!(await conferma("Posizione della porta", "Imposto come posizione della porta il punto in cui ti trovi adesso?", "Imposta"))) return;
  const pos = await posizioneTelefono();
  await api("portaGps", pos);
  toast(`Posizione della porta salvata (precisione ±${Math.round(pos.acc)} m)`); vai("porta");
});
// posti condivisi con App Palestre (robot sullo stesso Raspberry)
function htmlApStato(ap) {
  if (!ap) return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">App Palestre</h3><span class="badge">Non attivo</span></div>
    <span class="small">Il robot sul Raspberry legge i posti occupati su App Palestre e li toglie dalle classi dell'app. Per attivarlo, sul Raspberry:</span>
    <code class="small" style="word-break:break-all">curl -fsSL https://www.grossbox.app/ap/installa.txt | bash</code></div>`;
  const min = Math.round((Date.now() - new Date(ap.osservatoIl || ap.ultimoContatto).getTime()) / 60000);
  const [cls, et] = ap.valida ? ["ok", "Aggiornato"] : ["bad", "Dati vecchi"];
  return `<div class="card" style="gap:8px">
    <div class="riga tra"><h3 style="margin:0">App Palestre</h3><span class="badge ${cls}">${et}</span></div>
    <dl class="kv"><dt>Ultima lettura</dt><dd>${ap.osservatoIl ? (min < 1 ? "adesso" : min < 60 ? `${min} min fa` : dataOraIt(ap.osservatoIl)) : "mai"}</dd>
    <dt>Prenotati là</dt><dd>${ap.prenotati} posti da oggi in poi</dd>${ap.esito ? `<dt>Ultimo giro</dt><dd>${h(ap.esito)}</dd>` : ""}</dl>
    ${ap.nonAbbinate && ap.nonAbbinate.length ? `<span class="small"><b>Senza classe corrispondente nell'app</b> (stesso giorno e ora): ${ap.nonAbbinate.map(h).join(" · ")}</span>` : ""}
    <span class="tiny muted">I posti presi su App Palestre vengono tolti dalla classe dell'app con lo stesso giorno e la stessa ora. Se i dati sono più vecchi di 30 minuti l'app non toglie nulla.</span></div>`;
}
moduliInvio.confermaPorta = async (f, d) => {
  await api("portaConferma", { codice: d.codice });
  toast("Raspberry collegato: entro pochi secondi inizia a caricare i codici sulla porta");
  vai("porta");
};

// ── Spazio dati (solo admin): righe usate rispetto al limite del piano Wix ──
const dataOraIt = (iso) => (iso ? new Date(iso).toLocaleString("it-IT", { timeZone: "Europe/Rome", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
schermi.spazio = {
  titolo: "Spazio dati", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.spazio = await api("spazioDati"); },
  html: () => {
    const s = S.cache.spazio, p = s.percentuale;
    const [cls, etichetta] = p >= 90 ? ["bad", "Quasi pieno"] : p >= s.soglia ? ["warn", "Da tenere d'occhio"] : ["ok", "Tutto ok"];
    const colore = p >= 90 ? "var(--bad)" : p >= s.soglia ? "var(--warn)" : "var(--ok)";
    const max = Math.max(1, ...s.collezioni.map((c) => c.righe));
    const e = s.esitoPulizia;
    return `<div class="card" style="gap:10px">
        <div class="riga tra"><h3 style="margin:0">Righe usate</h3><span class="badge ${cls}">${etichetta}</span></div>
        <div class="riga tra" style="align-items:baseline"><b style="font-family:var(--display);font-size:32px;font-variant-numeric:tabular-nums">${s.totale.toLocaleString("it-IT")}</b><span class="muted">su ${s.limite.toLocaleString("it-IT")} · ${String(p).replace(".", ",")}%</span></div>
        <div class="traccia" style="height:12px" role="meter" aria-valuemin="0" aria-valuemax="${s.limite}" aria-valuenow="${s.totale}" aria-label="Righe usate"><span style="width:${Math.min(100, Math.max(1, p))}%;background:${colore}"></span></div>
        <span class="tiny muted">Il piano Wix ${h(s.piano || "Business")} permette ${s.limite.toLocaleString("it-IT")} righe in tutto il sito. Al 100% l'app non potrebbe più salvare prenotazioni, pagamenti o nuovi utenti.</span>
      </div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Per archivio</h3>
        ${s.collezioni.filter((c) => c.righe > 0).map((c) => `<div class="riga tra" style="flex-wrap:nowrap;gap:10px"><span class="small" style="width:46%;flex:none">${h(c.nome)}</span><div class="traccia" style="flex:1"><span style="width:${Math.max(2, Math.round((c.righe / max) * 100))}%"></span></div><b class="num" style="min-width:44px;text-align:right">${c.righe.toLocaleString("it-IT")}</b></div>`).join("")}
      </div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Pulizia automatica</h3>
        <span class="small">Ogni notte l'app toglie gli accessi scaduti e sposta in archivio le prenotazioni più vecchie di ${s.giorniDettaglio} giorni (una riga per giorno, senza perdere i dettagli). Le prove degli ultimi 90 giorni e i carnet ancora in corso restano.</span>
        <span class="small muted">Ultima pulizia: ${s.puliziaIl ? `${dataOraIt(s.puliziaIl)}${e ? ` · ${e.archiviate} prenotazioni archiviate, ${e.sessioni} accessi scaduti tolti${e.manuale ? " (avviata a mano)" : ""}` : ""}` : "non ancora eseguita"}</span>
        <button class="btn pri full" data-act="puliziaOra">Esegui la pulizia ora</button>
      </div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Foto dei certificati</h3>
        <span class="small">Ricomprime le foto dei certificati medici già caricate (lato lungo 1400 px, qualità JPEG 65%): restano leggibili e occupano meno spazio. I PDF non vengono toccati; una foto viene sostituita solo se diventa almeno del 10% più leggera.</span>
        <span class="small muted" id="statoCert">L'operazione gira su questo dispositivo: tieni aperta la schermata finché non finisce.</span>
        <button class="btn full" data-act="comprimiCert">Comprimi le foto dei certificati</button>
      </div>
      <div class="card" style="gap:6px"><h3 style="margin:0">Avvisi</h3>
        <span class="small">Sopra l'${s.soglia}% (e poi al 90% e al 95%) arriva un avviso su Telegram${s.emailAttiva ? " e via email a tutti gli admin" : ""}; se resta alto, un promemoria a settimana.</span>
        ${s.emailAttiva ? "" : '<span class="small muted">Email non ancora attiva: manca il modello di email in Wix.</span>'}
        <span class="small muted">Ultimo avviso: ${s.avvisoIl ? dataOraIt(s.avvisoIl) : "nessuno"}</span>
      </div>`;
  },
};

azioni.puliziaOra = (el) => esegui(el, async () => {
  el.textContent = "Pulizia in corso…";
  const r = await api("puliziaOra");
  toast(`Fatto: ${r.archiviate} prenotazioni archiviate, ${r.sessioni} accessi scaduti tolti${r.giorniRestanti ? `. Restano ${r.giorniRestanti} giorni: premi di nuovo` : ""}`);
  vai("spazio");
});
// Ricomprime una foto (data URL) nel browser: lato lungo massimo e qualità JPEG
const ricomprimiFoto = (src, maxLato = 1400, qualita = 0.65) => new Promise((ok, ko) => {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, maxLato / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    ok(c.toDataURL("image/jpeg", qualita));
  };
  img.onerror = () => ko(new Error("Immagine non leggibile."));
  img.src = src;
});
const kb = (car) => `${Math.round((car * 3) / 4 / 1024)} KB`; // caratteri base64 → peso del file
azioni.comprimiCert = async (el) => {
  if (!(await conferma("Comprimere le foto dei certificati?", "Le foto vengono ridotte e salvate al posto delle originali, che non si possono recuperare. Restano leggibili; i PDF non vengono toccati.", "Comprimi"))) return;
  const stato = document.getElementById("statoCert");
  const scrivi = (t) => { if (stato) stato.textContent = t; };
  await esegui(el, async () => {
    const { certificati } = await api("elencoCertificati");
    const daFare = certificati.filter((c) => !c.compresso && c.utenteId);
    let fatti = 0, compressi = 0, pdf = 0, risparmio = 0, errori = 0;
    for (const c of daFare) {
      scrivi(`Certificato ${fatti + 1} di ${daFare.length}…`);
      try {
        const r = await api("certificatoSocio", { id: c.utenteId });
        const file = r.certificato && r.certificato.file;
        if (!file) { fatti++; continue; }
        if (!/^data:image\//.test(file)) { pdf++; await api("comprimiCertificato", { id: c.id }); fatti++; continue; }
        const nuovo = await ricomprimiFoto(file);
        const esito = await api("comprimiCertificato", { id: c.id, file: nuovo.length < file.length * 0.9 ? nuovo : "" });
        if (esito.salvato) { compressi++; risparmio += esito.prima - esito.dopo; }
      } catch (e) { errori++; }
      fatti++;
    }
    const msg = daFare.length
      ? `Fatto: ${compressi} foto compresse (${kb(risparmio)} risparmiati)${pdf ? `, ${pdf} PDF lasciati com'erano` : ""}${errori ? `, ${errori} non riuscite` : ""}.`
      : "Nessuna foto da comprimere: sono già tutte compresse.";
    scrivi(msg); toast(msg, errori > 0);
  });
};

// ── WODTV: telecomando (dal 26/12/2026 è l'unico: le pagine /wodtv, /wodtv90 e /timercontrol del sito sono chiuse) ──
const TV_TIPI = [["down", "Countdown"], ["up", "For time"], ["emom", "EMOM"], ["tabata", "Tabata"], ["interval", "Intervalli"]];
const TV_AIUTO = { down: "Conto alla rovescia semplice.", up: "Il tempo sale fino al time cap.", emom: "Ogni intervallo riparte da capo per il numero di round scelto.", tabata: "Lavoro e recupero alternati. Tabata classico: 0:20 / 0:10 × 8.", interval: "Intervalli in sequenza (lavoro o recupero, durata a scelta), ripetuti per il numero di round." };
// intervalli del timer "interval": [{ s: secondi, r: 1 se recupero }]
const IV_BASE = [{ s: 180, r: 0 }, { s: 60, r: 1 }];
const ivTv = (st) => { const l = Array.isArray(st.intervalli) ? st.intervalli.filter((x) => x && x.s > 0) : []; return l.length ? l : [{ s: st.work || 60, r: 0 }]; };
const p2 = (n) => String(n).padStart(2, "0");
const mmss = (s) => { s = Math.max(0, Math.ceil(s)); return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`; };
const mmssSu = (s) => { s = Math.max(0, Math.floor(s)); return `${p2(Math.floor(s / 60))}:${p2(s % 60)}`; };
function calcolaTv(st, t0) {
  // dopo Avvia/Riprendi il server aspetta 3 secondi: fino ad allora la preparazione (o il tempo in pausa) resta ferma
  const trascorso = st.status === "running" ? Math.max(t0 - st.startAt, st.pausedMs || 0) : st.pausedMs;
  const prepMs = (st.prep || 0) * 1000;
  if (st.status === "idle") return { fase: "Pronto", clock: st.type === "up" ? "00:00" : mmss(st.work), meta: "" };
  if (trascorso < prepMs) return { fase: st.status === "paused" ? "In pausa" : "Preparazione", clock: mmss((prepMs - trascorso) / 1000), meta: "" };
  const t = (trascorso - prepMs) / 1000;
  const fine = { fase: "Finito", clock: st.type === "up" ? mmssSu(st.work) : "00:00", meta: st.type === "emom" || st.type === "tabata" ? `${st.rounds} round completati` : "", finito: true };
  let o;
  if (st.type === "down") o = st.work - t <= 0 ? fine : { fase: "Via!", clock: mmss(st.work - t), meta: "" };
  else if (st.type === "up") o = t >= st.work ? fine : { fase: "For time", clock: mmssSu(t), meta: `time cap ${mmssSu(st.work)}` };
  else if (st.type === "interval") {
    const iv = ivTv(st), ciclo = iv.reduce((a, x) => a + x.s, 0);
    if (t >= ciclo * st.rounds) o = { ...fine, meta: `${st.rounds} round completati` };
    else {
      const r = Math.floor(t / ciclo) + 1;
      let dentro = t - (r - 1) * ciclo, k = 0;
      while (k < iv.length - 1 && dentro >= iv[k].s) { dentro -= iv[k].s; k++; }
      o = { fase: iv[k].r ? "Recupero" : "Lavoro", clock: mmss(iv[k].s - dentro), meta: `${st.rounds > 1 ? `round ${r} / ${st.rounds} · ` : ""}intervallo ${k + 1} / ${iv.length}` };
    }
  } else {
    const rest = st.type === "emom" ? 0 : st.rest, ciclo = st.work + rest, tot = ciclo * st.rounds - rest;
    if (t >= tot) o = fine;
    else {
      const r = Math.floor(t / ciclo) + 1, dentro = t - (r - 1) * ciclo;
      o = dentro < st.work ? { fase: st.type === "emom" ? `Minuto ${r}` : "Lavoro", clock: mmss(st.work - dentro), meta: `round ${Math.min(r, st.rounds)} / ${st.rounds}` }
        : { fase: "Recupero", clock: mmss(ciclo - dentro), meta: `round ${Math.min(r + 1, st.rounds)} / ${st.rounds}` };
    }
  }
  if (st.status === "paused" && !o.finito) o = { ...o, fase: "In pausa" };
  return o;
}
let tvBozza = null, tvGiro = 0;
// ora del server per il timer: si tiene la lettura più veloce degli ultimi 5 minuti
// (richiesta semplice senza token: niente controlli prima della risposta, misura precisa)
let tvOra = null; // { rtt, off, t }
// WOD TV CONTROL: ogni riquadro si chiude e si riapre toccando il titolo, e resta così anche alla prossima apertura.
// Lo spegnimento dei monitor (dentro Erg view) invece parte sempre chiuso: si apre con la freccia.
let tvChiuse = null, tvRiposoAperto = false;
const tvChiusa = (k) => {
  if (k === "riposo") return !tvRiposoAperto;
  if (!tvChiuse) { try { tvChiuse = JSON.parse(localStorage.getItem("gbTvPieghe") || "[]") || []; } catch (e) { tvChiuse = []; } }
  return tvChiuse.includes(k);
};
const frecciaTv = (aperta) => `<span class="tvFreccia" style="display:flex;flex:none;transition:transform .2s;transform:rotate(${aperta ? 90 : 0}deg)">${icona("chev", "chev")}</span>`;
const testaTv = (k, titolo, extra = "", tag = "h3") => {
  const aperta = !tvChiusa(k);
  return `<button type="button" data-act="tvPiega" data-k="${k}" aria-expanded="${aperta}" style="display:flex;align-items:center;gap:8px;width:100%;background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;text-align:left;cursor:pointer"><${tag} style="margin:0;flex:1;min-width:0">${titolo}</${tag}>${extra}${frecciaTv(aperta)}</button>`;
};
const corpoTv = (k, html) => `<div class="tvCorpo"${tvChiusa(k) ? " hidden" : ""}><div style="display:flex;flex-direction:column;gap:10px">${html}</div></div>`;
azioni.tvPiega = (el) => {
  const k = el.dataset.k, apri = el.getAttribute("aria-expanded") !== "true";
  el.setAttribute("aria-expanded", String(apri));
  const f = el.querySelector(".tvFreccia");
  if (f) f.style.transform = `rotate(${apri ? 90 : 0}deg)`;
  const c = el.nextElementSibling;
  if (c && c.classList.contains("tvCorpo")) c.hidden = !apri;
  if (k === "riposo") { tvRiposoAperto = apri; return; }
  tvChiusa(k);
  tvChiuse = tvChiuse.filter((x) => x !== k);
  if (!apri) tvChiuse.push(k);
  try { localStorage.setItem("gbTvPieghe", JSON.stringify(tvChiuse)); } catch (e) { /* resta solo per ora */ }
  if (k === "musica" && apri) caricaMusica();
};
// ── Musica del box (Spotify sul tablet): volume dal tablet con MacroDroid, brani e playlist da Spotify ──
const icoM = (d, piena) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="${piena ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICO_M = {
  prev: icoM('<path d="M6 5v14"/><path d="M19 6l-10 6 10 6z" fill="currentColor"/>'),
  next: icoM('<path d="M18 5v14"/><path d="M5 6l10 6-10 6z" fill="currentColor"/>'),
  play: icoM('<path d="M7 5l12 7-12 7z"/>', true),
  pausa: icoM('<path d="M8 5v14M16 5v14"/>'),
  giu: icoM('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 12h4"/>'),
  su: icoM('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9.5a4 4 0 0 1 0 5M18.5 7a7.5 7.5 0 0 1 0 10"/>'),
  nota: icoM('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'),
};
let musicaGiro = 0;
async function caricaMusica(extra) {
  const g = ++musicaGiro;
  try {
    const r = await api("musicaStato", extra || {});
    if (g !== musicaGiro) return r;
    S.cache.musica = { ...r, playlist: r.playlist || (S.cache.musica && S.cache.musica.playlist) };
  } catch (e) { if (g === musicaGiro) S.cache.musica = { errore: e.message, fallito: true }; }
  disegnaMusica();
  return S.cache.musica;
}
function disegnaMusica() {
  const el = document.getElementById("tvMusica");
  if (el) el.innerHTML = htmlMusica();
  const b = document.getElementById("tvMusicaBadge");
  if (b) b.outerHTML = badgeMusica();
}
const badgeMusica = () => {
  const m = S.cache.musica || {}, p = m.player;
  if (m.cfg && m.cfg.abbassato) return '<span id="tvMusicaBadge" class="badge acc">abbassata</span>';
  if (p && p.playing) return '<span id="tvMusicaBadge" class="badge ok">in onda</span>';
  return '<span id="tvMusicaBadge"></span>';
};
function htmlMusica() {
  const m = S.cache.musica;
  if (!m) return '<span class="small muted">Carico la musica…</span>';
  if (m.fallito) return `<div class="avviso">${h(m.errore)}</div><button class="btn sm" data-act="musRicarica">Riprova</button>`;
  const cfg = m.cfg || {}, sp = m.spotify || {}, p = m.player;
  const vol = cfg.vol == null ? null : cfg.vol;
  const volume = m.macrodroid
    ? `${cfg.abbassato
      ? `<button class="btn pri full" data-act="musVol" data-c="ripristina" style="gap:8px">${ICO_M.su} Rialza la musica (${cfg.volNormale}%)</button>`
      : `<button class="btn pri full" data-act="musVol" data-c="abbassa" style="gap:8px">${ICO_M.giu} Abbassa per spiegare (${cfg.volCoach}%)</button>`}
      <div class="riga" style="flex-wrap:nowrap;gap:8px;align-items:center"><button class="btn sm" data-act="musVol" data-c="volume" data-v="${Math.max(0, (vol == null ? cfg.volNormale : vol) - 10)}" aria-label="Volume più basso">−10</button><span style="flex:1;text-align:center"><span class="small muted">Volume tablet</span><br><b>${vol == null ? "—" : `${vol}%`}</b></span><button class="btn sm" data-act="musVol" data-c="volume" data-v="${Math.min(100, (vol == null ? cfg.volNormale : vol) + 10)}" aria-label="Volume più alto">+10</button></div>`
    : `<span class="small muted">Volume: il tablet non è ancora collegato (manca il webhook di MacroDroid).</span>`;
  let brani;
  if (!sp.collegato) {
    const scaduto = sp.scaduto ? '<div class="avviso">Spotify si è scollegato: sono passati i 6 mesi dal login (regola di Spotify). Va ricollegato con l\'account del box.</div>' : "";
    brani = admin()
      ? `${scaduto}<span class="small muted">${sp.credenziali ? "Collega l'account Spotify del box: si apre il login di Spotify, entra con l'account del box." : "Prima servono SPOTIFY_CLIENT_ID e SPOTIFY_CLIENT_SECRET nel Secrets Manager di Wix (app creata su developer.spotify.com)."}</span>
        <span class="tiny muted">Redirect URI da mettere nell'app Spotify: ${h(sp.redirect || "")}</span>
        ${sp.credenziali ? '<button class="btn full" data-act="musCollega">Collega Spotify</button>' : ""}`
      : `${scaduto}<span class="small muted">Spotify non è collegato: lo collega l'admin.</span>`;
  } else {
    const b = p && p.brano;
    const info = b
      ? `<div class="riga" style="flex-wrap:nowrap;gap:12px;align-items:center">${b.img ? `<img src="${h(b.img)}" alt="" width="56" height="56" style="border-radius:6px;flex:none;object-fit:cover">` : `<span style="width:56px;height:56px;display:flex;align-items:center;justify-content:center;border-radius:6px;background:var(--line);flex:none">${ICO_M.nota}</span>`}
        <div style="min-width:0;flex:1"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${h(b.nome)}</b><span class="small muted" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${h(b.artisti)}</span>${p.device ? `<span class="tiny muted">su ${h(p.device.nome)}${p.playing ? "" : " · in pausa"}</span>` : ""}</div></div>`
      : '<span class="small muted">Niente in riproduzione. Se il tablet non compare, apri Spotify sul tablet.</span>';
    // Spotify chiede un nuovo login ogni 6 mesi: avviso nelle ultime 3 settimane
    const sc = sp.scadenza;
    const scade = sc && sc.giorni <= 21 ? `<div class="avviso"><div>Spotify si scollega ${sc.giorni <= 0 ? "oggi" : `tra ${sc.giorni} ${sc.giorni === 1 ? "giorno" : "giorni"} (${h(dataIt(sc.il))})`}: Spotify chiede un nuovo login ogni 6 mesi.${admin() ? "" : " Avvisa l'admin."}</div>${admin() ? '<button class="btn sm pri" data-act="musCollega">Ricollega</button>' : ""}</div>` : "";
    brani = `${scade}${m.errore ? `<div class="avviso">${h(m.errore)}</div>` : ""}${info}
      <div style="display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:8px"><button class="btn" data-act="musCmd" data-c="indietro" aria-label="Brano precedente">${ICO_M.prev}</button>${p && p.playing ? `<button class="btn pri" data-act="musCmd" data-c="pausa" aria-label="Pausa">${ICO_M.pausa}</button>` : `<button class="btn pri" data-act="musCmd" data-c="play" aria-label="Play">${ICO_M.play}</button>`}<button class="btn" data-act="musCmd" data-c="avanti" aria-label="Brano successivo">${ICO_M.next}</button></div>
      <button class="btn full" data-act="musPlaylist">Cambia playlist</button>`;
  }
  return `${volume}${brani}${admin() ? '<button class="btn sm" style="align-self:flex-start" data-act="musImpostazioni">Impostazioni musica</button>' : ""}`;
}
azioni.musRicarica = (el) => esegui(el, () => caricaMusica());
azioni.musVol = (el) => esegui(el, async () => {
  const r = await api("musicaComando", { c: el.dataset.c, v: el.dataset.v != null ? Number(el.dataset.v) : undefined });
  S.cache.musica = { ...(S.cache.musica || {}), cfg: r.cfg };
  disegnaMusica();
  vibra();
  if (el.dataset.c === "abbassa") toast(`Musica al ${r.cfg.volCoach}%`);
});
azioni.musCmd = (el) => esegui(el, async () => {
  await api("musicaComando", { c: el.dataset.c });
  vibra();
  // Spotify aggiorna lo stato con un attimo di ritardo
  const m = S.cache.musica;
  if (m && m.player && (el.dataset.c === "play" || el.dataset.c === "pausa")) { m.player.playing = el.dataset.c === "play"; disegnaMusica(); }
  await new Promise((r) => setTimeout(r, 900));
  await caricaMusica();
});
azioni.musPlaylist = (el) => esegui(el, async () => {
  const m = await caricaMusica({ playlist: true });
  const l = (m && m.playlist) || [];
  const att = m && m.player ? m.player.contesto : "";
  popup({
    titolo: "Playlist del box",
    full: true,
    corpo: l.length ? `<div class="lista">${l.map((x) => `<button class="el" data-act="musScegli" data-uri="${h(x.uri)}">${x.img ? `<img src="${h(x.img)}" alt="" width="48" height="48" style="border-radius:6px;flex:none;object-fit:cover">` : `<span class="elIco">${ICO_M.nota}</span>`}<div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${x.n != null ? `${x.n} brani` : ""}${x.uri === att ? `${x.n != null ? " · " : ""}in riproduzione` : ""}</span></div></button>`).join("")}</div>`
      : `<p class="vuoto">${m && m.errore ? h(m.errore) : "Nessuna playlist nell'account Spotify del box."}</p>`,
  });
});
azioni.musScegli = (el) => esegui(el, async () => {
  await api("musicaComando", { c: "playlist", uri: el.dataset.uri });
  chiudiPopup();
  toast("Playlist avviata sul tablet");
  await new Promise((r) => setTimeout(r, 1200));
  await caricaMusica();
});
azioni.musCollega = (el) => esegui(el, async () => {
  const r = await api("musicaComando", { c: "collega" });
  popup({
    titolo: "Collega Spotify",
    corpo: `<p class="small">Si apre il login di Spotify: entra con l'<b>account del box</b> e accetta. Alla fine compare «Spotify collegato»: chiudi la pagina e torna qui.</p>
      <a class="btn pri full" href="${h(r.url)}" target="_blank" rel="noopener" data-act="musCollegaApri">Apri Spotify</a><span class="tiny muted">Il link vale 15 minuti.</span>`,
  });
});
azioni.musCollegaApri = (el) => { window.open(el.href, "_blank"); chiudiPopup(); setTimeout(() => caricaMusica(), 20000); };
azioni.musImpostazioni = () => {
  const m = S.cache.musica || {}, c = m.cfg || {}, sp = m.spotify || {};
  popup({
    titolo: "Impostazioni musica",
    corpo: `<form class="form" data-form="musImpostazioni">
      <label class="campo">Volume per spiegare (%)<input type="number" inputmode="numeric" name="volCoach" min="0" max="100" value="${h(c.volCoach)}"></label>
      <label class="campo">Volume normale (%)<input type="number" inputmode="numeric" name="volNormale" min="0" max="100" value="${h(c.volNormale)}"><span class="tiny muted">Quello a cui torna «Rialza la musica». Cambia da solo quando muovi il volume a musica normale.</span></label>
      <label class="campo">Nome del tablet su Spotify (facoltativo)<input type="text" name="deviceNome" maxlength="60" value="${h(c.deviceNome || "")}" placeholder="${h(((m.dispositivi || []).find((x) => /tablet/i.test(x.tipo)) || {}).nome || "es. Galaxy Tab")}"><span class="tiny muted">Serve solo se Spotify vede più dispositivi e nessuno sta suonando.</span></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>
      <div class="card" style="gap:6px;margin-top:12px;box-shadow:none;border:1px solid var(--line)"><b>Spotify</b><span class="small muted">${sp.collegato ? `Collegato${sp.account ? ` (${h(sp.account)})` : ""}${sp.premium === false ? " · non Premium" : ""}${sp.scadenza ? ` · da ricollegare entro il ${h(dataIt(sp.scadenza.il))}` : ""}` : "Non collegato"}</span>
        <span class="tiny muted">Redirect URI: ${h(sp.redirect || "")}</span>
        ${sp.collegato ? '<button class="btn bad full" data-act="musScollega">Scollega Spotify</button>' : sp.credenziali ? '<button class="btn full" data-act="musCollega">Collega Spotify</button>' : ""}
        <b style="margin-top:6px">Volume (MacroDroid)</b><span class="small muted">${m.macrodroid ? "Webhook del tablet impostato." : "Manca MACRODROID_WEBHOOK nel Secrets Manager."}</span></div>`,
  });
};
moduliInvio.musImpostazioni = async (f) => {
  const r = await api("musicaComando", { c: "impostazioni", volCoach: f.volCoach.value, volNormale: f.volNormale.value, deviceNome: f.deviceNome.value });
  S.cache.musica = { ...(S.cache.musica || {}), cfg: r.cfg };
  chiudiPopup();
  disegnaMusica();
  toast("Impostazioni salvate");
};
azioni.musScollega = async (el) => {
  if (!(await conferma("Scollegare Spotify?", "Dall'app non si potranno più cambiare brani e playlist finché non lo ricolleghi.", "Scollega"))) return;
  await esegui(el, async () => { await api("musicaComando", { c: "scollega" }); chiudiPopup(); await caricaMusica(); });
};
async function misuraOraTv() {
  try {
    const t0 = Date.now();
    const r = await fetch(API, { method: "POST", body: JSON.stringify({ azione: "ora" }) }).then((x) => x.json());
    const t1 = Date.now();
    if (!r || !r.ok || typeof r.ora !== "number") return;
    const rtt = t1 - t0, off = r.ora - (t0 + t1) / 2;
    if (!tvOra || rtt <= tvOra.rtt || t1 - tvOra.t > 300000) tvOra = { rtt, off, t: t1 };
  } catch (e) { /* riprova */ }
}
async function sincronizzaTv() { for (let i = 0; i < 4; i++) await misuraOraTv(); }
const oraTv = () => Date.now() + (tvOra ? tvOra.off : 0);
const campoTempo = (nome, sec, maxMin = 99) => `<div class="riga" style="flex-wrap:nowrap;gap:6px;align-items:center"><input type="number" inputmode="numeric" name="${nome}m" value="${Math.floor(sec / 60)}" min="0" max="${maxMin}" style="width:${maxMin > 99 ? 84 : 72}px"><span>min</span><input type="number" inputmode="numeric" name="${nome}s" value="${p2(sec % 60)}" min="0" max="59" style="width:72px"><span>sec</span></div>`;
schermi.wodtv = {
  titolo: "WOD TV CONTROL", tab: "wodtv",
  pronto: () => { tvRiposoAperto = false; return !!(S.cache.tv && tvBozza); },
  carica: async () => {
    if (!tvOra || Date.now() - tvOra.t > 300000) sincronizzaTv();
    if (!S.cache.musica || S.cache.musica.fallito) caricaMusica(); else setTimeout(() => caricaMusica(), 0);
    const [r, im] = await Promise.all([api("tvStato"), api("tvImmagini").catch(() => null)]);
    S.cache.tv = r;
    if (im) S.cache.tvImg = im;
    if (!tvBozza) tvBozza = { type: r.stato.type, work: r.stato.work, rest: r.stato.rest, rounds: r.stato.rounds, prep: r.stato.prep, intervalli: (r.stato.intervalli && r.stato.intervalli.length ? r.stato.intervalli : IV_BASE).map((x) => ({ ...x })) };
  },
  html: () => {
    const { stato: st, sezioni, giornoTv } = S.cache.tv, b = tvBozza, o = oggi();
    const corrente = String(st.sez || "").trim().toLowerCase();
    const sezOk = sezioni.some((x) => x.toLowerCase() === corrente);
    const z = st.zoom || 0;
    const btnGo = st.status === "running" ? '<button class="btn pri full" data-act="tvCmd" data-a="pausa">Pausa</button>'
      : st.status === "paused" ? '<button class="btn pri full" data-act="tvCmd" data-a="riprendi">Riprendi</button>'
      : '<button class="btn pri full" data-act="tvAvvia">Avvia</button>';
    const v0 = calcolaTv(st, oraTv());
    // una leaderboard pubblicata da GrossCompetition o GrossErg copre il WOD sulla TV: si vede qui e si toglie con un tocco
    const sc = st.schermi || {};
    const avvisoLb = sc.h || sc.v ? `<div class="avviso info" style="margin-bottom:12px"><div><b>${(sc.h && sc.h.tipo === "img") || (sc.v && sc.v.tipo === "img") ? "Sulla TV ora" : "Leaderboard in TV"}</b><br>Orizzontale: ${h(descSchermo(sc.h))} · Verticale: ${h(descSchermo(sc.v))}</div><button class="btn sm pri" data-act="tvRimettiWod">Rimetti il WOD</button></div>` : "";
    return `${avvisoLb}<div class="card tvDisplay" style="gap:4px;align-items:center;text-align:center"><span class="small muted" id="tvFase">${h(v0.fase)}</span><b id="tvClock" class="tvClock">${v0.clock}</b><span class="small muted" id="tvMeta">${h(v0.meta)}</span></div>
      <div class="riga" style="flex-wrap:nowrap;gap:8px">${btnGo}<button class="btn full" data-act="tvAvvia" data-reset="1">Reset</button></div>
      <form class="card form" data-form="tvAvvia" style="gap:10px">${testaTv("timer", "Timer")}${corpoTv("timer", `
        <div class="seg" style="flex-wrap:wrap">${TV_TIPI.map(([k, n]) => `<button type="button" class="btn sm ${b.type === k ? "pri" : ""}" data-act="tvTipo" data-t="${k}">${n}</button>`).join("")}</div>
        <span class="small muted">${TV_AIUTO[b.type]}</span>
        ${b.type === "interval" ? htmlIntervalliTv(b) : `<label class="campo">${b.type === "up" ? "Time cap" : b.type === "emom" ? "Ogni (durata di ogni intervallo)" : b.type === "tabata" ? "Lavoro" : "Durata"}${campoTempo("w", b.work, b.type === "up" ? 300 : 99)}</label>`}${b.type === "up" ? '<span class="tiny muted">Time cap del For time fino a 5 ore (300 min).</span>' : ""}
        ${b.type === "tabata" ? `<label class="campo">Recupero${campoTempo("r", b.rest)}</label>` : ""}
        ${b.type === "emom" || b.type === "tabata" || b.type === "interval" ? `<label class="campo">Round<input type="number" inputmode="numeric" name="rounds" value="${b.rounds}" min="1" max="99" style="width:96px"></label>` : ""}
        <label class="campo">Preparazione (secondi prima della partenza)<input type="number" inputmode="numeric" name="prep" value="${b.prep}" min="0" max="60" style="width:96px"></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Avvia con queste impostazioni</button>`)}</form>
      <div class="card" style="gap:10px">${testaTv("wod", "WOD sulla TV")}${corpoTv("wod", `
        <span class="small muted">Giorno mostrato: <b>${giornoTv && giornoTv !== o ? h(giornoLungo(giornoTv)) : "oggi"}</b></span>
        <div class="riga" style="flex-wrap:nowrap;gap:8px"><input type="date" id="tvData" value="${h(giornoTv || o)}" style="flex:1;min-width:0"><button class="btn sm ${!giornoTv || giornoTv === o ? "pri" : ""}" data-act="tvOggi">Oggi</button></div>
        ${sezioni.length ? `<span class="small muted">Sezione in evidenza</span><div class="seg" style="flex-wrap:wrap">${[""].concat(sezioni).map((n) => `<button class="btn sm ${(n ? n.toLowerCase() === corrente : !sezOk) ? "pri" : ""}" data-act="tvSez" data-sez="${h(n)}">${h(n || "Tutto")}</button>`).join("")}</div>` : '<span class="small muted">Nessun WOD per il giorno mostrato.</span>'}
        <span class="small muted">Dimensione del testo</span>
        <div class="riga" style="flex-wrap:nowrap;gap:8px;align-items:center"><button class="btn sm" data-act="tvZoom" data-z="${z - 1}" ${z <= -5 ? "disabled" : ""} aria-label="Testo più piccolo">A−</button><b style="min-width:56px;text-align:center">${z ? `${z > 0 ? "+" : ""}${z * 10}%` : "Auto"}</b><button class="btn sm" data-act="tvZoom" data-z="${z + 1}" ${z >= 5 ? "disabled" : ""} aria-label="Testo più grande">A+</button><button class="btn sm ${z ? "" : "pri"}" data-act="tvZoom" data-z="0">Auto</button></div>`)}</div>
      <div class="card" style="gap:10px">${testaTv("musica", "Musica", badgeMusica())}${corpoTv("musica", `<div id="tvMusica" style="display:flex;flex-direction:column;gap:10px">${htmlMusica()}</div>`)}</div>
      <div class="card" style="gap:10px">${testaTv("comandi", "Comandi TV")}${corpoTv("comandi", `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[["ricarica", "↻ Aggiorna TV"], ["ruota", "Ruota TV 90"], ["fs", "Schermo intero"], ["suono", "Attiva suono"]].map(([c, t]) => `<button class="btn sm${c === "ricarica" ? " pri" : ""}" style="min-width:0" data-act="tvCmdTv" data-c="${c}">${t}</button>`).join("")}</div>
        <span class="small muted">Aggiorna TV ricarica la pagina su tutte e due le TV (serve dopo ogni modifica alla WOD TV). Ruota TV 90 gira di 180° la TV verticale. Se il browser della TV vuole un tocco, sulla TV compare «Tocca lo schermo».</span>`)}</div>
      <div class="card" style="gap:10px">${testaTv("immagini", "Immagini TV", (sc.h && sc.h.tipo === "img") || (sc.v && sc.v.tipo === "img") ? '<span class="badge acc">sulla TV</span>' : "")}${corpoTv("immagini", htmlImmaginiTv(sc))}</div>
      <div class="card" style="gap:10px">${testaTv("erg", "Erg view", st.rowView ? '<span class="badge acc">sulla TV</span>' : "")}${corpoTv("erg", `
        <span class="small muted">Riquadro sotto al WOD con tutti gli erg accesi e visti dal Raspberry GrossErg, in ordine di classifica: metri o calorie, passo /500, SPM, watt e distacco dal primo. Quando parte il timer si riparte da zero (la pausa non azzera).</span>
        <span class="small muted">Con l'Erg View spenta e senza batterie il Raspberry non si collega ai vogatori, così i monitor si spengono da soli. Quando la accendi, quelli accesi compaiono in circa 20 secondi.</span>
        <span class="small muted">Al via del timer</span>
        <div class="seg" role="group" aria-label="Al via del timer">${[["classifica", "Classifica"], ["barre", "Barre a tutto schermo"]].map(([k, t]) => `<button class="btn sm ${(st.ergStile === "barre" ? "barre" : "classifica") === k ? "pri" : ""}" data-act="tvStile" data-s="${k}" aria-pressed="${(st.ergStile === "barre" ? "barre" : "classifica") === k}">${t}</button>`).join("")}</div>
        ${st.ergStile === "barre" ? (() => {
          const tvB = st.ergBarreTv === "h" || st.ergBarreTv === "vh" ? st.ergBarreTv : "v";
          const um = st.ergMisura === "cal" ? "cal" : "m";
          return `<span class="small muted">Dal via il riquadro prende il posto del WOD. TV verticale: una barra per erg in ordine di classifica. TV orizzontale: una corsia per erg con la barca (Row), lo sciatore (Ski) o la bici (Bike) che avanza verso il target. Senza target si va rispetto al primo.</span>
        <span class="small muted">Su quali TV</span>
        <div class="seg" role="group" aria-label="TV con le barre">${[["v", "TV verticale"], ["h", "TV orizzontale"]].map(([k, t]) => `<button class="btn sm ${tvB.includes(k) ? "pri" : ""}" data-act="tvBarreTv" data-k="${k}" aria-pressed="${tvB.includes(k)}">${t}</button>`).join("")}</div>
        <span class="small muted">Target</span>
        <div class="seg" role="group" aria-label="Target in">${[["m", "Metri"], ["cal", "Calorie"]].map(([k, t]) => `<button class="btn sm ${um === k ? "pri" : ""}" data-act="tvMisura" data-m="${k}" aria-pressed="${um === k}">${t}</button>`).join("")}</div>
        <div class="riga" style="flex-wrap:nowrap;gap:8px;align-items:flex-end"><label class="campo" style="flex:1;min-width:0">Target in ${um === "cal" ? "calorie" : "metri"} (vuoto = rispetto al primo)<input type="number" inputmode="numeric" id="tvTarget" value="${Number(st.ergTarget) > 0 ? Number(st.ergTarget) : ""}" min="0" max="100000" placeholder="es. ${um === "cal" ? "30" : "500"}"></label><button class="btn sm pri" data-act="tvTarget">Salva</button></div>
        ${Number(st.ergTarget) > 0 ? `<span class="small muted">Sulla TV, con il target</span>
        <div class="seg" role="group" aria-label="Sulla TV">${[["fatti", um === "cal" ? "Calorie attuali" : "Metri attuali"], ["mancanti", um === "cal" ? "Calorie rimanenti" : "Metri rimanenti"]].map(([k, t]) => `<button class="btn sm ${(st.ergMostra === "mancanti" ? "mancanti" : "fatti") === k ? "pri" : ""}" data-act="tvMostra" data-k="${k}" aria-pressed="${(st.ergMostra === "mancanti" ? "mancanti" : "fatti") === k}">${t}</button>`).join("")}</div>
        <span class="tiny muted">Rimanenti: sulla TV ogni erg conta all'indietro quanto gli manca per arrivare a ${Number(st.ergTarget)} ${um === "cal" ? "cal" : "m"}.</span>` : ""}`;
        })() : `<span class="small muted">Classifica per</span>
        <div class="seg" role="group" aria-label="Classifica per">${[["m", "Metri"], ["cal", "Calorie"]].map(([k, t]) => `<button class="btn sm ${(st.ergMisura === "cal" ? "cal" : "m") === k ? "pri" : ""}" data-act="tvMisura" data-m="${k}" aria-pressed="${(st.ergMisura === "cal" ? "cal" : "m") === k}">${t}</button>`).join("")}</div>`}
        ${st.ergMisura === "cal" ? "" : `<span class="small muted">Bike sui metri</span>
        <div class="seg" role="group" aria-label="Bike sui metri">${[["0", "Come gli altri"], ["1", "Bike ×2"]].map(([k, t]) => `<button class="btn sm ${(st.ergBikeX2 ? "1" : "0") === k ? "pri" : ""}" data-act="tvBikeX2" data-on="${k}" aria-pressed="${(st.ergBikeX2 ? "1" : "0") === k}">${t}</button>`).join("")}</div>
        ${st.ergBikeX2 ? `<span class="tiny muted">La bike deve fare il doppio dei metri${Number(st.ergTarget) > 0 ? `: target ${Number(st.ergTarget)} m → bike ${Number(st.ergTarget) * 2} m` : ""}. In classifica, nelle barre e nelle barche conta la metà dei suoi metri, su tutte le TV.</span>` : ""}`}
        ${st.rowView ? '<button class="btn full" data-act="tvRow" data-on="0">Togli l\'erg view</button>' : '<button class="btn pri full" data-act="tvRow" data-on="1">+ERG VIEW</button>'}
        ${S.cache.tv.erg ? '<button class="btn full" data-act="ergPulisciVista">🧹 Pulisci la vista (togli gli erg spenti)</button><span class="tiny muted">Gli erg in grigio sono spenti o scollegati con l\'ultimo risultato: escono dall\'Erg view, quelli accesi restano.</span>' : ""}
        ${S.cache.tv.erg ? htmlNascostiErg(S.cache.tv.erg, st) : ""}
        ${S.cache.tv.erg ? htmlAggiunteErg(S.cache.tv.erg) : ""}
        ${S.cache.tv.erg ? htmlErgRiposo(S.cache.tv.erg, (titolo, badge, corpo) => `<div style="border-top:1px solid var(--line);padding-top:10px">${testaTv("riposo", titolo, badge, "b")}${corpoTv("riposo", corpo)}</div>`) : ""}`)}</div>
      <div class="riga" style="gap:8px"><a class="btn sm" href="https://www.asdgrossbox.com/week" target="_blank" rel="noopener">WOD della settimana</a></div>
      <span class="tiny muted">Le TV funzionano solo sul Raspberry del box e si comandano solo da qui, con l'accesso «WOD e TV». 15 minuti prima di ogni classe mostrano gli iscritti con le foto.</span>`;
  },
  dopo: () => {
    const giro = ++tvGiro;
    const disegna = () => {
      const el = document.getElementById("tvClock");
      if (!el || giro !== tvGiro || !S.cache.tv) return;
      const v = calcolaTv(S.cache.tv.stato, oraTv());
      el.textContent = v.clock;
      document.getElementById("tvFase").textContent = v.fase;
      document.getElementById("tvMeta").textContent = v.meta;
      requestAnimationFrame(disegna);
    };
    requestAnimationFrame(disegna);
    // aggiornamento periodico, se nel frattempo un altro dello staff usa il telecomando
    const poll = async () => {
      await new Promise((r) => setTimeout(r, 8000));
      if (giro !== tvGiro || !document.getElementById("tvClock") || document.getElementById("velo")) return;
      try {
        misuraOraTv();
        const r = await api("tvStato");
        if (giro !== tvGiro) return;
        const prima = S.cache.tv;
        S.cache.tv = r;
        if (prima.stato.v !== r.stato.v || prima.giornoTv !== r.giornoTv || prima.sezioni.join() !== r.sezioni.join()) { if (!document.activeElement || !document.activeElement.closest("form")) ridisegna(); }
      } catch (e) { /* riprova */ }
      poll();
    };
    poll();
    // musica: si aggiorna ogni 10 secondi mentre il riquadro è aperto
    const pollM = async () => {
      await new Promise((r) => setTimeout(r, 10000));
      if (giro !== tvGiro || !document.getElementById("tvMusica")) return;
      const m = S.cache.musica;
      if (!document.hidden && !tvChiusa("musica") && !document.getElementById("velo") && m && m.spotify && m.spotify.collegato) await caricaMusica();
      pollM();
    };
    pollM();
    const d = document.getElementById("tvData");
    if (d) d.addEventListener("change", () => { if (d.value) tvInvia(null, "data", { data: d.value === oggi() ? "" : d.value }); });
    document.querySelectorAll("input[data-tvimg]").forEach((inp) => inp.addEventListener("change", () => caricaImmaginiTv(inp)));
  },
};
// ── Immagini TV: foto o locandine da mandare a tutto schermo sulle TV (16:9 orizzontale, 9:16 verticale) ──
// Elenco nel server (AppConfig 'tvImmagini'); "Mostra sulla TV" manda le scelte (o tutte) con il comando 'schermo' tipo 'img':
// con più immagini la TV le fa scorrere ogni tvImgSec secondi. "Rimetti il WOD" toglie le immagini da quella TV.
const TV_IMG = [["h", "TV orizzontale", "16:9", 1920, 1080], ["v", "TV verticale", "9:16", 1080, 1920]];
const tvImgSel = { h: new Set(), v: new Set() };
let tvImgSec = 10;
const tvImgLista = (k) => ((S.cache.tvImg || {})[k] || []);
const miniaturaTv = (url, k) => (/^https:\/\/static\.wixstatic\.com\/media\//.test(url) ? `${url}/v1/fit/w_${k === "h" ? 320 : 180},h_${k === "h" ? 180 : 320},q_80/img.jpg` : url);
function htmlImmaginiTv(sc) {
  return `<span class="small muted">Carica foto o locandine: 16:9 per la TV orizzontale, 9:16 per la verticale (un'immagine con proporzioni diverse si vede intera, con bande nere). Tocca le immagini per sceglierle: senza scelta vanno tutte. Con più immagini la TV le fa scorrere.</span>
    ${TV_IMG.map(([k, nome, rapp]) => {
      const lista = tvImgLista(k), sel = tvImgSel[k], inOnda = sc[k] && sc[k].tipo === "img";
      [...sel].forEach((id) => { if (!lista.some((x) => x.id === id)) sel.delete(id); });
      const n = sel.size || lista.length;
      return `<div style="display:flex;flex-direction:column;gap:8px;border-top:1px solid var(--line);padding-top:10px">
        <div class="riga tra" style="flex-wrap:nowrap;gap:8px"><b>${nome} · ${rapp}</b>${inOnda ? `<span class="badge acc">in onda: ${h(descSchermo(sc[k]))}</span>` : ""}</div>
        ${lista.length ? `<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${k === "h" ? 130 : 78}px,1fr));gap:8px">${lista.map((x) => {
          const on = sel.has(x.id);
          return `<div style="position:relative"><button type="button" data-act="tvImgSel" data-tv="${k}" data-id="${h(x.id)}" aria-pressed="${on}" aria-label="${on ? "Togli dalla scelta" : "Scegli"} l'immagine" style="display:block;width:100%;aspect-ratio:${k === "h" ? "16/9" : "9/16"};padding:0;margin:0;background:#000;border:3px solid ${on ? "var(--acc, #fd7205)" : "var(--line)"};border-radius:10px;overflow:hidden;cursor:pointer"><img src="${h(miniaturaTv(x.url, k))}" alt="" loading="lazy" style="width:100%;height:100%;object-fit:contain;display:block"></button>${on ? '<span style="position:absolute;left:6px;top:6px;background:var(--acc, #fd7205);color:#111;border-radius:99px;width:22px;height:22px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;pointer-events:none">✓</span>' : ""}<button type="button" class="btn sm" data-act="tvImgElimina" data-tv="${k}" data-id="${h(x.id)}" aria-label="Elimina l'immagine" style="position:absolute;right:4px;top:4px;min-width:0;width:28px;height:28px;padding:0;border-radius:99px;background:rgba(0,0,0,.65);color:#fff;border:0">✕</button></div>`;
        }).join("")}</div>` : '<span class="small muted">Nessuna immagine caricata.</span>'}
        <label class="btn sm full" style="cursor:pointer">＋ Carica immagini<input type="file" accept="image/*" multiple hidden data-tvimg="${k}"></label>
        <div class="riga" style="flex-wrap:nowrap;gap:8px"><button class="btn sm pri full" data-act="tvImgMostra" data-tv="${k}"${lista.length ? "" : " disabled"}>Mostra sulla TV${lista.length ? ` (${n})` : ""}</button>${inOnda ? `<button class="btn sm full" data-act="tvImgTogli" data-tv="${k}">Rimetti il WOD</button>` : ""}</div>
      </div>`;
    }).join("")}
    <span class="small muted">Con più immagini, cambia ogni</span>
    <div class="seg" role="group" aria-label="Cambia immagine ogni">${[5, 10, 15, 30, 60].map((n) => `<button type="button" class="btn sm ${tvImgSec === n ? "pri" : ""}" data-act="tvImgSec" data-s="${n}" aria-pressed="${tvImgSec === n}">${n} s</button>`).join("")}</div>`;
}
// legge la foto e la porta alla misura della TV: con le proporzioni giuste riempie, altrimenti resta intera su fondo nero
function preparaImmagineTv(file, k) {
  const [, , , W, H] = TV_IMG.find((x) => x[0] === k);
  return new Promise((ok, ko) => {
    if (!file || !/^image\//.test(file.type)) return ko(new Error("Scegli un'immagine (JPG o PNG)."));
    const r = new FileReader();
    r.onerror = () => ko(new Error("Immagine non leggibile."));
    r.onload = () => {
      const img = new Image();
      img.onerror = () => ko(new Error("Immagine non leggibile."));
      img.onload = () => {
        const giusta = Math.abs(img.width / img.height - W / H) / (W / H) < 0.03;
        let lato = 1, q = 0.86, out = "";
        for (let i = 0; i < 8; i++) {
          const cw = Math.round(W * lato), ch = Math.round(H * lato);
          const c = document.createElement("canvas");
          c.width = cw; c.height = ch;
          const g = c.getContext("2d");
          g.fillStyle = "#000"; g.fillRect(0, 0, cw, ch);
          const s = giusta ? Math.max(cw / img.width, ch / img.height) : Math.min(cw / img.width, ch / img.height);
          const dw = img.width * s, dh = img.height * s;
          g.imageSmoothingQuality = "high";
          g.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
          out = c.toDataURL("image/jpeg", q);
          if (out.length <= 1900000) return ok({ dati: out, giusta });
          if (q > 0.6) q -= 0.08; else lato *= 0.85;
        }
        ko(new Error("Immagine troppo pesante: prova con una più piccola."));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
async function caricaImmaginiTv(inp) {
  const k = inp.dataset.tvimg === "v" ? "v" : "h", files = [...(inp.files || [])].slice(0, 10);
  if (!files.length) return;
  const nome = TV_IMG.find((x) => x[0] === k)[1];
  let fatte = 0, storte = 0;
  try {
    for (let i = 0; i < files.length; i++) {
      toast(files.length > 1 ? `Caricamento ${i + 1} di ${files.length}…` : "Caricamento dell'immagine…");
      const p = await preparaImmagineTv(files[i], k);
      if (!p.giusta) storte++;
      S.cache.tvImg = await api("tvImmagineCarica", { tv: k, dati: p.dati });
      fatte++;
    }
    toast(`${fatte === 1 ? "Immagine caricata" : `${fatte} immagini caricate`} per la ${nome}${storte ? `: ${storte === 1 ? "una non era" : `${storte} non erano`} ${k === "h" ? "16:9" : "9:16"} e si vedrà con bande nere` : ""}`, !!storte);
  } catch (e) {
    toast(e.message, true);
  }
  inp.value = "";
  ridisegna();
}
azioni.tvImgSel = (el) => {
  const k = el.dataset.tv === "v" ? "v" : "h", id = el.dataset.id;
  if (tvImgSel[k].has(id)) tvImgSel[k].delete(id); else tvImgSel[k].add(id);
  ridisegna();
};
azioni.tvImgSec = (el) => { tvImgSec = Number(el.dataset.s) || 10; ridisegna(); };
azioni.tvImgElimina = async (el) => {
  const k = el.dataset.tv === "v" ? "v" : "h", id = el.dataset.id;
  if (!(await conferma("Eliminare l'immagine?", "Sparisce dall'elenco delle immagini della TV.", "Elimina", true))) return;
  await esegui(null, async () => { S.cache.tvImg = await api("tvImmagineElimina", { tv: k, id }); tvImgSel[k].delete(id); ridisegna(); toast("Immagine eliminata"); });
};
azioni.tvImgMostra = (el) => {
  const k = el.dataset.tv === "v" ? "v" : "h", lista = tvImgLista(k), sel = tvImgSel[k];
  const urls = (sel.size ? lista.filter((x) => sel.has(x.id)) : lista).map((x) => x.url).slice(0, 20);
  if (!urls.length) { toast("Carica prima un'immagine.", true); return null; }
  return tvInvia(el, "schermo", { tv: k, tipo: "img", urls, sec: tvImgSec }).then(() => toast(`Immagini sulla ${TV_IMG.find((x) => x[0] === k)[1]}`));
};
azioni.tvImgTogli = (el) => tvInvia(el, "schermo", { tv: el.dataset.tv === "v" ? "v" : "h", tipo: "wod" });

async function tvInvia(el, azione, cfg) {
  await esegui(el, async () => {
    const r = await api("tvComando", { comando: azione, cfg });
    S.cache.tv = { ...S.cache.tv, stato: r.stato };
    if (azione === "data") S.cache.tv = await api("tvStato");
    ridisegna();
  });
}
// intervalli: uno sotto l'altro (2 di partenza), con + per aggiungerne altri
function htmlIntervalliTv(b) {
  const iv = b.intervalli && b.intervalli.length ? b.intervalli : IV_BASE;
  const tot = iv.reduce((a, x) => a + x.s, 0);
  return `<div class="lista" style="gap:8px">${iv.map((x, k) => `<div class="card" style="gap:8px;padding:12px;box-shadow:none;border:1px solid var(--line)">
      <div class="riga tra" style="flex-wrap:nowrap;gap:6px"><b>Intervallo ${k + 1}</b><div class="riga" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn sm ${x.r ? "" : "pri"}" data-act="tvIntTipo" data-i="${k}" data-r="0">Lavoro</button><button type="button" class="btn sm ${x.r ? "pri" : ""}" data-act="tvIntTipo" data-i="${k}" data-r="1">Recupero</button>${iv.length > 1 && k >= 2 ? `<button type="button" class="btn sm" data-act="tvIntTogli" data-i="${k}" aria-label="Togli l'intervallo ${k + 1}">✕</button>` : ""}</div></div>
      ${campoTempo(`i${k}`, x.s)}</div>`).join("")}</div>
    ${iv.length < 20 ? '<button type="button" class="btn full" data-act="tvIntAgg" aria-label="Aggiungi un intervallo">＋ Intervallo</button>' : ""}
    <span class="small muted">Un giro: ${mmssSu(tot)} · ${iv.length} intervalli</span>`;
}
const leggiBozzaTv = () => {
  const f = document.querySelector('form[data-form="tvAvvia"]');
  if (!f) return tvBozza;
  const sec = (n) => Math.max(0, (parseInt(f[`${n}m`] && f[`${n}m`].value, 10) || 0) * 60 + Math.min(59, parseInt(f[`${n}s`] && f[`${n}s`].value, 10) || 0));
  const ivPrima = tvBozza.intervalli && tvBozza.intervalli.length ? tvBozza.intervalli : IV_BASE;
  const intervalli = tvBozza.type === "interval" ? ivPrima.map((x, k) => ({ s: f[`i${k}m`] ? sec(`i${k}`) : x.s, r: x.r ? 1 : 0 })) : ivPrima;
  return {
    type: tvBozza.type,
    intervalli,
    work: tvBozza.type === "interval" ? (intervalli[0] ? intervalli[0].s : 0) : sec("w"),
    rest: f.rm ? Math.max(1, sec("r")) : tvBozza.rest,
    rounds: f.rounds ? Math.max(1, Math.min(99, parseInt(f.rounds.value, 10) || 1)) : tvBozza.rounds,
    prep: Math.max(0, Math.min(60, parseInt(f.prep.value, 10) || 0)),
  };
};
azioni.tvTipo = (el) => {
  const t = el.dataset.t;
  tvBozza = { ...leggiBozzaTv(), type: t };
  if (t === "emom") Object.assign(tvBozza, { work: 60, rounds: 10 });
  if (t === "tabata") Object.assign(tvBozza, { work: 20, rest: 10, rounds: 8 });
  if (t === "down") tvBozza.work = 720;
  if (t === "up") tvBozza.work = 900;
  if (t === "interval") { if (!tvBozza.intervalli || !tvBozza.intervalli.length) tvBozza.intervalli = IV_BASE.map((x) => ({ ...x })); if (!tvBozza.rounds) tvBozza.rounds = 5; }
  ridisegna();
};
azioni.tvIntAgg = () => { tvBozza = leggiBozzaTv(); tvBozza.intervalli = [...tvBozza.intervalli, { s: 60, r: 0 }].slice(0, 20); ridisegna(); };
azioni.tvIntTogli = (el) => { tvBozza = leggiBozzaTv(); tvBozza.intervalli = tvBozza.intervalli.filter((_, k) => k !== Number(el.dataset.i)); ridisegna(); };
azioni.tvIntTipo = (el) => { tvBozza = leggiBozzaTv(); const x = tvBozza.intervalli[Number(el.dataset.i)]; if (x) x.r = el.dataset.r === "1" ? 1 : 0; ridisegna(); };
azioni.tvRow = (el) => tvInvia(el, "row", { on: el.dataset.on === "1" });
azioni.tvRimettiWod = (el) => tvInvia(el, "schermo", { tv: "tutte", tipo: "wod" });
// classifica dell'Erg view a metri o a calorie
azioni.tvMisura = (el) => tvInvia(el, "row", { misura: el.dataset.m });
azioni.tvMostra = (el) => tvInvia(el, "row", { mostra: el.dataset.k });
azioni.tvBikeX2 = (el) => tvInvia(el, "row", { bikeX2: el.dataset.on === "1" });
azioni.tvStile = (el) => tvInvia(el, "row", { stile: el.dataset.s });
// barre su una TV o su tutte e due (almeno una resta accesa)
// ── metri o calorie aggiunti a mano a un erg (squadra spostata da un erg che non si collega): su tutte le TV, in app e negli score ──
const n0 = (v) => Number(v).toLocaleString("it-IT");
const NOMI_ATTREZZO = { row: "Row", ski: "Ski", bike: "Bike" };
function htmlAggiunteErg(e) {
  const agg = e.aggiunte || {}, lista = e.lista || [];
  const attive = Object.entries(agg).filter(([, a]) => a && (a.m || a.cal)).sort((a, b) => Number(a[0]) - Number(b[0]));
  const testoAgg = (a) => [a.m ? `${a.m > 0 ? "+" : ""}${n0(a.m)} m` : "", a.cal ? `${a.cal > 0 ? "+" : ""}${n0(a.cal)} cal` : ""].filter(Boolean).join(" · ");
  const opz = (lista.length ? lista : Array.from({ length: 13 }, (_, i) => ({ lane: i + 1 }))).map((x) => `<option value="${x.lane}">Erg ${x.lane}${x.tipo ? ` · ${NOMI_ATTREZZO[x.tipo] || x.tipo}` : ""}${x.connesso ? " · collegato" : ""}</option>`).join("");
  const badge = attive.length ? `<span class="badge acc">${attive.length}</span>` : "";
  return `<div style="border-top:1px solid var(--line);padding-top:10px">${testaTv("aggiunte", "Metri e calorie a mano", badge, "b")}${corpoTv("aggiunte", `
    <span class="small muted">Per esempio se una squadra si sposta da un erg che non si collega: scegli l'erg dove continua e aggiungi i metri (o le calorie) già fatti. Si vedono su tutte le TV (classifica, barre, barche, sciatori e bici), in app e negli score della gara. Si tolgono da soli quando riparte la gara.</span>
    <label class="campo">Erg<select id="aggErg">${opz}</select></label>
    <div class="riga" style="flex-wrap:nowrap;gap:8px"><label class="campo" style="flex:1;min-width:0">Metri<input type="number" inputmode="numeric" id="aggM" min="-100000" max="100000" placeholder="es. 7000"></label><label class="campo" style="flex:1;min-width:0">Calorie<input type="number" inputmode="numeric" id="aggC" min="-10000" max="10000" placeholder="es. 50"></label></div>
    <button class="btn pri full" data-act="ergAggiungiMano">Aggiungi</button>
    ${attive.length ? `<div class="lista">${attive.map(([lane, a]) => `<div class="el" style="cursor:default"><div class="cosa"><b>Erg ${h(lane)}: ${h(testoAgg(a))}</b><span class="small muted">${a.da ? `${h(a.da)}, ` : ""}${a.il ? termoOra(a.il) : ""}</span></div><button class="btn sm" data-act="ergTogliMano" data-lane="${h(lane)}">Togli</button></div>`).join("")}</div>` : '<span class="tiny muted">Nessuna aggiunta attiva.</span>'}`)}</div>`;
}
// erg tolti dalla vista sulle TV: un tocco sul numero lo toglie o lo rimette (restano collegati, solo non si vedono)
function htmlNascostiErg(e, st) {
  const nasc = Array.isArray(st.ergNascosti) ? st.ergNascosti : [];
  const lista = (e.lista && e.lista.length ? e.lista : Array.from({ length: 13 }, (_, i) => ({ lane: i + 1 })));
  const badge = nasc.length ? `<span class="badge warn">${nasc.length} tolti</span>` : "";
  return `<div style="border-top:1px solid var(--line);padding-top:10px">${testaTv("nascosti", "Erg sulle TV", badge, "b")}${corpoTv("nascosti", `
    <span class="small muted">Tocca un erg per toglierlo dalla vista sulle TV (classifica, barre e barche); tocca di nuovo per rimetterlo. Resta collegato e continua a contare.</span>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px">${lista.map((x) => { const via = nasc.includes(x.lane); return `<button class="btn sm ${via ? "" : "pri"}" style="min-width:0;flex-direction:column;gap:2px;line-height:1.1;padding:6px 4px${via ? ";opacity:.55;text-decoration:line-through" : ""}" data-act="tvNascondi" data-lane="${x.lane}" aria-pressed="${!via}" aria-label="Erg ${x.lane}${via ? ", tolto dalla vista" : ", sulla TV"}"><b>${x.lane}</b><span class="tiny">${x.tipo ? (NOMI_ATTREZZO[x.tipo] || x.tipo) : ""}${x.connesso ? " ·" : ""}${x.connesso ? "●" : ""}</span></button>`; }).join("")}</div>
    ${nasc.length ? '<button class="btn sm full" data-act="tvNascondiNessuno">Rimetti tutti</button>' : ""}`)}</div>`;
}
azioni.tvNascondi = (el) => {
  const st = (S.cache.tv && S.cache.tv.stato) || {};
  const lane = Number(el.dataset.lane);
  const nasc = new Set(Array.isArray(st.ergNascosti) ? st.ergNascosti : []);
  if (nasc.has(lane)) nasc.delete(lane); else nasc.add(lane);
  return tvInvia(el, "row", { nascosti: [...nasc] });
};
azioni.tvNascondiNessuno = (el) => tvInvia(el, "row", { nascosti: [] });
azioni.ergAggiungiMano = (el) => esegui(el, async () => {
  const lane = Number((document.getElementById("aggErg") || {}).value || 0);
  const m = Math.round(Number((document.getElementById("aggM") || {}).value || 0));
  const cal = Math.round(Number((document.getElementById("aggC") || {}).value || 0));
  if (!lane) throw new Error("Scegli l'erg.");
  if (!m && !cal) throw new Error("Scrivi i metri o le calorie da aggiungere.");
  const r = await api("ergAggiungi", { lane, metri: m, cal, somma: true });
  if (S.cache.tv && S.cache.tv.erg) S.cache.tv.erg.aggiunte = r.aggiunte;
  toast(`Erg ${lane}: aggiunti ${[m ? `${n0(m)} m` : "", cal ? `${n0(cal)} cal` : ""].filter(Boolean).join(" e ")}`);
  ridisegna();
});
azioni.ergTogliMano = (el) => esegui(el, async () => {
  const lane = Number(el.dataset.lane);
  const r = await api("ergAggiungi", { lane, metri: 0, cal: 0 });
  if (S.cache.tv && S.cache.tv.erg) S.cache.tv.erg.aggiunte = r.aggiunte;
  toast(`Erg ${lane}: aggiunta tolta`);
  ridisegna();
});
azioni.tvBarreTv = (el) => {
  const st = (S.cache.tv && S.cache.tv.stato) || {};
  const att = st.ergBarreTv === "h" || st.ergBarreTv === "vh" ? st.ergBarreTv : "v";
  const k = el.dataset.k, set = new Set(att.split(""));
  if (set.has(k)) set.delete(k); else set.add(k);
  if (!set.size) { toast("Le barre vanno almeno su una TV"); return null; }
  return tvInvia(el, "row", { barreTv: ["v", "h"].filter((x) => set.has(x)).join("") });
};
azioni.tvTarget = (el) => {
  const v = Math.round(Number((document.getElementById("tvTarget") || {}).value) || 0);
  return tvInvia(el, "row", { target: Math.max(0, Math.min(100000, v)) });
};
azioni.tvCmdTv = async (el) => { await tvInvia(el, "tv", { c: el.dataset.c }); toast("Comando inviato alla TV"); };
const avviaTv = async (el, reset) => {
  tvBozza = leggiBozzaTv();
  if (tvBozza.type === "interval" && tvBozza.intervalli.some((x) => x.s < 1)) throw new Error("Ogni intervallo deve durare almeno 1 secondo.");
  if (tvBozza.work < 1) throw new Error("Imposta una durata di almeno 1 secondo.");
  await tvInvia(el, reset ? "reset" : "avvia", tvBozza);
};
azioni.tvAvvia = (el) => avviaTv(el, !!el.dataset.reset).catch((e) => toast(e.message, true));
moduliInvio.tvAvvia = async () => { await avviaTv(null, false); toast("Timer avviato sulla TV"); };
azioni.tvCmd = (el) => tvInvia(el, el.dataset.a);
azioni.tvOggi = (el) => tvInvia(el, "data", { data: "" });
azioni.tvSez = (el) => tvInvia(el, "sezione", { sez: el.dataset.sez || "" });
azioni.tvZoom = (el) => tvInvia(el, "testo", { zoom: Number(el.dataset.z) || 0 });

// ── Logo, favicon e icona della schermata Home (solo admin) ──
const ICONE_APP = "https://www.asdgrossbox.com/_functions/gbappIcona";
const urlIcona = (tipo) => `${ICONE_APP}?tipo=${tipo}&t=${encodeURIComponent(S.cache.aspettoT || "")}`;
// Legge un'immagine mantenendo la trasparenza (PNG; WebP se troppo pesante)
function leggiImmagineTrasparente(file, maxLato) {
  return new Promise((ok, ko) => {
    if (!file) return ko(new Error("Nessun file scelto."));
    if (!/^image\//.test(file.type)) return ko(new Error("Scegli un'immagine (PNG o JPG)."));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      let lato = maxLato, out = "";
      for (let i = 0; i < 4; i++) {
        const k = Math.min(1, lato / Math.max(img.naturalWidth || img.width, img.naturalHeight || img.height));
        const c = document.createElement("canvas");
        c.width = Math.max(1, Math.round((img.naturalWidth || img.width) * k));
        c.height = Math.max(1, Math.round((img.naturalHeight || img.height) * k));
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        out = c.toDataURL("image/png");
        if (out.length > 650000) { const w = c.toDataURL("image/webp", 0.9); if (w.startsWith("data:image/webp") && w.length < out.length) out = w; }
        if (out.length <= 650000) break;
        lato = Math.round(lato * 0.75);
      }
      URL.revokeObjectURL(url);
      ok(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); ko(new Error("Immagine non leggibile.")); };
    img.src = url;
  });
}
const ASPETTO_INFO = {
  logo: { titolo: "Logo", lato: 900, consiglio: "Meglio un PNG orizzontale con sfondo trasparente: compare in alto nell'app, nella pagina di accesso e sulle ricevute." },
  favicon: { titolo: "Favicon", lato: 256, consiglio: "L'iconcina nella scheda del browser. Usa un'immagine quadrata e semplice, leggibile anche piccolissima. Se non la imposti si usa l'icona della schermata Home." },
  icona: { titolo: "Icona della schermata Home", lato: 512, consiglio: "Compare quando salvi l'app sulla schermata Home del telefono. Usa un'immagine quadrata di almeno 512 × 512 senza trasparenza: iPhone riempie le parti trasparenti di nero." },
};
schermi.aspetto = {
  titolo: "Logo e icone", tab: "altro", indietro: "altro",
  carica: async () => {
    const r = await api("aspetto");
    S.cache.aspetto = r.personalizzati;
    S.cache.aspettoT = r.aggiornato || String(Date.now());
  },
  html: () => {
    const p = S.cache.aspetto;
    const scheda = (tipo, anteprima) => `<div class="card" style="gap:10px"><div class="riga tra" style="flex-wrap:nowrap"><h3 style="margin:0">${ASPETTO_INFO[tipo].titolo}</h3><span class="badge ${p[tipo] ? "ok" : ""}">${p[tipo] ? "Personalizzato" : "Originale"}</span></div>
      ${anteprima}
      <p class="small muted" style="margin:0">${ASPETTO_INFO[tipo].consiglio}</p>
      <div class="riga" style="gap:8px"><label class="btn sm pri" style="cursor:pointer">Carica nuova immagine<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" data-aspetto="${tipo}" hidden></label>${p[tipo] ? `<button class="btn sm" data-act="ripristinaAspetto" data-tipo="${tipo}">Torna all'originale</button>` : ""}</div></div>`;
    return `${scheda("logo", `<div class="anteprimaLogo"><img src="${urlIcona("logo")}" alt="Logo attuale"></div>`)}
      ${scheda("favicon", `<div class="anteprimaIcone"><div class="schedaBrowser"><img src="${urlIcona("favicon")}" alt="">GrossBox App</div><figure><img class="iconaFav" src="${urlIcona("favicon")}" alt="Favicon attuale"><figcaption>ingrandita</figcaption></figure></div>`)}
      ${scheda("icona", `<div class="anteprimaIcone"><figure><img class="iconaApp" src="${urlIcona("apple")}" alt="Icona attuale"><figcaption>GrossBox</figcaption></figure></div>`)}
      <p class="small muted">Le modifiche arrivano a tutti entro qualche minuto. Su un telefono dove l'app è già sulla schermata Home, la nuova icona compare solo dopo averla tolta e aggiunta di nuovo.</p>`;
  },
  dopo: () => {
    document.querySelectorAll("input[data-aspetto]").forEach((inp) => inp.addEventListener("change", async () => {
      const tipo = inp.dataset.aspetto;
      const btn = inp.closest("label");
      try {
        if (btn) btn.classList.add("disab");
        const immagine = await leggiImmagineTrasparente(inp.files[0], ASPETTO_INFO[tipo].lato);
        const r = await api("salvaAspetto", { tipo, immagine });
        dopoAspetto(r, `${ASPETTO_INFO[tipo].titolo} aggiornato`);
      } catch (e) { toast(e.message, true); if (btn) btn.classList.remove("disab"); }
    }));
  },
};
function dopoAspetto(r, messaggio) {
  S.cache.aspetto = r.personalizzati;
  S.cache.aspettoT = r.aggiornato;
  try { localStorage.setItem("gb_aspetto_v", r.aggiornato); localStorage.removeItem("gb_logo_url"); } catch (e) { /* niente */ }
  const v = `&v=${encodeURIComponent(r.aggiornato)}`;
  const top = document.querySelector(".top img");
  if (top) top.src = `${ICONE_APP}?tipo=logoPiccolo${v}`;
  const fav = document.querySelector('link[rel="icon"]');
  if (fav) fav.href = `${ICONE_APP}?tipo=favicon${v}`;
  const apple = document.querySelector('link[rel="apple-touch-icon"]');
  if (apple) apple.href = `${ICONE_APP}?tipo=apple${v}`;
  toast(messaggio);
  ridisegna();
}
azioni.ripristinaAspetto = async (el) => {
  const tipo = el.dataset.tipo;
  if (!(await conferma("Tornare all'originale?", `${ASPETTO_INFO[tipo].titolo}: si torna all'immagine originale di GrossBox.`, "Ripristina"))) return;
  await esegui(null, async () => { const r = await api("salvaAspetto", { tipo, ripristina: true }); dopoAspetto(r, "Immagine originale ripristinata"); });
};

// ── Tesseramento FIPE: il robot registra sul portale FIPE i tesseramenti pagati nell'app (la tessera resta nel Carrello da pagare) ──
const STATI_FIPE = {
  DA_FARE: ["", "In coda"], CAMBIO_FASCIA: ["warn", "Cambio fascia da fare"], CAMBIO_FATTO: ["ok", "Cambio fascia fatto"], PROVA: ["info", "Prova: modulo pronto"], FATTO: ["ok", "Fatto"], GIA_TESSERATO: ["ok", "Già tesserato"],
  ATTESA_CERT: ["warn", "Attende cert. agonistico"], DATI_MANCANTI: ["warn", "Dati mancanti"], BLOCCATO: ["bad", "Bloccato"], ERRORE: ["bad", "Errore, riprova"], NON_FARE: ["", "Escluso"],
};
const badgeFipe = (st) => { const [c, t] = STATI_FIPE[st] || ["", st]; return `<span class="badge ${c}">${t}</span>`; };
function rigaFipe(r, conNome = true) {
  const puoRifare = !["FATTO"].includes(r.stato);
  return `<div class="el" style="cursor:default;align-items:flex-start"><div class="cosa">
      <b>${conNome ? h(r.nome || "—") : `Ricevuta ${h(r.ricevuta || "")}`}</b>
      <span class="small muted">${conNome ? `Ricevuta ${h(r.ricevuta || "")} · ` : ""}${dataIt(r.data)}${r.fascia ? ` · ${FASCE_FIPE[r.fascia] || r.fascia}` : ""}${r.anno ? ` · anno ${h(r.anno)}` : ""}${r.tessera ? ` · tessera <b>${h(r.tessera)}</b>` : ""}${r.stato === "FATTO" ? (r.rinnovo ? " · rinnovo" : " · nuovo") : ""}</span>
      ${r.msg && r.stato !== "FATTO" ? `<span class="tiny muted">${h(r.msg)}</span>` : ""}
      ${r.stato === "ERRORE" && r.prossimo ? `<span class="tiny muted">Nuovo tentativo dopo le ${dataOraIt(r.prossimo)} (${r.tentativi} finora)</span>` : ""}
      <div class="riga" style="gap:6px;flex-wrap:wrap;margin-top:4px">
        ${conNome && r.utenteId ? `<button class="btn sm ghost" data-act="apriSocio" data-id="${h(r.utenteId)}">Scheda</button>` : ""}
        ${r.stato === "CAMBIO_FASCIA" ? `<button class="btn sm pri" data-act="fipeCambioFatto" data-id="${h(r.id)}">Fatto sul portale</button>` : ""}
        ${puoRifare && !["DA_FARE", "CAMBIO_FASCIA", "CAMBIO_FATTO"].includes(r.stato) ? `<button class="btn sm" data-act="fipeRiprova" data-id="${h(r.id)}">Riprova</button>` : ""}
        ${puoRifare && !["NON_FARE", "CAMBIO_FASCIA", "CAMBIO_FATTO"].includes(r.stato) ? `<button class="btn sm ghost" data-act="fipeNonFare" data-id="${h(r.id)}">Escludi</button>` : ""}
      </div></div>${badgeFipe(r.stato)}${r.stato === "FATTO" ? (r.pagatoFipe ? '<span class="badge ok">Pagato</span>' : '<span class="badge warn">Da pagare</span>') : ""}</div>`;
}
schermi.fipe = {
  titolo: "Tesseramento FIPE", tab: "altro", indietro: "altro",
  pronto: () => !!S.cache.fipe,
  carica: async () => { S.cache.fipe = await api("fipeStato"); },
  html: () => {
    const x = S.cache.fipe, c = x.impostazioni, anno = Number(oggi().slice(0, 4));
    const [cls, et] = !c.attivo ? ["", "Spento"] : c.prova ? ["info", "Attivo in prova"] : ["ok", "Attivo"];
    const gruppo = (titolo, l, extra = "") => (l.length ? `<h3>${titolo} <span class="muted small">(${l.length})</span></h3>${extra}<div class="lista">${l.map((r) => rigaFipe(r)).join("")}</div>` : "");
    const daPagare = x.righe.filter((r) => r.stato === "FATTO" && !r.pagatoFipe);
    const daVedere = x.righe.filter((r) => ["CAMBIO_FASCIA", "BLOCCATO", "DATI_MANCANTI", "ERRORE", "ATTESA_CERT"].includes(r.stato));
    const coda = x.righe.filter((r) => ["DA_FARE", "PROVA"].includes(r.stato));
    const chiusi = x.righe.filter((r) => (r.stato === "FATTO" && r.pagatoFipe) || ["GIA_TESSERATO", "NON_FARE", "CAMBIO_FATTO"].includes(r.stato)).slice(0, 40);
    const totDaPagare = daPagare.reduce((a, r) => a + (r.fascia === "AG" ? c.quotaAGCent : c.quotaNACent), 0);
    const u = x.ultimo;
    return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Robot</h3><span class="badge ${cls}">${et}</span></div>
        <dl class="kv"><dt>Credenziali</dt><dd>${x.credenziali ? "presenti nei Segreti di Wix" : '<span style="color:var(--bad)">mancano FIPE_UTENTE e FIPE_PASSWORD nei Segreti di Wix</span>'}</dd>
        <dt>Pagamenti dal</dt><dd>${c.attivoDal ? dataIt(c.attivoDal.slice(0, 10)) : "— (si imposta all'accensione)"}</dd>
        <dt>Anno</dt><dd>${c.annoForzato ? c.annoForzato : `${x.annoAuto} (automatico: da ottobre l'anno dopo)`}</dd>
        <dt>Giro</dt><dd>${c.giorno ? `ogni ${x.giorni[c.giorno].toLowerCase()} dalle ${c.ora}:00` : "ogni ora"}</dd>
        <dt>Ultimo giro</dt><dd>${u ? `${dataOraIt(u.il)}${u.prova ? " · prova" : ""}${u.errore ? ` · <span style="color:var(--bad)">${h(u.errore)}</span>` : u.esiti && u.esiti.length ? ` · ${h(u.esiti.join(", "))}` : " · niente da fare"}` : "mai"}${x.inCorso ? " · <b>in corso</b>" : ""}</dd></dl>
        <span class="tiny muted">${c.giorno ? "Una volta a settimana" : "Ogni ora"} il robot entra nel portale FIPE e registra i tesseramenti pagati nell'app o in Cassa: rinnovo se la persona è già nell'anagrafica FIPE, altrimenti nuovo tesserato, con la fascia scelta dall'utente. In prova prepara il modulo ma non conferma nulla. Le tessere restano nel Carrello del portale: il pagamento a FIPE lo fai tu.</span>
        <div class="riga" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="fipeAccesso">Prova accesso</button><button class="btn sm" data-act="fipeEsegui">Esegui ora</button><a class="btn sm ghost" href="${h(x.portale)}" target="_blank" rel="noopener">Apri il portale FIPE</a></div>
        <div id="fipeEsito" class="small"></div></div>
      <form class="form card" data-form="fipeImpostazioni"><h3 style="margin:0">Impostazioni</h3>
        <label class="check"><input type="checkbox" name="attivo" ${c.attivo ? "checked" : ""}><span>Robot attivo</span></label>
        <label class="check"><input type="checkbox" name="prova" ${c.prova ? "checked" : ""}><span>Modalità prova: controlla e prepara il modulo, <b>non</b> conferma il tesseramento</span></label>
        <label class="campo">Pagamenti del tesseramento da registrare a partire dal<input type="date" name="attivoDal" value="${h((c.attivoDal || "").slice(0, 10))}"><small>I pagamenti precedenti si mettono in coda a mano dalla scheda dell'utente.</small></label>
        <div class="riga" style="gap:8px;align-items:stretch"><label class="campo" style="flex:2">Giro del robot<select name="giorno" style="margin-top:auto">${x.giorni.map((g, i) => `<option value="${i}" ${c.giorno === i ? "selected" : ""}>${i ? `Ogni ${g.toLowerCase()}` : g}</option>`).join("")}</select></label>
        <label class="campo" style="flex:1">Dalle ore<select name="ora" style="margin-top:auto">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${c.ora === i ? "selected" : ""}>${String(i).padStart(2, "0")}:00</option>`).join("")}</select></label></div>
        <small class="muted">Una volta a settimana le tessere arrivano nel Carrello tutte insieme: un solo pagamento a FIPE, commissioni divise su più persone.</small>
        <label class="campo">Anno di tesseramento FIPE<select name="annoForzato"><option value="0">Automatico: ${x.annoAuto} (da ottobre l'anno dopo)</option>${[anno, anno + 1].map((a) => `<option value="${a}" ${c.annoForzato === a ? "selected" : ""}>${a}</option>`).join("")}</select></label>
        <div class="riga" style="gap:8px;align-items:stretch"><label class="campo" style="flex:1">Quota non agonisti (€)<input type="text" name="quotaNA" inputmode="decimal" style="margin-top:auto" value="${(c.quotaNACent / 100).toFixed(2).replace(".", ",")}"></label>
        <label class="campo" style="flex:1">Quota agonisti (€)<input type="text" name="quotaAG" inputmode="decimal" style="margin-top:auto" value="${(c.quotaAGCent / 100).toFixed(2).replace(".", ",")}"></label></div>
        <small class="muted">Quote FIPE per tessera: servono solo per il totale nell'avviso "da pagare".</small>
        <label class="campo">Prezzo del cambio fascia in Cassa (€)<input type="text" name="cambioFascia" inputmode="decimal" value="${(c.cambioFasciaCent / 100).toFixed(2).replace(".", ",")}"><small>Non agonista → agonista dopo la tessera: la modifica si fa a mano sul portale FIPE.</small></label>
        <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>
      ${admin() ? `<div class="card"><p class="small muted" style="margin:0 0 8px">Se il portale FIPE chiede di cambiare la password, cambiala sul portale e poi scrivi la nuova in Chiavi e accessi.</p>${htmlVaiChiavi("Password del portale: Chiavi e accessi")}</div>` : ""}
      ${gruppo("Da pagare nel Carrello FIPE", daPagare, `<div class="riga tra small" style="margin-bottom:6px"><span>Totale stimato <b>${euro(totDaPagare)}</b></span><button class="btn sm" data-act="fipeSegnaPagati">Segna tutti come pagati</button></div>`)}
      ${gruppo("Da controllare", daVedere)}
      ${gruppo("In coda", coda)}
      ${gruppo("Chiusi", chiusi)}
      ${x.righe.length ? "" : '<p class="vuoto">Nessun tesseramento da registrare.</p>'}`;
  },
};
const centDa = (v) => Math.round(Number(String(v || "0").replace(",", ".")) * 100) || 0;
moduliInvio.fipeImpostazioni = async (f, d) => {
  if (f.attivo.checked && !f.prova.checked && !(await conferma("Robot attivo senza prova?", "Da adesso il robot conferma davvero i tesseramenti sul portale FIPE e le tessere finiscono nel Carrello da pagare.", "Attiva"))) return;
  await api("fipeImpostazioni", { attivo: f.attivo.checked, prova: f.prova.checked, ...(d.attivoDal ? { attivoDal: d.attivoDal } : {}), annoForzato: Number(d.annoForzato) || 0, giorno: Number(d.giorno) || 0, ora: Number(d.ora) || 0, quotaNACent: centDa(d.quotaNA), quotaAGCent: centDa(d.quotaAG), cambioFasciaCent: centDa(d.cambioFascia) });
  toast("Impostazioni salvate"); vai("fipe");
};
moduliInvio.fipePassword = async (f, d) => {
  const r = await api("fipeSalvaPassword", { password: f.password.value, utente: d.utente || "" });
  f.password.value = "";
  toast(r.messaggio, !r.accesso); vai("chiavi");
};
azioni.fipeCambioFatto = async (el) => {
  if (!(await conferma("Cambio fascia fatto?", "Conferma di aver modificato il tesseramento in agonista sul portale FIPE. L'utente riceve una notifica.", "Fatto"))) return;
  await esegui(el, async () => { await api("fipeCambioFatto", { id: el.dataset.id }); toast("Cambio di fascia segnato come fatto"); ricaricaFipe(); });
};
azioni.fipeAccesso = (el) => esegui(el, async () => {
  const r = await api("fipeProvaAccesso");
  document.getElementById("fipeEsito").innerHTML = `<div class="avviso ok">${h(r.messaggio)}</div>`;
});
azioni.fipeEsegui = (el) => esegui(el, async () => {
  const r = await api("fipeEsegui");
  toast(r.saltato || r.errore || (r.esiti.length ? `Esito: ${r.esiti.map((e) => `${e.nome || ""} ${(STATI_FIPE[e.stato] || ["", e.stato])[1]}`).join(", ")}` : "Niente da fare"), !!(r.errore));
  vai(S.schermo === "fipe" ? "fipe" : S.schermo, S.params);
});
const ricaricaFipe = () => { if (S.schermo === "fipe") vai("fipe"); else { chiudiPopup(); vai(S.schermo, S.params); } };
azioni.fipeRiprova = (el) => esegui(el, async () => { await api("fipeRiprova", { id: el.dataset.id }); toast("Rimesso in coda: parte al prossimo giro o con Esegui ora"); ricaricaFipe(); });
azioni.fipeNonFare = async (el) => {
  if (!(await conferma("Escludere questo tesseramento?", "Il robot non lo registrerà sul portale FIPE. Potrai rimetterlo in coda con Riprova.", "Escludi"))) return;
  await esegui(el, async () => { await api("fipeNonFare", { id: el.dataset.id }); toast("Escluso"); ricaricaFipe(); });
};
azioni.fipeSegnaPagati = async (el) => {
  const ids = S.cache.fipe.righe.filter((r) => r.stato === "FATTO" && !r.pagatoFipe).map((r) => r.id);
  if (!(await conferma("Segnare come pagati?", `${ids.length} tesseramenti risultano pagati sul portale FIPE. È solo un promemoria nell'app: il pagamento si fa dal Carrello del portale.`, "Segna pagati"))) return;
  await esegui(el, async () => { await api("fipePagati", { ids }); toast("Segnati come pagati"); vai("fipe"); });
};
// dalla scheda utente
azioni.fipeSocio = (el) => esegui(el, async () => {
  const id = el.dataset.id;
  const x = await api("fipeStato", { utenteId: id });
  popup({
    titolo: "Tesseramento FIPE", full: true,
    corpo: `${x.righe.length ? `<div class="lista">${x.righe.map((r) => rigaFipe(r, false)).join("")}</div>` : '<p class="vuoto">Nessun tesseramento pagato registrato nell\'app.</p>'}
      <p class="small muted">Il robot registra sul portale FIPE i tesseramenti pagati dal giorno di attivazione. Per uno precedente usa il pulsante qui sotto.</p>
      <button class="btn full" data-act="fipeAccoda" data-id="${h(id)}">Metti in coda l'ultimo tesseramento pagato</button>`,
  });
});
azioni.fipeAccoda = (el) => esegui(el, async () => { await api("fipeAccoda", { utenteId: el.dataset.id }); toast("In coda: parte al prossimo giro del robot"); chiudiPopup(); });

// ── Statistiche → Ritmo dei soci: la barra di tutti i soci con un abbonamento a tempo attivo ──
const ZONE_NOMI = [["bad", "Poco", "zb"], ["warn", "Quasi", "zw"], ["ok", "In linea", "zo"], ["acc", "Open / Recupero", "za"]];
const ORDINI_RITMO = [["contatta", "Da contattare prima"], ["alta", "Media più alta"], ["bassa", "Media più bassa"], ["calo", "In calo"], ["az", "A–Z"]];
const pesoContatto = (x) => (x.zona === "acc" ? 0 : x.andamento === "giu" ? 1 : x.zona === "bad" ? 2 : x.zona === "warn" ? 3 : x.zona === "nuovo" ? 5 : 4);
function etichettaRitmo(x) {
  if (x.zona === "acc" && x.tipo === "due") return `<span class="badge acc">⭐ Pronto per l'Open${x.bloccate ? ` · ${x.bloccate} bloccat${x.bloccate === 1 ? "a" : "e"}` : ""}</span>`;
  if (x.zona === "acc") return '<span class="badge acc">⚠️ Recupero</span>';
  if (x.andamento === "giu") return `<span class="badge bad">In calo${x.giorniDaUltimo != null ? ` · ${x.giorniDaUltimo} gg` : ""}</span>`;
  if (x.zona === "nuovo") return '<span class="small muted">pochi dati</span>';
  return x.andamento === "su" ? '<span style="color:var(--ok);font-weight:700">▲ in crescita</span>' : "<span>stabile</span>";
}
schermi.ritmo = {
  titolo: "Ritmo dei soci", tab: "altro", indietro: "altro",
  carica: async () => { S.cache.ritmoSoci = await api("ritmoSoci"); S.cache.ritmoF = S.cache.ritmoF || { piano: "", zona: "", q: "", ord: "contatta" }; },
  html: () => {
    const d = S.cache.ritmoSoci, f = S.cache.ritmoF, tutti = d.soci;
    const delPiano = tutti.filter((x) => !f.piano || x.tipo === f.piano);
    const conta = (z) => delPiano.filter((x) => x.zona === z).length;
    const medie = delPiano.filter((x) => x.media != null);
    const mediaBox = medie.length ? medie.reduce((s, x) => s + x.media, 0) / medie.length : null;
    let lista = delPiano.filter((x) => (!f.zona || x.zona === f.zona) && (!f.q || x.nome.toLowerCase().includes(f.q.toLowerCase())));
    const ordina = {
      contatta: (a, b) => pesoContatto(a) - pesoContatto(b) || (a.media ?? 9) - (b.media ?? 9),
      alta: (a, b) => (b.media ?? -1) - (a.media ?? -1), bassa: (a, b) => (a.media ?? 99) - (b.media ?? 99),
      calo: (a, b) => (a.andamento === "giu" ? 0 : 1) - (b.andamento === "giu" ? 0 : 1) || ((a.media ?? 0) - (a.mediaPrima ?? 0)) - ((b.media ?? 0) - (b.mediaPrima ?? 0)),
      az: (a, b) => a.nome.localeCompare(b.nome, "it"),
    }[f.ord] || (() => 0);
    lista = lista.slice().sort(ordina);
    const n2 = tutti.filter((x) => x.tipo === "due").length;
    return `<div class="card" style="gap:10px"><h3 style="margin:0">Panoramica</h3>
      <div class="seg" role="group" aria-label="Piano">${[["", `Tutti (${tutti.length})`], ["due", `2xWeek (${n2})`], ["open", `Open (${tutti.length - n2})`]].map(([k, t]) => `<button class="btn sm ${f.piano === k ? "pri" : ""}" data-act="ritmoFiltro" data-k="piano" data-v="${k}">${t}</button>`).join("")}</div>
      <div class="rZone">${ZONE_NOMI.map(([z, t, c]) => `<button class="${c}" data-act="ritmoFiltro" data-k="zona" data-v="${f.zona === z ? "" : z}" aria-pressed="${f.zona === z}"><b>${conta(z)}</b><small>${t}</small></button>`).join("")}</div>
      <p class="small muted" style="margin:0">Media del box: <b style="color:var(--ink)">${mediaBox == null ? "–" : numRitmo(Math.round(mediaBox * 10) / 10)}</b> allenamenti a settimana (ultime 4 settimane).${conta("nuovo") ? ` ${conta("nuovo")} con pochi dati (abbonamento nuovo o appena ripartito).` : ""} Tocca una zona per filtrare.</p>
      ${d.datiDal > addGiorni(oggi(), -27) ? `<p class="tiny muted" style="margin:0">I giorni di allenamento ci sono dal ${dataIt(d.datiDal)}: fino a 4 settimane da quella data la media è calcolata sui giorni disponibili.</p>` : ""}</div>
      <div class="card" style="gap:10px"><h3 style="margin:0">Soci (${lista.length})</h3>
      <label class="campo" style="margin:0"><input type="search" placeholder="Cerca un socio" value="${h(f.q)}" data-ritmo-cerca aria-label="Cerca un socio"></label>
      <div class="riga" style="gap:6px;flex-wrap:wrap">${ORDINI_RITMO.map(([k, t]) => `<button class="btn sm ${f.ord === k ? "pri" : "ghost"}" data-act="ritmoFiltro" data-k="ord" data-v="${k}">${t}</button>`).join("")}</div>
      <div class="stack" style="gap:6px" id="ritmoLista">${lista.map(rigaRitmo).join("") || '<p class="vuoto">Nessun socio.</p>'}</div>
      <p class="tiny muted" style="margin:0">Allenamenti = giorni con una classe prenotata e non disdetta, dall'app o da App Palestre. "Da contattare prima" mette in cima i pronti per l'Open, chi ha bisogno di recupero e chi è in calo.</p></div>`;
  },
  dopo: () => {
    const i = document.querySelector("[data-ritmo-cerca]");
    if (i) i.addEventListener("input", () => {
      S.cache.ritmoF.q = i.value;
      const pos = i.selectionStart;
      ridisegna();
      const j = document.querySelector("[data-ritmo-cerca]");
      if (j) { j.focus(); try { j.setSelectionRange(pos, pos); } catch (e) { /* niente */ } }
    });
    schedeCollassabili();
  },
};
function rigaRitmo(x) {
  const troppo = x.tipo === "open" ? 5 : 99;
  return `<button class="rSocio" data-act="ritmoApri" data-id="${h(x.id)}"><div class="r1"><b>${h(x.nome)}</b><span class="badge">${x.tipo === "due" ? "2xWeek" : "Open"}</span><span class="v">${numRitmo(x.media)} <small class="muted" style="font-size:12px;font-family:var(--body);font-weight:400">/sett.</small></span></div>
    ${barraRitmo(x, true)}
    <div class="r3"><span class="rMini">${x.settimane.map((s) => `<span class="${!s.coperta ? "vuota" : s.n >= troppo ? "su" : s.n >= x.obiettivo ? "ok" : ""}">${s.coperta || s.n ? s.n : "–"}</span>`).join("")}</span>${etichettaRitmo(x)}</div></button>`;
}
azioni.ritmoFiltro = (el) => { S.cache.ritmoF[el.dataset.k] = el.dataset.v; ridisegna(); };
azioni.ritmoApri = (el) => esegui(el, async () => {
  const x = await api("ritmoSocio", { id: el.dataset.id }), r = x.ritmo;
  const max = Math.max(6, ...x.settimane.map((s) => s.n)), ob = r ? r.obiettivo : 3, troppo = r && r.tipo === "open" ? 5 : 99;
  const tel = String(x.telefono || "").replace(/[^\d+]/g, "");
  popup({ titolo: x.nome, corpo: `<div class="stack" style="gap:12px">
    ${r ? `<div class="card ritmo" style="gap:10px"><div class="riga tra"><h3 style="margin:0">Ritmo</h3><span class="badge">${r.tipo === "due" ? "2xWeek" : "Open"}</span></div>
      <div class="rVal"><b>${numRitmo(r.media)}</b><span>a settimana (ultime 4)${r.mediaPrima != null ? `<br>prima: ${numRitmo(r.mediaPrima)} a settimana` : ""}</span></div>
      ${barraRitmo(r)}
      <div class="rMsg m-${r.zona}"><span class="ico">${messaggioRitmo(r).ico}</span><div>${h(messaggioRitmo(r).t)}</div></div></div>` : '<p class="small muted">Nessun abbonamento a tempo attivo.</p>'}
    <dl class="kv"><dt>Ultimo allenamento</dt><dd>${r && r.ultimo ? `${dataIt(r.ultimo)}${r.giorniDaUltimo ? ` · ${r.giorniDaUltimo} ${r.giorniDaUltimo === 1 ? "giorno" : "giorni"} fa` : " · oggi"}` : "—"}</dd>
      <dt>Prossima prenotazione</dt><dd>${x.prossima ? `${dataIt(x.prossima.data)} alle ${h(x.prossima.ora)}` : "nessuna in programma"}</dd>
      <dt>Cancellazioni (4 sett.)</dt><dd>${x.cancellazioni}${x.tardive ? ` (${x.tardive} a meno di 2 h)` : ""}</dd>
      <dt>Abbonamento</dt><dd>${x.abbonamento ? `${h(x.abbonamento.piano)} · ${x.abbonamento.sospeso ? "sospeso" : `scade il ${dataIt(x.abbonamento.fine)}`}` : "—"}</dd>
      ${r && r.bloccate ? `<dt>Oltre il limite</dt><dd>${r.bloccate} ${r.bloccate === 1 ? "prenotazione bloccata" : "prenotazioni bloccate"} nelle ultime 4 settimane</dd>` : ""}</dl>
    <div><h3 style="margin:0 0 6px">Ultime 12 settimane</h3><div class="rGraf"><div class="obj" style="bottom:${(ob / max) * 100}%"><span>obiettivo ${ob}</span></div>
      ${x.settimane.map((s) => `<i class="${!s.coperta && !s.n ? "vuota" : s.n >= troppo ? "su" : s.n >= ob ? "ok" : s.n < ob / 2 ? "poco" : ""}" style="height:${Math.max(3, (s.n / max) * 100)}%" title="${dataIt(s.dal)}: ${s.n}"></i>`).join("")}</div>
      <div class="riga tra tiny muted" style="margin-top:4px"><span>12 sett. fa</span><span>6 sett. fa</span><span>questa</span></div></div>
    <div class="riga" style="gap:8px;flex-wrap:nowrap">${tel ? `<a class="btn" style="flex:1" href="tel:${h(tel)}">📞 Chiama</a><a class="btn" style="flex:1" href="https://wa.me/${h(tel.replace(/^\+/, "").replace(/^(?!39)(3\d{8,9})$/, "39$1"))}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ""}</div>
    <button class="btn full" data-act="ritmoScheda" data-id="${h(el.dataset.id)}">Scheda socio</button></div>` });
});
azioni.ritmoScheda = (el) => { chiudiPopup(); vai("socio", { id: el.dataset.id }); };

// ── Abbonamenti a rate: rate nella scheda utente, incasso in Cassa, proroga, piano delle rate (anche per gli annuali già in corso) ──
const addMesiIso = (iso, n) => { const [y, m, d] = iso.split("-").map(Number); const ultimo = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m - 1 + n, Math.min(d, ultimo), 12)).toISOString().slice(0, 10); };
const giorniTraIso = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const statoRata = (r, proroga) => {
  const o = oggi();
  if (!r) return '<span class="badge ok">Tutte pagate</span>';
  if (addGiorni(r.scad, 7) < o && !(proroga && proroga >= o)) return '<span class="badge bad">Bloccato</span>';
  if (r.scad < o) return '<span class="badge warn">Scaduta</span>';
  return '<span class="badge ok">In regola</span>';
};
// annuale comprato online: addebito automatico Nexi ogni mese
const htmlRateAuto = (x) => (x && x.tot > 1 ? `<div class="stack" style="gap:8px;border-top:1px solid var(--line);padding-top:10px"><div class="riga tra"><b>Rate · ${h(x.piano)}</b>${x.stato === "SOSPESO" ? '<span class="badge bad">Addebito fermo</span>' : '<span class="badge ok">Addebito automatico</span>'}</div>
    ${htmlRateBarre(x.pagate, x.tot, { scaduta: x.stato === "SOSPESO" })}<span class="small muted">${x.pagate >= x.tot ? "Tutte pagate" : `${euro(x.cent)} al mese${x.prossima ? ` · prossimo addebito il ${dataIt(x.prossima)}` : ""}`}</span></div>` : "");
function htmlRateScheda(lista, uid) {
  const o = oggi();
  const conRate = lista.filter((a) => a.stato !== "ANNULLATO" && a.conRate && Array.isArray(a.rate) && a.fine >= addGiorni(o, -60));
  // abbonamenti lunghi in corso o futuri senza rate (es. annuali portati da App Palestre): si possono passare a rate
  const senza = segr() ? lista.filter((a) => a.stato !== "ANNULLATO" && !a.conRate && !a.personal && !a.ingressiTot && a.fine >= o && giorniTraIso(a.inizio, a.fine) > 300 && !/unico|staff|wellhub/i.test(`${a.pianoCodice || ""} ${a.pianoNome || ""}`)) : [];
  if (!conRate.length && !senza.length) return "";
  return `${conRate.map((a) => {
    const r = a.rate.find((x) => !x.pagata), pagate = a.rate.filter((x) => x.pagata).length;
    const pro = a.rateProroga && a.rateProroga >= o ? a.rateProroga : "";
    return `<div class="stack" style="gap:6px;border-top:1px solid var(--line);padding-top:10px">
      <div class="riga tra"><b>Rate · ${h(a.pianoNome)}</b><span class="small muted">${pagate}/${a.rate.length} pagate</span></div>
      ${htmlRateBarre(pagate, a.rate.length, { scaduta: !!r && r.scad < o })}
      ${r ? `<div class="riga tra"><span class="small">Prossima: rata ${r.n} · ${euro(r.cent)} · ${r.scad < o ? "scaduta il" : "scade il"} ${dataIt(r.scad)}</span>${statoRata(r, pro)}</div>` : statoRata(null)}
      ${pro ? `<span class="small muted">Proroga: non si blocca fino al ${dataIt(pro)}</span>` : ""}
      <details><summary class="small">Tutte le rate</summary><div class="stack" style="gap:4px;margin-top:6px">${a.rate.map((x) => `<div class="riga tra small" style="flex-wrap:nowrap"><span>Rata ${x.n} · ${dataIt(x.scad)} · ${euro(x.cent)}</span><span class="muted">${x.pagata ? `pagata ${dataIt(x.pagata)}${x.metodo && x.metodo !== "pregresso" ? ` · ${h(x.metodo)}` : x.metodo === "pregresso" ? " · prima dell'app" : ""}` : "da pagare"}</span></div>`).join("")}</div></details>
      <div class="riga" style="gap:6px;flex-wrap:wrap">${r ? `<button class="btn sm pri" data-act="incassaRataStaff" data-id="${a._id}" data-n="${r.n}" data-tot="${a.rate.length}" data-cent="${r.cent}" data-piano="${h(a.pianoNome)}">Incassa rata ${r.n}</button>` : ""}${r && segr() ? `<button class="btn sm" data-act="prorogaRataStaff" data-id="${a._id}" data-p="${pro}">Proroga</button>` : ""}${segr() ? `<button class="btn sm ghost" data-act="impostaRateStaff" data-id="${a._id}" data-uid="${uid}">Modifica rate</button>` : ""}</div></div>`;
  }).join("")}${senza.map((a) => `<div class="riga tra" style="gap:8px;border-top:1px solid var(--line);padding-top:10px;flex-wrap:nowrap"><span class="small muted">${h(a.pianoNome)}: pagamento unico</span><button class="btn sm ghost" style="flex:none" data-act="impostaRateStaff" data-id="${a._id}" data-uid="${uid}">Passa a rate</button></div>`).join("")}`;
}
const dopoRata = () => { S.cache.soci = null; S.cache.rateSt = null; S.cache.crusc = null; };
azioni.incassaRataStaff = (el) => {
  const { id, n, tot, cent, piano } = el.dataset;
  popup({
    titolo: `Incassa rata ${n}/${tot}`,
    corpo: `<form class="form" data-form="incassaRata" data-id="${h(id)}" data-n="${h(n)}">
      <p style="margin:0"><b>${h(piano)}</b><br><span class="small muted">Rata ${h(n)} di ${h(tot)} · ${euro(Number(cent))}</span></p>
      <label class="campo">Metodo di pagamento<select name="metodo" required>${METODI.map((m) => `<option>${m}</option>`).join("")}</select></label>
      ${segr() ? `<label class="campo">Importo diverso (facoltativo, €)<input type="text" name="importo" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" placeholder="${euro2(Number(cent))}"></label>` : ""}
      <p class="small muted" style="margin:0">Viene emessa la ricevuta e, se l'utente era bloccato per la rata, si sblocca subito.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Registra pagamento e ricevuta</button></form>`,
  });
};
moduliInvio.incassaRata = async (f, d) => {
  const r = await api("incassaRata", { abbonamentoId: f.dataset.id, n: Number(f.dataset.n) || undefined, metodo: d.metodo, importoCent: d.importo ? Math.round(Number(String(d.importo).replace(",", ".")) * 100) : undefined });
  dopoRata();
  popup({ titolo: "Rata incassata", corpo: `<div class="avviso ok">Ricevuta n. ${h(r.ricevuta)} emessa.</div>`, piede: `<button class="btn full" data-act="apriRicevuta" data-id="${r.ricevutaId}">Vedi / stampa ricevuta</button><button class="btn pri full" data-act="chiudiPopupRicarica">Fatto</button>` });
};
azioni.prorogaRataStaff = (el) => {
  const o = oggi(), p = el.dataset.p;
  popup({
    titolo: "Proroga della rata",
    corpo: `<form class="form" data-form="prorogaRata" data-id="${h(el.dataset.id)}">
      <label class="campo">Non bloccare fino al<input type="date" name="fino" min="${o}" max="${addGiorni(o, 31)}" value="${p || addGiorni(o, 7)}" required></label>
      <p class="small muted" style="margin:0">Fino a quel giorno la rata non pagata non blocca prenotazioni e porta (al massimo un mese).</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva la proroga</button>
      ${p ? '<button class="btn ghost full" type="button" data-act="togliProroga">Togli la proroga</button>' : ""}</form>`,
  });
};
moduliInvio.prorogaRata = async (f, d) => { await api("prorogaRata", { abbonamentoId: f.dataset.id, fino: d.fino }); dopoRata(); chiudiPopup(); toast("Proroga salvata"); vai(S.schermo, S.params); };
azioni.togliProroga = (el) => esegui(el, async () => { await api("prorogaRata", { abbonamentoId: el.closest("form").dataset.id, fino: "" }); dopoRata(); chiudiPopup(); toast("Proroga tolta"); vai(S.schermo, S.params); });
azioni.impostaRateStaff = (el) => {
  const a = ((S.cache.scheda && S.cache.scheda.abbonamenti) || []).find((y) => y._id === el.dataset.id);
  if (!a) return;
  const rate = a.conRate && Array.isArray(a.rate) ? a.rate : [];
  const durata = 12; // solo annuali: 12 rate mensili
  // di base: pagate tutte le rate già scadute (chi arriva da App Palestre è in regola finché lo staff non dice il contrario)
  let dovute = 0;
  while (dovute < durata && addMesiIso(a.inizio, dovute) <= oggi()) dovute++;
  popup({
    titolo: rate.length ? "Modifica rate" : "Pagamento a rate", full: true,
    corpo: `<form class="form" data-form="impostaRate" data-id="${a._id}" data-uid="${h(el.dataset.uid)}">
      <p style="margin:0"><b>${h(a.pianoNome)}</b><br><span class="small muted">dal ${dataIt(a.inizio)} al ${dataIt(a.fine)}</span></p>
      <input type="hidden" name="rate" value="12">
      <div class="riga" style="flex-wrap:nowrap"><label class="campo" style="flex:1">12 rate mensili da (€)<input type="text" name="importo" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi (es. 12,50)" value="${rate[0] ? (rate[0].cent / 100).toFixed(2).replace(".", ",") : ""}" required></label></div>
      <label class="campo">Scadenza della 1ª rata<input type="date" name="prima" value="${rate[0] ? rate[0].scad : a.inizio}" required><small>Le altre scadono lo stesso giorno dei mesi dopo.</small></label>
      <label class="campo">Rate già pagate<input type="number" name="pagate" min="0" max="12" value="${rate.length ? rate.filter((x) => x.pagata).length : dovute}" required><small>Contano le prime: quelle pagate prima dell'app (es. su App Palestre) risultano pagate alla loro scadenza.</small></label>
      <p class="small" id="irInfo" aria-live="polite"></p>
      <div class="avviso info"><div>L'utente paga le rate dall'app (Nexi) o in Cassa. Se una rata non è pagata 7 giorni dopo la scadenza, prenotazioni e porta si bloccano finché non la paga.</div></div>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva le rate</button>
      ${rate.length ? '<button class="btn ghost full" type="button" data-act="togliRate">Togli le rate (pagamento unico)</button>' : ""}</form>`,
  });
  const f = document.querySelector('form[data-form="impostaRate"]');
  const info = () => {
    const n = 12, pg = Math.min(n, Math.max(0, Number(f.pagate.value) || 0));
    const pr = f.prima.value;
    if (!pr) { f.querySelector("#irInfo").textContent = ""; return; }
    const prox = pg < n ? addMesiIso(pr, pg) : "";
    f.querySelector("#irInfo").innerHTML = `${n} rate: dal ${dataIt(pr)} al ${dataIt(addMesiIso(pr, n - 1))}.${prox ? ` Prossima da pagare: rata ${pg + 1} del ${dataIt(prox)}${addGiorni(prox, 7) < oggi() ? ' – <b style="color:var(--bad,#d33)">già scaduta da più di 7 giorni: l\'utente risulterà bloccato</b>' : ""}.` : " Tutte pagate."}`;
  };
  f.addEventListener("input", info); info();
};
moduliInvio.impostaRate = async (f, d) => {
  await api("impostaRate", { abbonamentoId: f.dataset.id, rate: Number(d.rate), prima: d.prima, pagate: Number(d.pagate), rataCent: Math.round(Number(String(d.importo || "").replace(",", ".")) * 100) });
  dopoRata(); chiudiPopup(); toast("Rate salvate"); vai("socio", { id: f.dataset.uid });
};
azioni.togliRate = async (el) => {
  const f = el.closest("form");
  if (!(await conferma("Togliere le rate?", "L'abbonamento torna a pagamento unico: le rate non pagate non bloccano più.", "Togli le rate", true))) return;
  try { await api("impostaRate", { abbonamentoId: f.dataset.id, togli: true }); dopoRata(); chiudiPopup(); toast("Rate tolte"); vai("socio", { id: f.dataset.uid }); } catch (e) { toast(e.message, true); }
};
const testoRataAp = (x) => `Ciao ${String(x.nomeProprio || "").trim().split(" ")[0] || ""}, su App Palestre risulta non pagata ${x.n === 1 ? "una rata" : `${x.n} rate`} del tuo abbonamento GrossBox${x.piano ? ` (${x.piano})` : ""}: ${euro2(x.totCent)}, ${x.n === 1 ? "scaduta" : "la prima scaduta"} il ${dataIt(x.dal)}. Puoi pagarla direttamente dall'app App Palestre. Se l'hai già pagata, ignora pure questo messaggio. Grazie!`;
const testoRata = (x) => `Ciao ${String(x.nome || "").split(" ")[0]}, ti ricordiamo la rata ${x.n}/${x.tot} del tuo abbonamento GrossBox (${euro2(x.cent)}), ${x.scaduta ? "scaduta" : "in scadenza"} il ${dataIt(x.scad)}. Puoi pagarla dall'app GrossBox, in Abbonamento, oppure in segreteria. Grazie!`;
schermi.rate = {
  titolo: "Rate da incassare", get tab() { return daCockpit("rate") ? "cockpit" : "altro"; }, get indietro() { return daCockpit("rate") ? "cockpit" : "altro"; },
  pronto: () => !!S.cache.rateSt,
  carica: async () => {
    const [st, ap] = await Promise.all([api("rateStaff"), api("rateApScadute").catch(() => S.cache.rateAp || null)]);
    S.cache.rateSt = st; S.cache.rateAp = ap;
  },
  html: () => {
    const r = S.cache.rateSt;
    const riga = (x) => `<div class="el" style="cursor:default;align-items:flex-start"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${h(x.pianoNome)} · rata ${x.n}/${x.tot} · ${euro(x.cent)}</span>
      <span class="small">${x.scaduta ? `scaduta il ${dataIt(x.scad)} (${x.ritardo} ${x.ritardo === 1 ? "giorno" : "giorni"} fa)` : `scade il ${dataIt(x.scad)}`}${x.proroga ? ` · proroga al ${dataIt(x.proroga)}` : ""}</span>
      <div style="margin-top:8px">${htmlRateBarre(x.pagate, x.tot, { scaduta: x.scaduta })}</div>
      <span class="riga" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm pri" data-act="incassaRataStaff" data-id="${x.abbonamentoId}" data-n="${x.n}" data-tot="${x.tot}" data-cent="${x.cent}" data-piano="${h(`${x.nome} – ${x.pianoNome}`)}">Incassa</button>${x.telefono ? `<a class="btn sm" href="https://wa.me/${h(waNum(x.telefono))}?text=${encodeURIComponent(testoRata(x))}" target="_blank" rel="noopener">WhatsApp</a>` : ""}<button class="btn sm ghost" data-act="apriSocio" data-id="${x.utenteId}">Scheda</button></span></div>
      ${x.bloccato ? '<span class="badge bad">Bloccato</span>' : x.scaduta ? '<span class="badge warn">Scaduta</span>' : ""}</div>`;
    const gruppo = (titolo, l, aperto) => (l.length ? `<details class="stack" ${aperto ? "open" : ""}><summary><b>${titolo} (${l.length})</b></summary><div class="lista" style="margin-top:8px">${l.map(riga).join("")}</div></details>` : "");
    const bloccati = r.righe.filter((x) => x.bloccato), scadute = r.righe.filter((x) => x.scaduta && !x.bloccato);
    const presto = r.righe.filter((x) => !x.scaduta && x.scad <= addGiorni(r.oggi, 30)), dopo = r.righe.filter((x) => !x.scaduta && x.scad > addGiorni(r.oggi, 30));
    // rate scadute dei piani a rate di App Palestre (lette dal robot del Raspberry): si pagano su App Palestre
    const ap = S.cache.rateAp && S.cache.rateAp.lista ? S.cache.rateAp : { lista: [] };
    const rigaAp = (x) => `<div class="el" style="cursor:default;align-items:flex-start"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${x.piano ? `${h(x.piano)} · ` : ""}${x.n === 1 ? "1 rata" : `${x.n} rate`} · ${euro(x.totCent)}</span>
      <span class="small">scaduta il ${dataIt(x.dal)} · ${x.avviso ? "il socio vede l'avviso nell'app" : `avviso nell'app dal ${dataIt(x.avvisoDal)}`}</span>
      <span class="riga" style="gap:6px;margin-top:6px;flex-wrap:wrap">${x.telefono ? `<a class="btn sm pri" href="https://wa.me/${h(waNum(x.telefono))}?text=${encodeURIComponent(testoRataAp(x))}" target="_blank" rel="noopener">WhatsApp</a>` : '<span class="tiny muted">Nessun telefono nell\'app</span>'}${x.utenteId ? `<button class="btn sm ghost" data-act="apriSocio" data-id="${h(x.utenteId)}">Scheda</button>` : '<span class="tiny muted">Non trovato nell\'app (codice fiscale diverso o mancante)</span>'}</span></div>
      <span class="badge ${x.avviso ? "bad" : "warn"}">${x.avviso ? "Avvisato" : "Scaduta"}</span></div>`;
    const sezAp = ap.lista.length ? `<div class="card" style="gap:8px;border:1px solid var(--warn, #f5a623)"><h3 style="margin:0">⚠️ ${ap.lista.length === 1 ? "1 rata scaduta" : `${ap.lista.length} soci con rate scadute`} su App Palestre</h3>
      <span class="small muted">Abbonamenti a rate gestiti su App Palestre: si pagano solo lì. Dopo ${ap.tolleranza || 5} giorni il socio vede un avviso a ogni apertura dell'app; con WhatsApp puoi scrivergli subito.${ap.valide === false ? " ⚠ Dati non aggiornati: gli avvisi sono sospesi." : ""}</span>
      <div class="lista">${ap.lista.map(rigaAp).join("")}</div></div>` : "";
    return `<div class="kpi"><div><span class="small muted">Bloccati</span><b>${bloccati.length}</b><span class="tiny muted">rata non pagata da più di ${r.grazia} giorni</span></div>
        <div><span class="small muted">Rate scadute</span><b>${scadute.length}</b><span class="tiny muted">ancora nei ${r.grazia} giorni di tolleranza</span></div>
        ${ap.lista.length ? `<div><span class="small muted">Su App Palestre</span><b>${ap.lista.length}</b><span class="tiny muted">rate scadute da pagare là</span></div>` : ""}</div>
      ${sezAp}${gruppo("Bloccati", bloccati, true)}${gruppo("Scadute", scadute, true)}${gruppo("Nei prossimi 30 giorni", presto, true)}${gruppo("Più avanti", dopo, false)}
      ${!r.righe.length ? `<p class="vuoto">Nessuna rata da incassare nell'app.${r.complete ? ` ${r.complete} ${r.complete === 1 ? "abbonamento a rate è" : "abbonamenti a rate sono"} già tutti pagati.` : ""}</p>` : ""}
      ${r.automatici.length ? `<div class="card" style="gap:8px"><h3 style="margin:0">Addebiti automatici Nexi fermi</h3><span class="small muted">Annuali comprati online: l'addebito della rata non è riuscito più volte. Contatta il cliente; per riprovare l'addebito rimetti contrattoStato = ATTIVO nel CMS (PagamentiNexi).</span>
        <div class="lista">${r.automatici.map((c) => `<div class="el" style="cursor:default"><div class="cosa"><b>${h(c.nome)}</b><span class="small muted">${h(c.piano)} · ${c.pagate}/${c.totali} rate pagate</span>${c.esito ? `<span class="tiny muted">${h(c.esito)}</span>` : ""}</div><span class="badge bad">Fermo</span></div>`).join("")}</div></div>` : ""}
      ${(r.contratti || []).length ? `<div class="card" style="gap:10px"><h3 style="margin:0">Addebiti automatici</h3><span class="small muted">Annuali comprati online: la rata si addebita da sola ogni mese.</span>
        <div class="lista">${r.contratti.map((c) => `<div class="el" style="cursor:default;display:block"><div class="riga tra" style="margin-bottom:8px"><b>${h(c.nome)}</b>${c.utenteId ? `<button class="btn sm ghost" data-act="apriSocio" data-id="${h(c.utenteId)}">Scheda</button>` : ""}</div>${htmlRateBarre(c.pagate, c.tot)}<span class="small muted" style="display:block;margin-top:6px">${h(c.piano)} · ${euro(c.cent)} al mese${c.prossima ? ` · prossimo addebito il ${dataIt(c.prossima)}` : ""}</span></div>`).join("")}</div></div>` : ""}
      <p class="small muted">Qui ci sono gli abbonamenti a rate venduti in Cassa o passati a rate dalla scheda utente. Gli annuali comprati online si addebitano da soli ogni mese.</p>`;
  },
};

// ── Tesseramenti da incassare: chi ha un abbonamento attivo ma non il tesseramento dell'anno (drop-in, On-Ramp e staff esclusi) ──
schermi.tesseramenti = {
  titolo: "Tesseramenti da incassare", tab: "altro", indietro: "altro",
  pronto: () => !!S.cache.tessEl,
  carica: async () => { S.cache.tessEl = await api("tessElenco"); },
  html: () => {
    const r = S.cache.tessEl, q = S.cache.tessQ || "tutti", fineMese = addGiorni(`${r.oggi.slice(0, 7)}-01`, 31).slice(0, 7) + "-01", annoPrec = `${Number(r.oggi.slice(0, 4)) - 1}-12-31`;
    const filtri = { tutti: ["Tutti", () => true], presto: ["Rinnovano nel mese", (x) => !x.wellhub && x.fine < fineMese], dopo: ["Rinnovano dopo", (x) => !x.wellhub && x.fine >= fineMese], vecchi: ["Mancava già prima", (x) => x.tessScadenza < annoPrec], wellhub: ["Wellhub", (x) => x.wellhub] };
    const l = r.lista.filter(filtri[q][1]);
    const riga = (x) => `<div class="el" style="cursor:default;align-items:flex-start"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${h(x.piano)} · fino al ${dataIt(x.fine)}</span>
      <span class="small">${x.tessScadenza ? `tesseramento scaduto il ${dataIt(x.tessScadenza)}` : "nessun tesseramento registrato"}${x.proroga ? ` · proroga al ${dataIt(x.proroga)}` : ""}</span>
      <span class="riga" style="gap:6px;margin-top:6px;flex-wrap:wrap"><button class="btn sm pri" data-act="vendi" data-id="${h(x._id)}" data-piano="solo_tesseramento">Incassa</button>${segr() && !x.wellhub ? `<button class="btn sm ghost" data-act="tessProroga" data-id="${h(x._id)}">Proroga</button>` : ""}<button class="btn sm ghost" data-act="apriSocio" data-id="${h(x._id)}">Scheda</button></span></div>${x.tessScadenza < annoPrec ? '<span class="badge warn">Da verificare</span>' : ""}</div>`;
    const prossimo = (r.promemoria || []).filter((d) => d >= r.oggi && r.inviati[d] === undefined)[0];
    return `<div class="kpi"><div><span class="small muted">Da incassare</span><b>${r.lista.length}</b><span class="tiny muted">persone con abbonamento attivo</span></div><div><span class="small muted">Valore</span><b>${euroT(r.lista.length * r.cent)}</b><span class="tiny muted">${euro(r.cent)} a testa</span></div></div>
      <div class="card ${r.attivo ? "acc" : ""}" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Pagamento dall'app</h3><span class="badge ${r.attivo ? "ok" : ""}">${r.attivo ? "Attivo" : "Spento"}</span></div>
        <span class="small muted">${r.attivo ? `Gli utenti vedono l'avviso all'apertura dell'app (una volta al giorno) e in Home, e pagano da soli. ${r.oggi >= r.bloccoDal ? "Chi non ha pagato non può prenotare." : `Dal ${dataIt(r.bloccoDal)} chi non ha pagato non può prenotare.`}${prossimo ? ` Prossima notifica: ${dataIt(prossimo)}.` : ""}` : `Gli utenti non vedono ancora niente. Attivandolo compaiono l'avviso in Home e il pulsante per pagare; dal ${dataIt(r.bloccoDal)} chi non ha pagato non prenota.`}</span>
        <div class="riga" style="gap:8px;flex-wrap:wrap"><button class="btn sm" data-act="tessAnteprima">Anteprima utente</button>${admin() ? `<button class="btn sm ${r.attivo ? "ghost" : "pri"}" data-act="tessAttiva" data-on="${r.attivo ? "" : "1"}">${r.attivo ? "Spegni" : "Attiva per tutti"}</button>` : ""}</div></div>
      <div class="seg" style="flex-wrap:wrap">${Object.entries(filtri).map(([k, [n, f]]) => `<button class="btn sm ${q === k ? "pri" : ""}" data-act="tessFiltro" data-k="${k}" aria-pressed="${q === k}">${n} (${r.lista.filter(f).length})</button>`).join("")}</div>
      ${l.length ? `<div class="lista">${l.map(riga).join("")}</div>` : '<p class="vuoto">Nessuno in questo elenco.</p>'}
      <p class="small muted">Non ci sono staff, drop-in e On-Ramp. Chi è segnato «Da verificare» non risultava in regola già l'anno scorso: controlla se ha pagato senza che sia stato registrato. I Wellhub prenotano dalla loro app, quindi il blocco per loro non vale.</p>`;
  },
};
azioni.tessFiltro = (el) => { S.cache.tessQ = el.dataset.k; ridisegna(); };
azioni.tessAnteprima = async () => { const r = S.cache.tessEl, m = await import("/socio.js?v=20261224i"); m.popupTess({ anno: r.oggi.slice(0, 4), cent: r.cent, bloccoDal: r.bloccoDal, bloccato: false }, true); };
azioni.tessAttiva = async (el) => {
  const on = el.dataset.on === "1", r = S.cache.tessEl;
  if (on && !(await conferma("Attivare per tutti?", `${r.lista.length} persone vedranno subito l'avviso in Home con il pulsante per pagare ${euro(r.cent)}.`, "Attiva"))) return;
  await esegui(el, async () => { await api("tessImposta", { attivo: on }); S.cache.tessEl = await api("tessElenco"); ridisegna(); toast(on ? "Pagamento del tesseramento attivo" : "Spento"); });
};
azioni.tessProroga = (el) => {
  const x = S.cache.tessEl.lista.find((y) => y._id === el.dataset.id);
  if (x) popup({ titolo: "Proroga", corpo: `<p style="margin:0"><b>${h(x.nome)}</b> potrà prenotare senza tesseramento fino al giorno scelto.</p><form class="form" data-form="tessProroga" data-id="${h(x._id)}"><label class="campo">Fino al<input type="date" name="fino" min="${oggi()}" value="${h(x.proroga || addGiorni(S.cache.tessEl.bloccoDal, 14))}" required></label><p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>${x.proroga ? '<button type="button" class="btn ghost full" data-act="tessTogliProroga">Togli la proroga</button>' : ""}</form>` });
};
const salvaProrogaTess = async (id, fino) => { await api("tessProroga", { utenteId: id, fino }); S.cache.tessEl = await api("tessElenco"); chiudiPopup(); ridisegna(); toast(fino ? "Proroga salvata" : "Proroga tolta"); };
moduliInvio.tessProroga = (f, d) => salvaProrogaTess(f.dataset.id, d.fino);
azioni.tessTogliProroga = (el) => esegui(el, () => salvaProrogaTess(el.closest("form").dataset.id, ""));

// ── Soci che non hanno rinnovato: chi ricontattare (WhatsApp, telefono) e messaggio WhatsApp automatico ──
const COME_RIC = { whatsapp: "WhatsApp", "whatsapp-auto": "WhatsApp automatico", telefono: "Telefono", persona: "Di persona", altro: "Altro" };
// cosa ha fatto dopo la scadenza dell'abbonamento: ingressi dalla porta, tentativi di prenotazione, aperture rifiutate
const qIt = (q) => (q ? `${dataIt(q.slice(0, 10))} ${q.slice(11, 16)}`.trim() : "");
function partiDopo(d) {
  if (!d) return [];
  const p = [];
  if (d.entrati) p.push(`entrato dalla porta ${d.entrati} ${d.entrati === 1 ? "volta" : "volte"} (ultima ${qIt(d.ultimoEntrato)})`);
  if (d.prenotazioni) p.push(`${d.prenotazioni} ${d.prenotazioni === 1 ? "tentativo" : "tentativi"} di prenotazione (ultimo ${qIt(d.ultimaPrenotazione)})`);
  if (d.rifiutati) p.push(`rifiutato dalla porta ${d.rifiutati} ${d.rifiutati === 1 ? "volta" : "volte"} (ultima ${qIt(d.ultimoRifiutato)})`);
  if (d.app) p.push(`${d.app} ${d.app === 1 ? "apertura" : "aperture"} dall'app rifiutate (ultima ${qIt(d.ultimaApp)})`);
  return p;
}
const NOMI_DOPO = { entrato: "Entrato dalla porta", rifiutato: "Rifiutato dalla porta", prenotazione: "Ha provato a prenotare", app: "Apertura dall'app rifiutata" };
function htmlDopoScadenza(d) {
  if (!d) return "";
  const p = partiDopo(d);
  if (!p.length) return `<p class="small muted" style="margin:0">Dopo la scadenza del ${dataIt(d.fine)} non ha provato a prenotare né a entrare.</p>`;
  return `<div class="avviso warn" style="margin:0"><div><b>Dopo la scadenza del ${dataIt(d.fine)}</b><br>${p.map((x) => h(x.charAt(0).toUpperCase() + x.slice(1))).join("<br>")}
    <details style="margin-top:6px"><summary class="small">Dettaglio</summary><ul class="small" style="margin:6px 0 0;padding-left:18px">${(d.elenco || []).map((e) => `<li>${h(qIt(e.quando))} · ${h(NOMI_DOPO[e.tipo] || e.tipo)}${e.cosa ? ` (classe del ${h(qIt(e.cosa))})` : ""}</li>`).join("")}</ul></details></div></div>`;
}
const testoRic = (x) => `Ciao ${String(x.nome || "").split(" ")[0]}, come stai? Il tuo abbonamento GrossBox è scaduto il ${dataIt(x.fine)}: ci manchi! Quando vuoi tornare puoi rinnovarlo dall'app GrossBox, in Abbonamento, o passare in segreteria. Ti aspettiamo 💪`;
schermi.ricontatti = {
  titolo: "Soci da ricontattare", get tab() { return daCockpit("ricontatti") ? "cockpit" : "altro"; }, get indietro() { return daCockpit("ricontatti") ? "cockpit" : "altro"; },
  pronto: () => !!S.cache.ric,
  carica: async () => { S.cache.ricGiorni = S.cache.ricGiorni || 90; S.cache.ric = await api("ricontatti", { giorni: S.cache.ricGiorni }); },
  html: () => {
    const r = S.cache.ric, c = r.cfg, auto = c.attivo && c.modello;
    const riga = (x) => {
      const ult = x.contatti[x.contatti.length - 1];
      return `<div class="el" style="cursor:default;align-items:flex-start"><div class="cosa"><b>${h(x.nome)}</b><span class="small muted">${h(x.piano)} · scaduto il ${dataIt(x.fine)} (${x.giorni} ${x.giorni === 1 ? "giorno" : "giorni"} fa)</span>
        ${partiDopo(x.dopo).length ? `<span class="small" style="color:var(--warn)">⚠ Dopo la scadenza: ${h(partiDopo(x.dopo).join(" · "))}</span>` : ""}
        ${ult ? `<span class="small">Contattato ${x.contatti.length > 1 ? `${x.contatti.length} volte, l'ultima` : ""} il ${dataIt(ult.il)} · ${h(COME_RIC[ult.come] || ult.come)}${ult.da && ult.da !== "automatico" ? ` · ${h(ult.da)}` : ""}${ult.nota ? ` · ${h(ult.nota)}` : ""}</span>` : ""}
        <span class="riga" style="gap:6px;margin-top:6px;flex-wrap:wrap">${x.telefono ? `<a class="btn sm" href="https://wa.me/${h(waNum(x.telefono))}?text=${encodeURIComponent(testoRic(x))}" target="_blank" rel="noopener">WhatsApp</a><a class="btn sm" href="tel:${h(x.telefono)}">Chiama</a>` : '<span class="small muted">Nessun telefono</span>'}<button class="btn sm pri" data-act="ricSegna" data-id="${x.utenteId}" data-fine="${x.fine}" data-nome="${h(x.nome)}" data-no="${x.no ? 1 : 0}">Segna contatto</button><button class="btn sm ghost" data-act="apriSocio" data-id="${x.utenteId}">Scheda</button></span></div></div>`;
    };
    const gruppo = (titolo, l, aperto, vuoto) => `<details class="stack" ${aperto ? "open" : ""}><summary><b>${titolo} (${l.length})</b></summary>${l.length ? `<div class="lista" style="margin-top:8px">${l.map(riga).join("")}</div>` : `<p class="vuoto">${vuoto}</p>`}</details>`;
    const da = r.soci.filter((x) => !x.no && !x.contatti.length), fatti = r.soci.filter((x) => !x.no && x.contatti.length), no = r.soci.filter((x) => x.no);
    return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">WhatsApp automatico</h3><span class="badge ${auto ? "ok" : ""}">${auto ? "Acceso" : "Spento"}</span></div>
        <span class="small muted">${auto ? `Ogni mattina chi è scaduto da ${c.giorni} ${c.giorni === 1 ? "giorno" : "giorni"} e non ha rinnovato riceve il messaggio del modello «${h(c.modello)}» (una volta sola).` : "Acceso, ogni mattina manda un messaggio WhatsApp (modello approvato da Meta) a chi è scaduto da qualche giorno e non ha rinnovato."}</span>
        ${c.ultimo ? `<span class="tiny muted">Ultimo invio il ${dataIt(c.ultimo.il)}: ${c.ultimo.inviati} ${c.ultimo.inviati === 1 ? "inviato" : "inviati"}${c.ultimo.errori && c.ultimo.errori.length ? ` · non riusciti: ${h(c.ultimo.errori.join(", "))}` : ""}</span>` : ""}
        ${admin() ? '<button class="btn sm" data-act="ricConfig">Impostazioni</button>' : ""}</div>
      <div class="filtri">${[30, 60, 90, 180].map((g) => `<button class="btn sm" data-act="ricGiorni" data-g="${g}" aria-pressed="${g === r.giorni}">${g} giorni</button>`).join("")}</div>
      ${gruppo("Da contattare", da, true, "Nessuno: ottimo!")}${gruppo("Già contattati", fatti, true, "Nessuno.")}${no.length ? gruppo("Da non ricontattare", no, false, "") : ""}
      <p class="small muted">Utenti con l'ultimo abbonamento scaduto negli ultimi ${r.giorni} giorni e nessun rinnovo (esclusi Personal, Wellhub e drop-in). Chi rinnova esce dall'elenco da solo.</p>`;
  },
};
azioni.ricGiorni = (el) => { S.cache.ricGiorni = Number(el.dataset.g); S.cache.ric = null; vai("ricontatti"); };
azioni.ricSegna = (el) => {
  const { id, fine, nome, no } = el.dataset;
  popup({
    titolo: nome,
    corpo: `<form class="form" data-form="ricSegna" data-id="${h(id)}" data-fine="${h(fine)}">
      <label class="campo">Come l'hai contattato<select name="come">${["whatsapp", "telefono", "persona", "altro"].map((k) => `<option value="${k}">${COME_RIC[k]}</option>`).join("")}</select></label>
      <label class="campo">Nota (facoltativa)<input type="text" name="nota" maxlength="200" placeholder="Es. torna a gennaio, ha cambiato città"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Segna il contatto</button>
      <button class="btn ghost full" type="button" data-act="ricNo" data-id="${h(id)}" data-no="${no === "1" ? 0 : 1}">${no === "1" ? "Rimetti tra chi ricontattare" : "Non ricontattare più (niente messaggi automatici)"}</button></form>`,
  });
};
moduliInvio.ricSegna = async (f, d) => { await api("ricontattoSegna", { utenteId: f.dataset.id, fine: f.dataset.fine, come: d.come, nota: d.nota }); chiudiPopup(); toast("Contatto segnato"); S.cache.ric = null; S.cache.crusc = null; vai("ricontatti"); };
azioni.ricNo = (el) => esegui(el, async () => { await api("ricontattoSegna", { utenteId: el.dataset.id, no: el.dataset.no === "1" }); chiudiPopup(); S.cache.ric = null; vai("ricontatti"); });
azioni.ricConfig = () => {
  const c = S.cache.ric.cfg;
  popup({
    titolo: "WhatsApp automatico", full: true,
    corpo: `<form class="form" data-form="ricConfig">
      <label class="check"><input type="checkbox" name="attivo" ${c.attivo ? "checked" : ""}><span>Acceso: ogni mattina alle 10:15 manda il messaggio</span></label>
      <label class="campo">Dopo quanti giorni dalla scadenza<input type="number" name="giorni" min="1" max="60" value="${c.giorni || 7}" required></label>
      <label class="campo">Nome del modello WhatsApp approvato da Meta<input type="text" name="modello" value="${h(c.modello || "")}" placeholder="es. grossbox_ci_manchi" pattern="[a-zA-Z0-9_]*"></label>
      <div class="avviso info"><div>Il modello va creato e fatto approvare in WhatsApp Manager (Meta), in italiano, con due variabili: {{1}} = nome, {{2}} = data di scadenza. Ognuno riceve il messaggio una volta sola per ogni scadenza; chi è segnato «da non ricontattare» non lo riceve.</div></div>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button>
      <button class="btn ghost full" type="button" data-act="ricProva">Chi lo riceverebbe oggi?</button></form>`,
  });
};
moduliInvio.ricConfig = async (f, d) => { await api("ricontattiConfig", { cfg: { attivo: !!d.attivo, giorni: Number(d.giorni), modello: d.modello || "" } }); chiudiPopup(); toast("Impostazioni salvate"); S.cache.ric = null; vai("ricontatti"); };
azioni.ricProva = (el) => esegui(el, async () => {
  const r = await api("ricontattiProva");
  toast(r.esiti && r.esiti.length ? `Oggi: ${r.esiti.map((x) => x.nome).join(", ")} (scaduti il ${dataIt(r.fine)})` : `Oggi nessuno (scaduti il ${dataIt(r.fine)} senza rinnovo)`);
});

// ── Cockpit dello staff (menu in basso): numeri del giorno e del mese, poi la salute del box.
// Ogni persona vede i riquadri spuntati per lei in Altro → Accessi dello staff (l'admin vede tutto); il server manda solo quelli ──
function htmlCockpit() {
  const c = S.cache.crusc;
  if (!c) return "";
  const v = c.vede || {};
  // rate scadute anche su App Palestre (lette dal robot del Raspberry), oltre a quelle dei piani dell'app
  const rateAp = ((S.cache.rateAp && S.cache.rateAp.lista) || []).length;
  const rateTot = (c.rateScadute || 0) + rateAp;
  // se un mese fa non c'era quasi niente il confronto non dice nulla
  const conf = (a, b) => (b && a / b > 4 ? "un mese fa l'app era appena partita" : b ? `${a >= b ? "▲" : "▼"} ${Math.round((Math.abs(a - b) / b) * 100)}% sullo stesso periodo del mese scorso` : "mese scorso: —");
  const bu = c.budget || {};
  const tondo = (cent) => euro(Math.round(cent / 100) * 100);
  // il riquadro apre la sezione solo a chi ci può entrare
  const se = (to, ok) => (ok ? to : "");
  const tile = (to, lab, val, sub, k, extra) => `<div ${to ? `role="button" tabindex="0" data-act="ckApri" data-to="${to}" ` : ""}${extra ? 'class="infoBlocco" ' : ""}style="${to ? "cursor:pointer" : ""}${k ? `;border-color:var(--${k},#d33)` : ""}"><span class="small muted">${lab}</span><b>${val}</b><span class="tiny muted">${sub}</span>${extra || ""}</div>`;
  const gg = (iso) => `${Number(iso.slice(8, 10))}/${Number(iso.slice(5, 7))}`;
  // barre delle ultime 4 settimane sotto un riquadro, come le presenze: l'ultima, tratteggiata, è la settimana in corso
  const trendSett = (sett, fmt, fmtLungo, cosa, spiegaz) => {
    if (!sett || !sett.length) return "";
    const max = Math.max(1, ...sett.map((x) => x.n));
    const chiuse = sett.filter((x) => !x.inCorso), a = chiuse[chiuse.length - 1], b = chiuse[chiuse.length - 2];
    const trend = a && b && b.n ? `${a.n >= b.n ? "▲" : "▼"} ${Math.round((Math.abs(a.n - b.n) / b.n) * 100)}% l'ultima settimana sulla precedente` : "";
    const barre = `<div class="ckSett" role="img" aria-label="${cosa}: ${sett.map((x) => `settimana del ${gg(x.dal)} ${fmtLungo(x.n)}${x.inCorso ? " (in corso)" : ""}`).join(", ")}">${sett.map((x, i) => `<div class="ckBar${x.inCorso ? " ckOra" : ""}"><span class="ckN">${i >= sett.length - 2 ? fmt(x.n) : ""}</span><i style="height:${Math.max(3, Math.round((x.n / max) * 34))}px"></i></div>`).join("")}</div>`;
    return `<span class="tiny muted" style="margin-top:6px;white-space:nowrap">Trend settimanale${INFO_BTN}</span>
      <span class="tiny muted infoTesto" hidden>${spiegaz} L'ultima barra, tratteggiata, è la settimana in corso (dal ${gg(sett[sett.length - 1].dal)}).${trend ? ` ${trend}.` : ""}</span>${barre}`;
  };
  const kEuro = (cent) => { const e = Math.round(Number(cent || 0) / 100); return e >= 1000 ? `${String(Math.round(e / 100) / 10).replace(".", ",")}k` : `${e}`; };
  // presenze del mese, riquadro come gli altri, con le barre delle prenotazioni delle ultime 8 settimane (l'ultima è quella in corso)
  const tilePresenze = () => {
    // via le prime settimane quasi vuote (prima che i soci passassero all'app), così le barre partono dai dati veri
    const tutte = c.settimane || [], picco = Math.max(1, ...tutte.map((x) => x.n));
    const primo = tutte.findIndex((x) => x.n >= picco * 0.25);
    const sett = primo > 0 ? tutte.slice(primo) : tutte;
    const max = Math.max(1, ...sett.map((x) => x.n));
    const chiuse = sett.filter((x) => !x.inCorso), a = chiuse[chiuse.length - 1], b = chiuse[chiuse.length - 2];
    const trend = a && b && b.n ? `${a.n >= b.n ? "▲" : "▼"} ${Math.round((Math.abs(a.n - b.n) / b.n) * 100)}% l'ultima settimana sulla precedente` : "";
    // nel riquadro piccolo il numero si vede sulle ultime due barre (ultima settimana intera e settimana in corso)
    const barre = sett.length ? `<div class="ckSett" role="img" aria-label="Prenotazioni a settimana: ${sett.map((x) => `settimana del ${gg(x.dal)} ${x.n}${x.inCorso ? " (in corso)" : ""}`).join(", ")}">${sett.map((x, i) => `<div class="ckBar${x.inCorso ? " ckOra" : ""}"><span class="ckN">${i >= sett.length - 2 ? x.n : ""}</span><i style="height:${Math.max(3, Math.round((x.n / max) * 34))}px"></i></div>`).join("")}</div>` : "";
    return `<div class="infoBlocco"><span class="small muted">Presenze del mese</span><b>${c.presenzeMese}</b><span class="tiny muted">${conf(c.presenzeMese, c.presenzePrec)}</span>
      ${sett.length ? `<span class="tiny muted" style="margin-top:6px;white-space:nowrap">Trend settimanale${INFO_BTN}</span>
      <span class="tiny muted infoTesto" hidden>Prenotazioni alle classi (presenti e prenotati, personal esclusi) di ogni settimana da lunedì a domenica, dalla più vecchia a sinistra. L'ultima barra, tratteggiata, è la settimana in corso (dal ${gg(sett[sett.length - 1].dal)}): conta anche le classi già prenotate dei prossimi giorni.${trend ? ` ${trend}.` : ""}</span>${barre}` : ""}</div>`;
  };
  const tiles = [
    v.soci && v.incassi ? tile(se("statistiche", puo("statistiche")), typeof c.soci === "number" ? "Soci abbonati" : "Abbonati attivi", typeof c.soci === "number" ? c.soci : c.attivi, `${typeof c.soci === "number" ? c.sociScadenze7 : c.scadenze7} in scadenza nei prossimi 7 giorni`, "",
      trendSett(c.sociSett || c.attiviSett, (n) => n, (n) => `${n} abbonati`, "Abbonati a settimana", "Tutte le persone con un abbonamento attivo (anche staff, drop-in, On-Ramp e Wellhub; esclusi i sospesi) alla domenica di ogni settimana, dalla più vecchia a sinistra; per la settimana in corso sono quelli di oggi.")) : "",
    v.incassi ? tile(se("contabilita", admin()), "Incassi del mese (app)", euro(Math.round(c.incassoMeseCent / 100) * 100), conf(c.incassoMeseCent, c.incassoPrecCent), "",
      trendSett(c.incassiSett, kEuro, (n) => euroT(n), "Incassi dell'app a settimana", "Incassi registrati nell'app (ricevute valide) di ogni settimana da lunedì a domenica, dalla più vecchia a sinistra.")) : "",
    v.rate ? tile(se("rate", puo("cassa")), "Rate", rateTot ? `${rateTot} scadut${rateTot === 1 ? "a" : "e"}` : "In regola", `${rateAp ? `${rateAp} su App Palestre · ` : ""}${c.rateBloccate ? `${c.rateBloccate} bloccat${c.rateBloccate === 1 ? "o" : "i"} · ` : ""}${c.rateSettimana} in scadenza in 7 giorni${c.contrattiFermi ? ` · ${c.contrattiFermi} addebiti Nexi fermi` : ""}`, c.rateBloccate || c.contrattiFermi || rateTot ? "bad" : "") : "",
    v.ricontatti ? tile(se("ricontatti", puo("cassa")), "Da ricontattare", c.scaduti30, `scaduti negli ultimi 30 giorni${c.ricontattiAuto ? " · WhatsApp automatico acceso" : ""}`, c.scaduti30 ? "warn" : "") : "",
    v.soci ? tilePresenze() : "",
    v.incassi ? tile(se("contabilita", admin()), "Gestionale, questo mese", bu.ok ? tondo(bu.entrateMese - bu.usciteMese) : "—", bu.ok ? `entrate ${tondo(bu.entrateMese)}${bu.entrate ? ` (budget ${tondo(bu.entrate)})` : ""} · uscite ${tondo(bu.usciteMese)}${bu.uscite ? ` (budget ${tondo(bu.uscite)})` : ""}` : "gestionale non raggiungibile") : "",
  ].filter(Boolean);
  if (!tiles.length) return "";
  return `<div class="kpi"${tiles.length === 1 ? ' style="grid-template-columns:1fr"' : ""}>${tiles.join("")}</div>
    <span class="tiny muted">${v.soci && v.incassi ? `${c.nuoviMese} ${c.nuoviMese === 1 ? "nuovo iscritto" : "nuovi iscritti"} nel mese · ` : ""}aggiornato alle ${new Date(S.cache.cruscIl || Date.now()).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</span>`;
}

// autonomia di cassa con i valori veri: saldi dei conti e spese medie, letti dal gestionale ogni volta
const htmlCassaViva = (c) => {
  const riga = (n, x, st = "") => `<div class="riga tra" style="flex-wrap:nowrap${st}"><span>${h(n)}</span><b>${euroT(x)}</b></div>`, spiega = (x) => `<p class="small muted infoTesto" style="margin:0" hidden>${x}</p>`, sopra = ";border-top:1px solid var(--line);padding-top:4px", v = c.vere;
  return `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Autonomia di cassa${INFO_BTN}</h3>${c.mesi != null ? `<span class="badge ${c.mesi < 2 ? "bad" : c.mesi < 4 ? "warn" : "ok"}">${String(Math.round(c.mesi * 10) / 10).replace(".", ",")} mesi</span>` : ""}</div>
        <b style="font-family:var(--display);font-size:30px;line-height:1.1">${euroT(c.totale)}</b><span class="small muted">disponibili, dai conti del gestionale</span>
        <div class="stack small" style="gap:2px">${c.conti.map((x) => riga(x.nome, x.cent)).join("")}</div>
        <div class="stack small" style="gap:2px;margin-top:4px">${v ? `<span class="muted">Spese medie al mese, da ${meseBreve(v.mesi[0])} a ${meseBreve(v.mesi[2])}</span>${v.voci.map((x) => riga(x.nome, x.cent)).join("")}${riga("Totale al mese", v.cent, sopra)}`
    : `${riga("Compensi coach", c.compensiCent || 0)}${riga("Affitto", c.affittoCent)}${riga("Bollette", c.bolletteCent)}${riga("Abbonamenti (servizi)", c.abbonamentiCent)}${riga("Spese stimate al mese", c.uscitaMese, sopra)}`}</div>
        ${admin() ? `<button class="btn sm" data-act="contaVista" data-v="conti">Vedi o correggi i saldi</button>` : ""}
        ${spiega(`Per quanti mesi il box pagherebbe le sue spese se da domani non entrasse più niente: soldi sui conti diviso ${v ? "la media delle uscite vere degli ultimi 3 mesi chiusi" : "le spese stimate di un mese"}. I valori arrivano dal gestionale: se un saldo non torna, correggilo in Contabilità, Conti.`)}</div>`;
};
// ── Salute del box (admin, o chi ha "Cockpit: salute del box"): ricavo ricorrente, abbandoni, margine, valore di un socio, autonomia di cassa ──
const perc1 = (x) => `${(Math.round(x * 1000) / 10).toString().replace(".", ",")}%`;
const INFO_BTN = '<button type="button" class="infoBtn" data-act="infoApri" aria-expanded="false" aria-label="Come si calcola">i</button>';
azioni.infoApri = (el) => {
  const box = el.closest(".card, .infoBlocco");
  const t = box && box.querySelector(".infoTesto");
  if (!t) return;
  t.hidden = !t.hidden;
  el.setAttribute("aria-expanded", String(!t.hidden));
  el.classList.toggle("aperto", !t.hidden);
};
const euroT = (cent) => `${Math.round(Number(cent || 0) / 100).toLocaleString("it-IT")} €`;
schermi.cockpit = {
  titolo: "Cockpit", tab: "cockpit",
  // si ricarica al cambio di giorno e quando serve la salute del box
  pronto: () => !!(S.cache.crusc && S.cache.crusc.oggi === oggi() && (!puo("ckSalute") || S.cache.kpi)),
  carica: async () => {
    const salute = puo("ckSalute");
    const [c, k, da, ce] = await Promise.all([apiVeloce("cruscotto"), salute ? (S.cache.kpiForza ? api("kpiBox", { forza: true }) : apiVeloce("kpiBox")) : null,
      puo("modUtenti") ? apiVeloce("utentiDaApprovare").catch(() => null) : null, puo("certificati") ? apiVeloce("certificatiDaVerificare").catch(() => null) : null]);
    if (puo("modUtenti")) S.cache.rateAp = await apiVeloce("rateApScadute").catch(() => S.cache.rateAp || null);
    if (da && da.utenti) { S.cache.daAppr = da.utenti; S.daApprovare = da.utenti.length; }
    if (ce && ce.certificati) { S.cache.certV = ce.certificati; S.certDaVerificare = ce.certificati.length; }
    S.cache.crusc = c; S.cache.cruscIl = Date.now();
    if (salute) { S.cache.kpi = k; S.cache.kpiForza = false; }
  },
  html: () => {
    S.cache.daCockpit = null;
    const testa = `${htmlDaApprovare()}${htmlCockpit()}`;
    if (!puo("ckSalute") || !S.cache.kpi) return `${testa || '<p class="vuoto">Nessun riquadro del Cockpit attivo per te: li sceglie l\'admin in Altro → Accessi dello staff.</p>'}<button class="btn full" data-act="kpiAggiorna">Aggiorna</button>`;
    const k = S.cache.kpi, m = k.mrr;
    const affid = k.serie.filter((s) => s.attivi >= 20 && (!k.daMese || s.mese >= k.daMese));
    const ult = k.serie[k.serie.length - 1];
    const chiusi = k.serie.filter((s) => !s.inCorso && s.attivi >= 20 && (!k.daMese || s.mese >= k.daMese));
    const ultChiuso = chiusi[chiusi.length - 1];
    const servono = k.churnMedio != null ? Math.round(m.paganti * k.churnMedio) : null;
    // spiegazioni chiuse: si aprono toccando la (i) accanto al titolo della scheda
    const spiega = (t) => `<p class="small muted infoTesto" style="margin:0" hidden>${t}</p>`;
    // margine: anno in corso e mesi
    const mg = k.margine, marg = (x) => (x.E ? (x.E - x.U) / x.E : null);
    const ma = mg ? marg(mg.anno) : null, m12 = mg ? marg(mg.ultimi12) : null;
    const c = k.cassa;
    const ap = k.ltvAp;
    return `${testa}<div class="infoBlocco"><h2 style="margin:10px 0 0">Salute del box${INFO_BTN}</h2>
      <p class="tiny muted infoTesto" style="margin:4px 0 0" hidden>Abbonamenti: contano i mesi da quando tutti i soci sono nell'app${k.daMese ? ` (da ${meseLungo(k.daMese)})` : ""}. Entrate, uscite e conti: dal gestionale.</p></div><div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Ricavo ricorrente (MRR)${INFO_BTN}</h3><span class="badge ok">oggi</span></div>
        <b style="font-family:var(--display);font-size:34px;line-height:1.1">${euroT(m.cent)}<span class="small muted"> / mese</span></b>
        <span class="small">${m.paganti} soci paganti · in media ${euroT(m.arpu)} al mese a testa</span>
        ${spiega("Quanto entra ogni mese dagli abbonamenti in corso, ognuno diviso per i suoi mesi (un annuale da 950 € vale 79 € al mese, una rata la rata). È la base su cui contare per affitto e compensi. Esclusi tesseramento, Personal, carnet, drop-in, Wellhub e abbonamenti staff." + (m.sconosciuti ? ` ${m.sconosciuti} abbonamenti senza prezzo riconosciuto non sono contati.` : ""))}
</div>
      ${affid.length > 1 ? grafico("MRR al primo del mese", affid.map((s) => ({ mese: s.mese, v: s.mrrCent })), (r) => r.v, (v) => euroT(v), "Da quando gli abbonamenti sono nell'app") : ""}
      <div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Abbandoni (churn)${INFO_BTN}</h3>${k.churnMedio != null ? `<span class="badge ${k.churnMedio > 0.08 ? "bad" : k.churnMedio > 0.05 ? "warn" : "ok"}">${perc1(k.churnMedio)} al mese</span>` : ""}</div>
        ${ultChiuso ? `<span class="small">${MESI_LUNGHI[Number(ultChiuso.mese.slice(5, 7)) - 1]}: ${ultChiuso.persi} persi su ${ultChiuso.attivi} soci di inizio mese (${perc1(ultChiuso.churn || 0)})${ult.inCorso ? ` · ${MESI_LUNGHI[Number(ult.mese.slice(5, 7)) - 1]} finora: ${ult.persi} su ${ult.attivi}` : ""}</span>` : '<span class="small muted">Servono almeno un paio di mesi completi di dati nell\'app.</span>'}
        ${servono != null ? `<span class="small">Per restare a ${m.paganti} soci servono circa <b>${servono} nuovi iscritti al mese</b>.</span>` : ""}
        ${spiega(`Soci attivi il primo del mese che non hanno più rinnovato (nessun nuovo abbonamento entro 30 giorni dalla scadenza), diviso i soci di inizio mese. La media è sugli ultimi mesi completi${k.mesiChurn && k.mesiChurn.length ? ` (${k.mesiChurn.map((x) => meseBreve(x)).join(", ")})` : ""}: più mesi passano nell'app, più è precisa.`)}</div>
      ${chiusi.length > 1 ? grafico("Abbandoni per mese", chiusi.map((s) => ({ mese: s.mese, v: Math.round((s.churn || 0) * 1000) / 10 })), (r) => r.v, (v) => `${String(v).replace(".", ",")}%`, "Percentuale dei soci di inizio mese persi nel mese") : ""}
      <div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Margine${INFO_BTN}</h3>${ma != null ? `<span class="badge ${ma < 0 ? "bad" : ma < 0.1 ? "warn" : "ok"}">${perc1(ma)} nel ${k.oggi.slice(0, 4)}</span>` : ""}</div>
        ${mg ? `<span class="small">${k.oggi.slice(0, 4)}: entrate ${euroT(mg.anno.E)} − uscite ${euroT(mg.anno.U)} = <b>${euroT(mg.anno.E - mg.anno.U)}</b>${m12 != null ? ` · ultimi 12 mesi chiusi ${perc1(m12)}` : ""}</span>
        <div class="scorri"><table class="tab"><thead><tr><th>Mese</th><th>Entrate</th><th>Uscite</th><th>Margine</th></tr></thead><tbody>${mg.mesi.slice().reverse().map((x) => `<tr><td>${meseBreve(x.mese)} ${x.mese.slice(2, 4)}${x.inCorso ? "*" : ""}</td><td>${euroT(x.E)}</td><td>${euroT(x.U)}</td><td style="color:var(--${x.E - x.U < 0 ? "bad,#e5484d" : "ok,#3ccf74"})">${x.E ? perc1(marg(x)) : "—"}</td></tr>`).join("")}</tbody></table></div>`
        : `<span class="small muted">Gestionale non raggiungibile${k.gestErrore ? `: ${h(k.gestErrore)}` : ""}.</span>`}
        ${spiega("Quello che resta di ogni euro incassato dopo aver pagato tutto: entrate meno uscite del gestionale, compensi compresi (giroconti e rettifiche esclusi). * mese in corso.")}</div>
      <div class="card" style="gap:8px"><h3 style="margin:0">Valore di un socio (LTV)${INFO_BTN}</h3>
        ${ap && ap.ex.n ? `<b style="font-family:var(--display);font-size:30px;line-height:1.1">${euroT(ap.ex.media)}</b>
          <span class="small">pagati in media in tutto da chi oggi non ha un abbonamento in corso (${ap.ex.n} clienti di App Palestre; uno su due meno di ${euroT(ap.ex.mediana)})</span>
          ${ap.attivi.n ? `<span class="small">I ${ap.attivi.n} soci con l'abbonamento in corso finora hanno pagato in media ${euroT(ap.attivi.media)} (e continuano).</span>` : ""}` : ""}
        ${k.ltv.cent ? `<span class="small">${ap && ap.ex.n ? "Stima con i numeri di oggi" : "Stima"}: ${euroT(m.arpu)} al mese × ${Math.round(k.ltv.mesi)} mesi di permanenza media = <b>${euroT(k.ltv.cent)}</b></span>` : ""}
        ${spiega(`Quanto paga un socio in tutto il tempo che resta. Il dato reale viene da «Pagamenti Ricevuti» della scheda di ogni cliente su App Palestre${ap ? ` (letto il ${dataIt(String(ap.il).slice(0, 10))})` : ""}; la stima è la spesa media al mese per i mesi che un socio resta in media (1 ÷ abbandoni).`)}</div>
      ${c && c.conti ? htmlCassaViva(c) : `<div class="card" style="gap:8px"><div class="riga tra"><h3 style="margin:0">Autonomia di cassa${INFO_BTN}</h3>${c && c.mesi != null ? `<span class="badge ${c.mesi < 2 ? "bad" : c.mesi < 4 ? "warn" : "ok"}">${String(Math.round(c.mesi * 10) / 10).replace(".", ",")} mesi</span>` : ""}</div>
        ${c && c.totale != null ? `<b style="font-family:var(--display);font-size:30px;line-height:1.1">${euroT(c.totale)}</b><span class="small muted">disponibili${c.il ? `, aggiornati il ${dataIt(String(c.il).slice(0, 10))}` : ""}</span>` : '<span class="small">Scrivi quanti soldi ha il box per calcolare i mesi di autonomia.</span>'}
        ${c ? `<div class="stack small" style="gap:2px">
          <div class="riga tra" style="flex-wrap:nowrap"><span>Compensi coach (lezioni di ${c.compensiMese ? `${meseBreve(c.compensiMese)} ${c.compensiMese.slice(0, 4)}` : "—"})</span><b>${c.compensiCent != null ? euroT(c.compensiCent) : "—"}</b></div>
          <div class="riga tra"><span>Affitto</span><b>${euroT(c.affittoCent)}</b></div>
          <div class="riga tra"><span>Bollette</span><b>${euroT(c.bolletteCent)}</b></div>
          <div class="riga tra"><span>Abbonamenti (servizi)</span><b>${euroT(c.abbonamentiCent)}</b></div>
          <div class="riga tra" style="border-top:1px solid var(--line);padding-top:4px"><span>Uscite di un mese</span><b>${euroT(c.uscitaMese)}</b></div></div>` : ""}
        ${admin() ? `<button class="btn sm" data-act="kpiCassa">${c && c.totale != null ? "Aggiorna la cassa e le spese fisse" : "Scrivi la cassa disponibile"}</button>` : ""}
        ${spiega("Per quanti mesi il box pagherebbe le sue spese se da domani non entrasse più niente: cassa disponibile diviso le uscite di un mese (compensi calcolati dalle lezioni del mese scorso, come in Rendiconti staff, più affitto, bollette e abbonamenti).")}</div>`}
      <button class="btn full" data-act="kpiAggiorna">Ricalcola</button>
`;
  },
};
// dal Cockpit: la sezione aperta da un riquadro torna al Cockpit con «indietro»
azioni.ckApri = (el) => { S.cache.daCockpit = el.dataset.to; vai(el.dataset.to); };
export const daCockpit = (s) => S.cache.daCockpit === s;
azioni.kpiAggiorna = (el) => esegui(el, async () => { S.cache.kpiForza = true; S.cache.kpi = null; S.cache.crusc = null; vai("cockpit"); });
azioni.kpiCassa = () => {
  const c = (S.cache.kpi && S.cache.kpi.cassa) || {};
  const val = (x) => (x != null ? (x / 100).toFixed(2).replace(".", ",") : "");
  const campo = (n, l, v, req) => `<label class="campo">${l}<input type="text" name="${n}" inputmode="decimal" data-decimale pattern="[0-9]+([.,][0-9]{1,2})?" title="Un numero, con la virgola per i centesimi" value="${val(v)}" ${req ? "required" : ""}></label>`;
  popup({
    titolo: "Autonomia di cassa",
    corpo: `<form class="form" data-form="kpiCassa">
      ${campo("cassa", "Cassa disponibile oggi (€)", c.totale, true)}
      ${campo("affitto", "Affitto al mese (€)", c.affittoCent != null ? c.affittoCent : 200000)}
      ${campo("bollette", "Bollette al mese (€)", c.bolletteCent != null ? c.bolletteCent : 50000)}
      ${campo("abbonamenti", "Abbonamenti e servizi al mese (€)", c.abbonamentiCent != null ? c.abbonamentiCent : 10000)}
      <p class="small muted" style="margin:0">I compensi dei coach si calcolano da soli dalle lezioni del mese scorso.</p>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Salva</button></form>`,
  });
};
moduliInvio.kpiCassa = async (f, d) => {
  const cent = (x) => (x === "" || x == null ? undefined : Math.round(Number(String(x).replace(",", ".")) * 100));
  await api("kpiCassa", { cassaCent: cent(d.cassa), affittoCent: cent(d.affitto), bolletteCent: cent(d.bollette), abbonamentiCent: cent(d.abbonamenti) });
  chiudiPopup(); toast("Salvato"); S.cache.kpiForza = true; S.cache.kpi = null; vai("cockpit");
};

// ── Storico delle accensioni di riscaldamento, condizionatori e luce del distributore (dalla scheda Domotica Box) ──
const durataTesto = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`; };
const dataRoma = (iso) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
const oraRoma = (iso) => new Date(iso).toLocaleTimeString("it-IT", { timeZone: "Europe/Rome", hour: "2-digit", minute: "2-digit" });
schermi.logImpianti = {
  titolo: "Storico accensioni", get tab() { return tabAltro(); }, indietro: "box",
  pronto: () => !!(S.cache.logImp && S.cache.logImp.mese === (S.cache.logMese || oggi().slice(0, 7))),
  carica: async () => { S.cache.logMese = S.cache.logMese || oggi().slice(0, 7); S.cache.logImp = await api("logImpianti", { mese: S.cache.logMese }); },
  html: () => {
    const r = S.cache.logImp, f = S.cache.logFiltro || "tutti", mese = r.mese;
    // quanto è rimasto acceso: per ogni spegnimento, dall'ultima accensione dello stesso impianto
    const ultimoOn = {}, dur = new Map();
    [...r.prima, ...r.voci].forEach((v) => {
      if (v.tipo === "luce") return; // la luce del distributore non si conteggia
      const k = `${v.tipo}|${v.id || ""}`;
      if (v.on) ultimoOn[k] = v.il;
      else {
        // prima l'orario dell'accensione registrata; "sec" solo se l'accensione non c'è (per il riscaldamento "sec" vale 1-2 s e azzerava il totale)
        const ms = ultimoOn[k] ? Date.parse(v.il) - Date.parse(ultimoOn[k]) : v.sec != null && v.sec >= 60 ? v.sec * 1000 : null;
        if (ms != null && ms >= 0) dur.set(v, ms);
        delete ultimoOn[k];
      }
    });
    const tot = {};
    r.voci.forEach((v) => { if (!v.on && dur.has(v)) tot[v.nome] = (tot[v.nome] || 0) + dur.get(v); });
    const voci = r.voci.filter((v) => f === "tutti" || v.tipo === f).slice().reverse();
    const giorni = [];
    voci.forEach((v) => { const g = dataRoma(v.il); let x = giorni[giorni.length - 1]; if (!x || x.g !== g) { x = { g, l: [] }; giorni.push(x); } x.l.push(v); });
    const riga = (v) => `<div class="el" style="cursor:default"><div class="cosa"><b>${oraRoma(v.il)} · ${h(v.nome)} ${v.tipo === "luce" ? (v.on ? "accesa" : "spenta") : v.on ? "acceso" : "spento"}</b>
      <span class="small muted">${h(v.perche || "")}${v.on && v.modo ? ` · ${h(v.modo)}` : ""}${v.on && v.temp != null ? ` · ${String(v.temp).replace(".", ",")} °C` : ""}${!v.on && v.tipo === "riscaldamento" && v.temp != null ? ` · ${String(v.temp).replace(".", ",")} °C nel box` : ""}${!v.on && dur.has(v) ? ` · ${v.tipo === "luce" ? "accesa" : "acceso"} per ${durataTesto(dur.get(v))}` : ""}</span></div>
      <span class="badge ${v.on ? (v.tipo === "riscaldamento" ? "warn" : "ok") : ""}">${v.on ? (v.tipo === "riscaldamento" ? "🔥 ON" : v.tipo === "luce" ? "💡 ON" : "❄️ ON") : "OFF"}</span></div>`;
    const prec = addMesiIso(`${mese}-01`, -1).slice(0, 7), succ = addMesiIso(`${mese}-01`, 1).slice(0, 7);
    return `<div class="riga tra" style="flex-wrap:nowrap"><button class="btn sm" data-act="logMese" data-m="${prec}" aria-label="Mese prima">‹</button><b>${h(meseLungo(mese))}</b><button class="btn sm" data-act="logMese" data-m="${succ}" ${succ > oggi().slice(0, 7) ? "disabled" : ""} aria-label="Mese dopo">›</button></div>
      <div class="filtri">${[["tutti", "Tutti"], ["riscaldamento", "Riscaldamento"], ["clima", "Condizionatori"], ["luce", "Luce distributore"]].map(([k, n]) => `<button class="btn sm" data-act="logFiltro" data-f="${k}" aria-pressed="${k === f}">${n}</button>`).join("")}</div>
      ${Object.keys(tot).length ? `<div class="card" style="gap:4px"><h3 style="margin:0">Accesi nel mese</h3>${Object.entries(tot).sort((a, b) => b[1] - a[1]).map(([n, ms]) => `<div class="riga tra small"><span>${h(n)}</span><b>${durataTesto(ms)}</b></div>`).join("")}</div>` : ""}
      ${giorni.length ? giorni.map((x) => `<h3 style="margin:12px 0 6px">${h(giornoLungo(x.g))}</h3><div class="lista">${x.l.map(riga).join("")}</div>`).join("") : '<p class="vuoto">Nessuna accensione registrata in questo mese.</p>'}
      <p class="small muted">Si registra ogni accensione e spegnimento: da Riscaldamento Box, dalle accensioni manuali o programmate, dall'automatico dei condizionatori e della luce del distributore, dallo spegnimento delle 21 e anche a mano (telecomando, app ConnectLife, Shelly). Per la luce del distributore si registrano i comandi dati dall'app. Lo storico non si cancella.</p>`;
  },
};
azioni.logMese = (el) => { S.cache.logMese = el.dataset.m; S.cache.logImp = null; vai("logImpianti"); };
azioni.logFiltro = (el) => { S.cache.logFiltro = el.dataset.f; ridisegna(); };
