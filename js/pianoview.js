// Büyüteçte “piyano dersi” görünümü: notalar yukarıdan klavyeye düşer, çalan tuş yanar (melodi kırmızı, bas mavi; akorun sesleri gri nokta);
// altında gitar sapı: melodinin basıldığı yer (kırmızı, sayı = perde) + o anki akorun şekli (içi boş gri). Çalarken sesle birlikte akar.
let PK={on:true,raf:0,key:'',fing:null};try{PK.on=localStorage.getItem('akorPK')!='0'}catch(e){}
const PKW=[0,2,4,5,7,9,11],isBlack=m=>[1,3,6,8,10].includes(md(m));
// Şu anki zaman (vuruş, kesirli): çalıyorsa duyulan yer, değilse seçili nota / büyütülen vuruş
function pkNow(){const p=TR&&trLivePos();if(p!=null&&p>=0)return p;if(ZM&&ZM.sel!=null)return ZM.sel/4+0.001;return ZM?ZM.j:0;}
const pkPlaying=()=>{const p=TR&&trLivePos();return p!=null&&p>=0;};
// Görünür aralık: büyütülen vuruşun çevresindeki bas+melodi sesleri, en az iki oktav, C'den B'ye
function pkRange(j){const a=(j-6)*4,z=(j+10)*4,ms=[];for(const arr of [TR.bass,TR.mel])for(const n of arr){if(n.t+n.d<a)continue;if(n.t>z)break;ms.push(n.m);if(n.ch)ms.push(...n.ch);}
 let lo=ms.length?Math.min(...ms):36,hi=ms.length?Math.max(...ms):72;lo=Math.floor(lo/12)*12;hi=Math.ceil((hi+1)/12)*12-1;while(hi-lo<23)hi+=12;return{lo,hi};}
// Gitar parmaklaması (nota satırındakiyle aynı yöntem), büyütülen ölçünün çevresi için
function pkFinger(j){const k=Math.floor(j/16)*16,key=TR.id+':'+k+':'+TR.mel.length;if(PK.fing&&PK.fing.key==key)return PK.fing.ev;
 const a=(k-4)*4,z=(k+20)*4,ev=TR.mel.filter(e=>e.t>=a&&e.t<z).map(e=>{const f=foldMel(e);return{t:e.t,d:e.d,m:f.m,a:e.a,ch:f.ch};});
 if(ev.length){const b=recBase(ev);finger(ev,b);fingerLegato(ev);fingerChords(ev);}PK.fing={key,ev};return ev;}
// light-dark() renkleri tuvale doğrudan verilemiyor: bir öğeye uygulayıp çözülmüş rengi oku (tema değişince yenilenir)
function pkColors(){const th=document.documentElement.dataset.theme||'',dk=matchMedia('(prefers-color-scheme: dark)').matches,k=th+dk;if(PK.ck==k&&PK.C)return PK.C;
 const sp=document.createElement('span');document.body.appendChild(sp);const C={};for(const v of ['ink','mute','line','red','blue','card'])C[v]=(sp.style.color=`var(--${v})`,getComputedStyle(sp).color);sp.remove();PK.ck=k;return PK.C=C;}
function pkDraw(){const cv=$('pkc');if(!cv||!ZM||!TR||!PK.on||$('trzoom').hidden)return;
 const now=pkNow(),W=cv.clientWidth||300,H=180,KH=54,R=window.devicePixelRatio||1;if(cv.width!=Math.round(W*R)){cv.width=Math.round(W*R);cv.height=H*R;}
 const g=cv.getContext('2d');g.setTransform(R,0,0,R,0,0);g.clearRect(0,0,W,H);
 const C=pkColors();
 const{lo,hi}=PK.rg||(PK.rg=pkRange(ZM.j));let nw=0;for(let m=lo;m<=hi;m++)if(!isBlack(m))nw++;const ww=W/nw;
 const xOf=m=>{let i=0;for(let q=lo;q<m;q++)if(!isBlack(q))i++;return isBlack(m)?i*ww-ww*0.3:i*ww;},wOf=m=>isBlack(m)?ww*0.6:ww;
 const top=H-KH,ppb=Math.max(40,top/2.6); // vuruş başına piksel: ~2.6 vuruş önü görünür
 // ölçü/vuruş çizgileri
 g.lineWidth=1;for(let b=Math.ceil(now);b<now+3;b++){const y=top-(b-now)*ppb;g.strokeStyle=C.line;if(b%4==0){g.strokeStyle=C.mute;}g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke();if(b%4==0){g.fillStyle=C.mute;g.font='10px Times New Roman';g.fillText((b/4+1)+'. ölçü',3,y-2);}}
 // döngü aralığı
 const on={};const notes=[];for(const[arr,col]of[[TR.bass,C.blue],[TR.mel,C.red]])for(const n of arr){const s=n.t/4,e=(n.t+n.d)/4;if(e<now-0.05)continue;if(s>now+3)break;
  for(const m of [n.m,...(n.ch||[])]){if(m<lo||m>hi)continue;notes.push({m,s,e,col,ch:m!=n.m});if(s<=now+0.02&&e>now)on[m]=col;}}
 for(const q of notes){const y1=top-(q.s-now)*ppb,y0=top-(q.e-now)*ppb,x=xOf(q.m)+1,w=wOf(q.m)-2;g.fillStyle=q.col;g.globalAlpha=q.ch?0.45:0.85;
  const yy0=Math.max(0,y0),yy1=Math.min(top,y1);if(yy1>yy0){g.beginPath();g.roundRect?g.roundRect(x,yy0,w,yy1-yy0,3):g.rect(x,yy0,w,yy1-yy0);g.fill();}}
 g.globalAlpha=1;
 // klavye
 const c=trChordAt(Math.floor(now)),ct=c&&Q[c.q]?new Set(Q[c.q].iv.map(i=>md(c.r+i))):new Set();
 for(const pass of [0,1])for(let m=lo;m<=hi;m++){if(isBlack(m)!=!!pass)continue;const x=xOf(m),w=wOf(m),h=pass?KH*0.62:KH;
  g.fillStyle=on[m]||(pass?C.ink:C.card);g.fillRect(x,top,w,h);g.strokeStyle=C.mute;g.strokeRect(x+0.5,top+0.5,w-1,h-1);
  if(!on[m]&&ct.has(md(m))){g.fillStyle=pass?C.card:C.mute;g.beginPath();g.arc(x+w/2,top+h-8,2.5,0,7);g.fill();}
  if(!pass&&md(m)==0){g.fillStyle=on[m]?'#fff':C.mute;g.font='9px Times New Roman';g.fillText('C'+(Math.floor(m/12)-1),x+2,top+KH-3);}}
 g.strokeStyle=C.red;g.lineWidth=2;g.beginPath();g.moveTo(0,top);g.lineTo(W,top);g.stroke();
 // yazıyla
 const nmS=m=>noteName(m),mel=Object.keys(on).map(Number).filter(m=>on[m]==C.red),bs=Object.keys(on).map(Number).filter(m=>on[m]==C.blue);
 $('pkt').textContent=(Math.floor(now/4)+1)+'. ölçü '+(Math.floor(now%4)+1)+'. vuruş · Melodi: '+(mel.length?mel.sort((a,b)=>b-a).map(nmS).join('+'):'—')+' · Bas: '+(bs.length?bs.map(nmS).join('+'):'—')+(c?' · Akor: '+nm(c):'');
 pkNeck(now,c);}
// Gitar sapı: melodi notasının teli/perdesi + akor şekli
function pkNeck(now,c){const ev=pkFinger(now),t16=now*4,cur=ev.filter(e=>e.s!=null&&e.t<=t16+0.05&&e.t+e.d>t16);
 const key=cur.map(e=>e.s+':'+e.f+(e.cf?e.cf.map(x=>x.s+'.'+x.f).join(''):'')).join(',')+'|'+(c?nm(c):'');if(key==PK.key)return;PK.key=key;
 const fr=c?getF(c):null,ds=[];cur.forEach(e=>{ds.push({s:e.s,f:e.f,mel:1});(e.cf||[]).forEach(x=>ds.push({s:x.s,f:x.f,mel:1,ch:1}));});
 const fs=[...ds.map(d=>d.f),...(fr||[]).filter(x=>x!=null&&x>0)];let a=fs.length?Math.max(0,Math.min(...fs)-1):0;a=Math.min(a,MAXF-11);const z=a+12;
 const L=28,W=360,FW=(W-L-6)/(z-a),Y=s=>12+(5-s)*14,X=f=>f==0?L-9:L+(f-a-0.5)*FW;let s='';
 for(let k=0;k<=z-a;k++){const x=L+k*FW;s+=`<line x1="${x}" y1="12" x2="${x}" y2="82" style="stroke:var(--mute)" stroke-width="${a==0&&k==0?3:1}"/>`;const f=a+k+1;if([3,5,7,9,12,15,17].includes(f)&&k<z-a)s+=`<text x="${x+FW/2}" y="96" text-anchor="middle" style="fill:var(--mute);font:9px Times New Roman">${f}</text>`;}
 for(let st=0;st<6;st++)s+=`<line x1="${L}" y1="${Y(st)}" x2="${W-6}" y2="${Y(st)}" style="stroke:var(--mute)" stroke-width="${0.6+(5-st)*0.15}"/>`;
 if(fr)fr.forEach((f,st)=>{if(f==null||f<a&&f!=0||f>z)return;s+=`<circle cx="${X(f)}" cy="${Y(st)}" r="5.5" fill="none" style="stroke:var(--mute)" stroke-width="1.5"/>`;});
 for(const d of ds){if(d.f>z||(d.f<a&&d.f!=0))continue;s+=`<circle cx="${X(d.f)}" cy="${Y(d.s)}" r="7" style="fill:var(--red)" opacity="${d.ch?0.6:1}"/><text x="${X(d.f)}" y="${Y(d.s)+3.5}" text-anchor="middle" style="fill:#fff;font:700 9px Times New Roman">${d.f}</text>`;}
 $('pkn').innerHTML=`<svg viewBox="0 0 ${W} 100" width="100%" role="img" aria-label="Gitar sapında çalan yer">${s}</svg>`;}
function pkLoop(){cancelAnimationFrame(PK.raf);const tick=()=>{PK.raf=0;if(!ZM||$('trzoom').hidden||!PK.on)return;pkDraw();if(pkPlaying())PK.raf=requestAnimationFrame(tick);};tick();}
// büyüteç açıldığında / değiştiğinde ve çalma başladığında
function pkShow(){$('pk').hidden=!PK.on;$('zmpk').classList.toggle('on',PK.on);$('zmpk').setAttribute('aria-pressed',String(PK.on));if(!ZM)return;PK.rg=pkRange(ZM.j);PK.key='';pkLoop();}
$('zmpk').onclick=()=>{PK.on=!PK.on;try{localStorage.setItem('akorPK',PK.on?'1':'0')}catch(e){}pkShow();};
setInterval(()=>{if(PK.on&&ZM&&!$('trzoom').hidden&&!PK.raf&&pkPlaying())pkLoop();},250);
new ResizeObserver(()=>{if(PK.on&&ZM&&!$('trzoom').hidden)pkDraw();}).observe($('pk'));
