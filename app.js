const list=document.getElementById('list');
// Auto-save: textele si dimensiunile editoarelor se pastreaza doar in acest browser (localStorage)
const SAVE_KEY='er_cards';
let saveTimer=0;
// Privat: editorul nu ajunge in browser, istoric, folderul Drive, sync sau 'Descarca'
const pubCards=()=>[...list.querySelectorAll('textarea')].filter(x=>!x._card.priv);
// Text cu o posibila cheie/parola: pana alege ea, se pastreaza doar ultima varianta de dinainte
function safeVal(x){const st=x._card;if(!st.okSec&&hasSecret(x.value))return st.safe;return st.safe=x.value}
// Istoric: texte din ultimele 24 de ore, doar in acest browser (nu merg in Drive sau sync)
// Textele care par sa contina chei API, tokenuri sau parole nu se pastreaza
function hasSecret(v){
 if(/-----BEGIN [A-Z ]*PRIVATE KEY|\b(sk|pk|rk)[-_][\w-]{16,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bAKIA[A-Z0-9]{12,}|\bAIza[\w-]{20,}|\bxox[a-z]-[\w-]{10,}|\beyJ[\w-]{8,}\.[\w-]{8,}/.test(v))return true;
 if(/\b(parol[aăe]\w*|pass(word|wd|es)?|pwd|pin|(api|secret|access|private|auth)[ _-]?key|apikey|chei[ea]( api)?|client[ _-]?secret|secret|token(ul)?|bearer|authorization)\b["'\]]*\s*(este|e|is)?\s*(=>|[:=]|-(?=\s))\s*["']?[^\s"']{4,}/i.test(v))return true;
 if(/\b(parola|password|pass|pwd|bearer|api[ _-]?key|token)\s+(este\s+|e\s+)?["']?(?=\S*\d)[^\s"']{6,}/i.test(v))return true;
 return v.replace(/https?:\/\/[^\s?#]+/g,' ').split(/[\s"'<>,;()=&?]+/).some(w=>{
  if(w.includes('@')&&/@[\w-]+\.\w/.test(w))return false;
  if(/^[\w+\/.-]{20,}$/.test(w)&&/\d/.test(w)&&/[a-z]/i.test(w)&&(w.match(/\d/g).length>=4))return true;
  return w.length>=8&&/[a-z]/.test(w)&&/[A-Z]/.test(w)&&/\d/.test(w)&&/[!@#$%^*+~]/.test(w);
 });
}
function histOff(){try{return localStorage.getItem('er_histoff')==='1'}catch(e){return false}}
const HIST_DAYS=1,HIST_MAX=200,HIST_CHARS=1e6;
function histAll(){try{const d=JSON.parse(localStorage.getItem('er_hist')||'[]'),m=Date.now()-HIST_DAYS*864e5;return Array.isArray(d)?d.filter(x=>x&&typeof x.v==='string'&&x.t>m):[]}catch(e){return []}}
function histWrite(a){
 if(histOff())a=[];
 a=a.filter(x=>!hasSecret(x.v));
 a.sort((x,y)=>y.t-x.t);let n=0;a=a.slice(0,HIST_MAX).filter(x=>(n+=x.v.length)<=HIST_CHARS);
 for(;;){try{localStorage.setItem('er_hist',JSON.stringify(a));return}catch(e){if(!a.length)return;a=a.slice(0,a.length>>1)}}
}
// acelasi text continuat = aceeasi inregistrare; text golit, inlocuit sau din alta zi = inregistrare noua
function histSame(a,b){
 if(b.length<a.length*.6)return false;
 const m=Math.min(a.length,b.length);let p=0,q=0;
 while(p<m&&a[p]===b[p])p++;
 while(q<m-p&&a[a.length-1-q]===b[b.length-1-q])q++;
 return p+q>=a.length*.5;
}
function histNote(cards){
 if(histOff())return;
 const a=histAll();let ch=false;const now=Date.now();
 for(const t of cards){
  const st=t._card,v=t.value;if(st.priv)continue;if(!v.trim()||v.length>2e5)continue;
  if(hasSecret(v)){const i=a.findIndex(y=>y.id===st.hid);if(i>=0){a.splice(i,1);ch=true}st.hid='';continue}
  let x=a.find(y=>y.id===st.hid);
  if(x&&x.v===v){if(x.l!==st.lang){x.l=st.lang;ch=true}continue}
  const same=a.find(y=>y.v===v);
  if(same){st.hid=same.id;same.t=now;same.l=st.lang;ch=true;continue}
  if(x&&new Date(x.t).toDateString()===new Date(now).toDateString()&&histSame(x.v,v)){x.v=v;x.t=now;x.l=st.lang}
  else{st.hid=now.toString(36)+Math.random().toString(36).slice(2,7);a.push({id:st.hid,t:now,v,l:st.lang})}
  ch=true;
 }
 if(ch)histWrite(a);
}
function saveNow(){
 clearTimeout(saveTimer);
 histNote(list.querySelectorAll('textarea'));
 try{
  const data=pubCards().map(x=>({v:safeVal(x),w:x.style.width||'',h:x.style.height||'',l:x._card.lang,g:x._card.tags,i:x._card.hid,s:x._card.okSec?1:0,f:x._card.f||0}));
  const prev=loadSaved().map(d=>d.v||'').join('\u0001'),cur=data.map(d=>d.v).join('\u0001');
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(data))}
  catch(e){histWrite(histAll().slice(0,20));localStorage.setItem(SAVE_KEY,JSON.stringify(data))} // memorie plina: textele curente au prioritate
  if(!syncApplying&&prev!==cur&&(prev.replace(/\u0001/g,'').trim()||cur.replace(/\u0001/g,'').trim())){localStorage.setItem('er_ts',String(Math.max(Date.now(),localTs()+1)));syncSoon()}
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
// Limbaje: editorul de cod (cod.js) si dictionarul (ro.bin) se incarca doar la prima folosire
const LANGS={text:'Text',html:'HTML',php:'PHP + HTML',js:'JavaScript',ts:'TypeScript',jsx:'React (JSX)',tsx:'React (TSX)',vue:'Vue',css:'CSS',scss:'SCSS',python:'Python',sql:'SQL (MySQL)',json:'JSON',xml:'XML',yaml:'YAML',md:'Markdown',java:'Java',kotlin:'Kotlin',c:'C',cpp:'C++',csharp:'C#',go:'Go',rust:'Rust',swift:'Swift',objc:'Objective-C',dart:'Dart (Flutter)',scala:'Scala',groovy:'Groovy',ruby:'Ruby',perl:'Perl',lua:'Lua',r:'R',haskell:'Haskell',pascal:'Pascal',vb:'VB / VBA',vbs:'VBScript',bash:'Bash / Linux',powershell:'PowerShell',jinja:'Twig / Liquid / Jinja',nginx:'Nginx',docker:'Dockerfile',ini:'INI / .env',diff:'Diff'};
const EXT={html:'html',htm:'html',php:'php',js:'js',mjs:'js',ts:'ts',jsx:'jsx',tsx:'tsx',vue:'vue',css:'css',scss:'scss',py:'python',sql:'sql',json:'json',xml:'xml',svg:'xml',yml:'yaml',yaml:'yaml',md:'md',java:'java',kt:'kotlin',c:'c',h:'c',cpp:'cpp',cs:'csharp',go:'go',rs:'rust',swift:'swift',dart:'dart',rb:'ruby',pl:'perl',lua:'lua',r:'r',vb:'vb',bas:'vb',vbs:'vbs',sh:'bash',bat:'text',ps1:'powershell',twig:'jinja',liquid:'jinja',conf:'nginx',ini:'ini',env:'ini',diff:'diff',patch:'diff'};
const jsLoad={};
function loadJs(f){return jsLoad[f]||(jsLoad[f]=new Promise((ok,no)=>{const x=document.createElement('script');x.src=f;x.onload=ok;x.onerror=()=>{delete jsLoad[f];x.remove();no(new Error(f))};document.head.append(x)}))}
async function needCod(){if(!window.ErCod)await loadJs('cod.js')}
async function needCorect(){if(!window.ErCorect)await loadJs('corect.js');await ErCorect.load()}
function guess(v){
 const t=v.trim();if(t.length<12)return '';
 if(/<\?(php|=)/.test(t))return 'php';
 if(/^[\[{]/.test(t)){try{JSON.parse(t);return 'json'}catch(e){}}
 if(/^<\?xml/.test(t))return 'xml';
 if(/^<!doctype html|<\/(html|body|div|p|table|a|span|script|style|ul)>/i.test(t))return 'html';
 if(/^\s*(SELECT\s[\s\S]+\sFROM|INSERT\s+INTO|UPDATE\s+\S+\s+SET|CREATE\s+TABLE|DELETE\s+FROM|ALTER\s+TABLE)\s/im.test(t)&&/^(SELECT|INSERT|UPDATE|CREATE|DELETE|ALTER)\b/i.test(t))return 'sql';
 if(/^#!.*\b(ba)?sh\b/.test(t))return 'bash';
 if(/^\s*(def \w+\(.*\).*:|from [\w.]+ import |import \w+( as \w+)?$|if __name__)/m.test(t))return 'python';
 if(/^\s*(const|let|var)\s+[\w{[]+.*=|=>\s*[{(]|function\s*\w*\(.*\)\s*\{|document\.|console\.log\(/m.test(t))return 'js';
 if(/^[.#@]?[\w.#:\-, >]+\{\s*[\w-]+\s*:[^{}]+;?\s*\}/m.test(t))return 'css';
 return '';
}
const esc=x=>x.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const knownWords=()=>{try{return new Set(JSON.parse(localStorage.getItem('er_dict')||'[]'))}catch(e){return new Set()}};
const cleanTag=x=>String(x).replace(/^#/,'').replace(/\s+/g,' ').trim().slice(0,30);
// SMS: 160 de caractere (153 la mesaje lungi); cu diacritice sau emoji 70 (67)
const GSM='@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',GSM2='^{}\\[~]|€';
function smsInfo(v){
 let n=0,uni=false;for(const ch of v){if(GSM.includes(ch))n++;else if(GSM2.includes(ch))n+=2;else{uni=true;break}}
 if(uni)n=v.length;
 const one=uni?70:160,many=uni?67:153;
 return (n<=one?1:Math.ceil(n/many))+' SMS'+(uni?' (cu diacritice/emoji)':'');
}
// Sabloane: raman in browser (localStorage); se muta pe alt dispozitiv cu Exporta / Importa
const TPL_EX=[
 {n:'Raspuns scurt cu verificare',v:'{salut},\n\nAm verificat in contul dumneavoastra si {ce am gasit}.\n\nMultumim',l:'text'},
 {n:'Cerere de detalii',v:'{salut},\n\nNe puteti trimite, va rugam, {ce avem nevoie}? Verificam si revenim cu un raspuns.\n\nMultumim',l:'text'},
 {n:'Invitatie la un apel',v:'{salut},\n\nVa invitam la un apel scurt, {ziua si ora}, ca sa ne uitam impreuna in cont. Va este bine atunci?\n\nMultumim',l:'text'}];
function tplAll(){try{const d=JSON.parse(localStorage.getItem('er_tpl')||'[]');return Array.isArray(d)?d.filter(x=>x&&typeof x.n==='string'&&typeof x.v==='string'):[]}catch(e){return []}}
function tplSave(a){try{localStorage.setItem('er_tpl',JSON.stringify(a));return true}catch(e){return false}}
function tplAdd(a,x){const n=x.n.trim().slice(0,80),y={n,v:x.v,l:LANGS[x.l]?x.l:'text'},i=a.findIndex(z=>z.n.toLowerCase()===n.toLowerCase());if(i>=0)a[i]=y;else a.push(y);return a}
const TPL_RE=/\{([A-Za-zĂÂÎȘȚăâîșț][\wĂÂÎȘȚăâîșț \-]{0,39})\}/g;
function tplAuto(k){
 const d=new Date(),h=d.getHours(),p=n=>String(n).padStart(2,'0');k=k.toLowerCase();
 if(k==='salut')return h<11?'Buna dimineata':h<18?'Buna ziua':'Buna seara';
 if(k==='data')return p(d.getDate())+'.'+p(d.getMonth()+1)+'.'+d.getFullYear();
 return null;
}
const tplFields=x=>x.l==='text'?[...new Set([...x.v.matchAll(TPL_RE)].map(m=>m[1]))].filter(k=>tplAuto(k)===null):[];
const tplFill=(x,f)=>x.l==='text'?x.v.replace(TPL_RE,(m,k)=>tplAuto(k)??((f[k]||'').trim()||m)):x.v;
// meniuri: unul singur deschis; se inchide la alegere, la clic in afara sau cu Esc
function closeMenus(){document.querySelectorAll('.menu:not([hidden])').forEach(m=>{m.hidden=true;if(m._btn)m._btn.setAttribute('aria-expanded','false')})}
function openMenu(m,b){
 m._btn=b;m.hidden=false;b.setAttribute('aria-expanded','true');m.style.left='0';
 const p=m.offsetParent.getBoundingClientRect(),r=b.getBoundingClientRect(),w=m.offsetWidth;
 m.style.left=Math.max(8,Math.min(r.left,innerWidth-w-16))-p.left-1+'px';m.style.top=r.bottom-p.top+4+'px';
 m.scrollIntoView({block:'nearest'});
}
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.menu,[data-a=more],#morebtn'))closeMenus()});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const m=document.querySelector('.menu:not([hidden])');if(m){closeMenus();m._btn.focus()}});
function makeCard(after,meta){
 const c=document.createElement('div');c.className='card';
 c.innerHTML='<div class="row head"><span class="grip" title="Trage pentru a muta editorul">&#8942;&#8942;</span><select class="lang" aria-label="Tipul textului" title="Text sau limbaj de programare">'+Object.entries(LANGS).map(([k,v])=>'<option value="'+k+'">'+esc(v)+'</option>').join('')+'</select><button data-a="copy">Copiaza</button><button data-a="undo" disabled>Inapoi</button><button data-a="clr">Goleste</button><button data-a="more" aria-expanded="false" title="Sabloane, Privat si unelte">Mai mult</button></div>'
 +'<div class="menu more" hidden><div class="row"><button data-a="tpl" aria-expanded="false" title="Texte salvate, de pus cu un clic">Sabloane</button><button data-a="priv" aria-pressed="false" title="Textul nu se salveaza nicaieri si dispare cand inchizi pagina">Privat</button></div><hr>'
 +'<div class="row bar only-text"><button data-a="diacp" title="Pune diacritice in text sau doar in selectie">Pune diacritice</button><button data-a="diac">Fara diacritice</button><button data-a="fix" title="Arata greselile; nu schimba nimic fara clic">Verifica textul</button><button data-a="ws">Curata spatii</button><button data-a="desc">Curata descrierea</button></div>'
 +'<div class="row bar only-code"><button data-a="find" title="Ctrl+F">Cauta / inlocuieste</button><button data-a="ind" title="Aranjeaza spatiile de la inceputul randurilor">Aranjeaza codul</button><button data-a="prev" aria-pressed="false">Previzualizare</button><button data-a="file" title="Descarca un fisier cu extensia potrivita">Salveaza fisier</button><button data-a="diac">Fara diacritice</button></div>'
 +'<hr><div class="row"><button data-a="dup">Duplica editor</button><button data-a="del">Sterge editor</button></div></div>'
 +'<div class="row note" aria-live="polite" hidden></div>'
 +'<textarea spellcheck="false" placeholder="Scrie sau lipeste textul aici..."></textarea><div class="code" hidden></div><div class="row review tpl" hidden></div><div class="row review res" hidden></div><iframe class="prev" sandbox="allow-scripts" title="Previzualizare" hidden></iframe>'
 +'<div class="row tagrow foot"><span class="chips"></span><input class="tagin" placeholder="+ eticheta" aria-label="Adauga eticheta" maxlength="30" list="taglist"><span class="cnt"></span><button class="hintcode" hidden></button><span class="msg" aria-live="polite"></span></div><span class="size" title="Trage pentru a mari sau micsora"></span>';
 const $=q=>c.querySelector(q),t=$('textarea'),cnt=$('.cnt'),msg=$('.msg'),code=$('.code'),rev=$('.res'),tp=$('.tpl'),prev=$('.prev'),sel=$('.lang'),hint=$('.hintcode');
 const st=t._card={lang:'text',tags:[],hid:(meta&&meta.i)||'',priv:!!(meta&&meta.priv),okSec:!!(meta&&meta.s),safe:meta&&typeof meta.v==='string'?meta.v:'',f:meta&&meta.f>0?+meta.f:0};
 if(st.f)c.style.setProperty('--g',st.f);
 let cm=null,past=[],quiet=false,pt=0;
 const say=(m,ms)=>{msg.textContent=m;setTimeout(()=>{if(msg.textContent===m)msg.textContent=''},ms||1800)};
 const upd=()=>{secNote();cmpSoon();const v=t.value;const w=v.trim()?v.trim().split(/\s+/).length:0;cnt.textContent=!v?'':v.length+' car. · '+w+' cuv. · '+(v?v.split('\n').length:0)+' rd.'+(st.lang==='text'&&v?' · '+smsInfo(v):'')};
 const drawPrev=()=>{if(prev.hidden)return;clearTimeout(pt);pt=setTimeout(()=>{prev.srcdoc=t.value},300)};
 const note=$('.note'),pBtn=$('[data-a=priv]');
 const secNote=()=>{
  if(t.value.trim())st.had=true;else if(st.had){st.had=false;st.okSec=false} // golit: la urmatoarea cheie intreaba din nou
  const k=st.priv?'p':!st.okSec&&hasSecret(t.value)?'s':'';
  if(note.dataset.k===k)return;note.dataset.k=k;note.textContent='';note.hidden=!k;note.classList.toggle('warn',k==='s');
  if(k==='p')note.append('Privat: nu se salveaza nicaieri. Dispare cand inchizi sau reincarci pagina.');
  if(k==='s'){
   const m=(x,f,c)=>{const b=document.createElement('button');b.textContent=x;b.onclick=f;if(c)b.className='best';note.append(b)};
   note.append('Pare o cheie sau o parola. Textul nou nu se salveaza pana alegi: ');
   m('Fa-l Privat',()=>setPriv(true),1);m('Salveaza totusi',()=>{st.okSec=true;secNote();saveNow()});
  }
 };
 const setPriv=on=>{
  st.priv=on;c.classList.toggle('is-priv',on);pBtn.setAttribute('aria-pressed',String(on));
  if(on){const v=t.value;histWrite(histAll().filter(x=>x.id!==st.hid&&x.v!==v));st.hid='';st.safe='';st.okSec=false}
  secNote();if(on!==null)saveNow();if(on)driveWrite(true);
 };
 const closeRev=()=>{rev.hidden=true;rev.textContent=''};
 const setVal=v=>{ // schimbare facuta din buton: se poate anula cu Inapoi
  if(v===t.value)return false;
  histNote([t]);past.push(t.value);if(past.length>50)past.shift();$('[data-a=undo]').disabled=false;
  put(v);return true;
 };
 const put=v=>{t.value=v;quiet=true;if(cm)cm.set(v);quiet=false;upd();drawPrev()};
 t.addEventListener('input',()=>{if(cm&&cm.get()!==t.value){quiet=true;cm.set(t.value);quiet=false}closeRev();upd();drawPrev();saveSoon()});
 t.addEventListener('paste',()=>setTimeout(()=>{const g=st.lang==='text'&&guess(t.value);hint.hidden=!g;if(g){hint.textContent='Pare '+LANGS[g]+' - coloreaza';hint.onclick=()=>setLang(g)}},0));
 const setLang=async k=>{
  if(!LANGS[k])k='text';
  hint.hidden=true;closeRev();
  if(k!=='text'){
   try{await needCod()}catch(e){sel.value=st.lang;say('Editorul de cod nu s-a incarcat',4000);return}
  }
  st.lang=k;sel.value=k;const on=k!=='text';
  c.classList.toggle('is-code',on);
  $('[data-a=prev]').hidden=k!=='html';
  $('[data-a=ind]').hidden=/^(python|yaml|md|diff|ini|docker|haskell)$/.test(k);
  if(k!=='html'){prev.hidden=true;$('[data-a=prev]').setAttribute('aria-pressed','false')}
  if(on){
   if(!cm){
    code.style.width=t.style.width;code.style.height=t.style.height;
    t.hidden=true;code.hidden=false;
    cm=ErCod.mount(code,{doc:t.value,lang:k,change:v=>{if(quiet)return;t.value=v;upd();drawPrev();saveSoon()}});
   }else cm.lang(k);
  }else if(cm){cm.destroy();cm=null;code.textContent='';code.hidden=true;t.hidden=false}
  upd();saveSoon();
 };
 st.setLang=setLang;
 sel.addEventListener('change',()=>setLang(sel.value).then(()=>cm?cm.focus():t.focus()));
 // etichete
 const drawTags=()=>{
  const b=$('.chips');b.textContent='';
  st.tags.forEach(g=>{const s=document.createElement('span');s.className='chip';s.append('#'+g);const x=document.createElement('button');x.textContent='×';x.title='Scoate eticheta';x.setAttribute('aria-label','Scoate eticheta '+g);x.onclick=()=>{st.tags=st.tags.filter(y=>y!==g);drawTags();saveSoon()};s.append(x);b.append(s)});
  drawFilter();
 };
 st.setTags=a=>{st.tags=[...new Set((Array.isArray(a)?a:[]).map(cleanTag).filter(Boolean))];drawTags()};
 const ti=$('.tagin'),addTag=()=>{const g=cleanTag(ti.value);ti.value='';if(!g)return;st.setTags([...st.tags,g]);saveSoon()};
 ti.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===','){e.preventDefault();addTag()}});
 ti.addEventListener('blur',addTag);
 // propuneri: fiecare se accepta separat
 const review=(items,title)=>{
  rev.textContent='';rev.hidden=false;
  const live=items.slice();
  const shift=(it,d)=>{for(const x of live)if(x.s>=it.e){x.s+=d;x.e+=d}};
  const use=(it,o)=>{setVal(t.value.slice(0,it.s)+o+t.value.slice(it.e));live.splice(live.indexOf(it),1);shift(it,o.length-(it.e-it.s))};
  const draw=()=>{
   rev.textContent='';
   const h=document.createElement('div');h.className='revhead';
   const b=document.createElement('strong');b.textContent=live.length?title+': '+live.length:'Gata, nu mai e nimic de verificat';h.append(b);
   const mk=(l,f,p)=>{const x=document.createElement('button');x.textContent=l;x.onclick=f;(p||h).append(x);return x};
   if(live.some(i=>i.opts.length))mk('Aplica prima varianta la toate',()=>{const before=t.value;let v=before;[...live].sort((a,b)=>b.s-a.s).forEach(i=>{if(i.opts.length)v=v.slice(0,i.s)+i.opts[0]+v.slice(i.e)});setVal(v);closeRev();saveNow();say('Aplicat; Inapoi anuleaza tot',4000)});
   mk('Inchide',closeRev);
   rev.append(h);
   const l=document.createElement('div');l.className='revlist';
   live.slice(0,200).forEach(it=>{
    const r=document.createElement('div');r.className='rev';
    const w=document.createElement('button');w.className='ctx';w.title='Arata in text';
    const a=t.value.slice(Math.max(0,it.s-18),it.s).replace(/\s+/g,' '),z=t.value.slice(it.e,it.e+18).replace(/\s+/g,' ');
    const m=document.createElement('mark');m.textContent=it.old.trim()?it.old:'␣'.repeat(it.old.length);w.append(a,m,z);
    w.onclick=()=>{t.focus();t.setSelectionRange(it.s,it.e)};r.append(w);
    it.opts.forEach((o,n)=>{const x=mk(it.label||o,()=>{use(it,o);draw();saveNow()},r);if(!n)x.className='best'});
    if(!it.opts.length){const n=document.createElement('span');n.textContent='nu e in dictionar';r.append(n)}
    mk('Lasa asa',()=>{live.splice(live.indexOf(it),1);draw()},r);
    if(it.word)mk('E corect mereu',()=>{const d=knownWords();d.add(it.word);store.set('er_dict',JSON.stringify([...d]));for(let i=live.length;i--;)if(live[i].word===it.word)live.splice(i,1);draw()},r);
    l.append(r);
   });
   rev.append(l);
  };
  draw();
 };
 // sabloane
 const tBtn=$('[data-a=tpl]'),closeTpl=()=>{tp.hidden=true;tp.textContent='';tBtn.setAttribute('aria-expanded','false')};
 const el=(k,p,...ch)=>{const e=Object.assign(document.createElement(k),p||{});e.append(...ch);return e};
 const insertTpl=(x,f)=>{
  const v=tplFill(x,f),b=t.value;
  if(!b.trim()&&x.l!==st.lang)setLang(x.l);
  let a=t.selectionStart,z=t.selectionEnd;if(cm){const m=cm.view.state.selection.main;a=m.from;z=m.to}
  setVal(b.trim()?b.slice(0,a)+v+b.slice(z):v);closeTpl();closeRev();saveNow();
  const e=b.trim()?a+v.length:v.length;
  if(cm){cm.view.dispatch({selection:{anchor:Math.min(e,cm.view.state.doc.length)}});cm.focus()}else{t.focus();t.setSelectionRange(e,e)}
  say('Pus: '+x.n,3000);
 };
 const drawTpl=(q='')=>{
  tp.textContent='';tp.hidden=false;tBtn.setAttribute('aria-expanded','true');
  const all=tplAll();
  const nm=el('input',{className:'tplin',placeholder:'numele sablonului',maxLength:80});nm.setAttribute('aria-label','Numele sablonului');
  const sv=()=>{
   const n=nm.value.trim();if(!n){nm.focus();say('Scrie un nume');return}
   if(!t.value.trim()){say('Editorul e gol');return}
   if(st.priv){say('Editor privat: nu se salveaza ca sablon',4000);return}
   const had=all.some(z=>z.n.toLowerCase()===n.toLowerCase());
   if(had&&sb.dataset.sure!==n){sb.dataset.sure=n;sb.textContent='Exista deja - inlocuiesc?';return}
   const ok=tplSave(tplAdd(tplAll(),{n,v:t.value,l:st.lang}));drawTpl();say(ok?(had?'Sablon actualizat':'Sablon salvat'):'Nu s-a putut salva',3000);
  };
  const sb=el('button',{textContent:'Salveaza textul ca sablon',onclick:sv});
  nm.oninput=()=>{delete sb.dataset.sure;sb.textContent='Salveaza textul ca sablon'};nm.onkeydown=e=>{if(e.key==='Enter')sv()};
  tp.append(el('div',{className:'revhead'},el('strong',{textContent:'Sabloane: '+all.length}),el('button',{textContent:'Inchide',onclick:closeTpl})));
  const l=el('div',{className:'revlist'});
  const fill=()=>{
   const nrm=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),k=nrm(q.trim());l.textContent='';
   all.filter(x=>nrm(x.n+' '+x.v).includes(k)).forEach(x=>{
    const row=el('div',{className:'rev'}),fs=tplFields(x);
    const go=()=>{
     if(!fs.length){insertTpl(x,{});return}
     if(row.querySelector('.fields'))return;
     const inp=fs.map(f=>{const i=el('input',{className:'tplin',placeholder:f});i.setAttribute('aria-label',f);return i});
     const done=()=>insertTpl(x,Object.fromEntries(fs.map((f,i)=>[f,inp[i].value])));
     inp.forEach((i,n)=>i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();inp[n+1]?inp[n+1].focus():done()}});
     row.append(el('div',{className:'fields'},...inp,el('button',{className:'best',textContent:'Pune in text',onclick:done})));inp[0].focus();
    };
    const name=el('button',{className:'ctx',title:x.v.slice(0,300),onclick:go},el('b',{textContent:x.n}),(x.l==='text'?'':' ['+(LANGS[x.l]||x.l)+']')+' - '+x.v.replace(/\s+/g,' ').slice(0,70));
    const del=el('button',{textContent:'Sterge',onclick:()=>{if(!del.dataset.sure){del.dataset.sure='1';del.textContent='Sigur sterg?';return}tplSave(tplAll().filter(z=>z.n!==x.n));drawTpl(q);say('Sablon sters')}});
    row.append(name,el('button',{className:'best',textContent:'Pune',onclick:go}),del);l.append(row);
   });
   if(!l.firstChild)l.append(el('div',{className:'rev',textContent:all.length?'Nimic gasit':'Inca nu ai sabloane. Scrie un text in editor, da-i un nume mai jos si salveaza-l.'}));
  };
  if(all.length>5){const f=el('input',{className:'tplin',type:'search',placeholder:'Cauta sablon',value:q,oninput:()=>{q=f.value;fill()}});f.setAttribute('aria-label','Cauta sablon');tp.append(f)}
  fill();tp.append(l,el('div',{className:'fields'},nm,sb));
  const pick=el('input',{type:'file',accept:'.json',hidden:true,onchange:async()=>{
   try{const d=JSON.parse(await pick.files[0].text());const g=d.filter(x=>x&&typeof x.n==='string'&&x.n.trim()&&typeof x.v==='string');if(!g.length)throw 0;
    const now=tplAll(),names=new Set(now.map(x=>x.n.toLowerCase())),add=g.filter(x=>!names.has(x.n.trim().toLowerCase()));add.forEach(x=>tplAdd(now,x));const ok=tplSave(now);drawTpl();say(ok?add.length+' adaugate, '+(g.length-add.length)+' existau deja':'Nu s-a putut salva',5000)}
   catch(e){say('Fisierul nu are sabloane',4000)}}});
  const foot=el('div',{className:'fields'},el('button',{textContent:'Importa',onclick:()=>pick.click()}),pick);
  if(all.length)foot.prepend(el('button',{textContent:'Exporta',onclick:()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(all,null,1)],{type:'application/json'})),a=el('a',{href:u,download:'sabloane-editor-rapid.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000)}}));
  else foot.append(el('button',{textContent:'Pune 3 exemple',onclick:()=>{const a=tplAll();TPL_EX.forEach(x=>tplAdd(a,x));tplSave(a);drawTpl()}}));
  tp.append(foot,el('div',{className:'tplhint',textContent:'{salut} si {data} se completeaza singure; orice alt {camp} te intreaba.'}));
 };
 const area=()=>{const s=t.selectionStart,e=t.selectionEnd;return s!==e?[s,e]:[0,t.value.length]};
 c.addEventListener('click',async e=>{
  const a=e.target.dataset&&e.target.dataset.a;if(!a)return;
  if(!/^(diacp|fix|copy|more)$/.test(a))closeRev();
  if(e.target.closest('.menu'))closeMenus();
  if(a==='copy'){if(!t.value){say('Nimic de copiat');return}
   try{await navigator.clipboard.writeText(t.value);say('Copiat')}
   catch(x){const h=t.hidden;t.hidden=false;t.select();let ok=false;try{ok=document.execCommand('copy')}catch(y){}t.hidden=h;say(ok?'Copiat':'Nu s-a putut copia')}}
  else if(a==='tpl'){if(tp.hidden)drawTpl();else closeTpl()}
  else if(a==='undo'){if(past.length)put(past.pop());e.target.disabled=!past.length;say('Anulat')}
  else if(a==='diac'){setVal(t.value.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ș|ş/g,'s').replace(/Ș|Ş/g,'S').replace(/ț|ţ/g,'t').replace(/Ț|Ţ/g,'T'));say('Diacritice scoase')}
  else if(a==='diacp'||a==='fix'){
   if(!t.value.trim()){say('Nu e text');return}
   e.target.disabled=true;say('Se verifica...',8000);
   try{
    await needCorect();const[s,f]=area(),v=t.value;
    if(a==='diacp'){const r=await ErCorect.diacritics(v,s,f);if(t.value===v){setVal(r.text);say(r.sure+' cuvinte cu diacritice',4000);if(r.items.length)review(r.items,'De ales dupa sens');else closeRev()}}
    else{const r=await ErCorect.check(v,s,f,knownWords());if(t.value===v){say('');review(r,'De verificat')}}
   }catch(x){say('Dictionarul nu s-a incarcat',4000)}
   e.target.disabled=false;
  }
  else if(a==='ws'){setVal(t.value.split('\n').map(l=>l.replace(/[ \t]+$/,'').replace(/ {2,}/g,' ')).join('\n').replace(/\n{3,}/g,'\n\n').trim());say('Spatii curatate')}
  else if(a==='desc'){const s=t.selectionStart,f=t.selectionEnd,x=s!==f;setVal(x?t.value.slice(0,s)+clean(t.value.slice(s,f))+t.value.slice(f):clean(t.value));say(x?'Selectia curatata':'Descrieri curatate')}
  else if(a==='more'){const m=$('.more'),on=m.hidden;closeMenus();if(on)openMenu(m,e.target);return}
  else if(a==='priv')setPriv(!st.priv);
  else if(a==='find'){if(cm)cm.find()}
  else if(a==='ind'){if(cm){
   if(st.lang==='json'){try{setVal(JSON.stringify(JSON.parse(t.value),null,2));say('Aranjat')}catch(x){say('JSON gresit: '+String(x.message).slice(0,80),6000)}}
   else{const b=t.value;cm.indent();if(t.value!==b){past.push(b);$('[data-a=undo]').disabled=false}say('Aranjat')}}}
  else if(a==='prev'){prev.hidden=!prev.hidden;e.target.setAttribute('aria-pressed',String(!prev.hidden));drawPrev()}
  else if(a==='file'){
   const u=URL.createObjectURL(new Blob([t.value],{type:'text/plain;charset=utf-8'})),l=document.createElement('a');
   l.href=u;l.download=(st.lang==='docker'?'Dockerfile':'cod.'+(({bash:'sh',ini:'ini',jinja:'twig',objc:'m',scala:'scala',groovy:'groovy',haskell:'hs',pascal:'pas'})[st.lang]||Object.keys(EXT).find(k=>EXT[k]===st.lang)||'txt'));document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);say('Descarcat: '+l.download)}
  else if(a==='clr'){setVal('');(cm||t).focus();say('Golit')}
  else if(a==='dup'){const n=makeCard(c,{l:st.lang,priv:st.priv});n.querySelector('textarea').focus()}
  else if(a==='del'){if(list.children.length>1){histNote([t]);if(cm)cm.destroy();c.remove();cmpSoon();drawFilter()}else{setVal('');say('Ultimul editor ramane, golit')}}
  if(a!=='copy')saveNow();
 });
 const g=c.querySelector('.grip');
 g.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();c.classList.add('drag');
  const mv=ev=>{
   const nxt=[...list.children].filter(x=>x!==c&&!x.hidden).find(x=>{const r=x.getBoundingClientRect();return isSide()?ev.clientY<r.top||(ev.clientY<r.bottom&&ev.clientX<r.left+r.width/2):ev.clientY<r.top+r.height/2});
   if(nxt!==c.nextElementSibling)list.insertBefore(c,nxt||null);
  };
  const up=()=>{c.classList.remove('drag');saveNow();document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up)};
  document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
 });
 // coltul casutei: mareste sau micsoreaza tot editorul
 $('.size').addEventListener('pointerdown',e=>{
  if(e.button!==0)return;e.preventDefault();
  const b=code.hidden?t:code,r=b.getBoundingClientRect(),x=e.clientX,y=e.clientY;
  // unul langa altul: latimea se imparte cu editoarele de pe acelasi rand
  const top=c.offsetTop,mates=isSide()?[...list.children].filter(k=>k!==c&&!k.hidden&&k.offsetTop===top):[],cw=c.offsetWidth;
  const all=cw+mates.reduce((n,k)=>n+k.offsetWidth,0),rest=mates.reduce((n,k)=>n+(k.querySelector('textarea')._card.f||100),0);
  const mv=ev=>{
   if(isSide()){
    b.style.height=Math.round(Math.max(40,r.height+ev.clientY-y))+'px';
    if(mates.length){const w=Math.max(280,Math.min(all-280*mates.length,cw+ev.clientX-x));st.f=Math.max(1,Math.round(rest*(w-26)/(all-w-26*mates.length)));c.style.setProperty('--g',st.f)}
    return;
   }
   b.style.width=Math.round(Math.max(150,Math.min(innerWidth-56,r.width+ev.clientX-x)))+'px';b.style.height=Math.round(Math.max(40,r.height+ev.clientY-y))+'px'};
  const up=()=>{saveSoon();document.removeEventListener('pointermove',mv);document.removeEventListener('pointerup',up);document.removeEventListener('pointercancel',up)};
  document.addEventListener('pointermove',mv);document.addEventListener('pointerup',up);document.addEventListener('pointercancel',up);
 });
 if(window.ResizeObserver){
  new ResizeObserver(()=>saveSoon()).observe(t);
  new ResizeObserver(()=>{if(code.hidden)return;if(code.style.width)t.style.width=code.style.width;if(code.style.height)t.style.height=code.style.height;saveSoon()}).observe(code);
 }
 if(after)after.after(c);else list.appendChild(c);
 st.setTags(meta&&meta.g);
 if(meta&&meta.l&&meta.l!=='text')setLang(meta.l);
 if(st.priv){c.classList.add('is-priv');pBtn.setAttribute('aria-pressed','true')}
 upd();return c;
}
// Asezare: unul sub altul sau unul langa altul; alegerea se tine minte pe dispozitiv
function isSide(){return list.classList.contains('side')}
function setSide(on){list.classList.toggle('side',on);document.getElementById('sidebtn').setAttribute('aria-pressed',String(on))}
// Compara: diferente intre doua editoare; doar pe ecran, nu se salveaza nimic
var cmpA=null,cmpB=null,cmpSide=null,cmpWs=false,cmpTimer=0;
// intoarce pasi [op,i,j]: 0 = la fel, -1 = doar in a, 1 = doar in b (algoritmul Myers)
function diffSeq(a,b,eq){
 let s=0,ea=a.length,eb=b.length;const out=[];
 while(s<ea&&s<eb&&eq(a[s],b[s])){out.push([0,s,s]);s++}
 while(ea>s&&eb>s&&eq(a[ea-1],b[eb-1])){ea--;eb--}
 const n=ea-s,m=eb-s,max=Math.min(n+m,1500),off=max+1,V=new Int32Array(2*max+3),T=[];let D=-1;
 if(n+m){
  outer:for(let d=0;d<=max;d++){
   T.push(V.slice(off-d-1,off+d+2));
   for(let k=-d;k<=d;k+=2){
    let x=k===-d||(k!==d&&V[off+k-1]<V[off+k+1])?V[off+k+1]:V[off+k-1]+1,y=x-k;
    while(x<n&&y<m&&eq(a[s+x],b[s+y])){x++;y++}
    V[off+k]=x;if(x>=n&&y>=m){D=d;break outer}
   }
  }
  if(D<0){for(let i=0;i<n;i++)out.push([-1,s+i,s]);for(let j=0;j<m;j++)out.push([1,ea,s+j])} // prea diferite: bloc intreg
  else{
   const mid=[];let x=n,y=m;
   for(let d=D;d>=0;d--){
    const P=T[d],g=k=>P[k+d+1],k=x-y,pk=k===-d||(k!==d&&g(k-1)<g(k+1))?k+1:k-1,px=d?g(pk):0,py=d?px-pk:0;
    while(x>px&&y>py){x--;y--;mid.push([0,s+x,s+y])}
    if(d){if(x===px){y--;mid.push([1,s+x,s+y])}else{x--;mid.push([-1,s+x,s+y])}}
   }
   out.push(...mid.reverse());
  }
 }
 for(let i=0;ea+i<a.length;i++)out.push([0,ea+i,eb+i]);
 return out;
}
const cmpWords=v=>v.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu)||[];
// randuri: {t:'=',a,b} la fel, {t:'~'} schimbat, {t:'-'} doar in primul, {t:'+'} doar in al doilea
function cmpRows(A,B,ws){
 const a=A.split('\n'),b=B.split('\n'),f=ws?v=>v.replace(/\s+/g,' ').trim():v=>v,fa=a.map(f),fb=b.map(f),rows=[];let del=[],ins=[];
 const flush=()=>{
  const n=Math.min(del.length,ins.length);
  for(let i=0;i<n;i++){
   const x=cmpWords(a[del[i]]),y=cmpWords(b[ins[i]]),w=x.length+y.length<6000?diffSeq(x,y,(p,q)=>p===q||(ws&&!p.trim()&&!q.trim())):null;
   let same=0,all=0;if(w)for(const o of w){const v=o[0]===1?y[o[2]]:x[o[1]];if(v.trim()){all+=o[0]?1:2;if(!o[0])same+=2}}
   if(w&&same/all>=.35)rows.push({t:'~',a:del[i],b:ins[i],w,x,y});
   else rows.push({t:'-',a:del[i]},{t:'+',b:ins[i]});
  }
  for(let i=n;i<del.length;i++)rows.push({t:'-',a:del[i]});
  for(let i=n;i<ins.length;i++)rows.push({t:'+',b:ins[i]});
  del=[];ins=[];
 };
 for(const[o,i,j]of diffSeq(fa,fb,(p,q)=>p===q)){if(!o){flush();rows.push({t:'=',a:i,b:j})}else if(o<0)del.push(i);else ins.push(j)}
 flush();return{a,b,rows};
}
function cmpSoon(){const b=document.getElementById('cmp');if(!b||b.hidden)return;clearTimeout(cmpTimer);cmpTimer=setTimeout(drawCmp,250)}
function closeCmp(){const b=document.getElementById('cmp');b.hidden=true;b.textContent='';document.getElementById('cmpbtn').setAttribute('aria-expanded','false');cmpA=cmpB=null}
function drawCmp(){
 const box=document.getElementById('cmp'),btn=document.getElementById('cmpbtn');
 const el=(k,p,...ch)=>{const e=Object.assign(document.createElement(k),p||{});e.append(...ch);return e};
 let ts=[...list.querySelectorAll('textarea')];
 if(ts.length<2){makeCard();ts=[...list.querySelectorAll('textarea')]}
 const ord=[...ts.filter(t=>t.value.trim()),...ts.filter(t=>!t.value.trim())];
 if(!ts.includes(cmpA))cmpA=ord.find(t=>t!==cmpB);
 if(!ts.includes(cmpB)||cmpB===cmpA)cmpB=ord.find(t=>t!==cmpA);
 if(cmpSide===null)cmpSide=window.innerWidth>=820;
 const keep=box.contains(document.activeElement)&&document.activeElement.dataset.f,old=box.querySelector('.cmpout'),top=old?old.scrollTop:0;
 box.hidden=false;btn.setAttribute('aria-expanded','true');box.textContent='';
 const pick=(cur,set,lab,f)=>{
  const o=el('select',{className:'lang',onchange:()=>{set(ts[+o.value]);drawCmp()}});o.setAttribute('aria-label',lab);o.dataset.f=f;
  ts.forEach((t,i)=>o.append(el('option',{value:String(i),selected:t===cur,textContent:(i+1)+'. '+(t.value.trim().replace(/\s+/g,' ').slice(0,28)||'(gol)')})));return o;
 };
 const tg=(txt,on,fn,f)=>{const b=el('button',{textContent:txt,onclick:()=>{fn();drawCmp()}});b.setAttribute('aria-pressed',String(on));b.dataset.f=f;return b};
 const R=cmpRows(cmpA.value,cmpB.value,cmpWs),N=R.rows.reduce((n,x)=>(n[x.t]++,n),{'=':0,'~':0,'-':0,'+':0});
 const dif=N['~']+N['-']+N['+'],sum=!cmpA.value.trim()||!cmpB.value.trim()?'Pune cate un text in fiecare editor ales':!dif?(cmpA.value===cmpB.value?'Textele sunt identice':'La fel, difera doar spatiile'):[N['~']&&N['~']+(N['~']>1?' randuri schimbate':' rand schimbat'),N['-']&&N['-']+(N['-']>1?' scoase':' scos'),N['+']&&N['+']+(N['+']>1?' adaugate':' adaugat')].filter(Boolean).join(', ');
 const sw=el('button',{textContent:'Inverseaza',onclick:()=>{[cmpA,cmpB]=[cmpB,cmpA];drawCmp()}});sw.dataset.f='sw';
 box.append(el('div',{className:'revhead'},el('strong',{textContent:sum}),el('button',{textContent:'Inchide',onclick:closeCmp})),
  el('div',{className:'fields'},pick(cmpA,t=>{if(t===cmpB)cmpB=cmpA;cmpA=t},'Textul vechi','a'),el('span',{className:'cmpar',textContent:'→'}),pick(cmpB,t=>{if(t===cmpA)cmpA=cmpB;cmpB=t},'Textul nou','b'),sw,tg('Alaturat',cmpSide,()=>{cmpSide=!cmpSide},'side'),tg('Ignora spatiile',cmpWs,()=>{cmpWs=!cmpWs},'ws')));
 const out=el('div',{className:'cmpout'+(cmpSide?' side':''),tabIndex:0});out.setAttribute('role','region');out.setAttribute('aria-label','Diferente');out.dataset.f='out';
 const cell=(cls,no,sign,cont)=>{const c=el('div',{className:'cl '+cls},el('i',{textContent:no===undefined?'':String(no+1)}),el('u',{textContent:sign}));const v=el('span');v.append(...[].concat(cont));c.append(v);return c};
 const part=(x,side)=>{const o=[];for(const[p,i,j]of x.w){if(p&&p!==side)continue;const v=p===1?x.y[j]:side===1?x.y[j]:x.x[i];const last=o[o.length-1];if(last&&last.m===!!p)last.v+=v;else o.push({m:!!p,v})}return o.map(z=>z.m?el('mark',{textContent:z.v}):z.v)};
 const nul=()=>el('div',{className:'cl nul'});
 const line=x=>{
  if(x.t==='=')return cmpSide?[cell('',x.a,'',R.a[x.a]),cell('',x.b,'',R.b[x.b])]:[cell('',x.b,'',R.b[x.b])];
  if(x.t==='~')return[cell('del',x.a,'-',part(x,-1)),cell('ins',x.b,'+',part(x,1))];
  if(x.t==='-')return cmpSide?[cell('del all',x.a,'-',R.a[x.a]),nul()]:[cell('del all',x.a,'-',R.a[x.a])];
  return cmpSide?[nul(),cell('ins all',x.b,'+',R.b[x.b])]:[cell('ins all',x.b,'+',R.b[x.b])];
 };
 if(dif)for(let i=0;i<R.rows.length;){
  let j=i;while(j<R.rows.length&&R.rows[j].t==='=')j++;
  const n=j-i,h=i?2:0,t=j<R.rows.length?2:0; // doua randuri de context in jurul diferentelor
  if(n>h+t+2){
   const eqs=R.rows.slice(i,j);eqs.slice(0,h).forEach(x=>out.append(...line(x)));
   const hid=eqs.slice(h,n-t),b=el('button',{className:'cmpmore',textContent:'⋯ '+hid.length+' randuri la fel',onclick:()=>b.replaceWith(...hid.flatMap(line))});out.append(b);
   if(t)eqs.slice(n-t).forEach(x=>out.append(...line(x)));
  }else R.rows.slice(i,j).forEach(x=>out.append(...line(x)));
  i=j;if(i<R.rows.length)out.append(...line(R.rows[i++]));
 }
 if(dif&&cmpA.value.trim()&&cmpB.value.trim()){box.append(out);out.scrollTop=top}
 if(keep){const f=box.querySelector('[data-f="'+keep+'"]');if(f)f.focus()}
}
// Panoul Istoric
function drawHist(q){
 const box=document.getElementById('hist'),btn=document.getElementById('histbtn');
 box.hidden=false;box.textContent='';btn.setAttribute('aria-expanded','true');
 const el=(k,p,...ch)=>{const e=Object.assign(document.createElement(k),p||{});e.append(...ch);return e};
 const nrm=v=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),p2=n=>String(n).padStart(2,'0');
 const sure=(b,f)=>{if(!b.dataset.sure){b.dataset.sure='1';b.textContent='Sigur sterg?';return}f()};
 // ce e acum intr-un editor nu apare aici
 const open=()=>new Set([...list.querySelectorAll('textarea')].map(x=>x.value)),get=()=>{const o=open();return histAll().filter(x=>!o.has(x.v)).sort((a,b)=>b.t-a.t)};
 const l=el('div',{className:'histlist'}),n=el('strong'),msg=el('span',{className:'msg'});msg.setAttribute('aria-live','polite');
 const f=el('input',{type:'search',className:'tplin',placeholder:'Cauta in istoric',value:q||'',oninput:()=>fill()});f.setAttribute('aria-label','Cauta in istoric');
 const fill=()=>{
  const all=get(),k=nrm(f.value.trim()),a=all.filter(x=>nrm(x.v).includes(k));let day='';
  n.textContent=histOff()?'Istoric oprit':'Istoric: '+all.length;l.textContent='';wipe.hidden=!all.length;
  for(const x of a){
   const d=new Date(x.t),y=new Date();y.setDate(y.getDate()-1);
   const g=d.toDateString()===new Date().toDateString()?'Azi':d.toDateString()===y.toDateString()?'Ieri':p2(d.getDate())+'.'+p2(d.getMonth()+1)+'.'+d.getFullYear();
   if(g!==day){day=g;l.append(el('div',{className:'histday',textContent:g}))}
   const full=el('pre',{hidden:true,textContent:x.v});
   const c=el('button',{className:'ctx',title:'Arata tot textul',onclick:()=>{full.hidden=!full.hidden;c.setAttribute('aria-expanded',String(!full.hidden))}},el('b',{textContent:p2(d.getHours())+':'+p2(d.getMinutes())}),(x.l&&x.l!=='text'?' ['+(LANGS[x.l]||x.l)+']':'')+' '+x.v.trim().replace(/\s+/g,' ').slice(0,90));
   const back=el('button',{className:'best',textContent:'Pune inapoi',onclick:()=>{
    let t=[...list.querySelectorAll('textarea')].find(z=>!z.value.trim()&&!z._card.priv);
    if(!t)t=makeCard().querySelector('textarea');
    filterTag='';document.getElementById('q').value='';
    t.value=x.v;t._card.priv||(t._card.hid=x.id);t.dispatchEvent(new Event('input'));t._card.setLang(x.l||'text');saveNow();drawFilter();
    fill();msg.textContent='Pus inapoi in editor';t.closest('.card').scrollIntoView({block:'nearest'});
   }});
   const cp=el('button',{textContent:'Copiaza',onclick:async()=>{try{await navigator.clipboard.writeText(x.v);cp.textContent='Copiat'}catch(e){cp.textContent='Nu s-a putut'}setTimeout(()=>{cp.textContent='Copiaza'},1500)}});
   const del=el('button',{textContent:'Sterge',onclick:()=>sure(del,()=>{histWrite(histAll().filter(z=>z.id!==x.id));fill()})});
   l.append(el('div',{className:'rev'},c,back,cp,del,full));
  }
  if(!a.length)l.append(el('div',{className:'rev',textContent:all.length?'Nimic gasit':histOff()?'Nu se pastreaza nimic dupa golire.':'Inca nu e nimic. Textele golite, sterse sau inlocuite apar aici.'}));
 };
 const wipe=el('button',{textContent:'Sterge tot',onclick:()=>sure(wipe,()=>{const ids=new Set(get().map(x=>x.id));histWrite(histAll().filter(z=>!ids.has(z.id)));drawHist()})});
 const tog=el('button',{textContent:histOff()?'Porneste istoricul':'Opreste istoricul',onclick:()=>{
  if(histOff()){store.set('er_histoff','');drawHist();return}
  if(!tog.dataset.sure){tog.dataset.sure='1';tog.textContent='Opresc si sterg tot?';return}
  store.set('er_histoff','1');histWrite([]);drawHist();
 }});
 box.append(el('div',{className:'revhead'},n,msg,tog,wipe,el('button',{textContent:'Inchide',onclick:closeHist})),f,l,el('div',{className:'tplhint',textContent:'Se pastreaza 24 de ore, doar in acest browser. Textele care par chei sau parole nu intra aici.'}));
 fill();
}
function closeHist(){const b=document.getElementById('hist');b.hidden=true;b.textContent='';document.getElementById('histbtn').setAttribute('aria-expanded','false')}
// Filtru dupa etichete; apare doar daca exista etichete
var filterTag='';
function drawFilter(){
 const box=document.getElementById('filter');if(!box)return;
 const all=[...new Set([...list.querySelectorAll('textarea')].flatMap(x=>x._card.tags))].sort();
 if(!all.includes(filterTag))filterTag='';
 box.hidden=!all.length;box.textContent='';
 document.getElementById('taglist').innerHTML=all.map(g=>'<option value="'+esc(g)+'">').join('');
 for(const g of['',...all]){const b=document.createElement('button');b.type='button';b.textContent=g?'#'+g:'Toate';b.setAttribute('aria-pressed',String(g===filterTag));b.onclick=()=>{filterTag=g;drawFilter()};box.append(b)}
 const nrm=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),q=nrm(document.getElementById('q').value.trim());
 for(const c of list.children){const x=c.querySelector('textarea');c.hidden=(!!filterTag&&!x._card.tags.includes(filterTag))||(!!q&&!nrm(x.value+' #'+x._card.tags.join(' #')).includes(q))}
}
// ce a trecut de 24 de ore se sterge efectiv, nu doar se ascunde
histWrite(histAll());setInterval(()=>histWrite(histAll()),6e5);
document.getElementById('sidebtn').addEventListener('click',()=>{const on=!isSide();try{localStorage.setItem('er_side',on?'1':'')}catch(e){}setSide(on)});
try{setSide(localStorage.getItem('er_side')==='1')}catch(e){}
// cere browserului sa nu stearga singur datele cand ramane fara spatiu
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
const saved=loadSaved();
if(saved.length){
 saved.forEach(d=>{const t=makeCard(null,d).querySelector('textarea');t.value=typeof d.v==='string'?d.v:'';if(/^\d+(\.\d+)?px$/.test(d.w))t.style.width=d.w;if(/^\d+(\.\d+)?px$/.test(d.h))t.style.height=d.h;t.dispatchEvent(new Event('input'))});
 drawFilter();list.querySelector('textarea').focus();
}else{
 const first=makeCard();first.querySelector('textarea').focus();
}
// Aplicatie instalata (PWA): fisierele deschise cu 'Open with' ajung in editor
if('launchQueue' in window){
 launchQueue.setConsumer(async p=>{
  for(const h of p.files){
   const file=await h.getFile(),txt=await file.text();
   let t=[...list.querySelectorAll('textarea')].find(x=>!x.value&&!x.closest('.card').hidden);
   if(!t){t=makeCard().querySelector('textarea')}
   t.value=txt;t.dispatchEvent(new Event('input'));
   t._card.setLang(EXT[(file.name.split('.').pop()||'').toLowerCase()]||'text');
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
 document.getElementById('tools').hidden=t!=='text';if(t!=='text'){closeHist();closeCmp()}
 const p=panes[t];if(p._draw&&!p.dataset.d){p.dataset.d='1';p._draw()}
}
document.getElementById('cmpbtn').addEventListener('click',()=>{if(document.getElementById('cmp').hidden)drawCmp();else closeCmp()});
document.getElementById('histbtn').addEventListener('click',()=>{if(document.getElementById('hist').hidden){saveNow();drawHist()}else closeHist()});
document.getElementById('q').addEventListener('input',()=>drawFilter());
tabs.addEventListener('click',e=>{const t=e.target.dataset&&e.target.dataset.t;if(t)showTab(t)});
if('serviceWorker' in navigator){navigator.serviceWorker.register('sw.js').catch(()=>{})}

// Descarca: toate editoarele cu text, intr-un fisier .txt (copie pentru Drive / repo privat)
document.getElementById('dl').addEventListener('click',()=>{
 const parts=pubCards().map(x=>x.value).filter(v=>v.trim());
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
// punctul de pe Meniu apare cand folderul Drive cere o apasare
document.getElementById('morebtn').addEventListener('click',e=>{const m=document.getElementById('moretools'),on=m.hidden;closeMenus();if(on)openMenu(m,e.currentTarget)});
document.getElementById('moretools').addEventListener('click',e=>{if(e.target.closest('button'))closeMenus()});
function drvMsg(m,bad){document.getElementById('morebtn').classList.toggle('dot',!!bad||m.includes('Reconecteaza'));drvSt.textContent=m;drvSt.className='stat'+(bad?' bad':'')}
function drvText(){const p=pubCards().map(safeVal).filter(v=>v.trim());return p.length?p.join('\n--\n')+'\n':''}
var needPick=false;
function driveWrite(force){
 if(!dirH)return;
 const txt=drvText();
 if((!txt&&force!==true)||txt===dwLast)return; // editoare goale: nu suprascriu fisierul cu gol
 dwQ=dwQ.then(async()=>{
  try{
   if(dirH.queryPermission&&await dirH.queryPermission({mode:'readwrite'})!=='granted'){drvBtn.textContent='Reconecteaza Drive';drvMsg('Folder: '+dirH.name+' - deschide Meniu si apasa Reconecteaza Drive');return}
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
  else{drvBtn.textContent='Reconecteaza Drive';drvMsg('Folder: '+h.name+' - deschide Meniu si apasa Reconecteaza Drive')}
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
const KEY_DAYS=30; // dupa atatea zile apare doar un memento; cheia merge in continuare
function keyNote(){
 if(!store.get('er_keyts'))store.set('er_keyts',String(Date.now()));
 const z=Math.floor((Date.now()-Number(store.get('er_keyts')))/864e5);
 return z>=KEY_DAYS?'. Cheia are '+z+' de zile, e timpul sa o schimbi':'';
}
function localTs(){return Number(store.get('er_ts'))||0}
function hhmm(){const d=new Date(),p=n=>String(n).padStart(2,'0');return p(d.getHours())+':'+p(d.getMinutes())}
async function syncPost(body,keep){
 const r=await fetch(SYNC_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(Object.assign({key:syncKey()},body)),keepalive:!!keep});
 return r.json();
}
// Ultima stare comuna cu Drive (ora si amprenta textelor): arata daca s-a schimbat ceva si aici, si pe alt dispozitiv
function vHash(v){let a=0xdeadbeef,b=0x41c6ce57;for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}return (a>>>0).toString(36)+(b>>>0).toString(36)+v.length}
function syncMark(k,ts,cards){store.set(k,JSON.stringify({t:ts,h:cards.map(c=>vHash(String(c.v||'')))}))}
function syncBase(rt){for(const k of['er_pend','er_base']){try{const d=JSON.parse(store.get(k));if(d&&Array.isArray(d.h)&&(k==='er_base'||d.t===rt))return d}catch(e){}}return null}
function syncCards(){const a=pubCards().map(x=>({v:safeVal(x)}));return a.length?a:[{v:''}]}
function syncSoon(){
 if(!syncKey())return;
 clearTimeout(syncTimer);syncPending=true;syncMsg('Se salveaza...');
 syncTimer=setTimeout(()=>{if(syncBusy){syncSoon();return}syncCheck(true)},2000);
}
async function doPush(keep){
 try{
  const cards=syncCards(),ts=localTs()||Date.now();
  syncMark('er_pend',ts,cards);
  const r=await syncPost({action:'put',ts,cards},keep);
  if(r.ok){syncMark('er_base',ts,cards);store.set('er_merge','');if(localTs()<=ts)syncPending=false;syncMsg('Sync OK la '+hhmm()+keyNote())}
  else syncMsg(r.err==='key'?'Cheie gresita':'Eroare sync: '+String(r.err).slice(0,60),true);
 }catch(e){syncMsg('Sync: fara conexiune, textul e salvat in acest browser',true)}
}
// Texte si aici, si in Drive: se pastreaza amandoua; nimic de pe ecran nu se inlocuieste
function syncMerge(d,base){
 syncApplying=true;
 try{
  const ts=pubCards(),was=new Set(base?base.h:[]),rem=(Array.isArray(d.cards)?d.cards:[]).map(c=>c&&typeof c.v==='string'?c.v:'').filter(v=>v.trim());
  const have=new Set(ts.flatMap(t=>[t.value,safeVal(t)])),add=[...new Set(rem)].filter(v=>!have.has(v)&&!was.has(vHash(v)));
  for(const t of ts){
   if(t.closest('.card').contains(document.activeElement))continue;
   // gol sau neatins aici, dar schimbat ori sters pe celalalt dispozitiv
   if(t.value.trim()?was.has(vHash(t.value))&&!rem.includes(t.value):add.length){histNote([t]);t.closest('.card').remove()}
  }
  add.forEach(v=>{const t=makeCard().querySelector('textarea');t.value=v;t._card.safe=v;t.dispatchEvent(new Event('input'))});
  if(!list.children.length)makeCard();
  drawFilter();cmpSoon();saveNow();
  store.set('er_ts',String(Math.max(Date.now(),localTs()+1,Number(d.ts)+1)));
 }finally{syncApplying=false}
}
function syncApply(d){
 syncApplying=true;
 try{
  const old=loadSaved(),cards=Array.isArray(d.cards)&&d.cards.length?d.cards:[{v:''}];
  const priv=[...list.children].filter(c=>c.querySelector('textarea')._card.priv);
  list.textContent='';
  // limbajul si etichetele raman pe dispozitiv: se regasesc dupa text, apoi dupa pozitie
  const taken=new Set(),pick=cards.map(c=>{const n=old.findIndex((o,j)=>!taken.has(j)&&o.v===c.v);if(n>=0)taken.add(n);return n});
  cards.forEach((c,i)=>{
   const n=pick[i]>=0?pick[i]:(old[i]&&!taken.has(i)?i:-1);if(n>=0)taken.add(n);const o=old[n];
   const t=makeCard(null,o).querySelector('textarea');
   t.value=typeof c.v==='string'?c.v:'';t._card.safe=t.value;
   if(o){if(/^\d+(\.\d+)?px$/.test(o.w))t.style.width=o.w;if(/^\d+(\.\d+)?px$/.test(o.h))t.style.height=o.h}
   t.dispatchEvent(new Event('input'));
  });
  priv.forEach(c=>list.append(c)); // editoarele private raman pe ecran
  saveNow();
  store.set('er_ts',String(d.ts));syncMark('er_base',Number(d.ts),cards);
 }finally{syncApplying=false}
}
async function syncCheck(quiet){
 if(!syncKey()){syncMsg('Salvat in acest browser. Pentru Drive: Meniu > Cheie');return}
 if(syncBusy)return;
 syncBusy=true;
 try{
  if(quiet!==true)syncMsg('Sync...');
  const r=await syncPost({action:'get'});
  if(!r.ok){syncMsg(r.err==='key'?'Cheie gresita':'Eroare sync: '+String(r.err).slice(0,60),true);return}
  saveNow(); // ce s-a scris cat a durat raspunsul
  const rt=(r.data&&Number(r.data.ts))||0,lt=localTs(),first=store.get('er_merge')==='1',base=first?null:syncBase(rt);
  const held=pubCards().some(t=>t.value!==safeVal(t)); // text cu posibila cheie, inca nesalvat
  if(rt&&(first||(base&&rt!==base.t&&lt>base.t)||(rt>lt&&held))){syncMerge(r.data,base);await doPush(false)}
  else if(rt>lt){syncApply(r.data);syncMsg('Preluat din Drive la '+hhmm()+keyNote())}
  else if(lt>rt){await doPush(false)}
  else{if(rt)syncMark('er_base',rt,syncCards());syncPending=false;store.set('er_merge','');syncMsg('Sync OK la '+hhmm()+keyNote())}
 }catch(e){syncMsg('Sync: fara conexiune, textul e salvat in acest browser',true)}
 finally{syncBusy=false}
}
function keyUI(){
 const box=document.getElementById('syncbox');
 if(box.firstChild)return;
 const i=document.createElement('input');i.type='password';i.autocomplete='new-password';i.autocapitalize='none';i.spellcheck=false;i.setAttribute('autocorrect','off');i.placeholder='cheia (gol = sterge)';i.setAttribute('aria-label','Cheia de sincronizare');
 const eye=document.createElement('button');eye.type='button';eye.textContent='Arata';
 eye.onclick=()=>{const h=i.type==='password';i.type=h?'text':'password';eye.textContent=h?'Ascunde':'Arata';i.focus()};
 const b=document.createElement('button');b.type='button';b.textContent='Salveaza cheia';
 // cheia se verifica intai; una gresita nu se salveaza si nu o inlocuieste pe cea buna
 const go=async()=>{
  if(b.disabled)return;
  const k=i.value.replace(/[\u200b-\u200d\u2060\ufeff]/g,'').trim();
  if(!k){store.set('er_key','');store.set('er_keyts','');box.textContent='';syncMsg('Cheia a fost stearsa');return}
  b.disabled=true;syncMsg('Verific cheia...');
  try{
   const r=await syncPost({key:k,action:'get'});
   while(syncBusy)await new Promise(f=>setTimeout(f,100));
   if(!r.ok){syncMsg(r.err==='key'?'Cheie gresita, nu am salvat-o. Apasa Arata si verifica':'Eroare sync: '+String(r.err).slice(0,60),true);return}
   if(k!==syncKey()){store.set('er_keyts',String(Date.now()));store.set('er_merge','1')} // prima legare: se pastreaza si textele de aici, si cele din Drive
   store.set('er_key',k);
   if(syncKey()!==k){syncMsg('Browserul nu poate pastra cheia (fereastra privata?)',true);return}
   box.textContent='';syncCheck();
  }catch(e){syncMsg('Fara conexiune, cheia nu a fost salvata',true)}
  finally{b.disabled=false}
 };
 b.onclick=go;i.onkeydown=e=>{if(e.key==='Enter')go()};
 box.append(i,' ',eye,' ',b);i.focus();
}
document.getElementById('sync').addEventListener('click',async()=>{if(syncKey())await syncCheck();if(!syncKey()||syncSt.textContent==='Cheie gresita')keyUI()});
document.getElementById('synckeybtn').addEventListener('click',keyUI);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(syncPending&&syncKey()){clearTimeout(syncTimer);syncPending=false;doPush(true)}}
 else syncCheck();
});
window.addEventListener('online',()=>{if(syncKey())syncCheck()});
syncCheck();
