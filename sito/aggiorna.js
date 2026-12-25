// GrossBox App – aggiornamento automatico dell'app iPhone con i file dentro.
// L'app parte subito con i file che ha (dentro l'app o scaricati l'ultima volta). In sottofondo guarda su
// www.grossbox.app se c'è una versione nuova: se sì scarica tutti i file collegati in una cartella del telefono
// e la usa dall'apertura successiva (il cambio lo fa lo script all'inizio di index.html).
// Se la versione nuova non riesce ad aprirsi due volte di fila si torna da soli ai file dentro l'app.
// Nel browser, e nelle versioni dell'app che caricano il sito, non fa nulla (window.GB_LOCALE non c'è).
const SITO = "https://www.grossbox.app";
const C = window.Capacitor;
const nat = (p, m, a) => C.nativePromise(p, m, a || {});
const ha = (n) => { try { return !!(C && typeof C.nativePromise === "function" && C.isPluginAvailable && C.isPluginAvailable(n)); } catch (e) { return false; } };
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch (e) { /* niente */ } },
};
export const appLocale = () => !!window.GB_LOCALE;

// la versione partita bene: azzera i tentativi (lo script di avvio conta le aperture non riuscite)
export function aperturaRiuscita() {
  if (!appLocale()) return;
  ls.set("gbAggOk", window.GB_LOCALE);
  ls.set("gbAggAvvii", null);
}

// riferimenti ai file del sito dentro un testo (index.html, moduli JS, pagine): "/core.js?v=…", "https://www.grossbox.app/guida.html"
export function riferimenti(t) {
  const out = new Set();
  const re = /["'(](?:https:\/\/www\.grossbox\.app)?(\/[\w.\-\/]+\.(?:js|css|json|html))(?:\?[^"'()\s<>]*)?["')]/g;
  let m;
  while ((m = re.exec(t))) { if (!m[1].startsWith("//")) out.add(m[1]); }
  return [...out];
}
// index.html scaricato: si segna che sono file dell'app (GB_LOCALE = versione)
export function marca(t, v) {
  const tag = `<script>window.GB_LOCALE=${JSON.stringify(v)};</script>`;
  return t.replace(/<meta charset="utf-8">/i, (x) => x + "\n" + tag);
}
async function scarica(p) {
  const r = await nat("CapacitorHttp", "request", { url: `${SITO}${p}${p.includes("?") ? "&" : "?"}nc=${Date.now()}`, method: "GET", responseType: "text", headers: { "Cache-Control": "no-cache" } });
  if (r && r.status === 404 && p !== "/index.html") return null; // pagina che non c'è più: si salta
  // i file .json arrivano già trasformati in oggetto dal telefono: si riportano a testo
  const dati = r && r.data && typeof r.data === "object" ? JSON.stringify(r.data) : r && r.data;
  if (!r || r.status !== 200 || typeof dati !== "string" || !dati) {
    // solo index.html, i moduli JS e i fogli di stile sono indispensabili: le altre pagine si saltano
    if (p === "/index.html" || /\.(js|css)$/.test(p)) throw new Error(`${p}: ${r && r.status}`);
    return null;
  }
  return dati;
}

let inCorso = false;
export async function controllaAggiornamento() {
  if (inCorso || !appLocale() || !ha("Filesystem") || !ha("WebView") || !ha("CapacitorHttp")) return null;
  inCorso = true;
  try {
    const idx = await scarica("/index.html");
    const m = idx.match(/\/app\.js\?v=([\w-]+)/);
    if (!m) return null;
    const v = m[1];
    if (v === window.GB_LOCALE || v === ls.get("gbAggPronto") || v === ls.get("gbAggNo")) return null;
    // tutti i file collegati, partendo da index.html (massimo 60)
    const testi = { "/index.html": idx }, coda = riferimenti(idx), visti = new Set(["/index.html"]);
    while (coda.length) {
      const p = coda.shift();
      if (visti.has(p)) continue;
      visti.add(p);
      if (visti.size > 60) throw new Error("troppi file");
      const t = await scarica(p);
      if (t == null) continue;
      testi[p] = t;
      if (/\.(js|html)$/.test(p)) riferimenti(t).forEach((r) => { if (!visti.has(r)) coda.push(r); });
    }
    // controllo: ci sono tutti i moduli che index.html e app.js chiedono, con la stessa versione
    if (!testi["/app.js"] || !testi["/core.js"]) throw new Error("file mancanti");
    // iPhone: la cartella deve stare in Library/NoCloud/ionic_built_snapshots, l'unico posto da cui l'app riparte
    // con la versione scaricata anche dopo essere stata chiusa (iOS ricorda solo il nome della cartella)
    const android = C.getPlatform && C.getPlatform() === "android";
    const dir = android ? "DATA" : "LIBRARY";
    const base = android ? "gbweb" : "NoCloud/ionic_built_snapshots";
    const cartella = `${base}/${v}`;
    try { await nat("Filesystem", "rmdir", { path: cartella, directory: dir, recursive: true }); } catch (e) { /* non c'era */ }
    for (const [p, t] of Object.entries(testi)) {
      await nat("Filesystem", "writeFile", { path: cartella + p, data: p === "/index.html" ? marca(t, v) : t, directory: dir, encoding: "utf8", recursive: true });
    }
    const u = await nat("Filesystem", "getUri", { path: cartella, directory: dir });
    const percorso = decodeURIComponent(String(u.uri || "").replace(/^file:\/\//, "")).replace(/\/$/, "");
    if (!percorso) throw new Error("cartella");
    // pronta: si usa dall'apertura successiva. Si tiene solo l'ultima versione scaricata.
    const prima = ls.get("gbAggPronto");
    ls.set("gbAggPronto", v);
    ls.set("gbAggPercorso", percorso);
    ls.set("gbAggSotto", window.GB_BUNDLE_V || ls.get("gbAggSotto") || "");
    ls.set("gbAggAvvii", null);
    if (prima && prima !== v && prima !== window.GB_LOCALE) {
      for (const b of [base, "gbweb"]) { try { await nat("Filesystem", "rmdir", { path: `${b}/${prima}`, directory: dir, recursive: true }); } catch (e) { /* niente */ } }
    }
    return v;
  } catch (e) {
    ls.set("gbAggErrore", `${new Date().toISOString()} ${(e && e.message) || e}`); // per capire, se serve, perché non si aggiorna
    return null;
  } finally {
    inCorso = false;
  }
}
