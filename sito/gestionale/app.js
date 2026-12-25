import { wixRequest } from "/gestionale/js/wix/client.js";
import { subscribeMember, getMemberState, login, register, verifyEmail, logout } from "/gestionale/js/wix/member-store.js";
const MESI=["Gen","Feb","Mar","Apr","Mag","Giu","Lug","Ago","Set","Ott","Nov","Dic"];
const MESI_L=["Gennaio","Febbraio","Marzo","Aprile","Maggio","Giugno","Luglio","Agosto","Settembre","Ottobre","Novembre","Dicembre"];
const METODI=["Contanti","POS","Bonifico","PayPal","Stripe","Nexi online"];
const CONTI=["Contanti","PayPal","Conto corrente"];
const CONTO_DI={Contanti:"Contanti",PayPal:"PayPal",Bonifico:"Conto corrente",POS:"Conto corrente",Stripe:"Conto corrente","Nexi online":"Conto corrente"};
const VIEWS=[["panoramica","Panoramica"],["movimenti","Movimenti"],["conti","Conti"],["budget","Budget"],["eventi","Eventi"],["impostazioni","Impostazioni"]];
const FIRST_YEAR=2021, NOW=new Date(), CUR_YEAR=NOW.getFullYear();
const NEW_CATS=[["Contributo mensile","E"],["Vendita materiale","E"],["Vendita Cibo/Drink","E"],["Tesseramento FIPE","E"],["Personal","E"],["Drop-in","E"],["Vendita Merch","E"],["Guadagno Contest","E"],["Corsi","E"],["Sponsor","E"],["Spesa mantenimento","U"],["Acquisto materiale","U"],["Acquisto Cibo/Drink","U"],["Affitto","U"],["Affiliazione FIPE","U"],["Pubblicità","U"],["Bollette","U"],["Acquisto Merch","U"],["Spesa Contest","U"],["Compensi coach","U"],["Lavori e spogliatoi","U"],["Altro","EU"]];
const newCats=()=>NEW_CATS.map(c=>({n:c[0],k:c[1]}));
const DEF_CFG={cats:newCats(),eventi:[],saldi:{dal:CUR_YEAR+"-01-01",v:{Contanti:0,PayPal:0,"Conto corrente":0}},budget:{}};
const eur=new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR",useGrouping:"always"});
const eur0=new Intl.NumberFormat("it-IT",{style:"currency",currency:"EUR",maximumFractionDigits:0,useGrouping:"always"});
const $=id=>document.getElementById(id);
const h=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const TODAY=iso(NOW);
const dmy=s=>s?s.slice(8,10)+"/"+s.slice(5,7)+"/"+s.slice(0,4):"";
const newId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
function parseAmt(s){s=String(s).replace(/[\s€]/g,"");if(s.includes(","))s=s.replace(/\./g,"").replace(",",".");const n=Number(s);return isFinite(n)?Math.round(n*100)/100:NaN}
function signed(n){return (n>0?"+":"")+eur0.format(n)}
function pct(a,b){if(!b)return null;return Math.round((a-b)/Math.abs(b)*100)}

const S={role:"loading",uid:null,view:"panoramica",year:CUR_YEAR,months:{},loaded:new Set(),cfg:null,cfgLoaded:false,pub:null,pending:[],myPending:[],ids:{},ready:false,pubId:null,adminId:null,me:null,f:{q:"",mese:"",tipo:"",cat:"",met:"",ev:""},showAll:false,stale:false,err:""};
let app=$("app"),renderQueued=false,deferred=false;
try{const y=Number(localStorage.getItem("gb-year"));if(y>=FIRST_YEAR&&y<=CUR_YEAR+1)S.year=y}catch(e){}

function cfg(){return S.cfg||DEF_CFG}
function catsFor(t){return cfg().cats.filter(c=>c.k.includes(t)).map(c=>c.n)}
function rowsOfYear(y){let out=[];for(let m=1;m<=12;m++){const r=S.months[y+"-"+String(m).padStart(2,"0")];if(r)out=out.concat(r)}return out}
function allRows(){let out=[];for(const k in S.months)out=out.concat(S.months[k]);return out}
function years(){const ys=[];for(let y=FIRST_YEAR;y<=CUR_YEAR+1;y++)if(y<=CUR_YEAR||rowsOfYear(y).length)ys.push(y);return ys}
function sum(rows,t){let s=0;for(const r of rows)if(r.t===t)s+=r.a;return s}
function byCat(rows,t){const o={};for(const r of rows)if(r.t===t)o[r.c]=(o[r.c]||0)+r.a;return o}
function saldi(){const s=cfg().saldi,v={};CONTI.forEach(c=>v[c]=Number(s.v[c])||0);
  for(const r of allRows()){if(r.d<s.dal)continue;
    if(r.t==="R"){if(r.m in v)v[r.m]+=r.a}
    else if(r.t==="G"){if(r.m in v)v[r.m]-=r.a;if(r.m2 in v)v[r.m2]+=r.a}
    else{const c=CONTO_DI[r.m];if(c)v[c]+=r.t==="E"?r.a:-r.a}}
  return v}
function toast(msg){const d=document.createElement("div");d.textContent=msg;$("toast").appendChild(d);setTimeout(()=>d.remove(),3800)}

/* ---------- dati (Wix Data) ---------- */
const COL={libro:"GbLibro",pub:"GbPubblico",cassa:"GbCassa"};
const chains={};
function queue(key,fn){const p=(chains[key]||Promise.resolve()).then(fn,fn);chains[key]=p.catch(()=>{});return p}
async function retry(fn){for(let i=0;;i++){try{return await fn()}catch(e){const st=e&&e.status;if(i<4&&(st===429||st>=500)){await new Promise(r=>setTimeout(r,1200*(i+1)));continue}throw e}}}
async function qAll(col,filter){let out=[],offset=0;for(;;){
  const body={dataCollectionId:col,query:{filter:filter||{},sort:[{fieldName:"_createdDate",order:"ASC"}],paging:{limit:25,offset}}};
  const r=await retry(()=>wixRequest("/wix-data/v2/items/query",{method:"POST",body}));const it=(r&&r.dataItems)||[];out=out.concat(it);if(it.length<25)break;offset+=25}
  return out}
async function insItem(col,data){const r=await retry(()=>wixRequest("/wix-data/v2/items",{method:"POST",body:{dataCollectionId:col,dataItem:{data}}}));return r.dataItem.id||r.dataItem.data._id}
function updItem(col,id,data){return retry(()=>wixRequest("/wix-data/v2/items/"+id,{method:"PUT",body:{dataCollectionId:col,dataItem:{id,data:Object.assign({_id:id},data)}}}))}
function delItem(col,id){return retry(()=>wixRequest("/wix-data/v2/items/"+id,{method:"DELETE",query:{dataCollectionId:col}}))}
function writeKey(key,dati){return queue(key,async()=>{const id=S.ids[key];
  if(dati==null){if(id){await delItem(COL.libro,id);delete S.ids[key]}return}
  if(id)await updItem(COL.libro,id,{chiave:key,dati});else S.ids[key]=await insItem(COL.libro,{chiave:key,dati})})}
function writeMonth(key,rows){S.months[key]=rows;if(!rows.length)delete S.months[key];return writeKey(key,rows.length?{r:rows}:null)}
async function saveRow(row,old){
  try{const key=row.d.slice(0,7);
    if(old&&old.d.slice(0,7)!==key){const ok=old.d.slice(0,7);await writeMonth(ok,(S.months[ok]||[]).filter(r=>r.i!==old.i))}
    const cur=(S.months[key]||[]).filter(r=>r.i!==row.i);cur.push(row);cur.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
    const p=writeMonth(key,cur);render();await p;
    if(row.n&&S.pub&&!(S.pub.nomi||[]).includes(row.n)){const nomi=(S.pub.nomi||[]).concat(row.n).sort();savePub(nomi)}
    return true}
  catch(e){toast("Salvataggio non riuscito: "+((e&&e.message)||"riprova"));return false}}
async function deleteRow(row){try{const k=row.d.slice(0,7);const p=writeMonth(k,(S.months[k]||[]).filter(r=>r.i!==row.i));render();await p;toast("Movimento eliminato")}catch(e){toast("Eliminazione non riuscita")}}
function pubData(nomi){const c=cfg();return {cats:c.cats.filter(x=>x.k.includes("E")).map(x=>x.n),eventi:c.eventi,nomi:nomi||(S.pub&&S.pub.nomi)||[]}}
function savePub(nomi){const d=pubData(nomi);S.pub=d;return queue("pub",()=>updItem(COL.pub,S.pubId,{chiave:"pub",dati:d})).catch(()=>{})}
async function saveCfg(next){S.cfg=next;render();try{await writeKey("config",next);savePub()}catch(e){toast("Impostazioni non salvate: "+((e&&e.message)||"riprova"))}}
function cloneCfg(){return JSON.parse(JSON.stringify(cfg()))}
async function loadPending(){const it=await qAll(COL.cassa,S.role==="admin"?null:{_owner:S.uid});
  const l=it.map(x=>Object.assign({},x.data.dati,{_id:x.id,_by:x.data._owner}));if(S.role==="admin")S.pending=l;else S.myPending=l}
async function loadAdmin(){const it=await qAll(COL.libro,{_owner:S.uid}),months={},ids={};let c=null;
  for(const x of it){const k=x.data.chiave,d=x.data.dati;if(!k||ids[k])continue;ids[k]=x.id;
    if(k==="config")c=Object.assign(JSON.parse(JSON.stringify(DEF_CFG)),d);else if(d&&Array.isArray(d.r)&&d.r.length)months[k]=d.r}
  S.months=months;S.ids=ids;if(c)S.cfg=c;
  if(c&&c.catsV!==3){const n=cloneCfg();if(c.catsV!==2)n.cats=newCats();n.cats=n.cats.filter(x=>x.n!=="Gasolio");n.catsV=3;S.cfg=n;try{await writeKey("config",n);savePub()}catch(e){}}
  await loadPending()}
/* ---------- collegamento con l'app GrossBox: i pagamenti registrati nell'app diventano movimenti ---------- */
const GBAPP_URL="https://www.asdgrossbox.com/_functions/gbapp";
let syncInCorso=false;
async function syncApp(avviso){const g=cfg().gbapp;if(S.role!=="admin"||!g||!g.chiave||syncInCorso)return;syncInCorso=true;
  try{const res=await fetch(GBAPP_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({azione:"movimentiGestionale",chiave:g.chiave,dal:g.dal})});
    const r=await res.json();if(!r.ok)throw new Error(r.errore||"risposta non valida");
    const gia={};for(const k in S.months)for(const row of S.months[k])if(row.g)gia[row.g]=k;
    const nuove={},togli={};let nN=0,nT=0;
    for(const p of r.movimenti||[]){
      if(p.annullata){if(gia[p.id]){(togli[gia[p.id]]=togli[gia[p.id]]||new Set()).add(p.id);nT++}continue}
      if(gia[p.id]||!p.data)continue;const k=p.data.slice(0,7);
      for(const q of p.quote||[]){const n={i:newId(),d:p.data,t:"E",a:Math.round(q.cent)/100,c:q.categoria,m:METODI.includes(p.metodo)?p.metodo:"POS",by:"App GrossBox",g:p.id};
        if(p.nome)n.n=p.nome;n.x="Ricevuta "+p.ricevuta+(p.descrizione?" · "+p.descrizione:"");(nuove[k]=nuove[k]||[]).push(n)}
      if((p.quote||[]).length)nN++}
    const mesi=new Set([...Object.keys(nuove),...Object.keys(togli)]);
    for(const k of mesi){let rows=(S.months[k]||[]).filter(x=>!(togli[k]&&togli[k].has(x.g)));rows=rows.concat(nuove[k]||[]);
      rows.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);await writeMonth(k,rows)}
    const nomi=new Set((S.pub&&S.pub.nomi)||[]);let nomiNuovi=false;for(const k in nuove)for(const n of nuove[k])if(n.n&&!nomi.has(n.n)){nomi.add(n.n);nomiNuovi=true}
    if(nomiNuovi)savePub([...nomi].sort());
    S.gbSync={il:new Date(),n:nN,t:nT};render();
    if(nN||nT)toast((nN?nN+(nN===1?" pagamento":" pagamenti")+" dall'app GrossBox registrati":"")+(nN&&nT?" · ":"")+(nT?nT+(nT===1?" ricevuta annullata tolta":" ricevute annullate tolte"):""));
    else if(avviso)toast("Nessun pagamento nuovo dall'app GrossBox")}
  catch(e){S.gbSync={il:new Date(),err:(e&&e.message)||"errore"};render();if(avviso||!S.gbErrAvvisato){S.gbErrAvvisato=true;toast("App GrossBox non raggiungibile: "+((e&&e.message)||"riprova più tardi"))}}
  finally{syncInCorso=false}}
async function start(){S.err="";
  try{const pub=await qAll(COL.pub);
    if(!pub.length){S.role="setup";return render()}
    S.pubId=pub[0].id;S.pub=pub[0].data.dati||{};S.adminId=pub[0].data._owner;
    if(S.adminId===S.uid){S.role="admin";await loadAdmin()}else{S.role="collab";await loadPending()}
    S.ready=true;if(S.role==="admin")setTimeout(()=>syncApp(false),300)}
  catch(e){S.err="I dati non sono raggiungibili. "+((e&&e.message)||"");S.role="none"}
  render()}
async function becomeAdmin(){try{await insItem(COL.pub,{chiave:"pub",dati:pubData([])});await start()}catch(e){toast("Attivazione non riuscita: "+((e&&e.message)||"riprova"))}}
async function refresh(){try{await loadAdmin();render();toast("Dati aggiornati");await syncApp(true)}catch(e){toast("Aggiornamento non riuscito: "+((e&&e.message)||"riprova"))}}
function pendingList(){return S.pending.slice().sort((a,b)=>a.d<b.d?-1:1)}
function onMember(){const s=getMemberState();if(s.loading)return;
  if(!s.loggedIn){S.role="login";S.uid=null;return render()}
  if(!s.member){S.role="none";S.err="Il profilo del tuo account non è disponibile. Riprova tra qualche minuto.";return render()}
  if(S.uid===s.member.id)return;S.uid=s.member.id;S.me=s.member;S.role="loading";render();start()}

/* ---------- render ---------- */
function dataRender(){const a=document.activeElement;if(a&&app.contains(a)&&a.classList.contains("hold")){deferred=true;return}render()}
function render(){if(renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;paint()})}
function paint(){
  renderChrome();
  if(S.role==="collab"){renderCassa();return}
  if(S.role==="login"){if(!$("lg-box"))app.innerHTML=viewLogin();return}
  const a=document.activeElement,id=a&&a.id&&app.contains(a)?a.id:null;let ss=null;try{ss=id?a.selectionStart:null}catch(e){}
  app.innerHTML=S.role==="loading"?'<div class="card empty">Caricamento dei dati…</div>':S.role==="none"?viewNone():S.role==="setup"?viewSetup():viewAdmin();
  if(id){const n=$(id);if(n){n.focus();try{if(ss!=null)n.setSelectionRange(ss,ss)}catch(e){}}}
}
function renderChrome(){
  const out=S.role==="login"||S.role==="loading"?"":'<button class="btn" data-act="logout">Esci</button>',me=S.me?'<span class="muted">'+h(S.me.displayName||"")+"</span>":"";
  $("brand-sub").textContent=S.role==="collab"?"Cassa":"Gestionale";
  if(S.role!=="admin"){$("nav").innerHTML="";$("tools").innerHTML=(S.role==="login"||S.role==="loading"?"":me)+out;return}
  $("nav").innerHTML=VIEWS.map(v=>'<a href="#'+v[0]+'"'+(S.view===v[0]?' aria-current="page"':"")+">"+v[1]+"</a>").join("");
  $("tools").innerHTML='<select id="year" aria-label="Anno">'+years().map(y=>"<option"+(y===S.year?" selected":"")+">"+y+"</option>").join("")+'</select><button class="btn primary" data-act="new">Nuovo movimento</button><button class="btn" data-act="refresh">Aggiorna</button>'+out;
}
function viewNone(){return '<div class="card empty"><h2>Qualcosa non va</h2><p>'+h(S.err||"Riapri la pagina tra poco.")+'</p><div class="row" style="justify-content:center"><button class="btn primary" data-act="reload">Riprova</button></div></div>'}
function viewSetup(){return '<div class="card empty"><h2>Prima configurazione</h2><p>Il gestionale non ha ancora un amministratore. L\'amministratore vede tutto: movimenti, totali, conti, budget. Tutti gli altri account vedranno solo la Cassa.</p><p>Attiva questo account solo se sei tu a gestire la contabilità del box.</p><div class="row" style="justify-content:center"><button class="btn primary" data-act="become-admin">Attiva questo account come amministratore</button></div></div>'}
function viewLogin(){return '<section class="card" id="lg-box" style="max-width:440px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:14px"><h2>Accedi al gestionale</h2>'+
  '<form id="lg-in" class="form" autocomplete="on"><label class="full">Email<input type="email" id="li-email" autocomplete="username" required></label><label class="full">Password<input type="password" id="li-pw" autocomplete="current-password" required></label><div class="full row between"><button class="btn primary" type="submit">Accedi</button><button class="btn" type="button" data-act="lg-show" data-to="lg-up">Crea un account</button></div></form>'+
  '<form id="lg-up" class="form" hidden><label>Nome<input type="text" id="lu-nome" autocomplete="given-name" required></label><label>Cognome<input type="text" id="lu-cogn" autocomplete="family-name" required></label><label class="full">Email<input type="email" id="lu-email" autocomplete="username" required></label><label class="full">Password<input type="password" id="lu-pw" autocomplete="new-password" minlength="6" required></label><div class="full row between"><button class="btn primary" type="submit">Crea l\'account</button><button class="btn" type="button" data-act="lg-show" data-to="lg-in">Ho già un account</button></div></form>'+
  '<form id="lg-ver" class="form" hidden><p class="full note">Ti abbiamo mandato un codice via email. Scrivilo qui per confermare l\'indirizzo.</p><label class="full">Codice di verifica<input type="text" id="lv-code" inputmode="numeric" autocomplete="one-time-code" required></label><div class="full"><button class="btn primary" type="submit">Conferma</button></div></form>'+
  '<p id="lg-ok" class="note" hidden>Richiesta inviata. Potrai entrare appena chi gestisce il box approva il tuo account.</p><div class="err" id="lg-err"></div></section>'}
function showLogin(id){["lg-in","lg-up","lg-ver","lg-ok"].forEach(x=>{$(x).hidden=x!==id});$("lg-err").textContent=""}
const AUTH_ERR={invalidPassword:"Password non corretta.",invalidEmail:"Non esiste un account con questa email.",emailAlreadyExists:"Esiste già un account con questa email: accedi.",resetPassword:"Per questo account va reimpostata la password."};
async function doAuth(form,fn){const b=form.querySelector("button[type=submit]");b.disabled=true;$("lg-err").textContent="";let r;
  try{r=await fn()}catch(e){r={state:"FAILURE",error:(e&&e.message)||String(e)}}
  b.disabled=false;
  if(r.state==="SUCCESS"){location.reload();return}
  if(r.state==="EMAIL_VERIFICATION_REQUIRED")return showLogin("lg-ver");
  if(r.state==="OWNER_APPROVAL_REQUIRED")return showLogin("lg-ok");
  $("lg-err").textContent=AUTH_ERR[r.errorCode]||r.error||"Accesso non riuscito. Controlla i dati e riprova."}
function viewAdmin(){
  let top="";
  if(S.err)top+='<div class="banner"><span>'+h(S.err)+"</span></div>";
  const empty=!Object.keys(S.months).length;
  if(empty&&S.view!=="impostazioni"&&S.ready)
    return top+'<div class="card empty"><h2>Nessun movimento registrato</h2><p>Importa lo storico 2021-2026 dal file <b>storico-grossbox.json</b>, oppure inserisci il primo movimento.</p><div class="row" style="justify-content:center"><label class="btn primary" for="imp-file">Importa lo storico</label><input type="file" id="imp-file" accept=".json,application/json" hidden><button class="btn" data-act="new">Nuovo movimento</button></div></div>';
  if(empty&&S.view!=="impostazioni")return top+'<div class="card empty">Caricamento dei dati…</div>';
  return top+({panoramica:vPanoramica,movimenti:vMovimenti,conti:vConti,budget:vBudget,eventi:vEventi,impostazioni:vImpostazioni}[S.view]||vPanoramica)();
}
function delta(a,b,goodUp){const p=pct(a,b);if(p==null)return "";const up=p>=0;return '<span class="pill '+((up===goodUp)?"good":"bad")+'">'+(up?"+":"")+p+"%</span>"}

function vPanoramica(){
  const y=S.year,pm=S.pm||"",inM=r=>!pm||r.d.slice(5,7)===pm,mese=pm?MESI_L[+pm-1].toLowerCase():"";
  const rowsY=rowsOfYear(y),rows=rowsY.filter(inM),E=sum(rows,"E"),U=sum(rows,"U");
  const partial=y===CUR_YEAR&&(!pm||pm===TODAY.slice(5,7));
  const cut=partial?(y-1)+TODAY.slice(4):(y-1)+"-12-31";
  const prev=rowsOfYear(y-1).filter(r=>inM(r)&&r.d<=cut),pE=sum(prev,"E"),pU=sum(prev,"U");
  const lab=pm?(partial?"stesso periodo di "+mese+" "+(y-1):"rispetto a "+mese+" "+(y-1)):(partial?"stesso periodo "+(y-1):"sul "+(y-1));
  const wlab=pm?(partial?"nello stesso periodo di "+mese+" "+(y-1):"a "+mese+" "+(y-1)):(partial?"nello stesso periodo "+(y-1):"nel "+(y-1));
  const per=pm?MESI_L[+pm-1]+" "+y:String(y);
  const sv=saldi(),tot=CONTI.reduce((a,c)=>a+sv[c],0),np=pendingList().length;
  let o="";
  if(np)o+='<div class="banner"><span><b>'+np+(np===1?" incasso":" incassi")+"</b> inseriti dai collaboratori da registrare.</span><a class=\"btn small\" href=\"#movimenti\">Vai ai movimenti</a></div>";
  o+='<div class="row"><label for="p-mese" class="muted">Periodo</label><select id="p-mese" aria-label="Periodo">'+opt("","Tutto l'anno "+y,pm)+MESI_L.map((m,i)=>opt(String(i+1).padStart(2,"0"),m+" "+y,pm)).join("")+"</select>"+(pm?'<button class="btn small" data-act="pm" data-m="'+pm+'">Torna all\'anno intero</button>':"")+"</div>";
  o+='<div class="grid g4">'+
   tile("good","Entrate "+per,eur0.format(E),prev.length?delta(E,pE,true)+" "+lab:"")+
   tile("bad","Uscite "+per,eur0.format(U),prev.length?delta(U,pU,false)+" "+lab:"")+
   tile(E-U>=0?"accent":"warn","Risultato "+per,signed(E-U),prev.length?"era "+signed(pE-pU)+" "+wlab:"")+
   tile("","In cassa oggi",eur0.format(tot),CONTI.map(c=>c+" "+eur0.format(sv[c])).join(" · "))+"</div>";
  o+='<section class="card"><div class="row between"><h2>Mese per mese, '+y+'</h2><div class="legend"><span><i style="background:var(--good)"></i>Entrate</span><span><i style="background:var(--bad)"></i>Uscite</span><span>Clicca un mese per vederlo</span></div></div>'+chart(rowsY,pm)+"</section>";
  o+='<section class="card"><div class="row between"><h2>Entrate mese per mese, confronto tra anni</h2><button class="btn small" data-act="tbly">'+(S.tblY?"Mostra il grafico":"Mostra i numeri")+'</button></div>'+(S.tblY?tableYears():chartYears(pm))+"</section>";
  const clab=pm?(partial?"stesso periodo di "+mese+" "+(y-1):"su "+mese+" "+(y-1)):(partial?"stesso periodo "+(y-1):"sul "+(y-1));
  o+='<div class="grid g2"><section class="card"><h2>Entrate per categoria'+(pm?", "+mese:"")+'</h2>'+catList(byCat(rows,"E"),byCat(prev,"E"),E,"good",clab)+'</section><section class="card"><h2>Uscite per categoria'+(pm?", "+mese:"")+'</h2>'+catList(byCat(rows,"U"),byCat(prev,"U"),U,"bad",clab)+"</section></div>";
  o+=vTotali();
  return o;
}
const YCOL=y=>"var(--y"+((((y-2021)%8)+8)%8)+")";
function incomeByMonth(ys){return ys.map(y=>{const a=Array(12).fill(0);for(const r of rowsOfYear(y))if(r.t==="E")a[+r.d.slice(5,7)-1]+=r.a;return a})}
function cmpYears(){return years().filter(y=>rowsOfYear(y).some(r=>r.t==="E")).slice(-6)}
function niceMax(v){v=Math.max(1,v);const step=v>80000?20000:v>40000?10000:v>16000?5000:v>8000?2000:v>3000?1000:500;return [Math.ceil(v/step)*step,step]}
function chartYears(pm){
  const ys=cmpYears();if(!ys.length)return '<p class="empty">Nessuna entrata registrata.</p>';
  const M=incomeByMonth(ys),[mx,step]=niceMax(Math.max(...M.flat()));
  const W=760,H=260,L=52,T=10,B=24,pw=(W-L-8)/12,ph=H-T-B,yy=v=>T+ph-v/mx*ph,gap=2,bw=(pw*.84-(ys.length-1)*gap)/ys.length;let g="";
  for(let v=0;v<=mx;v+=step)g+='<line x1="'+L+'" x2="'+(W-4)+'" y1="'+yy(v)+'" y2="'+yy(v)+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(yy(v)+4)+'" text-anchor="end">'+(v/1000).toLocaleString("it-IT")+"k</text>";
  for(let m=0;m<12;m++){const mm=String(m+1).padStart(2,"0"),dim=pm&&pm!==mm?' opacity=".3"':"";
    g+='<g data-act="pm" data-m="'+mm+'" style="cursor:pointer"'+dim+'><rect x="'+(L+m*pw)+'" y="'+T+'" width="'+pw+'" height="'+(ph+B)+'" fill="transparent"><title>'+MESI_L[m]+": "+ys.map((y,i)=>y+" "+eur0.format(M[i][m])).join(" · ")+"</title></rect>";
    ys.forEach((y,i)=>{const v=M[i][m],x=L+m*pw+pw*.08+i*(bw+gap),top=yy(v),hgt=Math.max(0,T+ph-top);
      g+='<rect x="'+x+'" y="'+top+'" width="'+bw+'" height="'+hgt+'" rx="'+Math.min(2,bw/2)+'" fill="'+YCOL(y)+'"><title>'+MESI_L[m]+" "+y+": "+eur.format(v)+"</title></rect>"});
    g+='<text x="'+(L+m*pw+pw/2)+'" y="'+(H-7)+'" text-anchor="middle"'+(pm===mm?' style="fill:var(--ink);font-weight:600"':"")+'>'+MESI[m]+"</text></g>"}
  return '<div class="legend" style="flex-wrap:wrap;margin:6px 0 4px">'+ys.map(y=>'<span><i style="background:'+YCOL(y)+'"></i>'+y+(y===CUR_YEAR?" (in corso)":"")+"</span>").join("")+'</div><div class="scroll"><svg viewBox="0 0 '+W+" "+H+'" style="width:100%;min-width:640px;height:auto" role="img" aria-label="Entrate di ogni mese, un colore per anno">'+g+"</svg></div>";
}
function tableYears(){
  const ys=cmpYears();if(!ys.length)return '<p class="empty">Nessuna entrata registrata.</p>';
  const M=incomeByMonth(ys);
  return '<div class="scroll"><table><thead><tr><th>Mese</th>'+ys.map(y=>'<th class="r">'+y+"</th>").join("")+"</tr></thead><tbody>"+
   MESI_L.map((n,m)=>"<tr><td>"+n+"</td>"+ys.map((y,i)=>'<td class="r num">'+(M[i][m]?eur0.format(M[i][m]):'<span class="muted">—</span>')+"</td>").join("")+"</tr>").join("")+
   "</tbody><tfoot><tr><td>Totale</td>"+ys.map((y,i)=>'<td class="r num">'+eur0.format(M[i].reduce((a,b)=>a+b,0))+"</td>").join("")+"</tr></tfoot></table></div>";
}
function vTotali(){
  const ys=years().filter(y=>rowsOfYear(y).some(r=>r.t==="E"||r.t==="U"));if(!ys.length)return "";
  const D=ys.map(y=>{const r=rowsOfYear(y).filter(x=>x.t==="E"||x.t==="U");return {y,e:sum(r,"E"),u:sum(r,"U"),n:r.length}});
  const TE=D.reduce((a,d)=>a+d.e,0),TU=D.reduce((a,d)=>a+d.u,0),per=ys[0]+"–"+ys[ys.length-1];
  const [mx,step]=niceMax(Math.max(...D.map(d=>Math.max(d.e,d.u))));
  const W=760,H=240,L=58,T=10,B=24,pw=(W-L-8)/D.length,ph=H-T-B,yy=v=>T+ph-v/mx*ph,bw=Math.min(46,pw*.3);let g="";
  for(let v=0;v<=mx;v+=step)g+='<line x1="'+L+'" x2="'+(W-4)+'" y1="'+yy(v)+'" y2="'+yy(v)+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(yy(v)+4)+'" text-anchor="end">'+(v/1000).toLocaleString("it-IT")+"k</text>";
  D.forEach((d,i)=>{const cx=L+i*pw+pw/2;
    g+='<rect x="'+(cx-bw-1)+'" y="'+yy(d.e)+'" width="'+bw+'" height="'+(T+ph-yy(d.e))+'" rx="2" fill="var(--good)"><title>'+d.y+": entrate "+eur.format(d.e)+"</title></rect>";
    g+='<rect x="'+(cx+1)+'" y="'+yy(d.u)+'" width="'+bw+'" height="'+(T+ph-yy(d.u))+'" rx="2" fill="var(--bad)"><title>'+d.y+": uscite "+eur.format(d.u)+"</title></rect>";
    g+='<text x="'+cx+'" y="'+(H-7)+'" text-anchor="middle">'+d.y+(d.y===CUR_YEAR?"*":"")+"</text>"});
  return '<section class="card" style="display:flex;flex-direction:column;gap:14px"><h2>Totale entrate e uscite</h2><div class="grid g3">'+
   tile("good","Entrate totali "+per,eur0.format(TE),"somma di tutti gli anni registrati")+
   tile("bad","Uscite totali "+per,eur0.format(TU),"somma di tutti gli anni registrati")+
   tile(TE-TU>=0?"accent":"warn","Risultato complessivo",signed(TE-TU),"entrate meno uscite dal "+ys[0])+"</div>"+
   '<div class="row between"><h3>Anno per anno</h3><div class="legend"><span><i style="background:var(--good)"></i>Entrate</span><span><i style="background:var(--bad)"></i>Uscite</span>'+(ys.includes(CUR_YEAR)?"<span>* anno in corso</span>":"")+'</div></div>'+
   '<div class="scroll"><svg viewBox="0 0 '+W+" "+H+'" style="width:100%;min-width:520px;height:auto" role="img" aria-label="Entrate e uscite per anno">'+g+"</svg></div>"+
   '<div class="scroll"><table><thead><tr><th>Anno</th><th class="r">Movimenti</th><th class="r">Entrate</th><th class="r">Uscite</th><th class="r">Risultato</th></tr></thead><tbody>'+
   D.slice().reverse().map(d=>"<tr><td>"+d.y+(d.y===CUR_YEAR?' <span class="muted">(in corso)</span>':"")+'</td><td class="r num">'+d.n+'</td><td class="r num">'+eur0.format(d.e)+'</td><td class="r num">'+eur0.format(d.u)+'</td><td class="r num '+(d.e-d.u>=0?"pos":"neg")+'">'+signed(d.e-d.u)+"</td></tr>").join("")+
   '</tbody><tfoot><tr><td>Totale</td><td class="r num">'+D.reduce((a,d)=>a+d.n,0)+'</td><td class="r num">'+eur0.format(TE)+'</td><td class="r num">'+eur0.format(TU)+'</td><td class="r num">'+signed(TE-TU)+"</td></tr></tfoot></table></div></section>";
}
function tile(k,lab,val,sub){return '<div class="tile '+k+'"><span class="lab">'+h(lab)+'</span><span class="val num">'+val+'</span><span class="sub">'+(sub||"&nbsp;")+"</span></div>"}
function catTotal(total,prev,lab){const pt=Object.values(prev).reduce((a,b)=>a+b,0),p=pct(total,pt);
  return '<div class="catrow" style="border-top:2px solid var(--line);border-bottom:0;font-weight:600"><div>Totale<div class="d" style="font-weight:400">'+(p==null?"tutte le categorie":"tutte le categorie · "+(p>=0?"+":"")+p+"% "+lab)+'</div></div><div></div><div class="num">'+eur0.format(total)+"</div></div>"}
function catList(cur,prev,total,k,lab){const ks=Object.keys(cur).sort((a,b)=>cur[b]-cur[a]);if(!ks.length)return '<p class="empty">Nessun movimento.</p>';const mx=cur[ks[0]];
  return ks.map(c=>{const p=pct(cur[c],prev[c]);return '<div class="catrow"><div>'+h(c)+'<div class="d">'+Math.round(cur[c]/total*100)+"% del totale"+(p==null?"":" · "+(p>=0?"+":"")+p+"% "+lab)+'</div></div><div class="bar '+k+'"><i style="width:'+Math.max(2,cur[c]/mx*100)+'%"></i></div><div class="num">'+eur0.format(cur[c])+"</div></div>"}).join("")+catTotal(total,prev,lab)}
function chart(rows,pm){
  const E=Array(12).fill(0),U=Array(12).fill(0);for(const r of rows){const m=+r.d.slice(5,7)-1;if(r.t==="E")E[m]+=r.a;else if(r.t==="U")U[m]+=r.a}
  let mx=Math.max(1,...E,...U);const step=mx>40000?10000:mx>16000?5000:mx>8000?2000:mx>3000?1000:500;mx=Math.ceil(mx/step)*step;
  const W=760,H=250,L=52,T=10,B=24,pw=(W-L-8)/12,ph=H-T-B,yy=v=>T+ph-v/mx*ph;let g="";
  for(let v=0;v<=mx;v+=step)g+='<line x1="'+L+'" x2="'+(W-4)+'" y1="'+yy(v)+'" y2="'+yy(v)+'" stroke="var(--line)"/><text x="'+(L-6)+'" y="'+(yy(v)+4)+'" text-anchor="end">'+(v/1000).toLocaleString("it-IT")+"k</text>";
  for(let m=0;m<12;m++){const x=L+m*pw+pw*.14,bw=pw*.34,mm=String(m+1).padStart(2,"0"),dim=pm&&pm!==mm?' opacity=".3"':"";
    g+='<g data-act="pm" data-m="'+mm+'" style="cursor:pointer"'+dim+'><rect x="'+(L+m*pw)+'" y="'+T+'" width="'+pw+'" height="'+(ph+B)+'" fill="transparent"/>';
    g+='<rect x="'+x+'" y="'+yy(E[m])+'" width="'+bw+'" height="'+(ph-(yy(E[m])-T))+'" rx="2" fill="var(--good)"><title>'+MESI_L[m]+": entrate "+eur.format(E[m])+"</title></rect>";
    g+='<rect x="'+(x+bw+2)+'" y="'+yy(U[m])+'" width="'+bw+'" height="'+(ph-(yy(U[m])-T))+'" rx="2" fill="var(--bad)"><title>'+MESI_L[m]+": uscite "+eur.format(U[m])+"</title></rect>";
    g+='<text x="'+(L+m*pw+pw/2)+'" y="'+(H-7)+'" text-anchor="middle"'+(pm===mm?' style="fill:var(--ink);font-weight:600"':"")+'>'+MESI[m]+"</text></g>"}
  return '<div class="scroll"><svg viewBox="0 0 '+W+" "+H+'" style="width:100%;min-width:520px;height:auto" role="img" aria-label="Entrate e uscite per mese">'+g+"</svg></div>";
}

const BOLL={Acqua:"m³",Gas:"m³",Gasolio:"L",Luce:"kWh",Rifiuti:""};
const BOLL_LAB={Acqua:"Consumo acqua (m³)",Gas:"Consumo gas (m³)",Gasolio:"Litri acquistati (L)",Luce:"Consumo luce (kWh)"};
function isBill(c){return /^bollett/i.test(c||"")}
function billInfo(r){if(!r.b)return "";const u=BOLL[r.b];return r.b+(r.q!=null&&u?" · "+String(r.q).replace(".",",")+" "+u:"")}
function updateBol(){const box=$("f-bol");if(!box)return;const on=isBill($("f-cat").value);box.hidden=!on;const t=$("f-btipo").value,lab=BOLL_LAB[t];$("f-cons-w").hidden=!on||!lab;if(lab)$("f-cons-l").textContent=lab}
function rowDesc(r){if(r.t==="R")return "Rettifica saldo "+r.m+(r.x?" · "+r.x:"");if(r.t==="G")return "Giroconto: "+r.m+" → "+r.m2+(r.x?" · "+r.x:"");const bi=billInfo(r);return bi?bi+(r.x?" · "+r.x:""):(r.x||"")}
function filtered(){const f=S.f,q=f.q.trim().toLowerCase();
  return rowsOfYear(S.year).filter(r=>(!f.mese||r.d.slice(5,7)===f.mese)&&(!f.tipo||r.t===f.tipo||(f.tipo==="G"&&r.t==="R"))&&(!f.cat||r.c===f.cat)&&(!f.met||r.m===f.met||r.m2===f.met)&&(!f.ev||r.e===f.ev)&&(!q||((r.n||"")+" "+(r.x||"")+" "+r.c+" "+(r.e||"")+" "+(r.b||"")).toLowerCase().includes(q))).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:0)}
function opt(v,l,sel){return '<option value="'+h(v)+'"'+(v===sel?" selected":"")+">"+h(l)+"</option>"}
function vMovimenti(){
  const f=S.f,rows=filtered(),E=sum(rows,"E"),U=sum(rows,"U"),pend=pendingList();let o="";
  if(pend.length){o+='<section class="card"><div class="row between"><h2>Da registrare ('+pend.length+')</h2><button class="btn primary small" data-act="reg-all">Registra tutti</button></div><p class="note">Incassi inseriti dai collaboratori. Entrano nei conti solo dopo la registrazione.</p><div class="scroll"><table><thead><tr><th>Data</th><th>Nome</th><th>Categoria</th><th>Metodo</th><th class="r">Importo</th><th>Inserito da</th><th></th></tr></thead><tbody>'+
    pend.map(p=>"<tr><td class=\"num\">"+dmy(p.d)+"</td><td>"+h(p.n||"")+(p.x?'<div class="muted">'+h(p.x)+"</div>":"")+"</td><td>"+h(p.c)+"</td><td>"+h(p.m)+'</td><td class="r num pos">'+eur.format(p.a)+"</td><td>"+h(p.da||"Collaboratore")+'</td><td class="r" style="white-space:nowrap"><button class="btn small" data-act="reg" data-id="'+h(p._id)+'">Registra</button> <button class="btn small danger" data-act="reg-del" data-id="'+h(p._id)+'">Scarta</button></td></tr>').join("")+"</tbody></table></div></section>"}
  const evs=cfg().eventi.map(e=>e.n);
  o+='<section class="card" style="display:flex;flex-direction:column;gap:12px"><div class="filters">'+
   '<input type="search" id="q" placeholder="Cerca nome o descrizione" value="'+h(f.q)+'" aria-label="Cerca">'+
   '<select id="flt-mese" data-f="mese" aria-label="Mese">'+opt("","Tutti i mesi",f.mese)+MESI_L.map((m,i)=>opt(String(i+1).padStart(2,"0"),m,f.mese)).join("")+"</select>"+
   '<select id="flt-tipo" data-f="tipo" aria-label="Tipo">'+opt("","Entrate e uscite",f.tipo)+opt("E","Solo entrate",f.tipo)+opt("U","Solo uscite",f.tipo)+opt("G","Giroconti e rettifiche",f.tipo)+"</select>"+
   '<select id="flt-cat" data-f="cat" aria-label="Categoria">'+opt("","Tutte le categorie",f.cat)+allCatNames(rowsOfYear(S.year)).map(n=>opt(n,n,f.cat)).join("")+"</select>"+
   '<select id="flt-met" data-f="met" aria-label="Metodo">'+opt("","Tutti i metodi",f.met)+METODI.map(m=>opt(m,m,f.met)).join("")+"</select>"+
   '<select id="flt-ev" data-f="ev" aria-label="Evento">'+opt("","Tutti gli eventi",f.ev)+evs.map(e=>opt(e,e,f.ev)).join("")+"</select></div>"+
   '<div class="row between"><div><b>'+rows.length+"</b> movimenti nel "+S.year+' · Entrate <b class="num pos">'+eur.format(E)+'</b> · Uscite <b class="num neg">'+eur.format(U)+'</b> · Risultato <b class="num">'+eur.format(E-U)+'</b></div><div class="row"><button class="btn small" data-act="giro">Nuovo giroconto</button><button class="btn small" data-act="csv">Copia come CSV</button></div></div>';
  if(!rows.length)o+='<p class="empty">Nessun movimento con questi filtri.</p>';
  else{const lim=S.showAll?rows.length:250;
   o+='<div class="scroll"><table><thead><tr><th>Data</th><th>Nome</th><th>Categoria</th><th>Descrizione</th><th>Metodo</th><th class="r">Entrata</th><th class="r">Uscita</th></tr></thead><tbody>'+
   rows.slice(0,lim).map(r=>'<tr class="click" tabindex="0" data-act="edit" data-id="'+h(r.i)+'" data-k="'+r.d.slice(0,7)+'"><td class="num">'+dmy(r.d)+"</td><td>"+h(r.n||"")+"</td><td>"+h(r.t==="G"?"Giroconto":r.t==="R"?"Rettifica saldo":r.c)+(r.e?' <span class="pill accent">'+h(r.e)+"</span>":"")+"</td><td>"+h(rowDesc(r))+"</td><td>"+h(r.t==="G"||r.t==="R"?"":r.m)+'</td><td class="r num pos">'+(r.t==="E"?eur.format(r.a):r.t==="R"&&r.a>0?'<span class="muted">'+eur.format(r.a)+"</span>":"")+'</td><td class="r num neg">'+(r.t==="U"?eur.format(r.a):r.t==="R"&&r.a<0?'<span class="muted">'+eur.format(-r.a)+"</span>":r.t==="G"?'<span class="muted">'+eur.format(r.a)+"</span>":"")+"</td></tr>").join("")+"</tbody></table></div>";
   if(rows.length>lim)o+='<div class="row" style="justify-content:center"><button class="btn" data-act="all">Mostra tutti i '+rows.length+" movimenti</button></div>"}
  return o+"</section>";
}

function vConti(){
  const sv=saldi(),s=cfg().saldi,rows=rowsOfYear(S.year);let o='<div class="grid g3">';
  CONTI.forEach(c=>{const mets=METODI.filter(m=>CONTO_DI[m]===c);o+=tile(sv[c]>=0?"accent":"bad",c,eur.format(sv[c]),"Incassi da: "+mets.join(", ")+'<br><button class="btn small" style="margin-top:8px" data-act="fix" data-c="'+h(c)+'">Correggi saldo</button>')});
  o+='</div><p class="note">Saldi calcolati dal saldo di partenza del '+dmy(s.dal)+" più tutti i movimenti e i giroconti successivi. Se un saldo non torna con quello reale, premi Correggi saldo e scrivi l'importo che hai davvero: la differenza viene registrata come rettifica e non conta come entrata o uscita.</p>";
  o+='<section class="card"><h2>Flussi '+S.year+' per metodo</h2><div class="scroll"><table><thead><tr><th>Metodo</th><th>Conto</th><th class="r">Movimenti</th><th class="r">Entrate</th><th class="r">Uscite</th><th class="r">Netto</th></tr></thead><tbody>'+
   METODI.map(m=>{const r=rows.filter(x=>x.m===m&&(x.t==="E"||x.t==="U")),e=sum(r,"E"),u=sum(r,"U");return "<tr><td>"+m+'</td><td class="muted">'+CONTO_DI[m]+'</td><td class="r num">'+r.length+'</td><td class="r num">'+eur.format(e)+'</td><td class="r num">'+eur.format(u)+'</td><td class="r num '+(e-u>=0?"pos":"neg")+'">'+eur.format(e-u)+"</td></tr>"}).join("")+"</tbody></table></div></section>";
  const g=rows.filter(r=>r.t==="G"||r.t==="R").sort((a,b)=>a.d<b.d?1:-1);
  o+='<section class="card"><div class="row between"><h2>Giroconti e rettifiche '+S.year+'</h2><button class="btn primary small" data-act="giro">Nuovo giroconto</button></div><p class="note">Un giroconto sposta denaro tra i conti senza contare come entrata o uscita: versamento dei contanti in banca, trasferimento da PayPal al conto.</p>'+
   (g.length?'<div class="scroll"><table><thead><tr><th>Data</th><th>Da</th><th>A</th><th>Nota</th><th class="r">Importo</th></tr></thead><tbody>'+g.map(r=>'<tr class="click" tabindex="0" data-act="edit" data-id="'+h(r.i)+'" data-k="'+r.d.slice(0,7)+'"><td class="num">'+dmy(r.d)+"</td><td>"+h(r.t==="R"?"Rettifica":r.m)+"</td><td>"+h(r.t==="R"?r.m:r.m2)+"</td><td>"+h(r.x||"")+'</td><td class="r num">'+(r.t==="R"&&r.a>0?"+":"")+eur.format(r.a)+"</td></tr>").join("")+"</tbody></table></div>":'<p class="empty">Nessun giroconto o rettifica nel '+S.year+".</p>")+"</section>";
  return o;
}

function vBudget(){
  const y=S.year,b=(cfg().budget||{})[y]||{E:{},U:{}},rows=rowsOfYear(y),mesi=y<CUR_YEAR?12:y===CUR_YEAR?NOW.getMonth()+1:0;
  const part=(t,title)=>{const act=byCat(rows,t),bud=b[t]||{},names=allCatNames(rows);Object.keys(bud).forEach(k=>{if(!names.includes(k))names.push(k)});const cats=names.filter(c=>bud[c]||act[c]);let tb=0,ta=0,tm=0;
    const body=cats.map(c=>{const m=Number(bud[c])||0,B=m*mesi,A=act[c]||0,d=A-B;tb+=B;ta+=A;tm+=m;const ok=t==="E"?d>=0:d<=0;
      return "<tr><td>"+h(c)+'</td><td class="r"><input class="hold num" type="text" inputmode="decimal" id="b-'+t+"-"+cats.indexOf(c)+'" data-bud="'+t+'" data-cat="'+h(c)+'" value="'+(m?String(m).replace(".",","):"")+'" placeholder="0" style="width:90px;text-align:right" aria-label="Budget mensile '+h(c)+'"></td><td class="r num">'+eur0.format(B)+'</td><td class="r num">'+eur0.format(A)+'</td><td class="r">'+(m?'<span class="pill '+(ok?"good":"bad")+'">'+signed(d)+"</span>":'<span class="pill neutral">senza budget</span>')+'</td><td style="min-width:120px">'+(m?'<div class="bar '+(ok?"good":"bad")+'"><i style="width:'+Math.min(100,B?A/B*100:0)+'%"></i></div>':"")+"</td></tr>"}).join("");
    const d=ta-tb,ok=t==="E"?d>=0:d<=0;
    return {tb,ta,html:'<section class="card"><h2>'+title+'</h2><div class="scroll"><table><thead><tr><th>Categoria</th><th class="r">Budget al mese</th><th class="r">Budget '+mesi+" mesi</th><th class=\"r\">Consuntivo</th><th class=\"r\">Scostamento</th><th></th></tr></thead><tbody>"+body+'</tbody><tfoot><tr><td>Totale</td><td class="r num">'+eur0.format(tm)+'</td><td class="r num">'+eur0.format(tb)+'</td><td class="r num">'+eur0.format(ta)+'</td><td class="r"><span class="pill '+(ok?"good":"bad")+'">'+signed(d)+"</span></td><td></td></tr></tfoot></table></div></section>"}};
  const U=part("U","Uscite: budget e consuntivo "+y),E=part("E","Entrate: budget e consuntivo "+y);
  const hasPrev=(cfg().budget||{})[y-1]&&!(cfg().budget||{})[y];
  return '<div class="grid g3">'+tile("accent","Risultato previsto a oggi",signed(E.tb-U.tb),"budget entrate meno budget uscite, "+mesi+" mesi")+tile(E.ta-U.ta>=0?"good":"bad","Risultato reale",signed(E.ta-U.ta),"entrate meno uscite registrate")+tile("", "Scostamento",signed((E.ta-U.ta)-(E.tb-U.tb)),"reale meno previsto")+"</div>"+
   (hasPrev?'<div class="banner"><span>Il '+y+" non ha ancora un budget.</span><button class=\"btn small\" data-act=\"copy-budget\">Copia il budget del "+(y-1)+"</button></div>":"")+
   U.html+E.html+'<p class="note">Scrivi l\'importo mensile nella colonna Budget al mese: si salva appena esci dalla casella. Il confronto usa i mesi trascorsi, quello in corso incluso.</p>';
}

function vEventi(){
  const all=allRows(),evs=cfg().eventi.slice().sort((a,b)=>a.d<b.d?1:-1);
  let o='<div class="row between"><h2>Eventi e contest</h2><button class="btn primary" data-act="new-ev">Nuovo evento</button></div><p class="note">Per attribuire un movimento a un evento, sceglilo nel campo Evento quando lo inserisci o lo modifichi. Costi e ricavi restano anche nelle rispettive categorie.</p>';
  if(!evs.length)return o+'<div class="card empty">Nessun evento. Creane uno e collega i movimenti.</div>';
  o+='<div class="grid g3">'+evs.map(e=>{const r=all.filter(x=>x.e===e.n),E=sum(r,"E"),U=sum(r,"U"),fut=e.d>TODAY;
    return '<div class="tile '+(r.length?(E-U>=0?"good":"bad"):"")+'"><span class="lab">'+dmy(e.d)+(fut?" · in programma":"")+'</span><span style="font-family:var(--display);font-size:22px;font-weight:600">'+h(e.n)+'</span><span class="val num '+(E-U>=0?"pos":"neg")+'">'+(r.length?signed(E-U):"—")+'</span><span class="sub num">Entrate '+eur0.format(E)+" · Uscite "+eur0.format(U)+" · "+r.length+' movimenti</span><span class="row" style="margin-top:6px">'+(r.length?'<button class="btn small" data-act="ev-rows" data-ev="'+h(e.n)+'" data-y="'+(r[0].d.slice(0,4))+'">Vedi movimenti</button>':'<button class="btn small danger" data-act="ev-del" data-ev="'+h(e.n)+'">Elimina</button>')+"</span></div>"}).join("")+"</div>";
  return o;
}

function vImpostazioni(){return cardGbApp()+vImpostazioniBase()}
function cardGbApp(){const gb=cfg().gbapp,st=S.gbSync;
  return (gb&&gb.chiave?'<section class="card" style="display:flex;flex-direction:column;gap:10px"><div class="row between"><h2>App GrossBox</h2><button class="btn" data-act="refresh">Aggiorna ora</button></div><p class="note">I pagamenti registrati nell\'app GrossBox (Cassa dello staff e pagamenti online Nexi) entrano da soli nei Movimenti dal '+dmy(gb.dal)+', ogni volta che apri il gestionale o premi Aggiorna. Abbonamento e tesseramento vanno su righe separate; se una ricevuta viene annullata nell\'app, il movimento si toglie. Non inserirli anche a mano.</p>'+(st?'<p class="note">'+(st.err?'Ultimo tentativo non riuscito: '+h(st.err):'Ultimo controllo: '+st.il.toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"})+(st.n?" · "+st.n+" nuovi":""))+"</p>":"")+"</section>":"")}
function vImpostazioniBase(){
  const c=cfg(),s=c.saldi,n=allRows().length;
  return '<section class="card" style="display:flex;flex-direction:column;gap:10px"><div class="row between"><h2>Saldi di partenza</h2><button class="btn" data-act="saldi">Modifica</button></div><div class="scroll"><table><thead><tr><th>Dal</th>'+CONTI.map(x=>'<th class="r">'+x+"</th>").join("")+'</tr></thead><tbody><tr><td class="num">'+dmy(s.dal)+"</td>"+CONTI.map(x=>'<td class="r num">'+eur.format(Number(s.v[x])||0)+"</td>").join("")+"</tr></tbody></table></div></section>"+
  '<section class="card" style="display:flex;flex-direction:column;gap:10px"><div class="row between"><h2>Categorie</h2><button class="btn" data-act="new-cat">Nuova categoria</button></div><div class="row">'+c.cats.map(x=>'<span class="pill '+(x.k==="E"?"good":x.k==="U"?"bad":"neutral")+'">'+h(x.n)+"</span>").join("")+'</div><p class="note">Verde: solo entrate. Rosso: solo uscite. Grigio: entrambe.</p></section>'+
  '<section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Chi vede cosa</h2><p class="note">Tu sei l\'amministratore: vedi movimenti, totali, uscite, conti e budget, e questi dati li può leggere solo il tuo account. Tutti gli altri account approvati sono collaboratori: vedono solo la Cassa, dove inseriscono gli incassi. Gli incassi dei collaboratori compaiono in Movimenti alla voce Da registrare. Gli account si approvano dal pannello Wix, in Contatti, Membri del sito.</p></section>'+
  '<section class="card" style="display:flex;flex-direction:column;gap:10px"><h2>Importa da file</h2><p class="note">Carica un file <b>storico-grossbox.json</b>. I mesi presenti nel file sostituiscono quelli già salvati; gli altri restano come sono. Ora ci sono '+n+' movimenti.</p><div class="row"><label class="btn" for="imp-file">Scegli il file</label><input type="file" id="imp-file" accept=".json,application/json" hidden></div></section>';
}

/* ---------- cassa (collaboratori) ---------- */
function renderCassa(){
  if($("cassa-form"))return renderCassaList();
  if(!S.ready){app.innerHTML='<div class="card empty">Caricamento…</div>';return}
  const p=S.pub||{},cats=p.cats&&p.cats.length?p.cats:catsFor("E"),evs=p.eventi||[];
  app.innerHTML='<section class="card" style="max-width:560px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:14px"><h2>Registra un incasso</h2><form id="cassa-form" class="form" autocomplete="off">'+
   '<label>Data<input type="date" id="c-data" value="'+TODAY+'" required></label>'+
   '<label>Importo in euro<input type="text" inputmode="decimal" id="c-imp" placeholder="0,00" required></label>'+
   '<label class="full">Nome e cognome<input type="text" id="c-nome" list="c-nomi" placeholder="Chi ha pagato"><datalist id="c-nomi">'+(p.nomi||[]).map(n=>'<option value="'+h(n)+'">').join("")+"</datalist></label>"+
   '<label>Categoria<select id="c-cat">'+cats.map(c=>opt(c,c,"Contributo mensile")).join("")+"</select></label>"+
   '<label>Metodo<select id="c-met">'+METODI.map(m=>opt(m,m,"POS")).join("")+"</select></label>"+
   '<label class="full">Descrizione (facoltativa)<input type="text" id="c-desc" placeholder="Es. trimestrale, maglia L"></label>'+
   (evs.length?'<label class="full">Evento (facoltativo)<select id="c-ev">'+opt("","Nessuno","")+evs.slice().reverse().map(e=>opt(e.n,e.n,"")).join("")+"</select></label>":"")+
   '<div class="full err" id="c-err"></div><div class="full"><button class="btn primary" type="submit" id="c-go">Registra incasso</button></div></form></section>'+
   '<section class="card" style="max-width:560px;width:100%;margin:0 auto;display:flex;flex-direction:column;gap:10px"><h2>I tuoi incassi in attesa</h2><div id="cassa-list"></div></section>';
  renderCassaList();
}
function renderCassaList(){const el=$("cassa-list");if(!el)return;const l=S.myPending.slice().sort((a,b)=>a.d<b.d?1:-1);
  el.innerHTML=l.length?'<div class="scroll"><table><tbody>'+l.map(p=>'<tr><td class="num">'+dmy(p.d)+"</td><td>"+h(p.n||"")+'<div class="muted">'+h(p.c)+" · "+h(p.m)+'</div></td><td class="r num">'+eur.format(p.a)+'</td><td class="r"><button class="btn small danger" data-act="my-del" data-id="'+h(p._id)+'">Elimina</button></td></tr>').join("")+'</tbody></table></div><p class="note">Spariscono da qui quando vengono registrati in contabilità.</p>':'<p class="empty">Nessun incasso in attesa.</p>'}
async function submitCassa(){
  const a=parseAmt($("c-imp").value),d=$("c-data").value,err=$("c-err");
  if(!d){err.textContent="Scegli la data.";return}
  if(!(a>0)){err.textContent="Scrivi un importo maggiore di zero, per esempio 80 oppure 80,50.";return}
  err.textContent="";$("c-go").disabled=true;
  const v={d,t:"E",a,c:$("c-cat").value,m:$("c-met").value,n:$("c-nome").value.trim(),x:$("c-desc").value.trim(),e:$("c-ev")?$("c-ev").value:"",da:(S.me&&S.me.displayName)||""};
  try{const id=await insItem(COL.cassa,{data:d,dati:v});S.myPending.push(Object.assign({},v,{_id:id}));renderCassaList();
    toast("Incasso registrato: "+eur.format(a));$("c-imp").value="";$("c-nome").value="";$("c-desc").value="";$("c-nome").focus()}
  catch(e){err.textContent="Non è stato possibile salvare: "+((e&&e.message)||"riprova tra poco")+"."}
  $("c-go").disabled=false;
}

/* ---------- finestre ---------- */
let modalSubmit=null;
function openModal(title,body,onSubmit,extra){
  modalSubmit=onSubmit;
  $("modal").innerHTML='<form class="dialog" id="m-form" autocomplete="off"><h2>'+h(title)+"</h2>"+body+'<div class="err" id="m-err"></div><div class="row between"><div>'+(extra||"")+'</div><div class="row"><button type="button" class="btn" data-act="close">Annulla</button><button type="submit" class="btn primary" id="m-ok">Salva</button></div></div></form>';
  $("modal").classList.add("on");const f=$("modal").querySelector("input:not([type=radio]):not([type=hidden]),select");if(f)f.focus();
}
function closeModal(){$("modal").classList.remove("on");$("modal").innerHTML="";modalSubmit=null}
function nameOptions(){const set=new Set((S.pub&&S.pub.nomi)||[]);for(const y of [CUR_YEAR,CUR_YEAR-1])for(const r of rowsOfYear(y))if(r.n)set.add(r.n);return Array.from(set).sort().slice(0,900)}
function catOptions(t,sel){const names=cfg().cats.map(c=>c.n);return (sel&&!names.includes(sel)?opt(sel,sel+" (vecchia categoria)",sel):"")+names.map(n=>opt(n,n,sel)).join("")}
function allCatNames(rows){const names=cfg().cats.map(c=>c.n);for(const r of rows)if((r.t==="E"||r.t==="U")&&r.c&&!names.includes(r.c))names.push(r.c);return names}
function movModal(row,preset){
  const r=row||Object.assign({t:"E",d:TODAY,m:"POS",c:"Contributo mensile"},preset||{}),evs=cfg().eventi.slice().sort((a,b)=>a.d<b.d?1:-1);
  const body='<div class="form"><div class="full seg"><label><input type="radio" name="f-tipo" value="E"'+(r.t==="E"?" checked":"")+'>Entrata</label><label><input type="radio" name="f-tipo" value="U"'+(r.t==="U"?" checked":"")+">Uscita</label></div>"+
   '<label>Data<input type="date" id="f-data" value="'+h(r.d)+'" required></label>'+
   '<label>Importo in euro<input type="text" inputmode="decimal" id="f-imp" value="'+(r.a?String(r.a).replace(".",","):"")+'" placeholder="0,00"></label>'+
   '<label>Categoria<select id="f-cat">'+catOptions(r.t,r.c)+"</select></label>"+
   '<label>Metodo<select id="f-met">'+METODI.map(m=>opt(m,m,r.m)).join("")+"</select></label>"+
   '<div class="full form" id="f-bol" hidden><label>Tipo di bolletta<select id="f-btipo">'+opt("","Scegli…",r.b||"")+Object.keys(BOLL).map(k=>opt(k,k,r.b||"")).join("")+'</select></label><label id="f-cons-w" hidden><span id="f-cons-l">Consumo</span><input type="text" inputmode="decimal" id="f-cons" value="'+(r.q!=null?String(r.q).replace(".",","):"")+'" placeholder="0"></label></div>'+
   '<label class="full">Nome (socio, fornitore)<input type="text" id="f-nome" list="f-nomi" value="'+h(r.n||"")+'"><datalist id="f-nomi">'+nameOptions().map(n=>'<option value="'+h(n)+'">').join("")+"</datalist></label>"+
   '<label class="full">Descrizione<input type="text" id="f-desc" value="'+h(r.x||"")+'"></label>'+
   '<label class="full">Evento<select id="f-ev">'+opt("","Nessuno",r.e||"")+evs.map(e=>opt(e.n,e.n,r.e||"")).join("")+"</select></label></div>";
  openModal(row?"Modifica movimento":"Nuovo movimento",body,async()=>{
    const a=parseAmt($("f-imp").value),d=$("f-data").value;
    if(!d)return "Scegli la data.";if(!(a>0))return "Scrivi un importo maggiore di zero, per esempio 80 oppure 80,50.";
    const t=document.querySelector('input[name="f-tipo"]:checked').value,n={i:row?row.i:newId(),d,t,a,c:$("f-cat").value,m:$("f-met").value};
    const nm=$("f-nome").value.trim(),x=$("f-desc").value.trim(),e=$("f-ev").value;if(nm)n.n=nm;if(x)n.x=x;if(e)n.e=e;
    if(isBill(n.c)){const bt=$("f-btipo").value;if(!bt)return "Scegli il tipo di bolletta: acqua, gas, gasolio, luce o rifiuti.";n.b=bt;
      if(BOLL_LAB[bt]){const cv=$("f-cons").value.trim();if(cv){const q=parseAmt(cv);if(isNaN(q)||q<0)return "Controlla il consumo: scrivi un numero, per esempio 961 oppure 961,5.";n.q=q}}}
    if(!(await saveRow(n,row)))return "Salvataggio non riuscito. Riprova.";
    toast(row?"Movimento aggiornato":"Movimento salvato");if(+d.slice(0,4)!==S.year&&!row){setYear(+d.slice(0,4))}
  },row?'<button type="button" class="btn danger" data-act="del-row" data-id="'+h(row.i)+'" data-k="'+row.d.slice(0,7)+'">Elimina</button>':"");
  updateBol();
}
function giroModal(row){
  const r=row||{d:TODAY,m:"Contanti",m2:"Conto corrente"};
  const body='<div class="form"><label>Data<input type="date" id="f-data" value="'+h(r.d)+'" required></label><label>Importo in euro<input type="text" inputmode="decimal" id="f-imp" value="'+(r.a?String(r.a).replace(".",","):"")+'" placeholder="0,00"></label>'+
   '<label>Dal conto<select id="f-da">'+CONTI.map(c=>opt(c,c,r.m)).join("")+'</select></label><label>Al conto<select id="f-a">'+CONTI.map(c=>opt(c,c,r.m2)).join("")+"</select></label>"+
   '<label class="full">Nota<input type="text" id="f-desc" value="'+h(r.x||"")+'" placeholder="Es. versamento contanti"></label></div>';
  openModal(row?"Modifica giroconto":"Nuovo giroconto",body,async()=>{
    const a=parseAmt($("f-imp").value),d=$("f-data").value,da=$("f-da").value,al=$("f-a").value;
    if(!d)return "Scegli la data.";if(!(a>0))return "Scrivi un importo maggiore di zero.";if(da===al)return "Scegli due conti diversi.";
    const n={i:row?row.i:newId(),d,t:"G",a,c:"Giroconto",m:da,m2:al},x=$("f-desc").value.trim();if(x)n.x=x;
    if(!(await saveRow(n,row)))return "Salvataggio non riuscito. Riprova.";toast("Giroconto salvato");
  },row?'<button type="button" class="btn danger" data-act="del-row" data-id="'+h(row.i)+'" data-k="'+row.d.slice(0,7)+'">Elimina</button>':"");
}
function fixModal(conto,row){
  const cur=saldi()[conto]||0,base=Math.round((row?cur-row.a:cur)*100)/100;
  const body='<div class="form"><p class="full note">Saldo calcolato'+(row?" senza questa rettifica":"")+': <b class="num">'+eur.format(base)+'</b>. Scrivi il saldo reale di '+h(conto)+': la differenza viene registrata come rettifica.</p><label>Saldo reale in euro<input type="text" inputmode="decimal" id="f-imp" value="'+String(Math.round(cur*100)/100).replace(".",",")+'"></label><label>Data<input type="date" id="f-data" value="'+h(row?row.d:TODAY)+'" required></label><label class="full">Nota<input type="text" id="f-desc" value="'+h((row&&row.x)||"")+'" placeholder="Es. conteggio cassa"></label></div>';
  openModal((row?"Modifica rettifica: ":"Correggi saldo: ")+conto,body,async()=>{
    const real=parseAmt($("f-imp").value),d=$("f-data").value;
    if(isNaN(real))return "Scrivi il saldo reale, per esempio 1250 oppure 1250,50.";if(!d)return "Scegli la data.";
    if(d<cfg().saldi.dal)return "La data deve essere dal "+dmy(cfg().saldi.dal)+" in poi, cioè dopo il saldo di partenza.";
    const diff=Math.round((real-base)*100)/100;if(!diff)return row?"Il saldo reale coincide con quello calcolato: questa rettifica non serve più, eliminala.":"Il saldo reale coincide con quello calcolato: non c'è niente da correggere.";
    const n={i:row?row.i:newId(),d,t:"R",a:diff,c:"Rettifica saldo",m:conto},x=$("f-desc").value.trim();if(x)n.x=x;
    if(!(await saveRow(n,row)))return "Salvataggio non riuscito. Riprova.";toast("Saldo di "+conto+" portato a "+eur.format(real));
  },row?'<button type="button" class="btn danger" data-act="del-row" data-id="'+h(row.i)+'" data-k="'+row.d.slice(0,7)+'">Elimina</button>':"");
}
function findRow(k,id){return (S.months[k]||[]).find(r=>r.i===id)}
function setYear(y){S.year=y;S.showAll=false;try{localStorage.setItem("gb-year",y)}catch(e){}render()}

async function registerPending(p){
  const n={i:newId(),d:p.d,t:"E",a:p.a,c:p.c,m:p.m};if(p.da)n.by=p.da;if(p.n)n.n=p.n;if(p.x)n.x=p.x;if(p.e)n.e=p.e;
  if(!(await saveRow(n)))return false;
  try{await delItem(COL.cassa,p._id);S.pending=S.pending.filter(x=>x._id!==p._id);render()}catch(e){toast("Registrato, ma la voce in attesa non si è cancellata: scartala a mano.")}
  return true;
}

/* ---------- importazione ---------- */
function importFile(file){
  const rd=new FileReader();
  rd.onload=()=>{let j;try{j=JSON.parse(rd.result)}catch(e){toast("Il file non è un JSON valido.");return}
    if(!j||j.app!=="grossbox-gestionale"||!j.months){toast("Questo non è un file storico del gestionale.");return}
    const keys=Object.keys(j.months).filter(k=>/^\d{4}-\d{2}$/.test(k)).sort(),n=keys.reduce((a,k)=>a+j.months[k].length,0),over=keys.filter(k=>S.months[k]).length;
    openModal("Importa lo storico",'<p>Il file contiene <b>'+n+" movimenti</b> in "+keys.length+" mesi, da "+MESI_L[+keys[0].slice(5)-1]+" "+keys[0].slice(0,4)+" a "+MESI_L[+keys[keys.length-1].slice(5)-1]+" "+keys[keys.length-1].slice(0,4)+".</p>"+(over?"<p><b>"+over+" mesi sono già presenti</b> e verranno sostituiti con il contenuto del file.</p>":"")+(j.config?'<p class="note">Vengono caricati anche categorie, eventi, budget e saldi di partenza del file.</p>':"")+'<progress id="imp-prog" max="'+keys.length+'" value="0" hidden></progress>',async()=>{
      const pr=$("imp-prog");pr.hidden=false;
      try{for(let i=0;i<keys.length;i++){const k=keys[i];await writeMonth(k,j.months[k]);pr.value=i+1;await new Promise(r=>setTimeout(r,90))}
        if(j.config){const c=Object.assign(JSON.parse(JSON.stringify(DEF_CFG)),j.config);c.cats=newCats();c.catsV=3;S.cfg=c;await writeKey("config",c);await savePub(j.nomi||[])}
        toast("Importati "+n+" movimenti");render()}
      catch(e){render();return "Importazione interrotta: "+((e&&e.message)||"errore")+". Puoi ripeterla: i mesi già scritti vengono solo sovrascritti."}
    });$("m-ok").textContent="Importa";
  };rd.readAsText(file);
}

/* ---------- eventi dell'interfaccia ---------- */
document.addEventListener("click",async ev=>{
  const t=ev.target.closest("[data-act]");if(!t)return;const act=t.dataset.act;
  if(act==="close")return closeModal();
  if(act==="logout"){try{await logout(location.pathname)}catch(e){location.reload()}return}
  if(act==="reload")return location.reload();
  if(act==="refresh"){t.disabled=true;await refresh();return}
  if(act==="become-admin"){t.disabled=true;return becomeAdmin()}
  if(act==="lg-show")return showLogin(t.dataset.to);
  if(act==="new")return movModal();
  if(act==="giro")return giroModal();
  if(act==="tbly"){S.tblY=!S.tblY;return render()}
  if(act==="pm"){S.pm=S.pm===t.dataset.m?"":t.dataset.m;return render()}
  if(act==="fix")return fixModal(t.dataset.c);
  if(act==="edit"){const r=findRow(t.dataset.k,t.dataset.id);if(r)r.t==="G"?giroModal(r):r.t==="R"?fixModal(r.m,r):movModal(r);return}
  if(act==="del-row"){if(t.dataset.sure){const r=findRow(t.dataset.k,t.dataset.id);closeModal();if(r)deleteRow(r)}else{t.dataset.sure="1";t.textContent="Conferma eliminazione"}return}
  if(act==="all"){S.showAll=true;return render()}
  if(act==="csv"){const rows=filtered(),q=s=>'"'+String(s||"").replace(/"/g,'""')+'"',n=v=>v.toFixed(2).replace(".",",");
    const txt="Data;Tipo;Categoria;Nome;Descrizione;Metodo;Evento;Entrata;Uscita\n"+rows.map(r=>[dmy(r.d),r.t==="E"?"Entrata":r.t==="U"?"Uscita":r.t==="R"?"Rettifica":"Giroconto",q(r.c),q(r.n),q(rowDesc(r)),r.t==="G"||r.t==="R"?"":r.m,q(r.e),r.t==="E"||(r.t==="R"&&r.a>0)?n(r.a):"",r.t==="E"||(r.t==="R"&&r.a>0)?"":n(Math.abs(r.a))].join(";")).join("\n");
    try{await navigator.clipboard.writeText(txt);toast(rows.length+" movimenti copiati: incollali in Excel o Fogli Google")}catch(e){toast("Copia non consentita dal browser")}return}
  if(act==="reg"||act==="reg-del"){const p=S.pending.find(x=>x._id===t.dataset.id);if(!p)return;t.disabled=true;
    if(act==="reg"){if(await registerPending(p))toast("Incasso registrato")}
    else if(t.dataset.sure){try{await delItem(COL.cassa,p._id);S.pending=S.pending.filter(x=>x._id!==p._id);render();toast("Incasso scartato")}catch(e){toast("Non è stato possibile scartarlo")}}
    else{t.dataset.sure="1";t.textContent="Conferma";t.disabled=false}return}
  if(act==="reg-all"){t.disabled=true;let n=0;for(const p of pendingList()){if(await registerPending(p))n++;await new Promise(r=>setTimeout(r,120))}toast(n+" incassi registrati");return}
  if(act==="my-del"){try{await delItem(COL.cassa,t.dataset.id);S.myPending=S.myPending.filter(x=>x._id!==t.dataset.id);renderCassaList()}catch(e){toast("Non è stato possibile eliminarlo")}return}
  if(act==="ev-rows"){S.f={q:"",mese:"",tipo:"",cat:"",met:"",ev:t.dataset.ev};S.year=+t.dataset.y;S.showAll=false;location.hash="movimenti";S.view="movimenti";return render()}
  if(act==="ev-del"){const c=cloneCfg();c.eventi=c.eventi.filter(e=>e.n!==t.dataset.ev);return saveCfg(c)}
  if(act==="new-ev")return openModal("Nuovo evento",'<div class="form"><label class="full">Nome<input type="text" id="e-nome" placeholder="Es. GrossXmas 2027"></label><label>Data<input type="date" id="e-data" value="'+TODAY+'"></label></div>',async()=>{
    const n=$("e-nome").value.trim(),d=$("e-data").value;if(!n)return "Scrivi il nome dell'evento.";if(!d)return "Scegli la data.";
    const c=cloneCfg();if(c.eventi.some(e=>e.n.toLowerCase()===n.toLowerCase()))return "Esiste già un evento con questo nome.";c.eventi.push({n,d});await saveCfg(c)});
  if(act==="new-cat")return openModal("Nuova categoria",'<div class="form"><label class="full">Nome<input type="text" id="k-nome"></label><label class="full">Si usa per<select id="k-kind"><option value="EU">Entrate e uscite</option><option value="E">Solo entrate</option><option value="U">Solo uscite</option></select></label></div>',async()=>{
    const n=$("k-nome").value.trim();if(!n)return "Scrivi il nome della categoria.";const c=cloneCfg();if(c.cats.some(x=>x.n.toLowerCase()===n.toLowerCase()))return "Questa categoria esiste già.";c.cats.push({n,k:$("k-kind").value});await saveCfg(c)});
  if(act==="saldi"){const s=cfg().saldi;return openModal("Saldi di partenza",'<div class="form"><label class="full">Data di partenza<input type="date" id="s-dal" value="'+h(s.dal)+'"></label>'+CONTI.map((c,i)=>"<label"+(i===2?' class="full"':"")+">"+c+'<input type="text" inputmode="decimal" id="s-'+i+'" value="'+String(Number(s.v[c])||0).replace(".",",")+'"></label>').join("")+'</div><p class="note">I saldi dei conti partono da questi importi e sommano i movimenti da questa data in poi.</p>',async()=>{
    const c=cloneCfg(),d=$("s-dal").value;if(!d)return "Scegli la data.";const v={};for(let i=0;i<3;i++){const a=parseAmt($("s-"+i).value);if(isNaN(a))return "Controlla l'importo di "+CONTI[i]+".";v[CONTI[i]]=a}c.saldi={dal:d,v};await saveCfg(c)})}
  if(act==="copy-budget"){const c=cloneCfg();c.budget[S.year]=JSON.parse(JSON.stringify(c.budget[S.year-1]));return saveCfg(c)}
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&$("modal").classList.contains("on"))closeModal();if(e.key==="Enter"&&e.target.matches&&e.target.matches("tr[data-act]"))e.target.click()});
document.addEventListener("submit",async e=>{e.preventDefault();
  if(e.target.id==="cassa-form")return submitCassa();
  if(e.target.id==="lg-in")return doAuth(e.target,()=>login($("li-email").value.trim(),$("li-pw").value));
  if(e.target.id==="lg-up")return doAuth(e.target,()=>register($("lu-email").value.trim(),$("lu-pw").value,{firstName:$("lu-nome").value.trim(),lastName:$("lu-cogn").value.trim()}));
  if(e.target.id==="lg-ver")return doAuth(e.target,()=>verifyEmail($("lv-code").value.trim()));
  if(e.target.id==="m-form"&&modalSubmit){const ok=$("m-ok");ok.disabled=true;const msg=await modalSubmit();if(msg){if($("m-err"))$("m-err").textContent=msg;if($("m-ok"))$("m-ok").disabled=false}else closeModal()}});
document.addEventListener("change",e=>{const t=e.target;
  if(t.id==="year")return setYear(+t.value);
  if(t.id==="p-mese"){S.pm=t.value;return render()}
  if(t.dataset.f){S.f[t.dataset.f]=t.value;S.showAll=false;return render()}
  if(t.name==="f-tipo"){const s=$("f-cat"),cur=s.value;s.innerHTML=catOptions(t.value,cur);return updateBol()}
  if(t.id==="f-cat"){const k=(cfg().cats.find(c=>c.n===t.value)||{}).k||"EU",cur=document.querySelector('input[name="f-tipo"]:checked');
    if(cur&&!k.includes(cur.value)){const o=document.querySelector('input[name="f-tipo"][value="'+(k.includes("U")?"U":"E")+'"]');if(o)o.checked=true}
    return updateBol()}
  if(t.id==="f-btipo")return updateBol();
  if(t.id==="imp-file"&&t.files[0]){importFile(t.files[0]);t.value="";return}
  if(t.dataset.bud){const a=t.value.trim()===""?0:parseAmt(t.value);if(isNaN(a)||a<0){toast("Importo non valido");return}
    const c=cloneCfg(),y=S.year;c.budget=c.budget||{};c.budget[y]=c.budget[y]||{E:{},U:{}};c.budget[y][t.dataset.bud]=c.budget[y][t.dataset.bud]||{};
    if(a)c.budget[y][t.dataset.bud][t.dataset.cat]=a;else delete c.budget[y][t.dataset.bud][t.dataset.cat];deferred=false;saveCfg(c)}});
document.addEventListener("input",e=>{if(e.target.id==="q"){S.f.q=e.target.value;S.showAll=false;render()}});
document.addEventListener("focusout",()=>{if(deferred){deferred=false;setTimeout(render,0)}});
$("modal").addEventListener("mousedown",e=>{if(e.target===$("modal"))closeModal()});
function route(){const v=location.hash.replace("#","");if(VIEWS.some(x=>x[0]===v))S.view=v;else if(!v)S.view="panoramica";render()}
window.addEventListener("hashchange",route);

route();subscribeMember(onMember);onMember();
setInterval(()=>{if(S.role==="admin"&&S.ready&&!document.hidden){loadPending().then(dataRender).catch(()=>{});syncApp(false)}},120000);