// GrossBox App – parte pubblica: benvenuto, accesso, registrazione, lezione di prova.
import { S, api, h, schermi, azioni, moduliInvio, vai, toast, salvaToken, salvaArea, padFirma, giornoBreve, numGiorno, giornoLungo, oggi, popup, chiudiPopup, apriFile, LOGO, htmlNews, htmlDocumento, eMinorenne, conGenitore, genitoreDaForm, htmlCampiGenitore, collegaResidenzaGenitore, collegaCampiDoc, bioPresente, bioInfo, bioNome, bioAccedi, sessoDaCf, htmlSenzaCf } from "/core.js?v=20261224i";
import { avvia } from "/app.js?v=20261224i";
import { htmlEventiHome, htmlTestataReg, scriviPettorale, ricordaGara } from "/evento.js?v=20261224i";

schermi.home = {
  titolo: "", nav: false,
  carica: async () => {
    await Promise.all([
      api("news", { home: true }).then((r) => { S.cache.newsHome = r.news || []; }).catch(() => { S.cache.newsHome = []; }),
      api("gareAperte").then((r) => { S.cache.gareHome = r.gare || []; }).catch(() => { S.cache.gareHome = []; }),
    ]);
  },
  html: () => `<section class="hero"><img src="${LOGO}" alt="GrossBox" width="280" height="174">
      <h1>GrossBox App</h1><p>Prenota le classi, gestisci il tuo abbonamento e paga online in un attimo.</p></section>
    ${htmlEventiHome(S.cache.gareHome)}
    <div class="stack">
      ${btnBio()}
      <button class="btn ${btnBio() || (S.cache.gareHome || []).length ? "" : "pri"} full" data-act="vai" data-to="login">Accedi${btnBio() ? " con email e password" : ""}</button>
      <button class="btn full" data-act="vai" data-to="accessoAppPalestre">Accesso utente già registrato in AppPalestre</button>
      <button class="btn full" data-act="regNormale">Registrati</button>
      <button class="btn ghost full" data-act="vai" data-to="prova">${dropinAttivo() ? "Prenota un drop-in" : "Prenota una lezione di prova"}</button>
    </div>
    <p class="center small muted" style="margin-top:12px">Sei del team? <button class="link" data-act="vai" data-to="loginStaff">Accesso staff</button></p>
    ${(S.cache.newsHome || []).length ? `<h3 style="margin-bottom:0">News dal box</h3><div class="listaNews">${htmlNews(S.cache.newsHome)}</div>` : ""}`,
};

// evento scelto (evento.js): stessa registrazione degli utenti, poi si apre la gara con la categoria già scelta.
// Chi ha già l'account accede: la gara si apre lo stesso appena entrato.
S.regGara = (gara) => {
  Object.assign(R, { passo: 1, dati: {}, consensi: {}, password: "", minore: false, genitore: null, gara, prova: null });
  vai("registrati");
};
azioni.regNormale = () => {
  if (R.gara || R.prova) Object.assign(R, { passo: 1, gara: null, prova: null });
  try { localStorage.removeItem("gb-gara-dopo"); } catch (e) { /* niente */ }
  vai("registrati");
};
// accesso rapido con Face ID / impronta (solo app, se attivato dal Profilo)
function btnBio() {
  const i = bioPresente() && bioInfo();
  return i ? `<button class="btn pri full" data-act="accediBio">Accedi con ${h(bioNome(i.tipo))}${i.nome ? ` come ${h(i.nome)}` : ""}</button>` : "";
}
azioni.accediBio = async (el) => {
  el.disabled = true;
  try {
    const r = await bioAccedi();
    salvaToken(r.token);
    S.bioSbloccato = true;
    await avvia();
  } catch (e) {
    el.disabled = false;
    if (e && e.message && !/cancel|annull/i.test(e.message)) toast(e.message, true);
    if (e && e.codice === "BIO") vai(S.schermo || "home");
  }
};
function htmlLogin(staff) {
  return `${btnBio()}<div class="card"><h2>${staff ? "Accesso staff" : "Accedi"}</h2>
    <form class="form" data-form="${staff ? "loginStaff" : "login"}" autocomplete="on">
      <label class="campo">Email<input type="email" name="email" autocomplete="username" inputmode="email" required></label>
      <label class="campo">Password<input type="password" name="password" autocomplete="current-password" required></label>
      <p class="errore" role="alert"></p>
      <button class="btn pri full" type="submit">Entra</button>
    </form>
    <p class="center"><button class="link" data-act="vai" data-to="primoAccesso">Primo accesso o password dimenticata?</button></p></div>
    ${staff ? "" : `<button class="btn full" data-act="vai" data-to="accessoAppPalestre">Accesso utente già registrato in AppPalestre</button>
    <p class="center small muted">Non hai un account? <button class="link" data-act="vai" data-to="registrati">Registrati</button></p>`}`;
}
schermi.login = { titolo: "Accedi", nav: false, indietro: "home", html: () => htmlLogin(false) };
schermi.loginStaff = { titolo: "Staff", nav: false, indietro: "home", html: () => htmlLogin(true) };
schermi.primoAccesso = {
  titolo: "Primo accesso", nav: false, indietro: "login",
  html: () => `<div class="card"><h2>Primo accesso o password dimenticata</h2>
    <p class="muted">Se arrivi da App Palestre il tuo account è già pronto. Scrivi l'email che usi in palestra: ti mandiamo una password temporanea, valida 30 minuti. Al primo accesso ne sceglierai una tua.</p>
    <form class="form" data-form="primoAccesso">
      <label class="campo">Email<input type="email" name="email" autocomplete="username" inputmode="email" required></label>
      <p class="errore" role="alert"></p>
      <button class="btn pri full" type="submit">Mandami la password</button>
    </form></div>`,
};
// Soci già iscritti in App Palestre: l'account c'è già, basta farsi mandare una password temporanea
schermi.accessoAppPalestre = {
  titolo: "Da App Palestre", nav: false, indietro: "home",
  html: () => `<div class="card"><h2>Accesso utente già registrato in AppPalestre</h2>
    <p class="muted">Il tuo account GrossBox è già pronto con i dati di App Palestre. Scrivi la tua email: ti mandiamo una password temporanea, valida 30 minuti. Al primo accesso ne sceglierai una tua.</p>
    <form class="form" data-form="primoAccesso">
      <label class="campo">Email<input type="email" name="email" autocomplete="username" inputmode="email" required></label>
      <label class="check"><input type="checkbox" name="stessaEmail" required><span>Utilizzare la stessa mail che hai utilizzato in App Palestre. Se non la ricordi, accedi ad App Palestre, clicca in alto a sinistra e sotto al tuo nome troverai la mail con la quale sei registrato.</span></label>
      <p class="errore" role="alert"></p>
      <button class="btn pri full" type="submit">Mandami la password</button>
    </form></div>`,
};
// admin: dopo la password il server manda un codice di 6 cifre e risponde "CODICE"
let inAttesaCodice = null;
async function entra(dati, area) {
  let r;
  try { r = await api("login", { email: dati.email, password: dati.password, area, codice: dati.codice || "" }); } catch (e) {
    if (e.codice !== "CODICE" || dati.codice) throw e;
    inAttesaCodice = { email: dati.email, password: dati.password, area };
    return chiediCodice(e.message);
  }
  inAttesaCodice = null;
  chiudiPopup();
  salvaToken(r.token);
  salvaArea(area === "staff" ? "staff" : "socio");
  S.bioSbloccato = true;
  await avvia();
}
function chiediCodice(testo) {
  popup({
    titolo: "Codice di accesso",
    corpo: `<form class="form" data-form="codiceAdmin"><p style="margin:0">${h(testo)}</p>
      <label class="campo">Codice<input type="text" name="codice" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" maxlength="7" required style="font-size:24px;letter-spacing:.2em;text-align:center"></label>
      <p class="errore" role="alert"></p><button class="btn pri full" type="submit">Entra</button>
      <button class="btn ghost full" type="button" data-act="altroCodice">Mandami un altro codice</button>
      <p class="tiny muted" style="margin:0">Non arriva? Controlla lo spam. Un nuovo codice si può chiedere dopo un minuto.</p></form>`,
  });
  setTimeout(() => { const i = document.querySelector('#velo input[name="codice"]'); if (i) i.focus(); }, 300);
}
moduliInvio.codiceAdmin = (f, d) => { if (!inAttesaCodice) throw new Error("Torna ad Accedi e riscrivi la password."); return entra({ ...inAttesaCodice, codice: d.codice }, inAttesaCodice.area); };
azioni.altroCodice = async (el) => {
  if (!inAttesaCodice) return;
  el.disabled = true;
  try { await entra(inAttesaCodice, inAttesaCodice.area); toast("Controlla email e notifiche"); } catch (e) { el.disabled = false; toast(e.message, true); }
};
moduliInvio.login = (f, d) => entra(d, "socio");
moduliInvio.loginStaff = (f, d) => entra(d, "staff");
moduliInvio.primoAccesso = async (f, d) => {
  await api("primoAccesso", { email: d.email });
  popup({
    titolo: "Controlla la tua email",
    corpo: `<p>Se <b>${h(d.email)}</b> è registrata ti abbiamo mandato una password temporanea, valida 30 minuti. Controlla anche la cartella spam.</p><p class="small muted">Entra con l'email e quella password: subito dopo ne sceglierai una tua.</p>`,
    piede: '<button class="btn pri full" data-act="vai" data-to="login">Vai ad Accedi</button>',
  });
};

// ── Registrazione in 4 passi (5 per i minorenni: dopo la residenza si chiedono i dati del genitore, passo 5) ──
const R = { passo: 1, dati: {}, consensi: {}, firma: null, minore: false, genitore: null, gara: null, prova: null };
// Fino al 6/1/2027 chi non è iscritto prenota un drop-in (ingresso singolo) al posto della lezione di prova; dal 7/1 torna la prova.
const DROPIN_FINO = "2027-01-06";
const DROPIN_OPEN = ["2026-12-31"];   // giorni in cui il drop-in vale anche per l'OpenGym (come sul server)
const dropinAttivo = () => oggi() <= DROPIN_FINO;
const eDropin = () => !!(R.prova && R.prova.dropin);
const ordinePassi = () => (R.minore ? [1, 2, 5, 3, 4] : [1, 2, 3, 4]);
function passi(n) { const o = ordinePassi(), i = o.indexOf(n) + 1; return `<div class="passi" aria-label="Passo ${i} di ${o.length}">${o.map((x, j) => `<span class="${j < i ? "fatto" : ""}"></span>`).join("")}</div>`; }
const v = (k) => h(R.dati[k] || "");
schermi.registrati = {
  get titolo() { return R.gara ? "Iscrizione all'evento" : R.prova ? (eDropin() ? "Drop-in" : "Lezione di prova") : "Registrazione"; },
  nav: false, indietro: "home",
  carica: async () => { if (!S.info) S.info = await api("info"); },
  html: () => {
    const p = R.passo;
    const prova = R.prova ? `<div class="avviso info"><div>${eDropin() ? "🎟️ Drop-in" : "🏋️ Lezione di prova"}: <b>${h(R.prova.tipo)}</b> – ${h(giornoLungo(R.prova.data))} alle ${h(R.prova.ora)}${p === 1 ? `<br>Per allenarti ti chiediamo gli stessi dati dell'iscrizione: firmi il regolamento e lo scarico di responsabilità, e scegli una password. ${eDropin() ? "Il drop-in costa 15 € e si paga con carta dall'app, subito dopo la registrazione: a pagamento fatto la classe è prenotata." : "Se dopo la prova vuoi continuare, entri con email e password e trovi già tutto pronto."}<br><button class="link" data-act="vai" data-to="prova">Cambia classe</button>` : ""}</div></div>` : "";
    const testata = (n) => (R.gara ? htmlTestataReg(R.gara, R.dati, ordinePassi(), n) : passi(n));
    if (p === 1) return `${testata(1)}${prova}<div class="card"><h2>I tuoi dati</h2>
      <p class="small muted">Iscrivi un figlio minorenne? Inserisci qui i dati del ragazzo o della ragazza: dopo ti chiediamo quelli del genitore, che firmerà i moduli.</p>
      <form class="form" data-form="reg1">
        <label class="campo">Nome<input type="text" name="nome" autocomplete="given-name" required value="${v("nome")}"></label>
        <label class="campo">Cognome<input type="text" name="cognome" autocomplete="family-name" required value="${v("cognome")}"></label>
        <label class="campo">Sesso<select name="sesso"><option value="">Scegli…</option><option value="M" ${v("sesso") === "M" ? "selected" : ""}>Uomo</option><option value="F" ${v("sesso") === "F" ? "selected" : ""}>Donna</option></select></label>
        <label class="campo">Data di nascita<input type="date" name="dataNascita" required value="${v("dataNascita")}" max="${oggi()}"></label>
        <label class="campo">Luogo di nascita<input type="text" name="luogoNascita" required value="${v("luogoNascita")}"></label>
        <label class="campo">Codice fiscale<input type="text" name="codiceFiscale" class="maiusc" maxlength="16" autocapitalize="characters" autocomplete="off" spellcheck="false" ${R.dati.senzaCf ? 'disabled placeholder="Non richiesto"' : "required"} value="${v("codiceFiscale")}"></label>
        ${htmlSenzaCf("codiceFiscale", "senzaCf", R.dati.senzaCf)}
        <label class="campo">Cellulare <small>(${R.prova ? (eDropin() ? "per contattarti per il drop-in" : "per contattarti per la prova") : "per le conferme su WhatsApp"})</small><input type="tel" name="telefono" inputmode="tel" autocomplete="tel" ${R.prova ? "required" : ""} value="${v("telefono")}"></label>
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit">Avanti</button>
      </form></div>`;
    if (p === 2) return `${testata(2)}${prova}<div class="card"><h2>Residenza e accesso</h2>
      <form class="form" data-form="reg2">
        <label class="campo">Via e numero civico<input type="text" name="via" autocomplete="address-line1" required value="${v("via")}"></label>
        <label class="campo">Città<input type="text" name="citta" autocomplete="address-level2" required value="${v("citta")}"></label>
        <div class="riga" style="gap:10px;align-items:flex-end">
          <label class="campo" style="flex:1">CAP<input type="text" name="cap" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="postal-code" required value="${v("cap")}"></label>
          <label class="campo" style="width:96px">Provincia<input type="text" name="provincia" class="maiusc" maxlength="2" pattern="[A-Za-z]{2}" autocapitalize="characters" placeholder="PD" required value="${v("provincia")}"></label>
        </div>
        <div class="sep"></div>
        <label class="campo">Email <small>${R.minore ? "(serve per entrare e ricevere le ricevute: può essere quella del genitore)" : "(serve per entrare e ricevere le ricevute)"}</small><input type="email" name="email" inputmode="email" autocomplete="email" required value="${v("email")}"></label>
        <label class="campo">Password <small>(almeno 8 caratteri${R.prova ? (eDropin() ? ": ti serve per entrare nell'app" : ": ti serve per entrare se dopo la prova vuoi continuare") : ""})</small><input type="password" name="password" minlength="8" autocomplete="new-password" required></label>
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit">Avanti</button>
        <button class="btn ghost full" type="button" data-act="regIndietro">Indietro</button>
      </form></div>`;
    if (p === 5) return `${testata(5)}<div class="card"><h2>Genitore o tutore</h2>
      <p class="small muted">${h(R.dati.nome || "L'atleta")} è minorenne: servono i dati del genitore o tutore, che firmerà il regolamento e lo scarico di responsabilità per il minore.</p>
      <form class="form" data-form="reg5" id="formGen">${htmlCampiGenitore(R.genitore || {}, !R.genitore || R.genitore.stessaRes !== false)}
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit">Avanti</button>
        <button class="btn ghost full" type="button" data-act="regIndietro">Indietro</button>
      </form></div>`;
    if (p === 3) {
      const pr = S.info.privacy;
      return `${testata(3)}<div class="card"><h2>Privacy</h2>
      <div class="testo-lungo">${pr ? h(pr.testo || "Informativa in allegato.") : "L'informativa privacy sarà pubblicata a breve dallo staff."}</div>
      ${pr && pr.pdf ? '<button class="btn sm" data-act="apriDocPdf" data-tipo="privacy">Apri l\'informativa (PDF)</button>' : ""}
      <form class="form" data-form="reg3">
        <label class="check"><input type="checkbox" name="datiPersonali" ${R.consensi.datiPersonali ? "checked" : ""} required><span>Acconsento al trattamento dei dati personali per iscrizione, tesseramento e gestione dell'abbonamento <b>(obbligatorio)</b></span></label>
        <label class="check"><input type="checkbox" name="datiSanitari" ${R.consensi.datiSanitari ? "checked" : ""} required><span>Acconsento al trattamento dei dati sanitari (certificato medico) <b>(obbligatorio)</b></span></label>
        <label class="check"><input type="checkbox" name="comunicazioni" ${R.consensi.comunicazioni ? "checked" : ""}><span>Voglio ricevere comunicazioni su eventi e promozioni via WhatsApp ed email (facoltativo)</span></label>
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit">Avanti</button>
        <button class="btn ghost full" type="button" data-act="regIndietro">Indietro</button>
      </form></div>`;
    }
    const reg = S.info.regolamento, min = S.info.minori;
    const datiMin = conGenitore(R.dati, R.genitore);
    return `${testata(4)}<div class="card"><h2>Regolamento e firma</h2>
      <p class="small muted">${R.minore ? "Abbiamo già inserito nei moduli i dati del minore e del genitore. Il genitore o tutore legge fino in fondo e firma con il dito: la firma vale per il regolamento e per lo scarico del minore." : "Abbiamo già inserito i tuoi dati nei moduli. Leggi fino in fondo, poi firma con il dito: la firma vale per tutte le sezioni."}</p>
      <div class="testo-lungo doc" id="testoReg">${reg ? (reg.testo ? htmlDocumento(reg.testo, R.dati) : "Regolamento in allegato.") : "Il regolamento della struttura sarà pubblicato a breve dallo staff."}</div>
      ${reg && reg.pdf ? '<button class="btn sm" data-act="apriDocPdf" data-tipo="regolamento">Apri il regolamento (PDF)</button>' : ""}
      <form class="form" data-form="reg4">
        <label class="check"><input type="checkbox" name="accetta" id="accettaReg" ${reg && reg.testo && reg.testo.length > 600 ? "disabled" : ""} required><span>Ho letto e accetto il regolamento della struttura</span></label>
        ${R.minore && min ? `<h3 style="margin:8px 0 0">Scarico di responsabilità per il minore</h3>
        <div class="testo-lungo doc" id="testoMin">${min.testo ? htmlDocumento(min.testo, datiMin) : "Modulo in allegato."}</div>
        ${min.pdf ? '<button class="btn sm" type="button" data-act="apriDocPdf" data-tipo="minori">Apri il modulo (PDF)</button>' : ""}
        <fieldset class="stack" style="border:0;padding:0;margin:0"><legend class="small" style="margin-bottom:6px">Utilizzo delle immagini del minore (foto e video del box)</legend>
          <label class="check"><input type="radio" name="immaginiMinore" value="AUTORIZZO" required><span>Autorizzo</span></label>
          <label class="check"><input type="radio" name="immaginiMinore" value="NON AUTORIZZO"><span>Non autorizzo</span></label></fieldset>
        <label class="check"><input type="checkbox" name="accettaMinori" required><span>Come ${h((R.genitore && R.genitore.qualita) || "genitore")}, ho letto e accetto lo scarico di responsabilità per il minore</span></label>` : ""}
        <div><div class="firma-box" id="firma"><canvas></canvas><div class="segno"></div><div class="lbl">${R.minore ? "Firma del genitore o tutore" : "Firma qui"}</div></div>
          <button class="link" type="button" data-act="cancellaFirma">Cancella e rifai</button></div>
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit" id="btnCompleta">${R.prova ? (eDropin() ? "Completa e paga il drop-in" : "Completa e prenota la prova") : R.gara ? "Completa e vai all'iscrizione" : "Completa registrazione"}</button>
        <button class="btn ghost full" type="button" data-act="regIndietro">Indietro</button>
      </form></div>`;
  },
  dopo: () => {
    // il pettorale si riempie mentre si scrive il nome
    if (R.passo === 1 && R.gara) { const f = document.querySelector('form[data-form="reg1"]'); if (f) f.addEventListener("input", (e) => { if (e.target.name === "nome" || e.target.name === "cognome") scriviPettorale(`${f.elements.nome.value} ${f.elements.cognome.value}`); }); }
    if (R.passo === 5) collegaResidenzaGenitore(document.getElementById("formGen"));
    if (R.passo !== 4) return;
    R.pad = padFirma(document.getElementById("firma"));
    collegaCampiDoc(document.querySelector('form[data-form="reg4"]'), document.getElementById("testoMin"));
    const t = document.getElementById("testoReg"), c = document.getElementById("accettaReg");
    if (t && c && c.disabled) {
      const sblocca = () => { if (t.scrollTop + t.clientHeight >= t.scrollHeight - 30) c.disabled = false; };
      t.addEventListener("scroll", sblocca); sblocca();
    }
  },
};
azioni.regIndietro = () => { const o = ordinePassi(); R.passo = o[Math.max(0, o.indexOf(R.passo) - 1)]; vai("registrati"); };
azioni.cancellaFirma = () => R.pad && R.pad.pulisci();
azioni.apriDocPdf = (el) => {
  const d = S.info && S.info[el.dataset.tipo];
  if (d && d.pdf) apriFile(d.pdf, el.dataset.tipo);
};
moduliInvio.reg1 = (f, d) => {
  d.senzaCf = !!d.senzaCf;
  if (d.senzaCf) d.codiceFiscale = "";
  else if (!/^[A-Z0-9]{16}$/.test(d.codiceFiscale || "")) throw new Error("Il codice fiscale ha 16 caratteri.");
  if (!d.sesso) d.sesso = sessoDaCf(d.codiceFiscale);
  if (!d.sesso) throw new Error("Indica il sesso.");
  Object.assign(R.dati, d); R.minore = eMinorenne(d.dataNascita); if (!R.minore) R.genitore = null; R.passo = 2; vai("registrati");
};
moduliInvio.reg2 = (f, d) => { R.password = d.password; delete d.password; d.provincia = String(d.provincia || "").toUpperCase(); Object.assign(R.dati, d); R.passo = R.minore ? 5 : 3; vai("registrati"); };
moduliInvio.reg5 = (f, d) => {
  const g = genitoreDaForm(d);
  if (!g.senzaCf && !/^[A-Z0-9]{16}$/.test(g.codiceFiscale)) throw new Error("Il codice fiscale del genitore ha 16 caratteri.");
  if (g.codiceFiscale && g.codiceFiscale === R.dati.codiceFiscale) throw new Error("Il codice fiscale del genitore deve essere diverso da quello del minore.");
  if (eMinorenne(g.dataNascita)) throw new Error("Chi firma come genitore o tutore deve essere maggiorenne.");
  const stessaRes = !!d.gStessaRes;
  if (stessaRes) Object.assign(g, { via: R.dati.via, citta: R.dati.citta, cap: R.dati.cap, provincia: R.dati.provincia });
  R.genitore = { ...g, stessaRes }; R.passo = 3; vai("registrati");
};
moduliInvio.reg3 = (f, d) => {
  R.consensi = { datiPersonali: !!d.datiPersonali, datiSanitari: !!d.datiSanitari, comunicazioni: !!d.comunicazioni };
  R.passo = 4; vai("registrati");
};
moduliInvio.reg4 = async (f, d) => {
  if (!d.accetta) throw new Error("Devi accettare il regolamento.");
  if (R.pad.vuota()) throw new Error("Manca la firma.");
  const extra = {};
  if (R.minore) {
    if (!d.immaginiMinore) throw new Error("Indica se autorizzi l'utilizzo delle immagini del minore.");
    if (!d.accettaMinori) throw new Error("Il genitore deve accettare lo scarico di responsabilità per il minore.");
    const { stessaRes, ...genitore } = R.genitore || {};
    Object.assign(extra, { genitore, accettaMinori: true, immaginiMinore: d.immaginiMinore === "AUTORIZZO" });
  }
  if (R.gara) extra.garaId = R.gara.id;
  const eraDropin = eDropin();
  const scelta = R.prova ? { tipo: R.prova.tipo, quando: `${giornoLungo(R.prova.data)} alle ${R.prova.ora}` } : null;
  if (R.prova) extra.prova = { slotId: R.prova.slot, data: R.prova.data, dropin: eraDropin };
  const r = await api("registra", { dati: R.dati, password: R.password, consensi: R.consensi, accettaRegolamento: true, firma: R.pad.png(), ...extra });
  salvaToken(r.token); salvaArea("socio");
  // drop-in: la classe scelta si prenota a pagamento fatto (app.js); avvia() apre la finestra per pagare
  if (r.dropin) { try { localStorage.setItem("gb-dropin-dopo", JSON.stringify({ slotId: r.dropin.slotId, data: r.dropin.data, cent: r.dropin.cent, u: r.utente && r.utente._id, t: Date.now(), ...scelta })); } catch (e) { /* si paga dalla scheda Abbonamento */ } }
  if (r.garaId) ricordaGara(r.garaId, R.gara && R.gara.cat);
  R.passo = 1; R.dati = {}; R.password = ""; R.consensi = {}; R.minore = false; R.genitore = null; R.gara = null; R.prova = null;
  toast(r.garaId ? "Registrazione completata: conferma l'iscrizione" : "Benvenuto in GrossBox!");
  await avvia();
  if (r.prova) popup({ titolo: eraDropin ? "Drop-in" : "Lezione di prova", corpo: `<div class="avviso ok">${h(r.prova)}</div><p class="small muted">Porta scarpe da ginnastica e una borraccia. ${eraDropin ? "L'ingresso singolo si paga al box, prima della classe." : "Se dopo la prova vuoi continuare, entri con la tua email e la password che hai scelto."} Per qualsiasi cosa scrivici su WhatsApp.</p>`, piede: '<button class="btn pri full" data-act="chiudiPopup">Ok</button>' });
};

// ── Lezione di prova ──
const eOpenGym = (t) => String(t || "").toLowerCase().replace(/[^a-z]/g, "").includes("opengym");
schermi.prova = {
  get titolo() { return dropinAttivo() ? "Drop-in" : "Lezione di prova"; }, nav: false, indietro: "home", chiaveGiorno: "provaGiorno",
  carica: async () => { S.cache.provaPal = await api("palinsesto", { dal: oggi(), giorni: 7 }); if (!S.cache.provaGiorno) S.cache.provaGiorno = oggi(); },
  html: () => {
    const dropin = dropinAttivo();
    const pal = S.cache.provaPal.giorni.filter((x) => !dropin || x.data <= DROPIN_FINO);
    const g = pal.find((x) => x.data === S.cache.provaGiorno) || pal[0];
    // per la prova si può scegliere qualsiasi classe dei prossimi giorni, tranne l'OpenGym (che nei giorni scelti vale per il drop-in)
    const open = dropin && DROPIN_OPEN.includes(g.data);
    const classi = g.classi.filter((c) => !c.passata && !c.bloccata && !c.annullata && (open || !eOpenGym(c.tipo)));
    return `<p class="muted">${dropin ? "Drop-in delle feste: scegli la classe a cui vuoi partecipare. Costa 15 € e si paga con carta dall'app dopo la registrazione." : "Scegli la classe: la prima lezione è gratuita."}</p>
      ${open && classi.some((c) => eOpenGym(c.tipo)) ? `<div class="avviso info"><div>Oggi puoi scegliere anche l'<b>OpenGym</b>: ti alleni in autonomia, senza lezione del coach.</div></div>` : ""}
      <div class="giorni" role="group" aria-label="Giorno">${pal.map((x) => `<button class="giorno" data-act="provaGiorno" data-d="${x.data}" aria-pressed="${x.data === g.data}"><small>${giornoBreve(x.data)}</small><b>${numGiorno(x.data)}</b></button>`).join("")}</div>
      <h3>${h(giornoLungo(g.data))}</h3>
      ${g.chiusura ? `<div class="avviso info">Box chiuso: ${h(g.chiusura)}</div>` : !classi.length ? '<p class="vuoto">Nessuna classe disponibile in questo giorno.</p>' :
      classi.map((c) => {
        const liberi = c.posti - c.prenotati;
        return `<div class="classe"><div class="barra" style="background:${h(c.colore)}"></div>
        <div class="info"><span class="ora">${h(c.ora)}</span><span class="tipo">${h(c.tipo)}</span><span class="posti ${liberi <= 0 ? "zero" : liberi <= 3 ? "pochi" : ""}">${liberi <= 0 ? "Completa" : `${liberi} posti liberi`}${c.coach ? ` · ${h(c.coach)}` : ""}</span></div>
        <div class="azione"><button class="btn pri sm" data-act="provaScegli" data-slot="${c.slotId}" data-data="${c.data}" data-ora="${h(c.ora)}" data-tipo="${h(c.tipo)}" ${liberi <= 0 ? "disabled" : ""}>Scegli</button></div></div>`;
      }).join("")}`;
  },
};
azioni.provaGiorno = (el) => { S.cache.provaGiorno = el.dataset.d; vai("prova"); };
azioni.provaScegli = (el) => {
  const c = el.dataset;
  S.cache.provaScelta = c;
  // dal 13/12/2026 la prova chiede la registrazione completa (dati, privacy, regolamento e scarico firmati, password)
  const giaDati = R.prova && R.passo > 1;
  Object.assign(R, { prova: { slot: c.slot, data: c.data, ora: c.ora, tipo: c.tipo, dropin: dropinAttivo() && c.data <= DROPIN_FINO }, gara: null });
  if (!giaDati) Object.assign(R, { passo: 1, dati: {}, consensi: {}, password: "", minore: false, genitore: null });
  try { localStorage.removeItem("gb-gara-dopo"); } catch (e) { /* niente */ }
  vai("registrati");
};
azioni.provaVecchia = (el) => {
  const c = el.dataset;
  popup({
    titolo: "I tuoi dati", full: true,
    corpo: `<p><b>${h(c.tipo)}</b> – ${h(giornoLungo(c.data))} alle ${h(c.ora)}</p>
      <form class="form" data-form="prova" id="formProva">
        <label class="campo">Nome<input type="text" name="nome" autocomplete="given-name" required></label>
        <label class="campo">Cognome<input type="text" name="cognome" autocomplete="family-name" required></label>
        <label class="campo">Cellulare<input type="tel" name="telefono" inputmode="tel" autocomplete="tel" required></label>
        <label class="campo">Email<input type="email" name="email" inputmode="email" autocomplete="email" required></label>
        <p class="errore" role="alert"></p>
        <button class="btn pri full" type="submit">Prenota la prova</button>
      </form>`,
  });
};
moduliInvio.prova = async (f, d) => {
  const c = S.cache.provaScelta;
  const r = await api("prova", { ...d, slotId: c.slot, data: c.data });
  chiudiPopup();
  popup({ titolo: "Fatto!", corpo: `<div class="avviso ok">${h(r.messaggio)}</div><p class="small muted">Porta scarpe da ginnastica e una borraccia. Per qualsiasi cosa scrivici su WhatsApp.</p>`, piede: '<button class="btn pri full" data-act="vai" data-to="home">Ok</button>' });
  S.cache.provaPal = null;
};

export { entra };
