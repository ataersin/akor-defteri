// Boşluk tuşu: çalan ne varsa durdur; tekrar basınca kaldığı yerden devam. Hızlı iki kez boşluk: baştan çal. Çift tık: ölçü/nota üstündeyse oradan, değilse kaldığı yerden çal.
// Hepsi üst çubuğun (transport.js) çalma işlevlerini kullanır: ▶ ile aynı davranış.
let RESUME=null,LASTSP=0;
function pauseAny(){if(LOOPT){loopOff();CMP=null;RESUME=null;tbTick();return true}
 if(!AU.paused){AU.pause();RESUME=()=>{AU.play().catch(()=>{});};RESUME.au=1;return true}
 if(tbPlaying()){const pg=tbPage(),j=Math.floor(tbPos(pg));tbStopAll();RESUME=pg=='S'?null:()=>tbPlay(j);return true}
 return false;}
// Baştan çal: kayıt çalıyor/duraklatıldıysa kaydı başa sar, değilse bu sayfadaki çalmayı başlat (döngü seçiliyse döngünün başından)
function restartAny(){const au=!AU.paused||RESUME&&RESUME.au;pauseAny();RESUME=null;
 if(au&&!TB.loop){AU.currentTime=0;AU.play().catch(()=>{});return}
 tbPlay(TB.loop?TB.loop.a:0);}
function resumeAny(){if(!RESUME)return false;const r=RESUME;RESUME=null;r();return true}
// Bu sayfada konumdan çal (devam edilecek bir şey yoksa)
function playHere(){tbPlay();}
const typing=t=>t&&(t.isContentEditable||/^(TEXTAREA|SELECT)$/.test(t.tagName)||t.tagName=='INPUT'&&!/^(checkbox|radio|range|button)$/.test(t.type));
document.addEventListener('keydown',e=>{if(e.code!='Space'&&e.key!=' ')return;if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||typing(e.target))return;
 e.preventDefault();const now=performance.now();if(now-LASTSP<420){LASTSP=0;restartAny();return}LASTSP=now;
 if(!pauseAny()&&!resumeAny())playHere();});
// Buton odaktayken boşluk onu da tıklamasın
document.addEventListener('keyup',e=>{if((e.code=='Space'||e.key==' ')&&!typing(e.target))e.preventDefault();});
document.addEventListener('dblclick',e=>{const t=e.target;if(TB.noDbl){TB.noDbl=false;return}if(typing(t)||t.closest('button:not([data-j]),a,label,.drawer,.tred,.tbar'))return;
 let j=-1,where=null;
 if(t.closest('#trsheet')&&TR){j=trBeatOf(e);where='T';}
 else if(t.closest('#gpart')&&GA){j=gBeatOf(e);where='G';}
 else if(t.closest('#sheet')){const h=t.closest('[data-i]');if(h)j=+h.dataset.i;else{const r=t.closest('#sheet>*');if(r){const k=[...$('sheet').children].indexOf(r);if(k>=0)j=k*BPR*4;}}where='A';}
 try{getSelection().removeAllRanges();}catch(x){}
 if(j>=0&&where=='T'&&TRV!='c'){pauseAny();RESUME=null;trZoom(j);return} // bas/melodi: o vuruşu büyüt
 if(j>=0){RESUME=null;tbPlay(j);return}
 resumeAny();});
