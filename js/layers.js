// Katmanlar: akor / bas / melodi — standartlar için bas ve kılavuz-ses çizgisi üretimi, ortak akor ızgarası,
// nota satırında çalma çizgisi ve sentez çalar (yalnızca uygulamanın kendi akor/bas/melodi sesi; orijinal kayıt değil).

// C: vuruş başına akor (null = önceki devam). Doldurulmuş hali: her vuruşta çalan akor.
const fillC=C=>{let cur=null;return C.map(c=>c?(cur=c):cur);};
const nearPc=(pc,ref,lo,hi)=>{let b=null;for(let x=lo;x<=hi;x++)if(md(x)==md(pc)&&(b==null||Math.abs(x-ref)<Math.abs(b-ref)))b=x;return b;};

// Yürüyen bas (4'lük): akor değişiminde kök, değişimden önceki vuruşta yarım ses yaklaşma, arada 3'lü–5'li–7'li.
function walkBass(C){const F=fillC(C),out=[];let prev=null,k=0;
 for(let j=0;j<F.length;j++){const c=F[j];if(!c){prev=null;continue}
  const chg=j==0||!F[j-1]||nm(F[j-1])!=nm(c),nx=F[j+1],nxChg=nx&&nm(nx)!=nm(c),iv=Q[c.q].iv,ref=prev==null?36:prev;k=chg?0:k+1;let m;
  if(chg)m=nearPc(c.r,ref,28,47);
  else if(nxChg){const tg=nearPc(nx.r,ref,29,46);m=tg+(ref>tg?1:-1);}
  else{const tones=[iv[1],iv[2],iv[3]!=null?iv[3]:12];m=nearPc(c.r+tones[(k-1)%3],ref,28,50);}
  if(m===prev){const alt=nearPc(c.r+iv[2],ref+(ref>40?-4:4),28,50);if(alt!==prev)m=alt;}
  out.push({t:j*4,d:4,m});prev=m;}
 return out;}

// Kılavuz-ses çizgisi: her akorun 3'lüsü ya da 7'lisi, öncekine en yakın olan (doğaçlamanın iskeleti).
// Akor ölçü boyunca sürerse yeni ölçüde öbür kılavuz sese geçer. Gerçek perde 52–69 (gitarda rahat bölge).
function guideLine(C){const F=fillC(C),out=[];let prev=62,last=null;
 for(let j=0;j<F.length;){const c=F[j];if(!c){j++;continue}
  let e=j+1;while(e<F.length&&e%4!=0&&F[e]&&nm(F[e])==nm(c))e++;
  const iv=Q[c.q].iv,g=[iv[1],iv[3]!=null?iv[3]:iv[2]].map(i=>nearPc(c.r+i,prev,52,69)),same=j>0&&F[j-1]&&nm(F[j-1])==nm(c);
  let m;if(same&&last!=null){m=g.find(x=>x!==last);if(m==null)m=g[0];}else m=Math.abs(g[0]-prev)<=Math.abs(g[1]-prev)?g[0]:g[1];
  out.push({t:j*4,d:(e-j)*4,m});prev=m;last=m;j=e;}
 return out;}

// Akor ızgarası (her ölçü 4 vuruş). C: değişim dizisi; o: {sel,now}
function chordGrid(C,nb,o){o=o||{};let html='';for(let k=0;k<nb;k++){let cells='';
  for(let b=0;b<4;b++){const j=k*4+b,c=C[j],cls=(c?'':'cont')+(j==o.sel?' sel':'')+(j==o.now?' now':'');
   cells+=`<button data-j="${j}" class="${cls.trim()}" aria-label="${esc((k+1)+'. ölçü '+(b+1)+'. vuruş'+(c?': '+nm(c):''))}">${c?esc(nm(c)):'·'}</button>`;}
  html+=`<div class="trbar"><div class="trn" title="Tıkla: buraya git · sürükle: döngü seç · çift tık: döngüyü kaldır">${k+1}</div><div class="trc">${cells}</div></div>`;}
 return html;}

// Nota satırlarında kırmızı çalma çizgisi; görünen öğeyi (svg) döndürür
// j kesirli olabilir (çalarken çizgi vuruşun içinde akıcı ilerler; notalar da orantılı yerleştiği için çizgi çalan notanın üstünden geçer)
// line.phh: aynı yerde geniş, görünmez tutamak (fareyle tutup sürüklemek için)
function scorePH(box,j){if(j<0){box.querySelectorAll('line.ph,line.phh').forEach(l=>l.style.visibility='hidden');return null}const k=Math.floor(j/4),f=j-k*4;let hit=null;
 for(const sv of box.querySelectorAll('svg[data-k0]')){const k0=+sv.dataset.k0,n=+sv.dataset.n,ls=sv.querySelectorAll('line.ph,line.phh');if(!ls.length)continue;
  if(hit||k<k0||k>=k0+n){ls.forEach(l=>{if(l.style.visibility!='hidden')l.style.visibility='hidden';});continue}
  const bw=+sv.dataset.bw,x=(+sv.dataset.l+(k-k0)*bw+f*(bw-12)/4+8).toFixed(1);ls.forEach(l=>{l.setAttribute('x1',x);l.setAttribute('x2',x);l.style.visibility='visible';});hit=sv;}
 return hit;}
// Nota satırında tıklanan yerin vuruşu (yoksa -1)
function scoreBeatAt(sv,e){const r=sv.getBoundingClientRect(),vb=sv.viewBox.baseVal,x=(e.clientX-r.left)*vb.width/r.width,L=+sv.dataset.l,BW=+sv.dataset.bw,k=Math.floor((x-L)/BW);
 if(k<0||k>=+sv.dataset.n)return -1;return(+sv.dataset.k0+k)*4+Math.max(0,Math.min(3,Math.floor((x-L-k*BW-8)/((BW-12)/4))));}
// Çalan satır hep görünsün: aşağı inmeye ya da yukarıda kalmaya başlayınca satırı yapışkan çal çubuğunun hemen altına getir
// (sayfa çevirir gibi; kullanıcının elle kaydırması gerekmez). pad: alttaki açık panelin yüksekliği.
function follow(el,pad){if(!el||!el.getClientRects().length)return;const bx=el.getBoundingClientRect();let top=0;
 for(const p of document.querySelectorAll('.playbar')){if(!p.getClientRects().length||getComputedStyle(p).position!='sticky')continue;const r=p.getBoundingClientRect();if(r.bottom>top&&r.bottom<innerHeight*0.45)top=r.bottom;}
 const bot=innerHeight-(pad||0),near=Math.min(60,(bot-top)*0.12);
 if(!(bx.top<top-2||bx.bottom>bot-near))return;const y=Math.max(0,Math.round(scrollY+bx.top-top-8)),now=performance.now();
 if(follow.y!=null&&Math.abs(follow.y-y)<6&&now-follow.at<900)return; // aynı hedefe kaydırma zaten sürüyor
 follow.y=y;follow.at=now;scrollTo({top:y,behavior:'smooth'});}

// Melodi notası: hammer/pull bağlı (yeni pena yok), slide önceki notadan kayarak; melodi içi akor gitar akoru gibi alttan üste
function melNote(n,prev,t,dur){let k=0;while(n.m+k>88)k-=12;while(n.m+k<40)k+=12;const m=n.m+k,lg=prev&&prev.t+prev.d>=n.t-0.3,tu=n.v==null?1:0.55+0.5*n.v; // tuşe: kayıttaki vuruş gücü
 const op={vib:false,hum:true};if(lg&&n.a=='s')op.slideFrom=prev.m+k;else if(lg&&(n.a=='h'||n.a=='p'))op.leg=true;
 if(n.ch){const ch=n.ch.map(x=>x+k).filter(x=>x>=40);ch.forEach((c,i)=>note(c,t+i*0.016,0.2*tu,dur,{vib:false,hum:false}));note(m,t+ch.length*0.016,0.34*tu,dur,op);}
 else note(m,t,0.36*tu,dur,op);}

// ---- Sentez çalar: o = {C, nb, bass, mel, from, to?, count? (sayım vuruşu, 4), bpm, beats? (kayıttaki vuruş saniyeleri: tempo esnemesini aynen izler), rate? (hız: 0.5 = yarı hız), swing? (0.5 düz … 0.67 triyole), parts:{a,b,m}, onBeat(j), onEnd()}
let SY=null;
function synthStop(quiet,fin){if(!SY)return;const s=SY;SY=null;clearTimeout(s.tm);if(ctx)hush(ctx.currentTime);if(!quiet&&s.o.onEnd)s.o.onEnd(!!fin);} // fin: sona kendiliğinden geldi
// tv:11 bas: portede 16'lık ızgara, çalarken kayıttaki gerçek an (o), uzunluk (l) ve çekiş gücü (v) — kullanıcı: "notalar doğru ama ne zaman basıldığı, tuşeler başka duyuluyor"
function bOn(n){return n.t+(n.o!=null&&Math.abs(n.o)<2?n.o:0)}
function bEnd(n,nx){let e=n.l!=null?bOn(n)+n.l:n.t+n.d;if(nx)e=Math.min(e,bOn(nx)-0.05);return Math.max(bOn(n)+0.2,e)}
function bVel(n){return n.v!=null?0.2+0.36*n.v:0.4}
function synthPlay(o){synthStop(true);if(!ensureCtx())return;busInit();
 const F=fillC(o.C),L=Math.min(o.nb*4,o.to||o.nb*4),from=Math.max(0,Math.min(L-1,o.from||0)),rt=Math.max(0.25,Math.min(2,o.rate||1)),bpd=60/Math.max(40,Math.min(240,o.bpm||100)),BT=o.beats&&o.beats.length>8?o.beats:null,sw=Math.max(0.5,Math.min(0.72,+o.swing||0.5)),
  bt=b=>{if(!BT)return b*bpd;const n=BT.length,i=Math.max(0,Math.min(n-2,Math.floor(b)));return BT[i]+(b-i)*(BT[i+1]-BT[i]);}, // vuruş → kayıt saniyesi (uçlarda doğrusal)
  swg=b=>{if(sw<=0.5)return b;const k=Math.floor(b),x=b-k;return k+(x<0.5?x*2*sw:sw+(x-0.5)*2*(1-sw));}, // swing: ikinci sekizlik geç
  bd=(bt(from+1)-bt(from))/rt,cnt=o.count==null?4:o.count,t0=ctx.currentTime+0.15+cnt*bd,P=o.parts||{a:1,b:1,m:1};
 for(let k=0;k<cnt;k++)cym(t0-(cnt-k)*bd,0.22,0.06,4200,1.4); // sayım: tak tak tak tak
 const tOf=b=>t0+(bt(swg(b))-bt(from))/rt,S={o,tm:0,now:-1,sch:from};SY=S;
 const sched=(a,z)=>{
  if(P.a)for(let j=a;j<z;j++){const c=F[j];if(!c)continue;const chg=j==from||!F[j-1]||nm(F[j-1])!=nm(c);
   if(chg||j%4==0){let e=j+1;while(e<L&&e%4!=0&&F[e]&&nm(F[e])==nm(c))e++;strum(getF(c),tOf(j),chg?0.26:0.16,(tOf(e)-tOf(j))*0.95);}}
  if(P.b&&o.bass)for(let i=0;i<o.bass.length;i++){const n=o.bass[i];if(n.t<a*4)continue;if(n.t>=z*4)break;const s=bOn(n),e=bEnd(n,o.bass[i+1]);bassNote(n.m,tOf(s/4),Math.max(0.08,(tOf(e/4)-tOf(s/4))*(n.l!=null?1:0.92)),bVel(n),n.o!=null);}
  if(P.m&&o.mel)for(let i=0;i<o.mel.length;i++){const n=o.mel[i];if(n.t<a*4)continue;if(n.t>=z*4)break;melNote(n,o.mel[i-1],tOf(n.t/4),Math.max(0.06,(tOf((n.t+n.d)/4)-tOf(n.t/4))*0.95));}};
 // başlarken o anda süren notalar da duyulsun
 if(P.b&&o.bass)for(let i=0;i<o.bass.length;i++){const n=o.bass[i],e=bEnd(n,o.bass[i+1]);if(n.t<from*4&&e>from*4)bassNote(n.m,t0,(tOf(e/4)-t0)*0.92,bVel(n),1);}
 if(P.m&&o.mel)for(const n of o.mel)if(n.t<from*4&&n.t+n.d>from*4)melNote(n,null,t0,(tOf((n.t+n.d)/4)-t0)*0.95);
 const pump=()=>{while(S.sch<L&&(S.sch==from||tOf(S.sch)<ctx.currentTime+2)){sched(S.sch,Math.min(L,S.sch+4));S.sch+=4;}};pump();
 // şu an duyulan konum (kesirli vuruş): ses kartının gecikmesi düşülür, çizgi sesle aynı anda gider
 S.pos=()=>{const t=ctx.currentTime-(ctx.outputLatency||ctx.baseLatency||0);if(t<=t0)return from;let b=Math.max(from,S.now);while(b>from&&tOf(b)>t)b--;while(b+1<L&&tOf(b+1)<=t)b++;
  const a=tOf(b),z=tOf(b+1);return Math.min(L,b+Math.max(0,Math.min(1,(t-a)/Math.max(1e-3,z-a))));};
 const t0ms=performance.now()+(t0-ctx.currentTime)*1000;let i=from;
 const go=()=>{if(SY!==S)return;if(i>=L){synthStop(false,1);return}S.now=i;if(o.onBeat)o.onBeat(i);i++;pump();S.tm=setTimeout(go,Math.max(0,t0ms+(tOf(i)-t0)*1000-performance.now()));};
 S.tm=setTimeout(go,Math.max(0,t0ms-performance.now()));}
const partsOf=p=>({a:$(p+'a').checked,b:$(p+'b').checked,m:$(p+'m').checked});
