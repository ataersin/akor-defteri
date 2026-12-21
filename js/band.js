let SRC=[],VOICE={},BUS=null,BUSRV=null,NB=null,BANDON=true;
try{BANDON=localStorage.getItem('akorBand')!=='0';}catch(e){}
// İnsan gibi çalma: zamanlama ufak, yavaş kayan bir sapma (HUMD) + nota başına küçük titreme; aynı nota art arda çalınınca komşu örnek (birebir aynı ses tekrar etmesin)
let HUMD=0;const LASTS={},LAYG=2.5,BLAYG=3.6; // katmanlı setlerin ses seviyesi (elektro örneklerle aynı yükseklik için ölçülüp ayarlanır)
function humT(){HUMD=HUMD*0.85+(Math.random()-0.5)*0.004;return Math.max(-0.012,Math.min(0.012,HUMD))+(Math.random()-0.5)*0.006;}
// Katmanlı sette (SML): en yakın kayıtlı nota, tuşeye göre katman (vel ≈ vn·80: ≤32 hafif … ≥97 sert; set kendi sınırları), iki kayıt sırayla
function sampleLay(kind,m,t,vn){const a=SB[kind];let bm=null;for(const x of a)if(bm==null||Math.abs(x.m-m)<Math.abs(bm-m)||(Math.abs(x.m-m)==Math.abs(bm-m)&&x.m>bm))bm=x.m;
 const vel=vn*80,v=vel<=32?1:vel<=64?2:vel<=96?3:4,k=kind+bm+'_'+v,L=LASTS[k],r=L&&Math.abs(t-L.t)<4?3-L.r:1+(Math.random()<0.5?1:0);LASTS[k]={r,t};
 return a.find(x=>x.m==bm&&x.v==v&&x.r==r)||a.find(x=>x.m==bm);}
function sampleRR(kind,m,t,vn){const a=SB[kind];if(!a||!a.length)return null;if(SML[kind])return sampleLay(kind,m,t,vn==null?1:vn);const c=a.filter(x=>Math.abs(x.m-m)<=3).sort((x,y)=>Math.abs(x.m-m)-Math.abs(y.m-m)||y.m-x.m);if(!c.length)return sampleFor(kind,m);
 const L=LASTS[kind+m];let b=c[0];if(L&&L.b===b&&c.length>1&&Math.abs(t-L.t)<1.5)b=c[1];LASTS[kind+m]={b,t};return b;}
function note(m,t,gain,dur,o){o=o||{};const P0=TP[TONE],s=ctx.createBufferSource(),g=ctx.createGain(),v=gain*(0.93+Math.random()*0.12);
 const vn=Math.max(0.25,Math.min(1.3,gain/0.34)); // tuşe: 1 ≈ normal basış
 if(o.hum!==false)t+=humT();if(t<ctx.currentTime)t=ctx.currentTime;let kind=P0.sample;if(kind&&!SB[kind]&&SB.electric)kind='electric'; // archtop yüklenene kadar elektro
 const sm=kind?sampleRR(kind,m,t,vn):null,LAY=!!(sm&&sm.v);
 let rate;if(sm){s.buffer=sm.b;rate=Math.pow(2,(m-sm.m)/12+(Math.random()-0.5)*0.003);}else{const k=ks(m);s.buffer=k.buf;rate=k.rate;}
 const rOf=mm=>rate*Math.pow(2,(mm-m)/12),leg=!!o.leg||o.slideFrom!=null;
 if(o.slideFrom!=null){s.playbackRate.setValueAtTime(rOf(o.slideFrom),t);s.playbackRate.setValueAtTime(rOf(o.slideFrom),t+0.02);s.playbackRate.linearRampToValueAtTime(rate,t+0.09);}
 else if(o.bend){s.playbackRate.setValueAtTime(rOf(m-o.bend),t);s.playbackRate.setValueAtTime(rOf(m-o.bend),t+0.05);s.playbackRate.linearRampToValueAtTime(rate,t+0.17);}
 else s.playbackRate.setValueAtTime(rate,t);
 const att=(leg?0.014:(sm?(P0.att||0.003):0.001))+Math.max(0,1-vn)*0.006;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*(LAY?LAYG:sm?1.25:1)*(leg?0.72:1),t+att);
 if(dur&&dur>0.32&&o.s!=null&&o.vib!==false){const l=ctx.createOscillator(),lg=ctx.createGain();l.frequency.value=5+Math.random()*0.8;lg.gain.setValueAtTime(0,t);lg.gain.setValueAtTime(0,t+0.18);lg.gain.linearRampToValueAtTime(rate*0.0065,t+Math.min(dur,0.6));l.connect(lg);lg.connect(s.playbackRate);l.start(t);l.stop(t+dur+0.4);SRC.push(l);}
 // Tuşeye göre ses rengi: hafif basış koyu ve yumuşak, sert basış parlak; tel çekildiği anda parlak, sonra tiz armonikler önce söner (gerçek telde olduğu gibi); bağlı (h/p) nota daha mat
 {const f=ctx.createBiquadFilter();f.type='lowpass';f.Q.value=0.5;let fc=o.s!=null?8000*Math.pow(2,-(o.f||0)/15)*[0.62,0.75,0.88,1,1.05,1.12][o.s]:7500;
  fc=Math.max(900,Math.min(fc,(P0.lp||6000)*1.6,(LAY?6500:4000)+Math.max(0,vn-1)*30000)*Math.pow(2,(vn-1)*(vn<1?(LAY?2:5):1.5))*(leg?0.8:1)); // katmanlı sette renk zaten kayıttan gelir: süzgeç hafif
  f.frequency.setValueAtTime(Math.min(18000,fc*(1.15+0.5*vn)),t);f.frequency.setTargetAtTime(fc*(0.7+0.2*Math.min(1,vn)),t+0.015,0.3);s.connect(f);f.connect(g);}
 if(o.s!=null){const vk=(o.vk||'L')+o.s,pv=VOICE[vk];if(pv&&pv.end>t){try{pv.g.gain.cancelScheduledValues(t);pv.g.gain.setValueAtTime(pv.v,t);pv.g.gain.setTargetAtTime(0,t,0.012)}catch(e){}}VOICE[vk]={g,end:t+(dur||3),v:v};}
 if(dur)g.gain.setTargetAtTime(0,t+dur,0.05);g.connect(OUT);s.start(t,leg&&sm?0.03:0);s.stop(t+(dur?dur+0.6:3.6));ACT.push(g);SRC.push(s);if(ACT.length>500)ACT.shift();if(SRC.length>900)SRC.shift();}
function hush(t){ACT.forEach(g=>{try{g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,0.04)}catch(e){}});SRC.forEach(s=>{try{s.stop(t+0.15)}catch(e){}});ACT=[];SRC=[];VOICE={};}
function strum(fr,t,gain,dur,up){if(!ensureCtx())return;const st=t==null;if(st){t=ctx.currentTime+0.02;hush(t);}const idx=fr.map((v,i)=>v==null?-1:i).filter(i=>i>=0);if(up)idx.reverse();
 // tel tel: sert vuruşta pena teller üstünden hızlı geçer, hafifte yavaş; her tel biraz farklı güçte, aşağı vuruşta ilk tel (bas) vurgulu, son teller hafifler
 const G=gain||0.34,sp=Math.max(0.008,Math.min(0.032,0.034-G*0.05))+Math.random()*0.008;if(!st)t+=humT();
 idx.forEach((i,k)=>note(OS[i]+fr[i],t+k*sp*(0.85+Math.random()*0.3),G*(up?0.8:1)*(k==0&&!up?1.1:1)*(1-k*0.025)*(0.9+Math.random()*0.2),dur,{s:i,f:fr[i],vib:false,hum:false,vk:'C'}));}
function comp(c,t,dur){strum(getF(c),t,0.15,dur);}
function busInit(){if(BUS)return;const cp=ctx.createDynamicsCompressor();cp.threshold.value=-18;cp.ratio.value=2.5;BUS=ctx.createGain();BUS.gain.value=0.85;BUS.connect(cp);cp.connect(ctx.destination);
 const rv=BUSRV=ctx.createConvolver();rv.buffer=makeIR(1.0);const w=ctx.createGain();w.gain.value=0.12;BUS.connect(rv);rv.connect(w);w.connect(cp);} // bas ve davul da aynı odada çalsın
function noiseBuf(){if(NB)return NB;const n=ctx.sampleRate*2,b=ctx.createBuffer(1,n,ctx.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;return NB=b;}
function cym(t,v,dec,fq,q){const s=ctx.createBufferSource();s.buffer=noiseBuf();const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=fq;f.Q.value=q;const h=ctx.createBiquadFilter();h.type='highpass';h.frequency.value=fq*0.55;const g=ctx.createGain();
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*(0.9+Math.random()*0.2),t+0.002);g.gain.exponentialRampToValueAtTime(0.0006,t+dec);s.connect(f);f.connect(h);h.connect(g);g.connect(BUS);s.start(t,Math.random()*1.5);s.stop(t+dec+0.05);SRC.push(s);ACT.push(g);}
function kick(t,v){const o=ctx.createOscillator(),g=ctx.createGain();o.frequency.setValueAtTime(95,t);o.frequency.exponentialRampToValueAtTime(48,t+0.12);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(0.001,t+0.28);o.connect(g);g.connect(BUS);o.start(t);o.stop(t+0.3);SRC.push(o);ACT.push(g);}
function snare(t,v){cym(t,v,0.12,1800,0.7);}
// Kontrbas: parmakla çekilen tel (Karplus-Strong). Tel, parmağın çektiği noktadan üçgen biçiminde bırakılır (köprüye yakın çekiş: ~%18), döngüdeki koyu süzgeç tizleri hızla söndürür,
// başta parmağın tele çarpması (tok, kısa gürültü), çekişte tel hafif gerilip perde bir an tize kayar, gövde ~100 Hz'de rezonans yapar.
const BKC={};
function bassBuf(m){if(BKC[m])return BKC[m];const sr=ctx.sampleRate,f=440*Math.pow(2,(m-69)/12),len=Math.floor(sr*2.4),b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0);
 const kk=0.32,n=Math.max(8,Math.round(sr/f-0.5-(1-kk)/kk)),r=new Float32Array(n),pn=Math.max(2,Math.round(n*0.18));
 for(let i=0;i<n;i++)r[i]=(i<pn?i/pn:(n-i)/(n-pn))+(Math.random()-0.5)*0.06;let mean=0;for(let i=0;i<n;i++)mean+=r[i];mean/=n;for(let i=0;i<n;i++)r[i]-=mean;
 const damp=Math.pow(0.03,1/(1.9*f));let ix=0,z=0,nz=0,pk=0;
 for(let i=0;i<len;i++){const nx=ix+1==n?0:ix+1,a=r[ix];let y=a;
  if(i<sr*0.03){nz+=0.06*((Math.random()*2-1)-nz);y+=0.5*nz*Math.exp(-i/(sr*0.006));}
  d[i]=y;const avg=0.5*(a+r[nx]);z+=kk*(avg-z);r[ix]=damp*z;ix=nx;pk=Math.max(pk,Math.abs(y));}
 for(let i=0;i<len;i++)d[i]/=pk||1;for(let i=0;i<Math.floor(sr*0.0015);i++)d[i]*=i/(sr*0.0015);
 const w=2*Math.PI*f/sr,q=1-kk,pd=Math.atan2(q*Math.sin(w),1-q*Math.cos(w))/w; // süzgecin bu perdedeki gerçek gecikmesi
 return BKC[m]={buf:b,rate:(n-0.5+pd)/(sr/f)};}
function bassNote(m,t,dur,v,ex){if(t<ctx.currentTime)t=ctx.currentTime;if(!ex)t+=humT()*0.6; // ex: kayıttaki gerçek an, oynatma
if(!SB.kontrbas&&!SLOAD.kontrbas)loadSamples('kontrbas').catch(()=>{});
 if(SB.kontrbas){const vn=Math.max(0.3,Math.min(1.4,v/0.45))*(0.92+Math.random()*0.16),sm=sampleLay('kontrbas',m,t,vn),s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();
  s.buffer=sm.b;s.playbackRate.value=Math.pow(2,(m-sm.m)/12);f.type='lowpass';f.Q.value=0.5;f.frequency.value=2500+2500*Math.min(1,vn); // gerçek kontrbas kaydı: renk katmandan, süzgeç yalnız parmak gürültüsünü yumuşatır
  const A=v*vn*BLAYG;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(A,t+0.002);
  g.gain.setTargetAtTime(0,t+dur,0.035);s.connect(f);f.connect(g);g.connect(BUS);s.start(t);s.stop(t+dur+0.3);SRC.push(s);ACT.push(g);return;}
 const B=bassBuf(m),s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),bd=ctx.createBiquadFilter(),g=ctx.createGain(),vn=Math.max(0.3,Math.min(1.4,v/0.45))*(0.92+Math.random()*0.16);
 s.buffer=B.buf;s.playbackRate.setValueAtTime(B.rate*Math.pow(2,(10+8*vn)/1200),t);s.playbackRate.setTargetAtTime(B.rate,t+0.005,0.025);
 const fc=500+700*vn;f.type='lowpass';f.Q.value=0.6;f.frequency.setValueAtTime(fc*1.9,t);f.frequency.setTargetAtTime(fc*0.75,t+0.01,0.18);
 bd.type='peaking';bd.frequency.value=100;bd.Q.value=1.1;bd.gain.value=4;
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*vn*0.72,t+0.003);g.gain.setTargetAtTime(0,t+dur,0.03);
 s.connect(f);f.connect(bd);bd.connect(g);g.connect(BUS);s.start(t);s.stop(t+dur+0.3);SRC.push(s);ACT.push(g);}
function nearB(pc,ref){let best=null;for(let x=28;x<=50;x++)if(md(x)==md(pc)&&(best==null||Math.abs(x-ref)<Math.abs(best-ref)))best=x;return best;}
function band(CHB,t0,bd,o){o=o||{};if(!ensureCtx())return;busInit();const swr=o.swing===false?0.5:(60/bd<=150?0.67:0.6);const J0=o.from||0,J1=o.to==null?CHB.length:Math.min(CHB.length,o.to);let prev=o.st?o.st.prev:null;
 if(o.count&&J0==(o.cnt0||0)){const c0=t0+J0*bd;for(let k=0;k<4;k++)cym(c0-(4-k)*bd,0.22,0.06,4200,1.4);}
 for(let j=J0;j<J1;j++){const c=CHB[j];if(!c)continue;const t=t0+j*bd,nx=CHB[j+1],chg=j==(o.cnt0||0)||!CHB[j-1]||nm(CHB[j-1])!=nm(c),iv=Q[c.q].iv;
  if(BANDON&&o.bass!==false){let m;const ref=prev==null?38:prev;
   if(chg)m=nearB(c.r,ref);else if(nx&&nm(nx)!=nm(c))m=nearB(nx.r,ref)+(Math.random()<0.5?1:-1);else{const ch=[iv[1],iv[2],iv[3]!=null?iv[3]:iv[2],2,7];m=nearB(c.r+ch[Math.floor(Math.random()*ch.length)],ref);}
   if(m===prev)m+=m>40?-2:2;if(o.swing===false&&j%2==1){bassNote(m,t,bd*0.45,0.42);bassNote(m+12,t+bd*0.5,bd*0.3,0.3);}else bassNote(m,t,bd*0.95,j%4==0?0.55:0.47);prev=m;}
  if(BANDON&&o.drums!==false){if(o.swing===false){kick(t,j%2==0?0.5:0.0001);if(j%2==1)snare(t,0.22);for(let q=0;q<2;q++)cym(t+q*bd/2,q?0.05:0.08,0.05,7000,1);}
   else{cym(t,0.11,0.5,8200,0.7);if(j%2==1){cym(t+bd*swr,0.07,0.3,8200,0.7);cym(t,0.07,0.05,3400,1.3);}kick(t,0.07);}}
  if(o.comp!==false){if(o.soloing){if(j%4==0||chg)comp(c,t,bd*0.8);else if(j%4==1&&o.swing!==false)comp(c,t+bd*swr,bd*0.4);}
   else{if(chg)strum(getF(c),t,0.3,bd*Math.max(1,o.hold||1.8));else if(j%2==1)strum(getF(c),t+bd*swr,0.13,bd*0.35,true);}}}
 if(o.st)o.st.prev=prev;}
function setBand(v){BANDON=v;try{localStorage.setItem('akorBand',v?'1':'0')}catch(e){}document.querySelectorAll('.bandbtn').forEach(b=>{b.textContent='Bas + davul: '+(v?'açık':'kapalı');b.classList.toggle('on',v);});}

function playSeq(seq){let i=0;const go=()=>{strum(getF(seq[i]));i++;if(i<seq.length)setTimeout(go,1100)};go();}
