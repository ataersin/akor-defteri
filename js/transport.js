// Ortak çalma çubuğu (#tbar): her sayfada tek ▶/⏸, konum sürgüsü, ses kaynağı (deşifre / orijinal / sırayla), katmanlar,
// tempo · hız · swing kaydırıcıları (fare tekerleğiyle de), döngü göstergesi, “?” yardım düğmesi.
// Notada fareyle: ölçü numaralarının olduğu üst bant (cetvel) — tıkla: konum, sürükle: döngü, çift tık: döngüyü kaldır;
// kırmızı çizgiyi tutup sürükle: konum (çalarken bırakınca oradan devam).
const TB={src:'d',loop:null,drag:null,dragged:false,slide:false,key:''};
try{TB.src=localStorage.getItem('akorSrc')||'d'}catch(e){}
let APOS=0,GPOS=0; // Akorlar / Kılavuz'da durunca kalınan yer (Transkript'te TR.now)
const tbPage=()=>!$('pageT').hidden?'T':!$('pageG').hidden?'G':!$('pageS').hidden?'S':'A';
const tbHasRec=pg=>pg=='T'?!!(TR&&TR.beats):pg=='A'?!!(song()&&song().src&&song().src.audio):false;
const tbSrc=pg=>!tbHasRec(pg)?'d':pg=='A'&&TB.src=='c'?'o':TB.src;
function tbLen(pg){return pg=='A'?total():pg=='G'?(GA&&GA.nb?GA.nb*4:0):pg=='T'?(TR?TR.nb*4:0):0;}
function tbPlaying(){return !!(timer||SY||!AU.paused||LOOPT||CMP||soloPlaying());}
// Şu an duyulan / durulan konum (kesirli vuruş)
function tbPos(pg){
 if(pg=='T'){if(!TR)return 0;const p=trLivePos();return p!=null&&p>=0?p:Math.max(0,TR.now);}
 if(pg=='G')return SY&&SY.o.g&&SY.pos?SY.pos():GPOS;
 if(pg=='A'){if(timer&&PLAY>=0)return PLAY;if(!AU.paused&&AUSONG===CUR){const B=song().src&&song().src.beats;if(B){const i=beatAt(B,AU.currentTime);if(i>=0)return i;}}return APOS;}
 return 0;}
// Konumu göster (çalmıyorken)
function tbMark(pg,j){if(pg=='T'&&TR)trCur(j);else if(pg=='G'){GPOS=j;gMark(j);}else if(pg=='A')APOS=j;}
// Her şeyi durdur; durulan yer yeni konum olur
function tbStopAll(){const pg=tbPage(),p=Math.floor(tbPos(pg));
 loopOff();CMP=null;AUEND=0;if(!AU.paused)AU.pause();if(SY)synthStop();if(timer)stop();
 if(STM.length){stopSolo();if(pg=='S')renderBoard();}
 RESUME=null;if(pg!='S')tbMark(pg,p);tbTick();}
// Çal: from (vuruş) verilmezse konumdan. again: döngü tekrarı / yerinden devam (sayım yok)
function tbPlay(from,again){const pg=tbPage();if(from==null)from=Math.floor(tbPos(pg));
 tbStopAll();const L=TB.loop&&(pg=='T'||pg=='G')?TB.loop:null;if(L&&(from<L.a||from>=L.z))from=L.a;
 const cnt=again?0:undefined;
 if(pg=='A'){APOS=from;if(tbSrc('A')=='o')aOrig(from);else playA(from,again);}
 else if(pg=='S'){const k=SHOW!=null&&PH[SHOW]?SHOW:PH.findIndex(p=>!p.rec);if(k>=0)playPhrase(k);}
 else if(pg=='G'){GPOS=from;gplay(from,L?{to:L.z,count:cnt,onDone:()=>{if(TB.loop)tbPlay(TB.loop.a,1);}}:{count:cnt});}
 else if(pg=='T'&&TR){trCur(from);const s=tbSrc('T');
  if(s=='o'){CMP=null;trOrig(from,L?L.z:null);}
  else if(s=='c'){const a=L?L.a:Math.floor(from/4)*4,z=L?L.z:Math.min(TR.nb*4,a+4);trCompare(a,z,!!L);}
  else trSyn(from,L?{to:L.z,count:cnt,onDone:()=>{if(TB.loop)tbPlay(TB.loop.a,1);}}:{count:cnt});}
 tbTick();}
function tbToggle(){if(tbPlaying())tbStopAll();else tbPlay();}
// Konuma git: çalıyorsa oradan devam, çalmıyorsa çizgi oraya gelir
function tbSeek(j){const pg=tbPage();j=Math.max(0,Math.min(tbLen(pg)-1,Math.floor(j)));
 if(!AU.paused&&!CMP){if(pg=='T'&&TR&&AUSONG==='tr:'+TR.id){trSeek(j);trCur(j);return}if(pg=='A'&&AUSONG===CUR){seekBeat(j);APOS=j;return}}
 if(tbPlaying())tbPlay(j,1);else tbMark(pg,j);tbTick();}
// Çalarken ayar değişti: bulunduğu yerden yeniden kur (kayıt hızı anında değişir)
function tbRestart(){clearTimeout(TB.rt);TB.rt=setTimeout(()=>{if(CMP||LOOPT)return;const pg=tbPage();
 if(pg=='T'&&SY&&SY.o.tr||pg=='G'&&SY&&SY.o.g)tbPlay(Math.floor(tbPos(pg)),1);else if(pg=='A'&&timer)tbPlay(Math.max(0,PLAY),1);},200);}
// ---- Döngü
function tbSetLoop(l,keep){TB.loop=l;tbPaint();if(!keep&&tbPlaying()&&l)tbPlay(l.a,1);}
function tbPaint(){const L=TB.loop;
 for(const box of [$('trsheet'),$('gpart')]){box.querySelectorAll('rect.lp').forEach(r=>r.remove());
  box.querySelectorAll('.trbar').forEach((b,k)=>b.classList.toggle('inloop',!!L&&k*4>=L.a&&k*4<L.z));
  if(L)for(const sv of box.querySelectorAll('svg[data-k0]')){const k0=+sv.dataset.k0,n=+sv.dataset.n,l=+sv.dataset.l,bw=+sv.dataset.bw,a=Math.max(k0,L.a/4),z=Math.min(k0+n,L.z/4);if(z<=a)continue;
   sv.insertAdjacentHTML('afterbegin',`<rect class="lp" x="${l+(a-k0)*bw}" y="0" width="${(z-a)*bw}" height="${sv.viewBox.baseVal.height}"/>`);}}
 $('tloop').hidden=!L;if(L)$('tloopv').textContent=(L.a/4+1)+(L.z-L.a>4?'–'+L.z/4:'')+'. ölçü';}
// ---- Çubuğu sayfaya göre kur
function tbSync(){const pg=tbPage(),key=pg+':'+(pg=='T'?TR&&TR.id:pg=='G'?GSEL:CUR);
 if(key!=TB.key){TB.key=key;if(TB.loop){TB.loop=null;tbPaint();}}
 const rec=tbHasRec(pg),sg=$('tsrc');sg.hidden=!rec;
 if(rec){sg.querySelector('[data-src=c]').hidden=pg!='T';sg.querySelector('[data-src=d]').textContent=pg=='T'?'Deşifre':'Akorlar';sg.querySelector('[data-src=o]').textContent=pg=='T'?'Orijinal':'🎧 Kayıt';
  const s=tbSrc(pg);sg.querySelectorAll('[data-src]').forEach(b=>{const on=b.dataset.src==s;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));});}
 $('tstem').hidden=!(rec&&pg=='T'&&tbSrc(pg)!='d');
 $('tlay').hidden=!(pg=='G'||pg=='T');$('tbpmw').hidden=pg=='T';$('trratew').hidden=pg!='T';$('trswingw').hidden=pg!='T';
 const L=tbLen(pg);$('tposw').hidden=!L;$('tpos').max=Math.max(0,L-1);$('tplay').disabled=pg=='T'&&!TR;
 tbTick();}
function tbTick(){const pg=tbPage(),pl=tbPlaying(),t=pl?'⏸':'▶';
 if($('tplay').textContent!=t){$('tplay').textContent=t;$('tplay').setAttribute('aria-label',pl?'Durdur':'Çal');$('tplay').classList.toggle('on',pl);}
 if(pg=='S'){const k=pl+':'+SHOW;if(k!=TB.sk){TB.sk=k;renderPHQ();}}
 if(TB.slide)return;const L=tbLen(pg);if(!L)return;const p=Math.max(0,Math.min(L-1,tbPos(pg)));
 if(Math.abs(+$('tpos').value-p)>0.01)$('tpos').value=p;const tx=(Math.floor(p/4)+1)+'. ölçü';if($('tposv').textContent!=tx)$('tposv').textContent=tx;}
setInterval(()=>{if(!document.hidden)tbTick();},120);
// ---- Kaydırıcı değerleri
function tbOuts(){const r=+$('trrate').value,s=+$('trswing').value;$('trratev').textContent='%'+Math.round(r*100);
 $('trswingv').textContent=s<0.53?'düz':s<0.6?'hafif':s<0.65?'swing':'triyole';$('bpmv').textContent=$('bpm').value+' bpm';}
$('tplay').onclick=tbToggle;
$('tsrc').onclick=e=>{const b=e.target.closest('[data-src]');if(!b)return;const pl=tbPlaying(),p=Math.floor(tbPos(tbPage()));TB.src=b.dataset.src;try{localStorage.setItem('akorSrc',TB.src)}catch(x){}tbSync();if(pl)tbPlay(p,1);};
$('tstem').onchange=()=>{if(!AU.paused&&!CMP)tbPlay(Math.floor(tbPos(tbPage())),1);};
$('tpos').addEventListener('pointerdown',()=>{TB.slide=true;});
$('tpos').oninput=()=>{TB.slide=true;const pg=tbPage(),j=Math.floor(+$('tpos').value);$('tposv').textContent=(Math.floor(j/4)+1)+'. ölçü';if(!tbPlaying())tbMark(pg,j);};
$('tpos').onchange=()=>{TB.slide=false;tbSeek(+$('tpos').value);};
$('trrate').oninput=()=>{tbOuts();if(!AU.paused&&AUSONG&&String(AUSONG).startsWith('tr:'))AU.playbackRate=trRate();};
$('trswing').oninput=tbOuts;$('bpm').addEventListener('input',tbOuts);
['trrate','trswing','bpm','la','lb','lm'].forEach(id=>$(id).addEventListener('change',tbRestart));
$('tloopx').onclick=()=>tbSetLoop(null);
// Fare tekerleği: çubuktaki kaydırıcıyı adım adım (konum: ölçü ölçü)
for(const id of ['tbar','tbar2'])$(id).addEventListener('wheel',e=>{const r=e.target.closest('input[type=range]');if(!r)return;e.preventDefault();const now=performance.now();if(now-(TB.ww||0)<60)return;TB.ww=now;
 const d=(e.deltaY||e.deltaX)<0?1:-1,st=r.id=='tpos'?4:(+r.step||1),v=Math.max(+r.min,Math.min(+r.max,+(+r.value+d*st).toFixed(3)));if(v==+r.value)return;
 r.value=v;r.dispatchEvent(new Event('input',{bubbles:true}));clearTimeout(r._wc);r._wc=setTimeout(()=>r.dispatchEvent(new Event('change',{bubbles:true})),250);},{passive:false});
// ---- Yardım yazıları
function tbHelp(on){document.body.classList.toggle('showhelp',on);$('thelp').setAttribute('aria-pressed',String(on));try{localStorage.setItem('akorYardim',on?'1':'0')}catch(e){}}
$('thelp').onclick=()=>tbHelp(!document.body.classList.contains('showhelp'));
try{tbHelp(localStorage.getItem('akorYardim')=='1');}catch(e){}
// ---- Notada fareyle: cetvel (tıkla = konum, sürükle = döngü) ve kırmızı çizgiyi sürükleme
function tbSvgBeat(sv,cx){const r=sv.getBoundingClientRect(),vb=sv.viewBox.baseVal,x=(cx-r.left)*vb.width/r.width,L=+sv.dataset.l,BW=+sv.dataset.bw,n=+sv.dataset.n;
 const k=Math.max(0,Math.min(n-1,Math.floor((x-L)/BW)));return(+sv.dataset.k0+k)*4+Math.max(0,Math.min(3.99,(x-L-k*BW-8)/((BW-12)/4)));}
function tbBeatAt(box,cx,cy){const el=document.elementFromPoint(cx,cy);if(!el||!box.contains(el))return null;const sv=el.closest('svg[data-k0]');if(sv)return tbSvgBeat(sv,cx);
 const b=el.closest('[data-j]');if(b)return +b.dataset.j;const t=el.closest('.trbar');if(t)return [...box.querySelectorAll('.trbar')].indexOf(t)*4;return null;}
function tbDown(e){const box=e.currentTarget,pg=box.id=='trsheet'?'T':'G';if(e.button!==0||(pg=='T'?!TR:!GA))return;
 const sv=e.target.closest('svg[data-k0]');let mode=null,j=null;
 if(sv){const r=sv.getBoundingClientRect(),y=(e.clientY-r.top)*sv.viewBox.baseVal.height/r.height;j=tbSvgBeat(sv,e.clientX);
  if(y<+sv.dataset.base-30&&!e.target.closest('.chkmk'))mode='ruler';
  else{const l=sv.querySelector('line.ph');if(l&&l.style.visibility=='visible'){const lr=l.getBoundingClientRect();if(Math.abs(e.clientX-(lr.left+lr.right)/2)<=10)mode='ph';}}}
 else if(e.target.closest('.trn')){mode='ruler';j=[...box.querySelectorAll('.trbar')].indexOf(e.target.closest('.trbar'))*4;}
 else if(e.target.closest('button.now')){mode='ph';j=+e.target.closest('button.now').dataset.j;}
 if(!mode)return;
 if(mode=='ruler'&&e.detail>=2){tbSetLoop(null);TB.dragged=true;TB.noDbl=true;setTimeout(()=>{TB.dragged=false;TB.noDbl=false;},400);return}
 e.preventDefault();
 TB.drag={box,pg,mode,b0:Math.floor(j/4),j,x0:e.clientX,y0:e.clientY,moved:false,old:TB.loop,id:e.pointerId};}
function tbMove(e){const D=TB.drag;if(!D)return;if(!D.moved&&Math.hypot(e.clientX-D.x0,e.clientY-D.y0)<6)return;
 if(!D.moved){D.moved=true;try{D.box.setPointerCapture(D.id);}catch(x){}}
 const j=tbBeatAt(D.box,e.clientX,e.clientY);if(j==null)return;D.j=j;
 if(D.mode=='ph'){if(D.box.querySelector('svg[data-k0]'))scorePH(D.box,j);else{D.box.querySelectorAll('.now').forEach(b=>b.classList.remove('now'));const c=D.box.querySelector(`[data-j="${Math.floor(j)}"]`);if(c)c.classList.add('now');}
  if(!tbPlaying()){if(D.pg=='T')TR.now=Math.floor(j);else GPOS=Math.floor(j);}}
 else{const b1=Math.floor(j/4),a=Math.min(D.b0,b1),z=Math.max(D.b0,b1)+1;TB.loop={a:a*4,z:z*4};tbPaint();}}
function tbUp(e){const D=TB.drag;if(!D)return;TB.drag=null;TB.dragged=true;setTimeout(()=>{TB.dragged=false;},60);
 if(D.mode=='ruler'){if(D.moved)tbSetLoop(TB.loop);else tbSeek(D.j);}
 else if(D.moved)tbSeek(D.j);else TB.dragged=false;}
for(const id of ['trsheet','gpart']){const b=$(id);b.addEventListener('pointerdown',tbDown);b.addEventListener('pointermove',tbMove);b.addEventListener('pointerup',tbUp);b.addEventListener('pointercancel',()=>{if(TB.drag){const D=TB.drag;TB.drag=null;if(D.mode=='ruler'){TB.loop=D.old;tbPaint();}}});}
// Sürüklemeden sonra gelen tıklama başka bir şey yapmasın
document.addEventListener('click',e=>{if(TB.dragged){TB.dragged=false;e.stopPropagation();e.preventDefault();}},true);
tbOuts();
