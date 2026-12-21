const TP={
 sarch:{n:'Archtop caz gitarı (önerilen)',sample:'archtop',lp:4800,b:[120,2],m:[700,1.5],hc:[3200,-2],dr:1.25,asym:.06,rv:.15,rl:1.2,pre:.015,ch:0,att:.002,fb:'benson'},
 sarchw:{n:'Archtop · koyu, başparmak (Wes)',sample:'archtop',lp:2300,lp2:4000,b:[115,3],b2:[240,1.5],m:[650,2],hc:[2900,-4],dr:1.4,asym:.1,rv:.13,rl:1.1,pre:.015,ch:0,att:.008,fb:'wes'},
 swes:{n:'Elektro gitar · Wes caz tonu',sample:'electric',lp:1900,lp2:3600,b:[115,4],b2:[240,2],m:[650,2.5],hc:[2900,-5],dr:1.5,asym:.1,rv:.13,rl:1.1,pre:.015,ch:0,att:.012,fb:'wes'},
 sbenson:{n:'Elektro gitar · Benson (biraz daha parlak)',sample:'electric',lp:2800,b:[130,3],m:[800,2],hc:[3200,-3],dr:1.4,asym:.08,rv:.18,rl:1.5,pre:.015,ch:0,att:.006,fb:'benson'},
 sclean:{n:'Elektro gitar · temiz (acid jazz, funk)',sample:'electric',lp:7000,b:[180,1],m:[800,-2],dr:1.1,rv:.1,rl:.8,ch:0,att:.002,fb:'strat'},
 smeth:{n:'Elektro gitar · chorus + yankı',sample:'electric',lp:4200,b:[150,2],m:[1200,1],dr:1.2,rv:.3,rl:2.6,ch:1,att:.004,fb:'metheny'},
 snylon:{n:'Naylon gitar',sample:'nylon',lp:6000,b:[180,2],m:[2500,-1],dr:1,rv:.15,rl:1.4,ch:0,att:.003,fb:'nylon'},
 wes:{n:'Sentez · Wes başparmak',kk:.36,ps:10,pp:.5,lp:1900,lp2:3400,b:[110,4],b2:[240,2.5],m:[650,2.5],hc:[3000,-4],dr:1.6,asym:.12,rv:.12,rl:1.0,pre:.015,ch:0,at:360,thump:.22,dp:[.99982,.9996,.99925]},
 benson:{n:'Sentez · Benson archtop',kk:.5,ps:5,pp:.27,lp:2400,b:[130,3.5],m:[720,2.5],dr:1.7,rv:.2,rl:1.5,ch:0,at:96,dp:[.99985,.9997,.9994]},
 metheny:{n:'Sentez · Metheny chorus',kk:.7,ps:3,pp:.2,lp:4200,b:[150,2],m:[1200,1],dr:1.2,rv:.32,rl:2.6,ch:1,at:96,dp:[.9999,.9998,.9995]},
 strat:{n:'Sentez · temiz single coil',kk:.9,ps:1,pp:.1,lp:6000,b:[200,1],m:[800,-3],dr:1.1,rv:.1,rl:.8,ch:0,at:48,dp:[.9996,.9992,.9985]},
 nylon:{n:'Sentez · naylon',kk:.75,ps:4,pp:.3,lp:3200,b:[180,4],m:[2500,-2],dr:1,rv:.16,rl:1.4,ch:0,at:200,dp:[.9993,.9985,.997]},
 acoustic:{n:'Sentez · akustik çelik',kk:.93,ps:2,pp:.13,lp:7000,b:[180,3],m:[2600,-2],dr:1.05,rv:.13,rl:1.2,ch:0,at:64,dp:[.9992,.9985,.997]}};
let TONE='sarch',TAIL=null,LFO=null,TONE_USER=null;
// Kayıttaki ton: gerçek gitar örnekleri + deşifrede ölçülen EQ eğrisi (kayıttaki gitarın bant bant ses rengi). Transkript açıkken geçici olarak kullanılır.
function songTone(eq){if(eq&&eq.length){TP.song={n:'Kayıttaki gitar tonu',sample:'archtop',lp:11000,b:[120,0],m:[800,0],dr:1.15,asym:.05,rv:.14,rl:1.3,pre:.012,ch:0,att:.004,fb:'benson',eq};
  if(TONE_USER==null)TONE_USER=TONE;if(TONE!='song'||JSON.stringify(songTone.eq)!=JSON.stringify(eq)){songTone.eq=eq;TONE='song';if(ctx){buildChain();prepTone();}}}
 else if(TONE_USER!=null){TONE=TONE_USER;TONE_USER=null;if(ctx){buildChain();prepTone();}}}
function curve(k,a){a=a||0;const n=2048,c=new Float32Array(n),z=Math.tanh(k*a),s=Math.max(Math.abs(Math.tanh(k*(1+a))-z),Math.abs(Math.tanh(k*(-1+a))-z));for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=(Math.tanh(k*(x+a))-z)/s;}return c;}
// Oda yankısı (küçük kulüp): ilk 50 ms duvar/tavan yansımaları (sol/sağ farklı), ardından yoğunlaşan dağınık kuyruk; kuyrukta tizler bastan önce söner (gerçek odada hava ve duvarlar tizi yutar)
let IRF=null; // gerçek oda kaydı (impulse response) yüklendiyse o kullanılır
function makeIR(len){if(IRF&&len<=1.8)return IRF;const sr=ctx.sampleRate,n=Math.floor(sr*len),b=ctx.createBuffer(2,n,sr);
 for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);let lp=0;
  for(let i=0;i<n;i++){const t=i/sr,a=0.12+0.5*Math.exp(-t*3/len);lp+=a*((Math.random()*2-1)-lp);d[i]=lp*Math.exp(-t*(4.8/len))*(t<0.02?0:t<0.045?(t-0.02)/0.025:1)*0.9;}
  for(let k=0;k<9;k++){const t=0.006+k*0.0048+Math.random()*0.004+ch*0.0021,i=Math.floor(t*sr);if(i<n)d[i]+=(Math.random()<0.5?-1:1)*(0.9-k*0.07);}}
 return b;}
function buildChain(){if(TAIL)try{TAIL.disconnect()}catch(e){}if(LFO)try{LFO.stop()}catch(e){}LFO=null;
 const p=TP[TONE],inp=ctx.createGain();
 const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=p.lp;lp.Q.value=0.55;
 const body=ctx.createBiquadFilter();body.type='peaking';body.frequency.value=p.b[0];body.Q.value=1;body.gain.value=p.b[1];
 const mid=ctx.createBiquadFilter();mid.type='peaking';mid.frequency.value=p.m[0];mid.Q.value=0.9;mid.gain.value=p.m[1];
 const ws=ctx.createWaveShaper();ws.curve=curve(p.dr,p.asym||0);ws.oversample='2x';
 const comp=ctx.createDynamicsCompressor();comp.threshold.value=-20;comp.ratio.value=3;comp.attack.value=0.004;comp.release.value=0.25;
 const dry=ctx.createGain();dry.gain.value=0.85;const wet=ctx.createGain();wet.gain.value=p.rv;
 const conv=ctx.createConvolver();conv.buffer=makeIR(p.rl);let pre=null;if(p.pre){pre=ctx.createDelay(0.1);pre.delayTime.value=p.pre;}
 const out=ctx.createGain();out.gain.value=p.sample?0.9:0.72;
 let head=lp,h0=inp;if(p.eq)for(const[f,g]of p.eq){const x=ctx.createBiquadFilter();x.type='peaking';x.frequency.value=f;x.Q.value=1.4;x.gain.value=g;h0.connect(x);h0=x;}h0.connect(lp);if(p.lp2){const l2=ctx.createBiquadFilter();l2.type='lowpass';l2.frequency.value=p.lp2;l2.Q.value=0.7;head.connect(l2);head=l2;}head.connect(body);let tail=body;
 if(p.b2){const x=ctx.createBiquadFilter();x.type='peaking';x.frequency.value=p.b2[0];x.Q.value=1.2;x.gain.value=p.b2[1];tail.connect(x);tail=x;}tail.connect(mid);tail=mid;
 if(p.hc){const x=ctx.createBiquadFilter();x.type='peaking';x.frequency.value=p.hc[0];x.Q.value=1;x.gain.value=p.hc[1];tail.connect(x);tail=x;}tail.connect(ws);ws.connect(comp);
 comp.connect(dry);dry.connect(out);if(pre){comp.connect(pre);pre.connect(conv);}else comp.connect(conv);conv.connect(wet);wet.connect(out);
 if(p.ch){const dl=ctx.createDelay(0.05);dl.delayTime.value=0.012;LFO=ctx.createOscillator();const lg=ctx.createGain();LFO.frequency.value=0.8;lg.gain.value=0.003;LFO.connect(lg);lg.connect(dl.delayTime);LFO.start();const cw=ctx.createGain();cw.gain.value=0.55;comp.connect(dl);dl.connect(cw);cw.connect(out);cw.connect(conv);}
 out.connect(ctx.destination);OUT=inp;TAIL=out;KC={};}
function wake(){try{const r=ctx.resume();if(r&&r.catch)r.catch(()=>{});}catch(e){}}
// Gerçek oda kaydı: Voxengo "Ruby Room" (küçük oda, sönme ~0.9 sn; lisans samples/ir/voxengo-license.txt). Yüklenince gitar zinciri ve bas/davul yankısı ona geçer; uzun yankılı tonlar (chorus + yankı) hesaplanmış yankıda kalır.
function loadIR(){fetch('samples/ir/ruby-room.wav').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(decode).then(b=>{IRF=b;buildChain();if(typeof BUSRV!='undefined'&&BUSRV)BUSRV.buffer=b;}).catch(()=>{});}
function ensureCtx(){try{if(!ctx){ctx=new (window.AudioContext||window.webkitAudioContext)();buildChain();busInit();prepTone();loadIR();}if(ctx.state!='running')wake();return true}catch(e){return false}}
['pointerdown','keydown','touchend'].forEach(t=>document.addEventListener(t,()=>{if(ctx&&ctx.state!='running')wake();},{capture:true,passive:true}));
const TOPTS=Object.keys(TP).map(k=>`<option value="${k}">${TP[k].n}</option>`).join('');
function setTone(t){TONE_USER=null;TONE=TP[t]&&t!='song'?t:'sarch';['tone1','tone2','tone3'].forEach(id=>{const e=$(id);if(e){if(!e.dataset.f){e.innerHTML=TOPTS;e.dataset.f='1';}e.value=TONE;}});try{localStorage.setItem('akorTon3',TONE)}catch(e){}if(ctx){buildChain();prepTone();}}
function ks(m){const P0=TP[TONE],p=P0.sample?TP[P0.fb]:P0,key=(P0.sample?P0.fb:TONE)+':'+m;if(KC[key])return KC[key];const sr=ctx.sampleRate,f=440*Math.pow(2,(m-69)/12),len=Math.floor(sr*3.3),b=ctx.createBuffer(1,len,sr),d=b.getChannelData(0);
 const kk=p.kk,n=Math.max(4,Math.round(sr/f-0.5-(1-kk)/kk)),ring=new Float32Array(n);
 for(let i=0;i<n;i++)ring[i]=Math.random()*2-1;
 for(let q=0;q<p.ps;q++)for(let i=0;i<n;i++)ring[i]=0.5*(ring[i]+ring[(i+1)%n]);
 const pp=Math.max(1,Math.round(n*p.pp)),ex=ring.slice();for(let i=0;i<n;i++)ring[i]=ex[i]-0.6*ex[(i-pp+n)%n];
 let mean=0;for(let i=0;i<n;i++)mean+=ring[i];mean/=n;let pk=0;for(let i=0;i<n;i++){ring[i]-=mean;pk=Math.max(pk,Math.abs(ring[i]));}for(let i=0;i<n;i++)ring[i]/=pk||1;
 const damp=f<200?p.dp[0]:f<500?p.dp[1]:p.dp[2];let ix=0,z=0;
 for(let i=0;i<len;i++){const nx=ix+1==n?0:ix+1,a=ring[ix];d[i]=a;const y=0.5*(a+ring[nx]);z+=kk*(y-z);ring[ix]=damp*z;ix=nx;}
 for(let i=0;i<p.at;i++)d[i]*=Math.sin(Math.PI/2*i/p.at);
 if(p.thump){const tf=Math.min(140,f*0.75);for(let i=0;i<Math.floor(sr*0.03);i++)d[i]+=p.thump*Math.exp(-i/(sr*0.006))*Math.sin(2*Math.PI*tf*i/sr);}
 const w=2*Math.PI*f/sr,q=1-kk,pd=Math.atan2(q*Math.sin(w),1-q*Math.cos(w))/w; // döngü gecikmesi: iki örnek ortalaması n-0.5 + süzgecin bu perdedeki gecikmesi (eskiden tizde ~10-25 cent tiz çıkıyordu)
 return KC[key]={buf:b,rate:(n-0.5+pd)/(sr/f)};}

const SMP={electric:['A2','A3','A4','A5','C3','C4','C5','C6','Cs2','Ds3','Ds4','Ds5','E2','Fs2','Fs3','Fs4','Fs5'],nylon:['A2','A3','A4','A5','As5','B1','B2','B3','B4','Cs3','Cs4','Cs5','D2','D3','D5','Ds4','E2','E3','E4','E5','Fs2','Fs3','Fs4','Fs5','G3','G5','Gs2','Gs4','Gs5']};
// Katmanlı setler (Karoryfer, CC0): her nota 4 tuşe seviyesi (v1 hafif … v4 sert) × 2 ayrı kayıt; dosyalar aynı ses seviyesine getirildi — gücü uygulama, rengi kayıt verir.
// Bellek için düşük örnekleme hızında çözülür (archtop 32 kHz, kontrbas 22 kHz; bu enstrümanlarda üstünde ses yok denecek kadar az).
const SML={archtop:{ms:[37,40,42,45,48,51,54,57,60,63,66,69,72,75,78,81,84],sr:32000},kontrbas:{ms:[21,24,27,30,33,36,39,42,45,48,51,54,57,60],sr:22050}};
const SB={},SLOAD={};
function nmMidi(s){const m=s.match(/^([A-G])(s?)(\d)$/);return (+m[3]+1)*12+{C:0,D:2,E:4,F:5,G:7,A:9,B:11}[m[1]]+(m[2]?1:0);}
function decode(ab){return new Promise((res,rej)=>{try{const p=ctx.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej);}catch(e){rej(e)}});}
function decodeAt(ab,sr){try{const oc=new (window.OfflineAudioContext||window.webkitOfflineAudioContext)(1,1,sr);return new Promise((res,rej)=>{const p=oc.decodeAudioData(ab,res,rej);if(p&&p.then)p.then(res,rej);});}catch(e){return decode(ab)}}
function loadSamples(kind){if(SLOAD[kind])return SLOAD[kind];
 if(SML[kind]){const L=SML[kind],js=[];L.ms.forEach(m=>{for(let v=1;v<=4;v++)for(let r=1;r<=2;r++)js.push({m,v,r});});
  SLOAD[kind]=Promise.all(js.map(async o=>{const x=await fetch('samples/'+kind+'/'+o.m+'_v'+o.v+'_r'+o.r+'.mp3');if(!x.ok)throw new Error('yok');o.b=await decodeAt(await x.arrayBuffer(),L.sr);return o;}))
   .then(a=>{SB[kind]=a.sort((x,y)=>x.m-y.m||x.v-y.v||x.r-y.r);return SB[kind];}).catch(e=>{SLOAD[kind]=null;throw e;});return SLOAD[kind];}
 SLOAD[kind]=Promise.all(SMP[kind].map(async n=>{const r=await fetch('samples/'+kind+'/'+n+'.mp3');if(!r.ok)throw new Error('yok');const b=await decode(await r.arrayBuffer());return{m:nmMidi(n),b};}))
  .then(a=>{SB[kind]=a.sort((x,y)=>x.m-y.m);return SB[kind];}).catch(e=>{SLOAD[kind]=null;throw e;});
 return SLOAD[kind];}
function sampleFor(kind,m){const a=SB[kind];if(!a||!a.length)return null;let best=a[0];a.forEach(x=>{if(Math.abs(x.m-m)<Math.abs(best.m-m)||(Math.abs(x.m-m)==Math.abs(best.m-m)&&x.m>m))best=x;});return best;}
function prepTone(){const p=TP[TONE];if(!p.sample||!ctx)return;if(SB[p.sample])return;
 $('saved').textContent='Gerçek gitar sesi yükleniyor…';if(SML[p.sample]&&!SB.electric)loadSamples('electric').catch(()=>{}); // archtop gelene kadar elektro gitar çalsın
 loadSamples(p.sample).then(()=>{$('saved').textContent='Gerçek gitar sesi hazır';}).catch(()=>{$('saved').textContent='Gerçek gitar sesi bu kopyada yok; sentez ses kullanılıyor';});}
