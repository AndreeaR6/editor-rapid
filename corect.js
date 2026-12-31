// Diacritice si corectare pentru limba romana. Totul ruleaza in browser: textul nu pleaca nicaieri.
(function(){
const DEC={1:'ă',2:'â',3:'î',4:'ș',5:'ț'},PL={1:97,2:97,3:105,4:115,5:116};
let buf,off,frq,n=0,loading=null;
function unpack(b){
 let cnt=0;for(let i=0;i<b.length;i++)if(b[i]>=128&&b[i]<170)cnt++;
 const out=new Uint8Array(cnt*14+64);off=new Uint32Array(cnt+1);frq=new Uint8Array(cnt);
 let o=0,prev=0,i=0,big=out;n=0;
 while(i<b.length){
  const pre=b[i++]-128,s=o;
  if(o+60>big.length){const x=new Uint8Array(big.length*1.5|0);x.set(big);big=x}
  off[n]=s;
  if(b[i]>=170){frq[n]=b[i]-170;i++}
  for(let k=0;k<pre;k++)big[o++]=big[prev+k];
  while(i<b.length&&b[i]<128)big[o++]=b[i++];
  prev=s;n++;
 }
 off[n]=o;buf=big.subarray(0,o);
}
function load(){
 if(!loading)loading=(async()=>{
  const r=await fetch(window.ER_DICT||'ro.bin');if(!r.ok)throw new Error('dictionar '+r.status);
  unpack(new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
 })().catch(e=>{loading=null;throw e});
 return loading;
}
function cmp(i,k){
 const s=off[i],e=off[i+1];let j=0;
 for(;s+j<e&&j<k.length;j++){let c=buf[s+j];c=PL[c]||c;const d=c-k.charCodeAt(j);if(d)return d}
 return (e-s)-k.length;
}
function word(i){let s='';for(let j=off[i];j<off[i+1];j++)s+=DEC[buf[j]]||String.fromCharCode(buf[j]);return s}
// toate formele din dictionar care, fara diacritice, dau cheia k
function forms(k){
 let a=0,b=n;while(a<b){const m=(a+b)>>1;if(cmp(m,k)<0)a=m+1;else b=m}
 const r=[];for(;a<n&&cmp(a,k)===0;a++)r.push({w:word(a),f:frq[a]?Math.pow(10,frq[a]/10):0});
 return r;
}
const strip=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const norm=s=>s.replace(/ş/g,'ș').replace(/Ş/g,'Ș').replace(/ţ/g,'ț').replace(/Ţ/g,'Ț');
const LET='A-Za-zĂÂÎȘȚŞŢăâîșțşţ';
const TOK=new RegExp('['+LET+']+(?:-['+LET+']+)*','g');
function caseLike(src,w){
 if(src.length>1&&src===src.toUpperCase())return w.toUpperCase();
 if(src[0]!==src[0].toLowerCase())return w[0].toUpperCase()+w.slice(1);
 return w;
}
// portiuni care nu se ating: linkuri, emailuri, domenii, fisiere, etichete HTML, text intre `...`
function masks(t){const r=[],re=/https?:\/\/\S+|www\.\S+|\S+@\S+|<[^>\n]*>|`[^`\n]*`|&\w+;|\{\{.*?\}\}|##\S+?##|\b[\w-]+(?:\.[\w-]+)*\.(?:ro|com|net|org|eu|io|php|js|css|html|txt|pdf|png|jpg|xlsx?|docx?|csv|xml|json)\b(?:\/\S*)?|\S*[\d_]\S*/gi;let m;while(m=re.exec(t))r.push([m.index,m.index+m[0].length]);return r}
function tokens(t,from,to){
 const mk=masks(t),r=[];let m,i=0;TOK.lastIndex=0;
 while(m=TOK.exec(t)){
  const s=m.index,e=s+m[0].length;
  while(i<mk.length&&mk[i][1]<=s)i++;
  r.push({s,e,w:m[0],k:strip(m[0]).toLowerCase(),skip:(i<mk.length&&mk[i][0]<e)||s<from||e>to});
 }
 return r;
}
const set=s=>new Set(s.split(' '));
const DUPA_A=set('o nicio fiecare orice vreo alta prima aceasta aceeasi noua multa putina');
const PREP=set('in din la pe de prin spre dupa fara pentru catre sub intre');
const CA_DA=set('pentru stiu stii stie stim stiti spune spus spuneti vad vedeti vedem vazut cred credeti credem sper speram sigur inseamna dupa faptul asa bine observ observat mentionat confirm confirmam anunt anuntam bucur bucuram zis inteleg inteles pare rau numai');
const CA_NU=set('fel decat asemenea atat atata folosit considerat');
const VA_DA=set('rog multumesc trimit pot stau astept anunt scriu sun spun las dau explic recomand propun invit asteapta ajuta intereseaza place permite trebuie ofera puteti doresc confirm');
function choose(k,tk,i,t){
 // intoarce {best, sure, opts}
 const p=i>0&&/^[ \t]+$/.test(t.slice(tk[i-1].e,tk[i].s))?tk[i-1].k:'';
 const nx=i+1<tk.length&&/^[ \t]+$/.test(t.slice(tk[i].e,tk[i+1].s))?tk[i+1].k:'';
 if(k==='sa'){const pos=/a$/.test(p)&&!/^(fara|dupa|incerca|incearca|trebuia|putea|vrea|dorea|ca|ma|ta|va|doreasca|poata)$/.test(p)&&!/^(fie|nu|se|va|le|il|ii|imi|iti|o|ne|te|ma|avem|aveti|faca|facem|faceti|aiba|poata)$/.test(nx);return pos?{best:'să',opts:['să','sa']}:{best:'să',sure:1}}
 if(k==='ca'){
  if(nx==='sa'||/^(urmare|exemplu|atare|parametru|atunci)$/.test(nx)||CA_NU.has(p))return{best:'ca',sure:1};
  if(CA_DA.has(p)||/^(nu|este|e|sunt|are|am|ati|au|aveti|avem|a|ar|va|vom|veti|vor|se|s|v|puteti|trebuie|il|imi|ne|le)$/.test(nx))return{best:'că',sure:1};
  return{best:'că',opts:['că','ca']};
 }
 if(k==='va'){
  if(VA_DA.has(nx)||(/m$/.test(nx)&&nx.length>3&&!/^(cum|acum)$/.test(nx)))return{best:'vă',sure:1};
  if(/^(fi|avea|putea|trebui|veni|face|aparea|ajunge|primi|trimite|merge|ramane|vedea|intra|incepe|deschide|afisa|rula|exista|functiona)$/.test(nx)||/^(se|nu|mai)$/.test(p))return{best:'va',sure:1};
  return{best:'vă',opts:['vă','va']};
 }
 let c=forms(k);if(!c.length)return null;
 const dmax=Math.max(0,...c.filter(x=>x.w!==k).map(x=>x.f));
 c=c.map(x=>x.w===k?{w:k,f:Math.max(0,x.f-.2*dmax),plain:1,raw:x.f}:x);
 if(c.length===1)return c[0].plain?null:{best:c[0].w,sure:1};
 const any=c.some(x=>x.f>0);
 if(!any)return c.some(x=>x.plain)?null:{best:c[0].w,opts:c.slice(0,4).map(x=>x.w)};
 c=c.filter(x=>x.f>0).sort((a,b)=>b.f-a.f);
 const A=c.find(x=>x.w.endsWith('a')),B=c.find(x=>x.w.endsWith('ă'));
 if(A&&B&&A.w.slice(0,-1)===B.w.slice(0,-1)&&k!=='aceasta'){
  if(DUPA_A.has(p))return{best:B.w,sure:1};
  const after=t.slice(tk[i].e).match(/^\s*(.)?/)[1]||'';
  if(PREP.has(p)&&(/[.,;:!?)]/.test(after)||after===''))c=[B,...c.filter(x=>x!==B)],c[0]={w:B.w,f:c[1]?c[1].f:1};
 }
 if(k==='aceasta')return nx&&/a$/.test(nx)&&forms(nx).some(x=>x.w.endsWith('ă'))?{best:'această',sure:1}:{best:'aceasta',opts:['aceasta','această']};
 if(c.length===1||c[0].f/c[1].f>=(c[0].plain?6:12))return c[0].plain?null:{best:c[0].w,sure:1};
 return{best:c[0].w,opts:c.slice(0,4).map(x=>x.w)};
}
const hasDia=s=>/[ăâîșțĂÂÎȘȚ]/.test(norm(s));
function resolve(tk,i,t){
 const x=tk[i];
 if(!x.k.includes('-'))return choose(x.k,tk,i,t);
 const w=forms(x.k);if(w.length)return choose(x.k,tk,i,t);
 const ps=x.k.split('-'),out=[];let chg=false;
 const CL={s:'s',m:'m',l:'l',v:'v',n:'n',i:'i',si:'și',ti:'ți',mi:'mi',c:'c',ca:'că',sa:'să',ma:'mă',va:'vă',ne:'ne',le:'le',o:'o',a:'a',as:'aș',ati:'ați',am:'am',au:'au',ar:'ar',ai:'ai',intr:'într',printr:'printr',dintr:'dintr',un:'un',una:'una',ul:'ul',uri:'uri',te:'te',se:'se'};
 for(const p of ps){let r=CL[p];if(!r){const c=choose(p,[{k:p,s:0,e:p.length}],0,p);r=c&&c.sure?c.best:p}if(r!==p)chg=true;out.push(r)}
 return chg?{best:out.join('-'),sure:1}:null;
}
// Pune diacritice: ce e sigur se aplica, restul se intoarce ca lista de alegeri
async function diacritics(text,from,to){
 await load();text=norm(text);
 const tk=tokens(text,from,to),items=[];let out='',pos=0,delta=0,sure=0;
 tk.forEach((x,i)=>{
  if(x.skip||hasDia(x.w)||(x.w.length>1&&x.w.length<5&&x.w===x.w.toUpperCase()))return;
  const r=resolve(tk,i,text);if(!r)return;
  const best=caseLike(x.w,r.best);
  if(r.sure){if(best!==x.w){out+=text.slice(pos,x.s)+best;pos=x.e;sure++}return}
  items.push({s:x.s,e:x.e,old:x.w,opts:r.opts.map(o=>caseLike(x.w,o)),kind:'diacritice'});
 });
 out+=text.slice(pos);
 // pozitiile raman valabile: fiecare inlocuire pastreaza lungimea
 return{text:out,items,sure};
}
const FIX={vroiam:'voiam',vroia:'voia',vroiau:'voiau',vroiai:'voiai',vroiati:'voiați',trebuiesc:'trebuie',intrun:'într-un',intro:'într-o',dintrun:'dintr-un',dintro:'dintr-o',printrun:'printr-un',printro:'printr-o','i-mi':'îmi','i-ti':'îți','v-om':'vom',nustiu:'nu știu',nare:'n-are',deacord:'de acord',deobicei:'de obicei',deaceea:'de aceea',dealtfel:'de altfel',inprimul:'în primul',vreu:'vreau',servici:'serviciu',defapt:'de fapt'};
const CLIT=set('s m l v n i c si ti mi ca sa ma va ne le o a as ati am au ar ai intr printr dintr un una ul ului uri urile urilor te se la lea al ale lui ei e n-');
const KB=['qwertyuiop','asdfghjkl','zxcvbnm'];
function near(a,b){for(const r of KB){const i=r.indexOf(a),j=r.indexOf(b);if(i>=0&&j>=0&&Math.abs(i-j)===1)return true}return false}
function suggest(k){
 const m=new Map(),AZ='abcdefghijklmnopqrstuvwxyz';
 const add=(s,g)=>{for(const x of forms(s))if(x.f){const v=x.f*g;if(!(m.get(x.w)>v))m.set(x.w,v)}};
 for(let i=0;i<=k.length;i++){
  const a=k.slice(0,i),b=k.slice(i);
  if(b.length>1&&b[0]!==b[1])add(a+b[1]+b[0]+b.slice(2),12);
  if(b)add(a+b.slice(1),b[0]===b[1]||b[0]===a.slice(-1)?10:4);
  for(const c of AZ){if(b&&c!==b[0])add(a+c+b.slice(1),near(b[0],c)?6:1);add(a+c+b,c===b[0]||c===a.slice(-1)?6:4)}
 }
 for(let i=1;i<k.length;i++){const f=g=>Math.max(0,...forms(g).map(x=>x.f)),x=f(k.slice(0,i)),y=f(k.slice(i));if(x>3e5&&y>3e4&&(i>1||/^[aoe]/.test(k)))m.set(k.slice(0,i)+' '+k.slice(i),Math.min(x,y)/6)}
 return[...m].sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);
}
// Corectare: doar propuneri; nimic nu se schimba fara un clic
async function check(text,from,to,known){
 await load();
 const tk=tokens(text,from,to),items=[],dia=hasDia(text),mk=masks(text);
 const free=(s,e)=>!mk.some(m=>m[0]<e&&m[1]>s);
 const sty=(src,w)=>caseLike(src,dia?w:strip(w));
 tk.forEach((x,i)=>{
  if(x.skip)return;
  const w=norm(x.w),start=/(^|[.!?]\s+|\n\s*)$/.test(text.slice(Math.max(0,x.s-6),x.s))||x.s===0;
  if(i&&tk[i-1].k===x.k&&/^ +$/.test(text.slice(tk[i-1].e,x.s))&&x.k.length>1){items.push({s:tk[i-1].s,e:x.e,old:text.slice(tk[i-1].s,x.e),opts:[tk[i-1].w],label:'sterge "'+x.w+'" repetat',kind:'repetat'});return}
  if(x.k==='sa'&&tk[i+1]&&/^ +$/.test(text.slice(x.e,tk[i+1].s))&&/.{2}(at|it|ut|is|us)$/.test(tk[i+1].k)&&!/^(trimit|permit|promit|admit|transmit|caut|ajut|inghit|debut|salut|imprumut|mut|execut|discut)$/.test(tk[i+1].k)){items.push({s:x.s,e:x.e,old:x.w,opts:[caseLike(x.w,'s-a')],label:'"s-a '+tk[i+1].w+'"',kind:'scriere'});return}
  if(FIX[x.k]&&FIX[x.k]!==x.k){items.push({s:x.s,e:x.e,old:x.w,opts:[sty(x.w,FIX[x.k])],kind:'scriere'});return}
  if(x.w.length>1&&x.w===x.w.toUpperCase())return;
  if(!start&&x.w[0]!==x.w[0].toLowerCase())return; // probabil nume propriu
  if(known&&known.has(x.k))return;
  let bad='';
  if(!forms(x.k).length){
   if(x.k.includes('-')){const b=x.k.split('-').filter(p=>!CLIT.has(p)&&!forms(p).length);if(b.length)bad=b[0]}
   else if(x.k.length>1)bad=x.k;
  }
  if(!bad)return;
  const sg=suggest(bad).map(s=>sty(x.w,x.k.replace(bad,s)));
  items.push({s:x.s,e:x.e,old:x.w,opts:[...new Set(sg)],kind:'cuvant',word:x.k});
 });
 const rule=(re,fn)=>{let m;while(m=re.exec(text)){const r=fn(m);if(!r)continue;const[s,e,v,l]=r;if(s>=from&&e<=to&&free(s,e))items.push({s,e,old:text.slice(s,e),opts:[v],label:l,kind:'punctuatie'})}};
 rule(/(\S)([ \t]+)([,;!?]|\.(?!\w|\.))/g,m=>[m.index+1,m.index+m[0].length,m[3]+(m[3]!=='.'&&/\S/.test(text[m.index+m[0].length]||' ')&&!/[,;!?.)]/.test(text[m.index+m[0].length])?' ':''),'fara spatiu inainte de "'+m[3]+'"']);
 rule(new RegExp('([,;!?])(?=['+LET+'])','g'),m=>[m.index,m.index+1,m[1]+' ','spatiu dupa "'+m[1]+'"']);
 rule(/(\S)( {2,})(?=\S)/g,m=>/^[,;!?.]/.test(text.slice(m.index+m[0].length))?null:[m.index+1,m.index+m[0].length,' ','un singur spatiu']);
 rule(new RegExp('[.!?]\\s+([a-zăâîșț])(?=['+LET+' ])','g'),m=>{const p=m.index+m[0].length-1;if(/\b(ex|nr|str|dl|dna|etc|art|pag|tel|min|max)$/i.test(text.slice(0,m.index)))return null;if(items.some(x=>x.s<=p&&x.e>p))return null;return[p,p+1,m[1].toUpperCase(),'litera mare dupa punct: "'+text.slice(p).match(/^\S+/)[0]+'"']});
 items.sort((a,b)=>a.s-b.s||a.e-b.e);
 const r=[];for(const x of items)if(!r.length||x.s>=r[r.length-1].e)r.push(x);
 return r;
}
window.ErCorect={load,diacritics,check,strip,_forms:forms};
})();
