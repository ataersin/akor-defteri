// Kayıttan şarkı ekle: deşifre aracının (tools/transcribe) JSON'unu şarkı olarak yükler.
// Solo sayfasında "Kayıttaki solo" bölümü: kayıttan çıkan notaları seçili ölçülerden itibaren tab olarak gösterir.
let RECB=0;

// Notaların çoğunu tek elde (6 perdelik pencere) toplayan pozisyonu seç.
function recBase(ev){let best=5,bs=-1;
 for(let b=1;b<=14;b++){let n=0;ev.forEach(e=>{for(let s=0;s<6;s++){const f=e.m-OS[s];if(f==0||(f>=b-1&&f<=b+4)){n++;break}}});
  const sc=n-Math.abs(b-5)*0.01;if(sc>bs){bs=sc;best=b}}
 return best;}

function recPhrase(sb,len){const s=song();if(!s||!s.solo)return null;RECB=sb;
 const a=sb*16,z=(sb+len)*16,CH=[];for(let k=0;k<len*4;k++)CH.push(chordAtBeat(sb*4+k));if(!CH[0])return null;
 const ev=s.solo.filter(e=>e.t>=a&&e.t<z).map(e=>({t:e.t-a,d:Math.min(e.d,z-e.t),m:e.m}));if(!ev.length)return null;
 const b=recBase(ev);finger(ev,b);const ev2=articulate(ev,'blues');lhFinger(ev2,b);
 const fs=ev2.filter(e=>e.m!=null).map(e=>e.f);
 return{rec:1,swing:false,t:'Kayıttan · '+(sb+1)+(len>1?'–'+(sb+len):'')+'. ölçü'+(fs.length?' · '+Math.min(...fs)+'–'+Math.max(...fs)+'. perde':''),
  why:fs.length+' nota kayıttan deşifre edildi. Tel ve perde önerimdir; kayıttaki gitarist aynı notayı başka yerde basmış olabilir.',ev:ev2,CH,b,sb};}

function recBars(){const s=song();return s&&s.solo?[...new Set(s.solo.map(e=>e.t>>4))].sort((x,y)=>x-y):[];}

function setRec(sb){const k=PH.findIndex(p=>p.rec),r=recPhrase(Math.max(0,sb),SLEN);
 if(k>=0){if(SHOW===k)SHOW=null;if(r)PH[k]=r;else PH.splice(k,1);}else if(r)PH.push(r);
 RECB=Math.max(0,sb);stopSolo();renderBoard();renderPHQ();renderRec();}

function renderRec(){const s=song(),box=$('rec');if(!s||!s.solo){box.hidden=true;return}box.hidden=false;
 const bars=recBars(),k=PH.findIndex(p=>p.rec),src=s.src&&s.src.file?s.src.file+' · ':'';
 $('recsub').textContent=src+s.solo.length+' nota, '+bars.length+' ölçüde solo var. Gösterilen: '+(RECB+1)+'–'+(RECB+SLEN)+'. ölçü. Şarkının akorları şeridinden bir akora dokunursan oradan başlar.';
 $('recprev').disabled=!bars.some(b=>b<RECB);$('recnext').disabled=!bars.some(b=>b>=RECB+SLEN);
 $('recph').innerHTML=k>=0?phCard(PH[k],k):'<div class="note">Bu ölçülerde kayıtta solo notası yok. “Sonraki →” ile notalı yere geç.</div>';}

$('recprev').onclick=()=>{const p=recBars().filter(b=>b<RECB);if(p.length)setRec(Math.max(0,Math.min(p[p.length-1]-SLEN+1,RECB-SLEN)));};
$('recnext').onclick=()=>{const n=recBars().find(b=>b>=RECB+SLEN);if(n!=null)setRec(n);};
$('recph').onclick=e=>$('phr').onclick(e);

// ---- .akor.json dosyasını doğrudan şarkı olarak aç
function importDoc(v,fname){if(!v||!Array.isArray(v.ev))throw new Error('bu bir Akor Defteri şarkı dosyası değil');
 const s=fromDoc(uid(),v);s.title=String(v.title||String(fname||'Kayıt').replace(/(\.akor)?\.json$/i,'')).slice(0,80);s.updated=Date.now();
 SONGS[s.id]=s;CUR=s.id;SEL=0;SSEL=0;MODE='chord';MOVE=null;U=[];useBpm(s);dirty();render();location.hash='akorlar';route();
 const n=s.B.flat().filter(Boolean).length;
 msg(s.title+': '+s.B.length+' ölçü, '+n+' akor'+(s.solo?', '+s.solo.length+' solo notası (Solo sekmesinde tab)':'')+' · '+N[s.K.t]+' '+MN[s.K.m]+(s.bpm?' · '+s.bpm+' bpm':''));}

// ---- Şarkı yükle → yerel sunucu deşifre eder (tools/transcribe/server.py)
const isAudio=f=>/^audio\//.test(f.type)||/\.(mp3|wav|m4a|flac|ogg|aac|aiff?|opus|wma)$/i.test(f.name);
const mmss=t=>{t=Math.max(0,Math.round(t));const h=Math.floor(t/3600),m=Math.floor(t/60)%60,x=t%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0')};
let JOBT=null;
function jobBox(html){const b=$('recjob');if(html==null){b.hidden=true;b.innerHTML='';return}b.hidden=false;b.innerHTML=html;}
function saveJob(j){try{j?localStorage.setItem('akorJob',JSON.stringify(j)):localStorage.removeItem('akorJob')}catch(e){}}

async function uploadAudio(f){
 try{const h=await fetch('/api/health',{cache:'no-store'});if(!h.ok)throw 0;}
 catch(e){trMsg('Şarkı çözmek için uygulamayı bilgisayarda “npm run app” ile aç (şu an sunucu kapalı ya da telefondasın).');return}
 jobBox(`<b>${esc(f.name)}</b> yükleniyor…`);
 try{const r=await fetch('/api/transcribe?name='+encodeURIComponent(f.name),{method:'POST',body:f,headers:{'Content-Type':'application/octet-stream'}});
  const v=await r.json().catch(()=>({}));if(!r.ok||!v.id)throw new Error(v.error||'yüklenemedi');
  const j={id:v.id,name:f.name};saveJob(j);pollJob(j);}
 catch(e){jobBox(`<b>${esc(f.name)}</b>: ${esc(e.message||e)} <button id="recjobx">Kapat</button>`);}}

async function pollJob(j){clearTimeout(JOBT);let v;
 try{const r=await fetch('/api/jobs/'+j.id,{cache:'no-store'});v=await r.json();}
 catch(e){jobBox(`<b>${esc(j.name)}</b> işleniyor ama sunucuya ulaşılamıyor. Bilgisayarda “npm run app” açık mı? <button id="recjobx">Vazgeç</button>`);JOBT=setTimeout(()=>pollJob(j),10000);return}
 if(v.status=='done'&&v.doc){saveJob(null);loadLib();
  if(!$('pageT').hidden){jobBox(null);trOpen(j.id);}
  else jobBox(`✓ <b>${esc(j.name)}</b> hazır: melodi, bas ve akorlar çıkarıldı. <button data-tropen="${esc(j.id)}">Transkripti aç</button> <button id="recjobx">Kapat</button>`);
  return}
 if(v.status=='error'||v.status=='missing'){saveJob(null);jobBox(`<b>${esc(j.name)}</b> çözülemedi: ${esc(v.error||'bilinmeyen hata')} <button id="recjobx">Kapat</button>`);return}
 let st=v.status=='queued'?'Sırada'+(v.ahead?' ('+v.ahead+' kayıt önde)':''):esc(v.stage||'İşleniyor');
 if(v.status=='running'&&v.frac>0.01&&v.frac<1){st+=' %'+Math.round(v.frac*100);if(v.frac>0.03&&v.stage_elapsed>20)st+=' · ~'+mmss(v.stage_elapsed*(1-v.frac)/v.frac)+' kaldı';}
 jobBox(`🎧 <b>${esc(j.name)}</b> çözülüyor · ${st}${v.elapsed?' · '+mmss(v.elapsed)+' geçti':''}<br><span class="sub">Sesler ayrılıyor; melodi, bas ve akorlar çıkarılıyor. Bu bilgisayarda bir şarkı yarım saati aşabilir; sayfayı kapatsan da devam eder, bitince Transkript sayfasında görünür.</span>`);
 JOBT=setTimeout(()=>pollJob(j),3000);}

document.addEventListener('click',e=>{const t=e.target;if(!t)return;
 if(t.id=='recjobx'){clearTimeout(JOBT);saveJob(null);jobBox(null);}
 const o=t.closest&&t.closest('[data-tropen]');if(o){jobBox(null);location.hash='transkript';trOpen(o.dataset.tropen);}});
try{const j=JSON.parse(localStorage.getItem('akorJob'));if(j&&j.id)pollJob(j);}catch(e){}

$('recbtn').onclick=()=>$('recfile').click();
$('recfile').onchange=async()=>{const f=$('recfile').files[0];$('recfile').value='';if(!f)return;
 if(isAudio(f)){if(localStorage.getItem('akorJob')){trMsg('Önce şu anki şarkının bitmesini bekle.');return}uploadAudio(f);return}
 try{if(f.size>8e6)throw new Error('dosya çok büyük');
  let v;try{v=JSON.parse(await f.text());}catch(e){throw new Error('dosya okunamadı (ne ses ne de .akor.json)')}
  importDoc(v,f.name);}
 catch(e){trMsg('Yüklenemedi: '+(e&&e.message||e));}};

// ---- Transkriptlerim (bu bilgisayarda çözülmüş şarkılar: tools/transcribe/out)
let LIB=[],TR=null;
const mineOf=id=>Object.values(SONGS).find(s=>s.src&&s.src.id==id);
function trMsg(s){$('trmsg').textContent=s;clearTimeout(trMsg.t);trMsg.t=setTimeout(()=>$('trmsg').textContent='',6000);}
async function loadLib(n=0){try{const r=await fetch('/api/songs',{cache:'no-store'});if(!r.ok)throw 0;LIB=await r.json();}catch(e){LIB=null;if(n<15){clearTimeout(loadLib.t);loadLib.t=setTimeout(()=>loadLib(n+1),3000);}}renderLib();} // sunucu geç açıldıysa 45 sn boyunca yeniden dener
function renderLib(){const box=$('lib');if(!box)return;$('trempty').hidden=!!TR;
 if(LIB==null){box.innerHTML='<div class="sub" style="font-size:12px">Deşifreler bu bilgisayarda saklanıyor; görmek için uygulamayı bilgisayarda aç (baslat.cmd). Şarkılarına attıkların her yerde Şarkılarım’da.</div>';return}
 if(!LIB.length){box.innerHTML='<div class="sub" style="font-size:12px">Henüz deşifre yok. Transkript sayfasından bir şarkı yükle.</div>';return}
 box.innerHTML=LIB.map(x=>{const mine=mineOf(x.id),bits=[];if(x.K)bits.push(N[x.K.t]+' '+MN[x.K.m]);bits.push((x.nb||'?')+' ölçü');if(x.chords)bits.push(x.chords+' akor');if(!(x.tv>=2))bits.push('eski sürüm');
  if(mine)bits.push('✓ Şarkılarımda');
  return `<button data-lib="${esc(x.id)}" class="${TR&&TR.id==x.id&&location.hash=='#transkript'?'on':''}"><b>${esc(x.title||'Kayıt')}</b><i>${esc(bits.join(' · '))}</i></button>`}).join('');}
$('lib').onclick=e=>{const b=e.target.closest('[data-lib]');if(!b)return;if(location.hash!='#transkript')location.hash='transkript';closeDrawer();trOpen(b.dataset.lib);};
function trRoute(on){songTone(on&&TR&&TR.doc.tone&&TR.doc.tone.eq);if(on){loadLib();if(!TR){try{const id=localStorage.getItem('akorTR');if(id)trOpen(id,true);}catch(e){}}}else $('tred').hidden=true;}
loadLib(); // menüdeki Deşifreler listesi açılışta da dolsun (yalnız Transkript sayfasında yükleniyordu)

// ---- Transkript görünümü: her ölçüde akorlar (vuruş vuruş), melodi ve bas notaları
async function trOpen(id,quiet){let v;try{const r=await fetch('/api/songs/'+id,{cache:'no-store'});if(!r.ok)throw 0;v=await r.json();}
 catch(e){if(!quiet)trMsg('Bu transkript açılamadı (sunucu kapalı olabilir).');return}
 if(TR&&TR.id!==id){if(!AU.paused&&AUSONG&&AUSONG.startsWith('tr:'))AU.pause();if(SY&&SY.o.tr)synthStop();}
 const nb=Math.max(1,Math.min(400,+v.nb||1)),C=new Array(nb*4).fill(null);
 (v.ev||[]).forEach(e=>{const c=cleanC(e),i=Math.floor(+e.i);if(c&&i>=0&&i<C.length)C[i]=c;});
 const mel=cleanNotes(v.mel||v.solo,24,100)||[],bass=cleanNotes(v.bass,16,72)||[];
 TR={id,doc:v,nb,C,mel,bass,K:{t:md(+(v.K&&v.K.t)||0),m:v.K&&v.K.m=='maj'?'maj':'min'},beats:(v.src&&Array.isArray(v.src.beats))?v.src.beats.map(Number):null,sel:-1,now:-1,ns:null,add:null,undo:[]};
 try{localStorage.setItem('akorTR',id)}catch(e){}if(onT())songTone(v.tone&&v.tone.eq);
 $('trswing').value=Math.max(0.5,Math.min(0.66,+v.swing||0.5));tbOuts(); // kayıttan ölçülen swing
 $('trview').hidden=false;$('tred').hidden=true;renderLib();renderTR();syncListen();
 if(!quiet)$('trtitle').scrollIntoView({behavior:'smooth',block:'start'});}

function trInfo(){const v=TR.doc,ch=TR.C.filter(Boolean).length,bits=[N[TR.K.t]+' '+MN[TR.K.m]];if(v.bpm)bits.push(v.bpm+' bpm');bits.push(TR.nb+' ölçü',ch+' akor değişimi');
 if(TR.mel.length){bits.push(TR.mel.length+' melodi notası');const nc=TR.mel.filter(e=>e.ch).length,na=TR.mel.filter(e=>e.a).length;if(nc)bits.push(nc+' melodi içi akor');if(na)bits.push(na+' hammer/pull/slide');}if(TR.bass.length)bits.push(TR.bass.length+' bas notası');
 return bits.join(' · ')+(v.tv>=3?'':v.tv>=2?' — eski sürümle çıkarıldı: melodi yalnızca gitardan alınmıştı. Şarkıyı yeniden yüklersen melodi her ölçüde doğru enstrümandan alınır.':' — bu eski sürümle çıkarıldı; melodi yerine gitar solosu var, bas yok. Şarkıyı yeniden yüklersen yeni sürümle çıkar.');}

let ZM=null; // büyütülmüş vuruş düzenleyicisi (çift tık)
let TRV='c';try{TRV=localStorage.getItem('akorTRV')||'c'}catch(e){}
const pcName=p=>nn(md(p));
// Melodiyi gitar aralığına taşı (akor sesleri de aynı oktav kadar)
function foldMel(e){let k=0;while(e.m+k>83)k-=12;while(e.m+k<40)k+=12;const n={t:e.t,d:e.d,m:e.m+k};if(e.a)n.a=e.a;if(e.ch)n.ch=e.ch.map(x=>x+k).filter(x=>x>=40);return n;}
// Solo sayfası tam 16'lıklarla çalışır: kesirli başlar en yakın 16'lığa, aynı yere düşen ikinci nota atılır
function soloOf(mel){const o=[];for(const e of mel){const f=foldMel(e),t=Math.round(f.t);if(o.length&&o[o.length-1].t>=t)continue;o.push({t,d:Math.max(1,Math.min(16,Math.round(f.d))),m:f.m});}
 for(let k=0;k<o.length-1;k++)o[k].d=Math.max(1,Math.min(o[k].d,o[k+1].t-o[k].t));return o;}
const trBars=()=>$('trsheet').clientWidth<620?2:4;
function renderTR(){if(!TR)return;if(ZM&&(ZM.id!==TR.id||TRV=='c'||ZM.arr!=(TRV=='b'?'bass':'mel'))){ZM=null;$('trzoom').hidden=true;}$('trtitle').textContent=TR.doc.title||'Transkript';$('trsub').textContent=trInfo();
 const mine=mineOf(TR.id);$('trsave').textContent=mine?'Akorlar’da aç →':'Şarkılarıma kaydet';$('trupd').hidden=!mine;
 if(TRV=='b'&&!TR.bass.length||TRV=='m'&&!TR.mel.length)TRV='c';
 $('trseg').querySelectorAll('[data-v]').forEach(b=>{const v=b.dataset.v,on=v==TRV;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));b.disabled=v=='b'&&!TR.bass.length||v=='m'&&!TR.mel.length;});
 $('trhint').textContent=TRV=='c'?'Bir vuruşa dokun: dinle ve akoru düzelt. Çift tıkla: oradan çalar.':
  (TRV=='b'?'Bas çizgisi: üstte nota (bas anahtarı, bas gitar gibi bir oktav yukarı yazılır), altta 4 telli bas tabı (en üst çizgi G teli).':'Melodi ve sololar: üstte nota (gitar gibi bir oktav yukarı yazılır), altta gitar tabı (en üst çizgi ince E teli). Tel/perde benim önerim. Tabda h = hammer-on, p = pull-off, / \ = slide; üst üste notalar gitaristin melodiyle birlikte bastığı akor (akor sesiyle çalar).')+' Notaya dokun: o vuruş büyür, notayı düzeltirsin. Boş yere dokun: çizgi oraya gelir; çift tıkla: o vuruş büyür, nota eklersin.';
 $('trsheet').className='trsheet'+(TRV=='c'?'':' score');
 {const nb=chkBeats().length;$('trchk').hidden=!(TRV=='m'&&nb);$('trchk').textContent='⚠ Kayıtla karşılaştırınca şüphelendiğim '+nb+' yer — ilkine git';}
 if(TRV=='c'){$('trsheet').innerHTML=trChordGrid();tbPaint();return}
 $('tred').hidden=true;const n=trBars(),notes=TRV=='b'?TR.bass:TR.mel.map(foldMel);
 let html='';const arr=TRV=='b'?'bass':'mel',o={kind:arr,K:TR.K,bars:n,chords:j=>TR.C[j],selT:TR.ns&&TR.ns.arr==arr?TR.ns.t:TR.add&&TR.add.arr==arr?TR.add.t:null};
 html=scoreRows(notes,TR.nb,n,o);
 $('trsheet').innerHTML=html;chkMarks();trMark(TR.now,'now',-1);tbPaint();}
const trChordGrid=()=>chordGrid(TR.C,TR.nb,{sel:TR.sel,now:TR.now});
$('trseg').onclick=e=>{const b=e.target.closest('[data-v]');if(!b||b.disabled)return;TRV=b.dataset.v;TR.ns=null;TR.add=null;try{localStorage.setItem('akorTRV',TRV)}catch(x){}renderTR();};
new ResizeObserver(()=>{if(TR&&TRV!='c'&&!$('pageT').hidden){const n=trBars();if(n!=trBars.last){trBars.last=n;renderTR();}}}).observe($('trsheet'));
// Çalınan vuruşu işaretle: akor ızgarasında kutu, nota satırında kırmızı çizgi
function trBeatEl(j){return $('trsheet').querySelector(`[data-j="${j}"]`);}
function trMark(j,cls,old){
 if(TRV!='c')return cls=='now'?scorePH($('trsheet'),j):null;
 if(old>=0){const o=trBeatEl(old);if(o)o.classList.remove(cls);}if(j>=0){const n=trBeatEl(j);if(n)n.classList.add(cls);return n}return null}
const trChordAt=j=>{for(let i=Math.min(j,TR.C.length-1);i>=0;i--)if(TR.C[i])return TR.C[i];return null};

// Vuruşta duyulan notalar (bas + melodi, iki vuruşluk pencere) → en uyan akorlar
function heard(j){const a=j*4,z=a+8,w={},bw={};
 const add=(arr,o)=>{for(const e of arr){if(e.t>=z)break;const ov=Math.min(z,e.t+e.d)-Math.max(a,e.t);if(ov>0)o[md(e.m)]=(o[md(e.m)]||0)+ov;}};
 add(TR.mel,w);add(TR.bass,bw);return{w,bw};}
const CAND=['maj','m','7','maj7','m7','m7b5','6','m6','dim7','7sus4','9','m9','7b9'];
function guess(j){const{w,bw}=heard(j),tot=Object.values(w).reduce((x,y)=>x+y,0)||1,btot=Object.values(bw).reduce((x,y)=>x+y,0)||1,o=[];
 const dia=new Set(DIA[TR.K.m].map(([d])=>md(TR.K.t+d)));
 for(let r=0;r<12;r++)for(const q of CAND){if(!Q[q])continue;const pcs=new Set(Q[q].iv.map(i=>md(r+i)));let s=0;
  for(const p in w)s+=(pcs.has(+p)?1:-0.8)*w[p]/tot;
  for(const p in bw)s+=(+p==r?1.6:pcs.has(+p)?0.3:-0.6)*bw[p]/btot;
  s-=Q[q].iv.length*0.03;if(dia.has(r))s+=0.08;o.push({r,q,s});}
 return o.sort((x,y)=>y.s-x.s);}

function trEdit(j){if(!TR)return;const old=TR.sel;TR.sel=j;trMark(-1,'sel',old);trMark(j,'sel',-1);
 const c=TR.C[j],cur=trChordAt(j),{w,bw}=heard(j),top=o=>Object.entries(o).sort((x,y)=>y[1]-x[1]).slice(0,4).map(([p])=>pcName(+p));
 $('tredw').textContent=where(j)+' · '+(c?'burada '+nm(c)+' başlıyor':cur?'çalan: '+nm(cur):'akor yok');
 const hb=top(bw),hm=top(w);$('tredn').textContent='Kayıtta duyulan (bu ve sonraki vuruş) — bas: '+(hb.length?hb.join(', '):'yok')+' · melodi: '+(hm.length?hm.join(', '):'yok');
 const seen=new Set(),sug=[];for(const g of guess(j)){const k=g.r+':'+g.q;if(seen.has(k))continue;seen.add(k);sug.push(g);if(sug.length>=4)break;}
const any=Object.keys(w).length||Object.keys(bw).length;
 $('tredq').innerHTML=!any?'<span class="sub">Burada nota duyulmadı; akoru kulağınla seç.</span>':'<span class="sub">Notalara uyanlar:</span>'+sug.map(g=>`<button data-r="${g.r}" data-q="${esc(g.q)}">${esc(nm(g))}</button>`).join('');
 const base=c||cur||sug[0];$('tredr').value=base?base.r:TR.K.t;$('tredt').value=base?base.q:'maj7';
 $('tredel').disabled=!c;$('tred').hidden=false;}
function trPut(r,q,j){j=j==null?TR.sel:j;if(j<0)return;TR.C[j]={r:md(r),q};trChanged();trEdit(j);strum(getF(TR.C[j]));}
function trChanged(){renderTR();clearTimeout(trChanged.t);trChanged.t=setTimeout(trStore,800);}
async function trStore(){if(!TR)return;const ev=[];TR.C.forEach((c,i)=>{if(c)ev.push({i,r:c.r,q:c.q});});
 try{const r=await fetch('/api/songs/'+TR.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ev,nb:TR.nb,edited:true})});if(!r.ok)throw 0;
  TR.doc.ev=ev;trMsg('Düzeltme kaydedildi.'+(mineOf(TR.id)?' Şarkılarımdaki kopyaya da işlemek için “⟳ Kopyayı güncelle”ye bas.':''));}
 catch(e){trMsg('Düzeltme kaydedilemedi (sunucu kapalı mı?).');}}

$('tredr').innerHTML=N.map((n,i)=>`<option value="${i}">${n}</option>`).join('');
$('tredt').innerHTML=Object.keys(Q).map(q=>`<option value="${esc(q)}">${esc(Q[q].l||'majör')}</option>`).join('');
// Tek dokunuş: çalarken oraya atlar; akor ızgarasında düzeltme panelini açar. Çift tık (keys.js): oradan çalar.
function trBeatOf(e){const sv=e.target.closest('svg[data-k0]');if(sv&&TRV!='c')return scoreBeatAt(sv,e);const b=e.target.closest('[data-j]');return b?+b.dataset.j:-1;}
// Kırmızı çizgi (TR.now) = konum: ▶ Çal da 🎧 Orijinal kayıt da buradan başlar; durunca yerinde kalır
function trCur(j){const old=TR.now;TR.now=j;if(TRPH&&TRV!='c'){const p=trLivePos();if(p!=null&&p>=0)return scorePH($('trsheet'),p);}return trMark(j,'now',old);}
const trPos=()=>TR&&TR.now>=0&&TR.now<TR.nb*4-1?TR.now:0;
// Çalarken nota satırındaki kırmızı çizgi her karede (vuruş vuruş atlamadan) duyulan yere gider: sentezde ses kartının saati, orijinal kayıtta kaydın saniyesi
let TRPH=0;
function trLivePos(){if(!TR)return null;if(SY&&SY.o.tr&&SY.pos)return SY.pos();
 if(!AU.paused&&AUSONG==='tr:'+TR.id&&TR.beats){const B=TR.beats,i=beatAt(B,AU.currentTime);if(i<0)return -1;return i+(i+1<B.length?Math.max(0,Math.min(1,(AU.currentTime-B[i])/(B[i+1]-B[i]))):0);}
 return null;} // null: çalan yok
function trPHLoop(){cancelAnimationFrame(TRPH);const tick=()=>{TRPH=0;if(!TR||TRV=='c'||!onT())return;const p=trLivePos();if(p==null){trMark(TR.now,'now',-1);return}
  if(p>=0&&!(TB.drag&&TB.drag.mode=='ph'))scorePH($('trsheet'),p);TRPH=requestAnimationFrame(tick);};TRPH=requestAnimationFrame(tick);}
const panelH=()=>!$('tred').hidden?$('tred').offsetHeight:!$('trzoom').hidden?$('trzoom').offsetHeight:0;
// Tek dokunuş: notaya → o vuruş büyür, nota seçili; boş yere → çizgi oraya (çalıyorsa oradan devam); akor ızgarasında → akoru düzelt
$('trsheet').onclick=e=>{if(!TR)return;const mk=e.target.closest('.chkmk');if(mk){trZoom(+mk.dataset.j);return}const j=trBeatOf(e);if(j<0)return;
 const n=TRV!='c'?trNoteAt(e):null;
 if(n){trZoom(Math.floor(n.t/4),null,n.t);return}
 if(ZM&&TRV!='c'){trZoom(j);return} // büyüteç açıkken başka vuruşa dokun: oraya geç
 if(tbPlaying()){tbSeek(j);if(TRV=='c')trEdit(j);return}
 trCur(j);if(TRV=='c'){trEdit(j);const c=TR.C[j]||trChordAt(j);if(c)strum(getF(c));}};
// Benim çıkardığım akor/bas/melodi (sentez); orijinal kayıt çalmaz. x: {to, count, onDone} (karşılaştırma için)
let CMP=null,AUEND=0,LOOPT=0;
const trRate=()=>+$('trrate').value||1; // %100 / %75 / %50: sentez de kayıt da
function loopOff(){clearTimeout(LOOPT);LOOPT=0;}
function trSyn(from,x){if(!TR)return;x=x||{};if(!x.onDone){CMP=null;loopOff();}AUEND=0;if(!AU.paused)AU.pause();
 const bpm=+TR.doc.bpm||(TR.beats&&TR.beats.length>8?Math.round(60*(TR.beats.length-1)/(TR.beats[TR.beats.length-1]-TR.beats[0])):100);
 synthPlay({tr:1,C:TR.C,nb:TR.nb,bass:TR.bass,mel:TR.mel,from:from||0,to:x.to,count:x.count,bpm,beats:TR.beats,rate:trRate(),swing:+$('trswing').value,parts:partsOf('l'),
  onBeat:j=>{const el=trCur(j);if(onT()&&!TB.drag)follow(el&&(el.closest('.trbar')||el),panelH());},
  onEnd:fin=>{if(fin&&x.onDone)x.onDone();else if(x.onDone)CMP=null;syncListen();if(TR)trCur(TR.now);}});syncListen();trPHLoop();}
// Sırayla: a–z vuruşları önce benim deşifremle, sonra orijinal kayıttan; rep: döngü seçiliyse durdurana kadar tekrar
function trCompare(a,z,rep){if(!TR)return;const tag=(a/4+1)+(z-a>4?'–'+Math.ceil(z/4):'')+'. ölçü';CMP={a,z,rep};trCur(a);
 trMsg(tag+': önce benim deşifrem…');
 trSyn(a,{to:z,count:2,onDone:()=>{if(!CMP)return;if(!TR.beats){CMP=null;trCur(a);trMsg('Bu şarkının orijinal kaydı yok.');return}
  trMsg(tag+': şimdi orijinal kayıt…');trOrig(a,z);}});}

// ---- Nota düzeltme (bas ve melodi): notaya dokun → seç; boş yere dokun → oraya nota ekle (perde dokunulan çizgiden)
const NLET=[0,2,4,5,7,9,11],DUR={0.5:'32’lik',1:'16’lık',1.5:'noktalı 16’lık',2:'8’lik',3:'noktalı 8’lik',4:'dörtlük',6:'noktalı dörtlük',8:'ikilik',12:'noktalı ikilik',16:'birlik'};
const durName=d=>DUR[d]||(Math.abs(d*3-Math.round(d*3))<0.01?'triyole ('+Math.round(d*3)+'/3 16’lık)':d+' 16’lık');
const noteName=m=>(useFlats(TR.K)?NFLAT:NSHARP)[md(m)]+(Math.floor(m/12)-1);
const posName=t=>{const b=Math.floor(t/16),r=t-b*16,bt=Math.floor(r/4),x=r-bt*4;return (b+1)+'. ölçü '+(bt+1)+'. vuruş'+(x>0.01?' +'+(Math.round(x*100)/100)+' 16’lık':'');};
function trFold(arr,m){return arr=='mel'?foldMel({t:0,d:1,m}).m-m:0;} // ekranda gösterilen perde − gerçek perde
// Dokunulan yerdeki nota (porte/tab satırında, yatayda ~10 birim yakın) ya da null
function trNoteAt(e){const sv=e.target.closest('svg[data-k0]');if(!sv)return null;const arr=TRV=='b'?'bass':'mel',L=TR[arr];
 const r=sv.getBoundingClientRect(),vb=sv.viewBox.baseVal,x=(e.clientX-r.left)*vb.width/r.width,y=(e.clientY-r.top)*vb.height/r.height;
 if(y<+sv.dataset.base-30)return null; // üst bant: cetvel
 const X0=+sv.dataset.l,BW=+sv.dataset.bw,k0=+sv.dataset.k0,kk=Math.floor((x-X0)/BW);if(kk<0||kk>=+sv.dataset.n)return null;
 const t16=(k0+kk)*16+Math.max(0,Math.min(15.99,(x-X0-kk*BW-8)*16/(BW-12)));
 let best=null,bd=1e9;for(const n of L){if(n.t<t16-4)continue;if(n.t>t16+4)break;const dx=Math.abs(n.t-t16)*(BW-12)/16;if(dx<10&&dx<bd){bd=dx;best=n}}
 return best;}
function trNoteSound(arr,m,n){if(!ensureCtx())return;const t=ctx.currentTime+0.03;if(arr=='bass'){busInit();bassNote(m,t,0.7,0.4);}else melNote(n||{t:0,d:4,m},null,t,0.7);}
function trNe(act){if(!TR)return;const sel=TR.ns,ad=TR.add,arr=(sel||ad||{}).arr;if(!arr)return;let L=TR[arr];
 const lo=arr=='bass'?16:24,hi=arr=='bass'?72:100;
 if(act=='play'){const n=sel&&L.find(x=>Math.abs(x.t-sel.t)<1e-3);trNoteSound(arr,n?n.m:ad.m,n);return}
 if(act=='undo'){const u=TR.undo.pop();if(!u)return;TR[u.arr]=u.notes;TR.ns=null;TR.add=null;trNotesChanged(u.arr);return}
 TR.undo.push({arr,notes:L.map(x=>Object.assign({},x))});if(TR.undo.length>40)TR.undo.shift();
 if(act=='add'){L=TR[arr]=L.filter(x=>Math.abs(x.t-ad.t)>1e-3);const nx=L.find(x=>x.t>ad.t),d=Math.max(1,Math.min(4,nx?nx.t-ad.t:4));
  const n={t:ad.t,d,m:ad.m};L.push(n);L.sort((x,y)=>x.t-y.t);TR.ns={arr,t:n.t};TR.add=null;trNoteSound(arr,n.m,n);trNotesChanged(arr);return}
 const i=L.findIndex(x=>Math.abs(x.t-sel.t)<1e-3);if(i<0)return;const n=L[i];
 if(act=='up'||act=='dn'||act=='o+'||act=='o-'){const dm={up:1,dn:-1,'o+':12,'o-':-12}[act];if(n.m+dm<lo||n.m+dm>hi){TR.undo.pop();return}n.m+=dm;if(n.ch&&Math.abs(dm)==12)n.ch=n.ch.map(x=>x+dm);if(n.ch)n.ch=n.ch.filter(x=>x<n.m);trNoteSound(arr,n.m,n);}
 else if(act=='l'||act=='r'){const st=n.d<1?n.d:1,nt=r3(n.t+(act=='l'?-st:st));if(nt<0||L.some((x,k)=>k!=i&&Math.abs(x.t-nt)<1e-3)){TR.undo.pop();return}n.t=nt;sel.t=nt;delete n.o;L.sort((x,y)=>x.t-y.t);}
 else if(act=='d-'){delete n.l;n.d=r3(n.d>1?n.d-1:Math.max(0.5,n.d/2));}
 else if(act=='d+'){delete n.l;n.d=r3(n.d>=1?Math.min(16,n.d+1):n.d*2);}
 else if(act=='noch')delete n.ch;
 else if(act=='del'){L.splice(i,1);}
 trNotesChanged(arr);}
function trNotesChanged(arr){TR.doc[arr]=TR[arr].map(x=>Object.assign({},x));renderTR();clearTimeout(trNotesChanged.t);trNotesChanged.t=setTimeout(()=>trStoreNotes(arr),900);}
async function trStoreNotes(arr){if(!TR)return;try{const r=await fetch('/api/songs/'+TR.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({[arr]:TR[arr]})});if(!r.ok)throw 0;
  trMsg((arr=='bass'?'Bas':'Melodi')+' düzeltmesi kaydedildi.'+(mineOf(TR.id)?' Şarkılarımdaki kopyaya işlemek için “⟳ Kopyayı güncelle”ye bas.':''));}
 catch(e){trMsg('Nota düzeltmesi kaydedilemedi (sunucu kapalı mı?).');}}
// ---- Büyüteç: bas/melodide bir vuruşa çift tıkla → o vuruş ızgara olarak büyür (satır = perde, sütun = 16'lık/triyole/32'lik); boş kareye dokun: nota ekle
function zmStepOf(a,L){let st=1;for(const n of L){if(n.t<a)continue;if(n.t>=a+4)break;const f=n.t-a;
  if(Math.abs(f-Math.round(f))<0.02)continue;if(Math.abs(f*3-Math.round(f*3))<0.03)return 4/3;if(Math.abs(f*2-Math.round(f*2))<0.02)st=0.5;}return st;}
function trZoom(j,step,selT){if(!TR||TRV=='c')return;j=Math.max(0,Math.min(TR.nb*4-1,j));const arr=TRV=='b'?'bass':'mel',L=TR[arr],a=j*4;
 const same=ZM&&ZM.arr==arr&&ZM.id===TR.id;
 if(!same||ZM.j!=j||step){const ms=[];for(const n of L){if(n.t+n.d<a-4)continue;if(n.t>=a+8)break;ms.push(n.m);if(n.ch)ms.push(...n.ch);}
  const pv=[...L].reverse().find(n=>n.t<a);if(!ms.length)ms.push(pv?pv.m:arr=='bass'?43:67);
  let lo=Math.min(...ms)-3,hi=Math.max(...ms)+3;while(hi-lo<14){hi++;if(hi-lo<14)lo--;}
  const keep=same&&ZM.j!=j&&!step&&Math.min(...ms)>=ZM.lo&&Math.max(...ms)<=ZM.hi; // yan vuruşa geçerken satırlar oynamasın
  ZM={id:TR.id,arr,j,step:step||zmStepOf(a,L),lo:keep?ZM.lo:lo,hi:keep?ZM.hi:hi,sel:same&&ZM.j==j?ZM.sel:null};}
 if(selT!=null)ZM.sel=selT;
 TR.ns=null;TR.add=null;$('tred').hidden=true;if(!tbPlaying())trCur(j);zmRender();$('trzoom').hidden=false;if(typeof pkShow=='function')pkShow();
 const el=trMark(j,'now',-1);if(el)follow(el,panelH());}
function zmRender(){if(!ZM||!TR)return;const{arr,j,step}=ZM,L=TR[arr],a=j*4,cols=Math.round(4/step),c=trChordAt(j);
 const ct=c&&Q[c.q]?new Set(Q[c.q].iv.map(i=>md(c.r+i))):new Set(),sc=new Set((TR.K.m=='maj'?[0,2,4,5,7,9,11]:[0,2,3,5,7,8,10,11]).map(i=>md(TR.K.t+i)));
 $('zmw').textContent=(Math.floor(j/4)+1)+'. ölçü '+(j%4+1)+'. vuruş'+(c?' · '+nm(c):'');
 $('zmdiv').querySelectorAll('[data-st]').forEach(b=>b.classList.toggle('on',Math.abs(+b.dataset.st-step)<0.01));
 const occ={},put=(m,k,o)=>{if(k>=0&&k<cols)(occ[m]=occ[m]||{})[k]=o;};
 for(const n of L){if(n.t>=a+4-1e-3)break;if(n.t+n.d<=a+1e-3)continue;
  if(n.t<a-1e-3){const e=Math.ceil((n.t+n.d-a)/step-0.01);for(let k=0;k<Math.min(cols,e);k++)put(n.m,k,{n,h:1});continue}
  const k0=Math.min(cols-1,Math.round((n.t-a)/step)),sp=Math.max(1,Math.round(n.d/step)),off=Math.abs(n.t-a-k0*step)>0.03;
  for(let k=k0;k<Math.min(cols,k0+sp);k++)put(n.m,k,{n,first:k==k0,off});
  if(n.ch)for(const m of n.ch)if(!(occ[m]&&occ[m][k0]))put(m,k0,{n,ch:1});}
 const lab=step>1.2?'triyole':step<0.9?'32’lik':'16’lık',nmS=m=>noteName(m).replace(/-?\d+$/,'');
 const CK=arr=='mel'?chkL().filter(x=>x.t>=a-1e-3&&x.t<a+4-1e-3):[],gh={};for(const x of CK){const k=Math.min(cols-1,Math.max(0,Math.round((x.t-a)/step)));(gh[x.m]=gh[x.m]||{})[k]=x;}
 let h=`<div class="zx" data-ext="hi">▲ daha tiz sesler</div><div class="zh zl">${lab}</div>`;
 for(let k=0;k<cols;k++)h+=`<div class="zh">${k+1}</div>`;
 for(let m=ZM.hi;m>=ZM.lo;m--){const pc=md(m);h+=`<div class="zl${ct.has(pc)?' ct':sc.has(pc)?' sc':''}">${noteName(m)}</div>`;
  for(let k=0;k<cols;k++){const o=occ[m]&&occ[m][k];let cl='zc',tx='';
   const g=gh[m]&&gh[m][k];if(g&&!(o&&!o.h&&!o.ch)){cl+=' zg';tx='?'+nmS(m);}
   else if(g&&g.k=='z')cl+=' zw';
   if(tx){}else if(o&&o.ch)cl+=' zk';else if(o&&o.h){cl+=' zt';if(k==0)tx='← '+nmS(m);}
   else if(o){cl+=' zn';if(ZM.sel!=null&&Math.abs(o.n.t-ZM.sel)<1e-3)cl+=' sel';if(o.first)tx=nmS(m)+(o.off?'≈':'');}
   h+=`<div class="${cl}" data-m="${m}" data-k="${k}">${tx}</div>`;}}
 h+='<div class="zx" data-ext="lo">▼ daha pes sesler</div>';
 const g=$('zmgrid');g.style.gridTemplateColumns=`52px repeat(${cols},1fr)`;g.innerHTML=h;
 const sn=ZM.sel!=null&&L.find(x=>Math.abs(x.t-ZM.sel)<1e-3);
 $('zmn').textContent=sn?'Seçili: '+noteName(sn.m)+' · '+posName(sn.t)+' · '+durName(sn.d)+(sn.ch?' (akorlu)':''):
  'Boş kareye dokun: nota ekle. Notaya dokun: seç. Kırmızı ad = akorun sesi, soluk = dizi dışı; taralı = önceden süren nota, nokta = akorlu alt ses.';
 if(CK.length)$('zmn').innerHTML='<b>Şüphe:</b> '+CK.map(x=>esc(CHKT[x.k]||'')+': '+esc(noteName(x.m))).join(' · ')+(CK.some(x=>x.k!='z')?' — turuncu kesikli kareye dokunursan uygularım.':'')+(sn?'<br>'+esc($('zmn').textContent):'');
 $('zmchk').hidden=!(arr=='mel'&&chkL().length);
 $('zmsel').querySelectorAll('button').forEach(b=>b.disabled=!sn);$('zmnoch').hidden=!(sn&&sn.ch);$('zmundo').disabled=!TR.undo.length;
 if(typeof pkShow=='function'){PK.fing=null;pkShow();}}
function zmDone(){TR.ns=ZM&&ZM.sel!=null?{arr:ZM.arr,t:ZM.sel}:null;trNotesChanged(ZM.arr);TR.ns=null;zmRender();}
$('zmgrid').onclick=e=>{if(!ZM||!TR)return;const x=e.target.closest('[data-ext]');
 if(x){if(x.dataset.ext=='hi')ZM.hi=Math.min(ZM.arr=='bass'?72:100,ZM.hi+4);else ZM.lo=Math.max(ZM.arr=='bass'?16:24,ZM.lo-4);zmRender();return}
 const d=e.target.closest('[data-k]');if(!d)return;const m=+d.dataset.m,k=+d.dataset.k,arr=ZM.arr,a=ZM.j*4,t=r3(a+k*ZM.step);let L=TR[arr];
 const cur=L.find(n=>n.m==m&&n.t<=t+1e-3&&n.t+n.d>t+1e-3&&!(d.classList.contains('zk')));
 if(cur&&(d.classList.contains('zn')||d.classList.contains('zt'))){ZM.sel=cur.t;trNoteSound(arr,cur.m,cur);zmRender();return}
 TR.undo.push({arr,notes:L.map(x=>Object.assign({},x))});if(TR.undo.length>40)TR.undo.shift();
 let n=L.find(x=>Math.abs(x.t-t)<1e-3);
 if(n){n.m=m;if(n.ch){n.ch=n.ch.filter(x=>x<m);if(!n.ch.length)delete n.ch;}delete n.a;}
 else{const nx=L.find(x=>x.t>t+1e-3);n={t,d:r3(Math.max(0.5,Math.min(nx?nx.t-t:4,4))),m};
  for(const p of L)if(p.t<t&&p.t+p.d>t+1e-3)p.d=r3(t-p.t); // tek sesli: öncekini burada bitir
  L.push(n);L.sort((x,y)=>x.t-y.t);}
 ZM.sel=n.t;trNoteSound(arr,n.m,n);if(arr=='mel')chkDrop(x=>Math.abs(x.t-t)<1e-3);zmDone();};
// Seçili notaya işlem: up/dn/o+/o-/l/r/d-/d+/noch/del/undo
function zmAct(act){if(!ZM||!TR)return;const arr=ZM.arr;
 if(act=='undo'){TR.ns={arr,t:-99};trNe('undo');ZM.sel=null;zmRender();return}
 const L=TR[arr],n=ZM.sel!=null&&L.find(x=>Math.abs(x.t-ZM.sel)<1e-3);if(!n)return;
 if(act=='d-'||act=='d+'){TR.undo.push({arr,notes:L.map(x=>Object.assign({},x))});const st=ZM.step;
  delete n.l;n.d=r3(act=='d+'?Math.min(16,n.d+st):n.d>st+1e-3?n.d-st:Math.max(0.5,n.d/2));zmDone();return}
 const ns={arr,t:n.t};TR.ns=ns;if(arr=='mel'&&act!='play')chkDrop(x=>Math.abs(x.t-n.t)<1e-3);trNe(act);
 if(act=='del')ZM.sel=null;else if(act=='l'||act=='r')ZM.sel=ns.t; // nota kaydıysa seçim onu izler
 TR.ns=null;if(ZM.sel!=null&&Math.floor(ZM.sel/4)!=ZM.j)trZoom(Math.floor(ZM.sel/4),null,ZM.sel);else zmRender();}
$('trzoom').onclick=e=>{const b=e.target.closest('[data-zm]');if(b)zmAct(b.dataset.zm);};
// Tekerlek: ızgarada önceki/sonraki vuruş; seçili notanın sütununda perde (Shift: süre)
$('zmgrid').addEventListener('wheel',e=>{if(!ZM||!TR)return;e.preventDefault();const now=performance.now();if(now-(zmAct.wt||0)<110)return;zmAct.wt=now;
 const v=e.deltaY||e.deltaX,d=v>0?1:-1,c=e.target.closest('[data-k]'),L=TR[ZM.arr],sn=ZM.sel!=null&&L.find(x=>Math.abs(x.t-ZM.sel)<1e-3);
 if(sn&&c){const a=ZM.j*4,k=+c.dataset.k,k0=Math.round((sn.t-a)/ZM.step),k1=Math.max(k0,Math.round((sn.t+sn.d-a)/ZM.step)-1);
  if(k>=k0&&k<=k1){zmAct(e.shiftKey?(d<0?'d+':'d-'):(d<0?'up':'dn'));return}}
 trZoom(ZM.j+d);},{passive:false});
$('zmdiv').onclick=e=>{const b=e.target.closest('[data-st]');if(!b||!ZM)return;const v=+b.dataset.st;trZoom(ZM.j,v>1.2?4/3:v);};
$('zmprev').onclick=()=>ZM&&trZoom(ZM.j-1);$('zmnext').onclick=()=>ZM&&trZoom(ZM.j+1);
// Kayıtla karşılaştırma önerileri (deşifre tv:10, synth_check): p = kayıtta bu perde daha güçlü, e = eksik nota olabilir, z = zor duyuluyor, d = düzelttim (m: eski perde)
const chkL=()=>TR&&Array.isArray(TR.doc.chk)?TR.doc.chk:[];
const CHKT={g:'gitar modeli burada bu sesi duyuyor',p:'kayıtta bu ses daha güçlü duyuluyor, belki bu',e:'kayıtta burada bir ses daha basılmış olabilir',z:'bu nota kayıtta zor duyuluyor, belki yok',d:'burayı ben düzelttim, önceki hali'};
function chkBeats(){return [...new Set(chkL().map(x=>Math.floor(x.t/4)))].sort((x,y)=>x-y);}
function chkMarks(){if(TRV!='m'||!chkL().length)return;for(const sv of $('trsheet').querySelectorAll('svg[data-k0]')){const k0=+sv.dataset.k0,n=+sv.dataset.n,l=+sv.dataset.l,bw=+sv.dataset.bw,seen=new Set();let h='';
 for(const x of chkL()){const k=Math.floor(x.t/16),j=Math.floor(x.t/4);if(k<k0||k>=k0+n||seen.has(j))continue;seen.add(j);const X=(l+(k-k0)*bw+8+(x.t-k*16)*(bw-12)/16).toFixed(1);
  h+=`<g class="chkmk" data-j="${j}"><title>Kayıtla karşılaştırınca şüphelendiğim yer — dokun, büyüt</title><circle cx="${X}" cy="9" r="7"/><text x="${X}" y="13" text-anchor="middle">?</text></g>`;}
 if(h)sv.insertAdjacentHTML('beforeend',h);}}
function chkDrop(f){const L=chkL();if(!L.length)return;const k=L.filter(x=>!f(x));if(k.length==L.length)return;TR.doc.chk=k;clearTimeout(chkDrop.t);
 chkDrop.t=setTimeout(async()=>{try{const r=await fetch('/api/songs/'+TR.id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({chk:TR.doc.chk})});if(!r.ok)throw 0;}catch(e){trMsg('Şüphe işareti kaydedilemedi (sunucu kapalı mı?).');}},700);}
function chkGo(dir){const B=chkBeats();if(!B.length)return;const j=ZM?ZM.j:TR.now;const n=dir>0?B.find(b=>b>j):[...B].reverse().find(b=>b<j);trZoom(n!=null?n:dir>0?B[0]:B[B.length-1]);}
$('trchk').onclick=()=>{if(TRV!='m')return;const B=chkBeats();if(B.length)trZoom(B.find(b=>b>=Math.max(0,TR.now))??B[0]);};
$('zmcp').onclick=()=>chkGo(-1);$('zmcn').onclick=()=>chkGo(1);
$('zmcok').onclick=()=>{if(!ZM)return;const a=ZM.j*4;chkDrop(x=>x.t>=a-1e-3&&x.t<a+4-1e-3);zmRender();renderTR();};
$('zmx').onclick=()=>{ZM=null;$('trzoom').hidden=true;renderTR();};
const zmSpan=()=>{const n=+$('zmlen').value||1,a=n==4?Math.floor(ZM.j/4)*4:ZM.j;return[a,Math.min(TR.nb*4,a+n)];};
// ▶ Dinle: üst çubukta seçili kaynak (deşifre / orijinal / sırayla), bu vuruş / iki vuruş / ölçü
$('zmplay').onclick=()=>{if(!ZM||!TR)return;if(tbPlaying()){tbStopAll();return}const[a,z]=zmSpan(),s=tbSrc('T');
 if(s=='o'){CMP=null;loopOff();trOrig(a,z);}else if(s=='c')trCompare(a,z,false);else trSyn(a,{to:z,count:0});};
$('tredq').onclick=e=>{const b=e.target.closest('[data-q]');if(b)trPut(+b.dataset.r,b.dataset.q);};
$('tredput').onclick=()=>trPut(+$('tredr').value,$('tredt').value);
$('tredplay').onclick=()=>strum(getF({r:+$('tredr').value,q:$('tredt').value}));
$('tredel').onclick=()=>{const j=TR.sel;if(j<0||!TR.C[j])return;TR.C[j]=null;trChanged();trEdit(j);};
$('tredx').onclick=()=>{$('tred').hidden=true;trMark(-1,'sel',TR.sel);TR.sel=-1;};

// Transkript belgesinden Şarkılarım şarkısı (varsa eski kopyanın kimliği ve adı korunur)
function trSong(v,id,C,nb){const ev=[];if(C)C.forEach((c,i)=>{if(c)ev.push({i,r:c.r,q:c.q});});
 const mel=cleanNotes(v.mel,24,100)||[],solo=soloOf(mel);
 const d=Object.assign({},v,{ev:C?ev:v.ev,nb:nb||v.nb,solo:v.tv>=2?solo:v.solo,src:Object.assign({},v.src,{id,audio:'/api/audio/'+id,tv:+v.tv||1}),updated:Date.now()});
 const mine=mineOf(id),s=fromDoc(mine?mine.id:uid(),d);if(mine)s.title=mine.title;s.updated=Date.now();return s;}
// Kaydedilmemişse Şarkılarım'a kaydeder; kaydedilmişse Akorlar'da açar. ⟳: kopyayı bu deşifreyle günceller
$('trsave').onclick=()=>{if(!TR)return;const m=mineOf(TR.id);if(m){CUR=m.id;SEL=0;SSEL=0;MODE='slot';MOVE=null;U=[];useBpm(m);local();render();location.hash='akorlar';return}trSaveMine();};
$('trupd').onclick=()=>trSaveMine();
function trSaveMine(){if(!TR)return;const mine=mineOf(TR.id),s=trSong(Object.assign({},TR.doc,{K:TR.K}),TR.id,TR.C,TR.nb);
 SONGS[s.id]=s;CUR=s.id;SEL=0;SSEL=0;MODE='chord';MOVE=null;U=[];useBpm(s);dirty();render();renderLib();renderTR();
 trMsg(mine?'Şarkılarımdaki “'+s.title+'” güncellendi.':'“'+s.title+'” Şarkılarım’a kaydedildi. Akorlar ve Solo sayfalarında açık.');}
// Açılışta: Şarkılarım'da eski deşifre sürümüyle (melodisiz) kalmış kopyaları yeni transkriptle bir kez güncelle
(async()=>{let L;try{const r=await fetch('/api/songs',{cache:'no-store'});if(!r.ok)return;L=await r.json();}catch(e){return}
 let n=0;for(const x of L){const mine=mineOf(x.id);if(!mine||!(x.tv>=2))continue;const have=mine.src&&mine.src.tv||(mine.mel?2:1);if(have>=x.tv)continue;
  try{const v=await (await fetch('/api/songs/'+x.id,{cache:'no-store'})).json(),s=trSong(v,x.id);
   if(mine.mel){s.B=mine.B;s.K=mine.K;} // önceki kopyadaki akorlar (senin düzeltmelerin) korunur; yalnızca melodi/bas yenilenir
   SONGS[s.id]=s;if(DB)push(s);n++;}catch(e){}}
 if(n){local();render();msg(n==1?'Şarkılarım’daki kayıttan çıkan şarkının melodisi yeni deşifreyle güncellendi.':n+' şarkının melodisi yeni deşifreyle güncellendi.');}})();

// ---- Kaydı dinle: orijinal kaydı çalar, çalınan vuruşu işaretler
// AUSONG: çalan kaydın sahibi — şarkı kimliği (Akorlar/Solo) ya da 'tr:<id>' (Transkript)
const AU=$('recaudio');let AUSONG=null,AUSEL=-1,AUB=-1,AURAF=0;
function beatAt(B,t){let lo=0,hi=B.length-1;if(!B.length||t<B[0])return -1;while(lo<hi){const m=(lo+hi+1)>>1;if(B[m]<=t)lo=m;else hi=m-1;}return lo;}
const onT=()=>!$('pageT').hidden;
const auOwner=()=>onT()?(TR?'tr:'+TR.id:null):CUR;
function seekTo(B,i){if(!B||!B.length)return;const t=Math.max(0,(B[Math.min(i,B.length-1)]||B[0])-0.25);
 if(AU.readyState>=1)AU.currentTime=t;else AU.addEventListener('loadedmetadata',()=>{AU.currentTime=t},{once:true});AUSEL=i;}
function seekBeat(i){seekTo(song().src&&song().src.beats,i);}
function trSeek(j){seekTo(TR.beats,j);AUB=-2;}
// Çalan kayıt başka sayfaya/şarkıya aitse durdur; Akorlar'da kayıt çalarken başka vuruşa dokununca oraya atla; çubuğu güncelle
function syncListen(){if(AUSONG&&AUSONG!==auOwner()&&!AU.paused)AU.pause();
 const on=!AU.paused&&AUSONG===CUR;if(on&&SEL!==AUSEL&&SEL!==AUB)seekBeat(SEL);
 if(typeof tbSync=='function')tbSync();}
function auTick(){if(AU.paused)return;auStep();AURAF=requestAnimationFrame(auTick);}
function auStep(){if(TR&&AUSONG==='tr:'+TR.id)return trStep();if(AUSONG!==CUR)return;const B=song().src&&song().src.beats;
 if(B){const i=beatAt(B,AU.currentTime);if(i!==AUB){AUB=i;PLAY=i;renderSheet();
   if(!$('pageA').hidden&&i>=0)followA(i);}}}
function trStep(){if(AUEND&&AU.currentTime>=AUEND){const end=AUEND;AUEND=0;AU.pause();if(CMP){const{a,z,rep}=CMP;CMP=null;trCur(a);
  if(rep&&TB.loop){trMsg('Döngü: birazdan yeniden… (durdurmak için boşluk ya da ⏸)');LOOPT=setTimeout(()=>{LOOPT=0;if(TR&&onT()&&TB.loop)trCompare(TB.loop.a,TB.loop.z,true);},900);}
  else trMsg('Karşılaştırma bitti. Tekrar: ▶ · tekrar tekrar dinlemek için ölçü numaralarının üstünde sürükleyerek döngü seç.');}
  else if(TB.loop&&tbSrc('T')=='o'&&TR.beats[TB.loop.z]===end){const L=TB.loop;LOOPT=setTimeout(()=>{LOOPT=0;if(TR&&onT()&&TB.loop)trOrig(L.a,L.z);},150);}
  return}
 const i=beatAt(TR.beats,AU.currentTime);if(i===AUB||i<0||CMP&&i<CMP.a)return;AUB=i;const el=trCur(i);
 if(el&&onT())follow(el.closest('.trbar')||el,panelH());
 }
AU.addEventListener('timeupdate',()=>{if(!AU.paused)auStep();});
// Akorlar: şarkının orijinal kaydını from. vuruştan çal (çubukta “🎧 Kayıt” seçiliyken)
async function aOrig(from){const s=song();if(!s.src||!s.src.audio)return;stop();stopSolo();
 if(AUSONG!==CUR){AU.src=s.src.audio;AUSONG=CUR;AUSEL=-1;}AU.playbackRate=1;seekBeat(from||0);
 try{await AU.play();}catch(e){AUSONG=null;msg('Kayıt açılamadı: orijinal kayıt yalnızca bu bilgisayarda “npm run app” açıkken dinlenebilir.');}}
// Orijinal kaydı a. vuruştan çal (z verilirse orada durur)
async function trOrig(a,z){if(!TR||!TR.beats)return;const own='tr:'+TR.id;stop();stopSolo();ensureCtx();synthStop(true);
 const st=$('tstem').value,url=st?'/api/stem/'+TR.id+'/'+st:(TR.doc.src.audio||('/api/audio/'+TR.id)); // yalnız bas / gitar…: ayrılmış kanal
 if(AUSONG!==own||AU._u!==url){AU.src=url;AU._u=url;AUSONG=own;AUSEL=-1;}
 trSeek(Math.max(0,a));AUEND=z!=null&&z<TR.beats.length?TR.beats[z]:0;AU.preservesPitch=true;AU.playbackRate=trRate();
 try{await AU.play();}catch(e){AUSONG=null;CMP=null;trMsg('Kayıt açılamadı: orijinal kayıt yalnızca bu bilgisayarda “npm run app” açıkken dinlenebilir.');}}
AU.addEventListener('play',()=>{if(!(AUSONG&&String(AUSONG).startsWith('tr:')))AU.playbackRate=1;synthStop();syncListen();cancelAnimationFrame(AURAF);AURAF=requestAnimationFrame(auTick);trPHLoop();});
['pause','ended'].forEach(ev=>AU.addEventListener(ev,()=>{cancelAnimationFrame(AURAF);AUB=-1;PLAY=-1;renderSheet();syncListen();}));
AU.addEventListener('error',()=>{if(AUSONG){const t=AUSONG.startsWith('tr:');AUSONG=null;syncListen();(t?trMsg:msg)('Kayıt açılamadı: orijinal kayıt yalnızca bu bilgisayarda “npm run app” açıkken dinlenebilir.');}});
$('pone').addEventListener('click',()=>{if(!AU.paused)AU.pause();});
// ---- PDF: lead sheet (akor adları + melodi, tabsız), melodi nota+tab, bas nota+tab — yazdırma penceresinde “PDF olarak kaydet”
function trPDF(kind){if(!TR)return;const bass=kind=='bass',notes=bass?TR.bass:TR.mel.map(foldMel);if(!notes.length){trMsg(bass?'Bu deşifrede bas yok.':'Bu deşifrede melodi yok.');return}
 let rows=scoreRows(notes,TR.nb,4,{kind:bass?'bass':'mel',K:TR.K,bars:4,chords:j=>TR.C[j]});
 rows=rows.replace(/<line class="ph[h]?"[^>]*\/>/g,'').replace(/<rect class="rul"[\s\S]*?<\/rect>/g,'');
 if(kind=='lead')rows=rows.replace(/viewBox="0 0 ([\d.]+) ([\d.]+)"/g,(x,w)=>`viewBox="0 0 ${w} 116"`); // tab kısmı kırpılır
 const name={lead:'Lead sheet',mel:'Melodi',bass:'Bas'}[kind],t=TR.doc.title||'Deşifre',bits=[N[TR.K.t]+' '+MN[TR.K.m]];if(TR.doc.bpm)bits.push('♩ = '+TR.doc.bpm);bits.push(TR.nb+' ölçü');
 const html=`<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${esc(t+' — '+name)}</title><style>
:root{--ink:#16181c;--mute:#5b5f66;--line:#ccc;--card:#fff;--red:#c1121f;--blue:#0b4f8a;--bg:#fff;color-scheme:light}
@page{size:A4;margin:14mm 12mm}body{margin:0;font:13px 'Times New Roman',serif;color:#16181c;background:#fff}
h1{font-size:22px;margin:0 0 2px}.s{color:#5b5f66;margin-bottom:10px}svg{display:block;width:100%;height:auto;margin-bottom:${kind=='lead'?4:10}px;break-inside:avoid;page-break-inside:avoid}
.f{color:#5b5f66;font-size:10px;margin-top:8px}</style></head><body><h1>${esc(t)}</h1><div class="s">${esc(name+' · '+bits.join(' · '))}${bass?' · bas anahtarı, bir oktav yukarı yazılır':' · gitar gibi bir oktav yukarı yazılır'}</div>${rows}
<div class="f">Akor Defteri — kayıttan otomatik deşifre; tel/perde önerisidir, hatalar olabilir. Yalnızca kişisel çalışma için.</div></body></html>`;
 let f=$('pdfframe');if(f)f.remove();f=document.createElement('iframe');f.id='pdfframe';f.style.cssText='position:fixed;width:0;height:0;border:0;right:0;bottom:0';document.body.appendChild(f);
 const d=f.contentDocument;d.open();d.write(html);d.close();const pt=document.title;document.title=t+' — '+name; // bazı tarayıcılar dosya adını üst pencereden alır
 setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();}finally{setTimeout(()=>{document.title=pt;},1500);}},300);}
$('trpdf').onchange=()=>{const v=$('trpdf').value;$('trpdf').value='';if(v)trPDF(v);};

