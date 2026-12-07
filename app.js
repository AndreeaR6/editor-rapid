const list=document.getElementById('list');
// Auto-save: textele si dimensiunile editoarelor se pastreaza doar in acest browser (localStorage)
const SAVE_KEY='er_cards';
let saveTimer=0;
function saveNow(){
 clearTimeout(saveTimer);
 try{
  const data=[...list.querySelectorAll('textarea')].map(x=>({v:x.value,w:x.style.width||'',h:x.style.height||''}));
  const prev=loadSaved().map(d=>d.v||'').join('\u0001'),cur=data.map(d=>d.v).join('\u0001');
  localStorage.setItem(SAVE_KEY,JSON.stringify(data));
  if(!syncApplying&&prev!==cur&&(prev.replace(/\u0001/g,'').trim()||cur.replace(/\u0001/g,'').trim())){localStorage.setItem('er_ts',String(Date.now()));syncSoon()}
 }catch(e){}
 driveWrite();
}
function saveSoon(){clearTimeout(saveTimer);saveTimer=setTimeout(saveNow,300)}
function loadSaved(){
 try{const d=JSON.parse(localStorage.getItem(SAVE_KEY)||'[]');return Array.isArray(d)?d:[]}catch(e){return []}
}
window.addEventListener('pagehide',saveNow);
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveNow()});
function clean(s){return s.replace(/\s*\(RT[^)]*\)/g,'').replace(/\s*\(site dedus din email\)/gi,'').replace(/^(Chat Olark\s+)?\d{1,2}\.\d{1,2}(\.\d{2,4})?:\s*/gm,'').replace(/;\s*rezolvat\b\.?/gi,'').replace(/[ \t]+$/gm,'')}
function makeCard(after){
 const c=document.createElement('div');c.className='card';
 c.innerHTML='<div class="row bar"><span class="grip" title="Trage pentru a muta editorul">&#8942;&#8942;</span><button data-a="copy">Copiaza</button><button data-a="diac">Fara diacritice</button><button data-a="ws">Curata spatii</button><button data-a="desc">Curata descrierea</button><button data-a="clr">Goleste</button><button data-a="dup">Duplica editor</button><button data-a="del">Sterge editor</button></div><textarea spellcheck="false" placeholder="Scrie sau lipeste textul aici..."></textarea><div class="row foot"><span class="cnt"></span><span class="msg" aria-live="polite"></span></div>';
 const t=c.querySelector('textarea'),cnt=c.querySelector('.cnt'),msg=c.querySelector('.msg');
 const say=m=>{msg.textContent=m;setTimeout(()=>{if(msg.textContent===m)msg.textContent=''},1800)};
 const upd=()=>{const v=t.value;const w=v.trim()?v.trim().split(/\s+/).length:0;cnt.textContent=v.length+' car. · '+w+' cuv. · '+(v?v.split('\n').length:0)+' rd.'};
 t.addEventListener('input',()=>{upd();saveSoon()});
 c.querySelector('.bar').addEventListener('click',async e=>{
  const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
  if(a==='copy'){if(!t.value){say('Nimic de copiat');return}
   try{await navigator.clipboard.writeText(t.value);say('Copiat')}
   catch(x){t.select();let ok=false;try{ok=document.execCommand('copy')}catch(y){}say(ok?'Copiat':'Nu s-a putut copia')}}
  else if(a==='diac'){t.value=t.value.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ș|ş/g,'s').replace(/Ș|Ş/g,'S').replace(/ț|ţ/g,'t').replace(/Ț|Ţ/g,'T');upd();say('Diacritice scoase')}
  else if(a==='ws'){t.value=t.value.split('\n').map(l=>l.replace(/[ \t]+$/,'').replace(/ {2,}/g,' ')).join('\n').replace(/\n{3,}/g,'\n\n').trim();upd();say('Spatii curatate')}
  else if(a==='desc'){const s=t.selectionStart,f=t.selectionEnd,sel=s!==f;t.value=sel?t.value.slice(0,s)+clean(t.value.slice(s,f))+t.value.slice(f):clean(t.value);upd();say(sel?'Selectia curatata':'Descrieri curatate')}
  else if(a==='clr'){t.value='';upd();t.focus();say('Golit')}
  else if(a==='dup'){const n=makeCard(c);n.querySelector('textarea').focus()}
  else if(a==='del'){if(list.children.length>1){c.remove()}else{t.value='';upd();say('Ultimul editor ramane, golit')}}
  if(a!=='copy')saveNow();
 });
 const g=c.querySelector('.grip');
 g.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();c.classList.add('drag');
  const mv=ev=>{
   const nxt=[...list.children].filter(x=>x!==c).find(x=>{const r=x.getBoundingClientRect();return ev.clientY<r.top+r.height/2});
   if(nxt!==c.nextElementSibling)list.insertBefore(c,nxt||null);
  };
  const up=()=>{c.classList.remove('drag');saveNow();document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up)};
  document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
 });
 if(window.ResizeObserver)new ResizeObserver(()=>saveSoon()).observe(t);
 if(after)after.after(c);else list.appendChild(c);
 upd();return c;
}
const saved=loadSaved();
if(saved.length){
 saved.forEach(d=>{const t=makeCard().querySelector('textarea');t.value=typeof d.v==='string'?d.v:'';if(/^\d+(\.\d+)?px$/.test(d.w))t.style.width=d.w;if(/^\d+(\.\d+)?px$/.test(d.h))t.style.height=d.h;t.dispatchEvent(new Event('input'))});
 list.querySelector('textarea').focus();
}else{
 const first=makeCard();first.querySelector('textarea').focus();
}
// Aplicatie instalata (PWA): fisierele deschise cu 'Open with' ajung in editor
if('launchQueue' in window){
 launchQueue.setConsumer(async p=>{
  for(const h of p.files){
   const txt=await (await h.getFile()).text();
   let t=[...list.querySelectorAll('textarea')].find(x=>!x.value);
   if(!t){t=makeCard().querySelector('textarea')}
   t.value=txt;t.dispatchEvent(new Event('input'));
  }
  showTab('text');
 });
}
// Fila Calendar / Calendly: adresa si linkul public se pastreaza doar in browserul ei (localStorage), nu in cod
const tabs=document.getElementById('tabs');
const panes={text:list,cal:document.getElementById('cal'),cly:document.getElementById('cly')};
const store={get:k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(e){}}};
function calUrl(v){v=v.trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))return '';return 'https://calendar.google.com/calendar/embed?src='+encodeURIComponent(v)+'&mode=MONTH&ctz=Europe%2FBucharest&wkst=2&showTitle=0&showPrint=0&showTabs=0&showCalendars=0'}
function clyUrl(v){try{const x=new URL(v.trim());if(x.protocol!=='https:'||(x.hostname!=='calendly.com'&&!x.hostname.endsWith('.calendly.com'))||/^\/app(\/|$)/.test(x.pathname)||x.pathname==='/')return '';x.searchParams.set('embed_domain',location.hostname);x.searchParams.set('embed_type','Inline');return x.href}catch(e){return ''}}
function setupPane(pane,c){
 const draw=()=>{
  const saved=store.get(c.key),url=saved&&c.url(saved);
  pane.textContent='';
  const bar=document.createElement('div');bar.className='row bar';
  const a=document.createElement('a');a.className='btn';a.href=c.open;a.target='_blank';a.rel='noopener';a.textContent=c.openLabel;bar.append(a);
  if(url){const b=document.createElement('button');b.textContent='Schimba';b.onclick=()=>{store.set(c.key,'');draw()};bar.append(b)}
  pane.append(bar);
  if(url){
   const f=document.createElement('iframe');f.src=url;f.title=c.title;pane.append(f);
   const h=document.createElement('p');h.className='hint';h.textContent=c.hint;pane.append(h);
  }else{
   const r=document.createElement('div');r.className='row';
   const i=document.createElement('input');i.placeholder=c.ph;i.setAttribute('aria-label',c.ph);
   const s=document.createElement('button');s.textContent='Salveaza';
   const m=document.createElement('p');m.className='hint';m.textContent=c.ask;
   const go=()=>{if(!c.url(i.value)){m.textContent=c.bad;m.className='hint err';return}store.set(c.key,i.value.trim());draw()};
   s.onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()};
   r.append(i,s);pane.append(r,m);
  }
 };
 pane._draw=draw;
}
setupPane(panes.cal,{key:'er_cal',url:calUrl,open:'https://calendar.google.com/calendar/u/0/r/month',openLabel:'Deschide calendarul',title:'Google Calendar',ph:'adresa Gmail a calendarului',ask:'Se salveaza doar in acest browser.',bad:'Adresa nu pare valida.',hint:'Daca ramane gol, e nevoie de login Google in acelasi browser; foloseste "Deschide calendarul".'});
setupPane(panes.cly,{key:'er_cly',url:clyUrl,open:'https://calendly.com/app/scheduling/meeting_types/user/me',openLabel:'Deschide panoul Calendly',title:'Calendly',ph:'link public calendly.com/...',ask:'Panoul din cont nu se poate incorpora; lipeste linkul public de programare. Se salveaza doar in acest browser.',bad:'Linkul trebuie sa fie public, https://calendly.com/nume/..., nu din /app.',hint:'Panoul de administrare se deschide din butonul de mai sus.'});
function showTab(t){
 for(const k in panes)panes[k].hidden=k!==t;
 for(const b of tabs.children){const on=b.dataset.t===t;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)}
 document.getElementById('tools').hidden=t!=='text';
 const p=panes[t];if(p._draw&&!p.dataset.d){p.dataset.d='1';p._draw()}
}
tabs.addEventListener('click',e=>{const t=e.target.dataset&&e.target.dataset.t;if(t)showTab(t)});
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{})}

// Descarca: toate editoarele cu text, intr-un fisier .txt (copie pentru Drive / repo privat)
document.getElementById('dl').addEventListener('click',()=>{
 const parts=[...list.querySelectorAll('textarea')].map(x=>x.value).filter(v=>v.trim());
 const btn=document.getElementById('dl');
 if(!parts.length){btn.textContent='Nimic de descarcat';setTimeout(()=>{btn.textContent='Descarca'},1800);return}
 const txt=parts.join('\n\n----------\n\n')+'\n';
 const d=new Date(),p=n=>String(n).padStart(2,'0');
 const name='editor-rapid-'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+'-'+p(d.getMinutes())+'.txt';
 const url=URL.createObjectURL(new Blob([txt],{type:'text/plain;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
 btn.textContent='Descarcat';setTimeout(()=>{btn.textContent='Descarca'},1800);
});

// Folder Drive: un folder sincronizat cu Google Drive (alegi o data); textele se scriu singure intr-un .txt acolo
var dirH=null,dwQ=Promise.resolve(),dwLast='';
const DRV_FILE='editor-rapid-texte.txt',drvBtn=document.getElementById('drv'),drvSt=document.getElementById('drvst');
function idb(mode,fn){return new Promise((res,rej)=>{try{
 const r=indexedDB.open('er_db',1);
 r.onupgradeneeded=()=>r.result.createObjectStore('h');
 r.onerror=()=>rej(r.error);
 r.onsuccess=()=>{const db=r.result,tx=db.transaction('h',mode),q=fn(tx.objectStore('h'));
  tx.oncomplete=()=>{db.close();res(q&&q.result)};tx.onerror=tx.onabort=()=>{db.close();rej(tx.error)}};
}catch(e){rej(e)}})}
function drvMsg(m,bad){drvSt.textContent=m;drvSt.className='stat'+(bad?' bad':'')}
function drvText(){const p=[...list.querySelectorAll('textarea')].map(x=>x.value).filter(v=>v.trim());return p.length?p.join('\n--\n')+'\n':''}
var needPick=false;
function driveWrite(){
 if(!dirH)return;
 const txt=drvText();
 if(!txt||txt===dwLast)return; // editoare goale: nu suprascriu fisierul cu gol
 dwQ=dwQ.then(async()=>{
  try{
   if(dirH.queryPermission&&await dirH.queryPermission({mode:'readwrite'})!=='granted'){drvBtn.textContent='Reconecteaza Drive';drvMsg('Folder: '+dirH.name+' - apasa Reconecteaza');return}
   const f=await dirH.getFileHandle(DRV_FILE,{create:true}),w=await f.createWritable();
   await w.write(txt);await w.close();dwLast=txt;needPick=false;
   if(drvBtn.textContent!=='Schimba folder')drvBtn.textContent='Schimba folder';
   const d=new Date();drvMsg('Scris in '+dirH.name+' la '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'));
  }catch(e){needPick=true;drvBtn.textContent='Alege alt folder';drvMsg('Nu s-a putut scrie ('+(e&&e.name||'eroare')+(e&&e.message?': '+String(e.message).slice(0,70):'')+')',true)}
 });
}
async function drvInit(){
 if(!window.showDirectoryPicker){document.getElementById('tools').querySelector('#drv').hidden=true;return}
 try{
  const h=await idb('readonly',s=>s.get('dir'));
  if(!h)return;
  dirH=h;
  if(await h.queryPermission({mode:'readwrite'})==='granted'){drvBtn.textContent='Schimba folder';drvMsg('Folder: '+h.name);driveWrite()}
  else{drvBtn.textContent='Reconecteaza Drive';drvMsg('Folder: '+h.name+' - apasa Reconecteaza')}
 }catch(e){}
}
drvBtn.addEventListener('click',async()=>{
 try{
  if(dirH&&!needPick&&drvBtn.textContent==='Reconecteaza Drive'){
   if(await dirH.requestPermission({mode:'readwrite'})==='granted'){drvBtn.textContent='Schimba folder';dwLast='';drvMsg('Folder: '+dirH.name);driveWrite();return}
  }
  const h=await window.showDirectoryPicker({mode:'readwrite',id:'er-drive'});
  dirH=h;dwLast='';needPick=false;
  try{await idb('readwrite',s=>s.put(h,'dir'))}catch(e){}
  drvBtn.textContent='Schimba folder';drvMsg('Folder: '+h.name);
  if(!drvText())drvMsg('Folder: '+h.name+' - se scrie cand ai text');
  driveWrite();
 }catch(e){if(e&&e.name!=='AbortError')drvMsg('Nu s-a putut alege folderul ('+(e.name||'eroare')+')',true)}
});
drvInit();

// Sync cu Google Drive (merge si pe mobil): textele se trimit la un script Apps Script al ei, protejat cu o cheie
// Cheia se scrie o singura data pe fiecare dispozitiv si ramane doar in browserul respectiv (localStorage), nu in cod
const SYNC_URL='https://script.google.com/macros/s/AKfycbzn_GEmb2CZEvfYGp8Fq-TItVWok5b4de7zQWGyKy2sZzcIAFipnid0cDhka-v5EihMow/exec';
var syncApplying=false,syncBusy=false,syncPending=false,syncTimer=0;
const syncSt=document.getElementById('syncst');
function syncMsg(m,bad){syncSt.textContent=m;syncSt.className='stat'+(bad?' bad':'')}
function syncKey(){return store.get('er_key')}
function localTs(){return Number(store.get('er_ts'))||0}
function hhmm(){const d=new Date(),p=n=>String(n).padStart(2,'0');return p(d.getHours())+':'+p(d.getMinutes())}
async function syncPost(body,keep){
 const r=await fetch(SYNC_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({key:syncKey()},body)),keepalive:!!keep});
 return r.json();
}
function syncSoon(){
 if(!syncKey())return;
 clearTimeout(syncTimer);syncPending=true;
 syncTimer=setTimeout(()=>{syncPending=false;if(syncBusy){syncSoon();return}syncBusy=true;doPush(false).finally(()=>{syncBusy=false})},2000);
}
async function doPush(keep){
 try{
  const cards=[...list.querySelectorAll('textarea')].map(x=>({v:x.value}));
  const r=await syncPost({action:'put',ts:localTs()||Date.now(),cards},keep);
  if(r.ok)syncMsg('Sync OK la '+hhmm());
  else syncMsg(r.err==='key'?'Cheie gresita':'Eroare sync: '+String(r.err).slice(0,60),true);
 }catch(e){syncMsg('Sync: fara conexiune',true)}
}
function syncApply(d){
 syncApplying=true;
 try{
  const old=loadSaved(),cards=Array.isArray(d.cards)&&d.cards.length?d.cards:[{v:''}];
  list.textContent='';
  cards.forEach((c,i)=>{
   const t=makeCard().querySelector('textarea');
   t.value=typeof c.v==='string'?c.v:'';
   const o=old[i];
   if(o){if(/^\d+(\.\d+)?px$/.test(o.w))t.style.width=o.w;if(/^\d+(\.\d+)?px$/.test(o.h))t.style.height=o.h}
   t.dispatchEvent(new Event('input'));
  });
  saveNow();
  store.set('er_ts',String(d.ts));
 }finally{syncApplying=false}
}
async function syncCheck(){
 if(!syncKey()){syncMsg('Sync: introdu cheia (butonul Cheie)',true);return}
 if(syncBusy)return;
 syncBusy=true;
 try{
  syncMsg('Sync...');
  const r=await syncPost({action:'get'});
  if(!r.ok){syncMsg(r.err==='key'?'Cheie gresita':'Eroare sync: '+String(r.err).slice(0,60),true);return}
  const rt=(r.data&&Number(r.data.ts))||0,lt=localTs();
  if(rt>lt){syncApply(r.data);syncMsg('Preluat din Drive la '+hhmm())}
  else if(lt>rt){await doPush(false)}
  else syncMsg('Sync OK la '+hhmm());
 }catch(e){syncMsg('Sync: fara conexiune',true)}
 finally{syncBusy=false}
}
function keyUI(){
 const box=document.getElementById('syncbox');
 if(box.firstChild)return;
 const i=document.createElement('input');i.type='password';i.autocomplete='new-password';i.placeholder='cheia (gol = sterge)';i.setAttribute('aria-label','Cheia de sincronizare');
 const b=document.createElement('button');b.type='button';b.textContent='Salveaza cheia';
 const go=()=>{store.set('er_key',i.value.trim());box.textContent='';if(syncKey())syncCheck();else syncMsg('Cheia a fost stearsa')};
 b.onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()};
 box.append(i,' ',b);i.focus();
}
document.getElementById('sync').addEventListener('click',()=>{if(syncKey())syncCheck();else keyUI()});
document.getElementById('synckeybtn').addEventListener('click',keyUI);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(syncPending&&syncKey()){clearTimeout(syncTimer);syncPending=false;doPush(true)}}
 else syncCheck();
});
if(syncKey())syncCheck();
