// Nota + tab satırı (Transkript'te bas ve melodi için).
// Notalar {t,d,m}: t/d 16'lık (şarkı başından), m gerçek (çalınan) perde. Gitar ve bas notası bir oktav yukarı yazılır.
// Yerleşim orantılı: her ölçü 16 eşit dilim; süre nota başı/sap/bayrakla gösterilir (ışınlama yok).
const BASS_OS=[28,33,38,43],BASS_MAXF=20;
const NFLAT=['C','Db','D','Eb','E','F','Gb','G','Ab','A','Bb','B'],NSHARP=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
function useFlats(K){const maj=K.m=='maj'?K.t:md(K.t+3);return[5,10,3,8,1,6].includes(maj);}

// Bas için basit parmaklama: önceki notaya yakın pozisyonda kal
function fingerBass(ev){let pf=3,ps=1;ev.forEach(e=>{let best=null,bs=1e9;
 for(let s=0;s<4;s++){const f=e.m-BASS_OS[s];if(f<0||f>BASS_MAXF)continue;const sc=Math.abs(f-pf)*1+Math.abs(s-ps)*0.6+(f>12?2:0);if(sc<bs){bs=sc;best={s,f}}}
 if(best){e.s=best.s;e.f=best.f;pf=best.f||pf;ps=best.s;}else e.s=null;});}

// Hammer/pull/slide: önceki notayla aynı telde kalsın (perde uygunsa)
function fingerLegato(ev){for(let i=1;i<ev.length;i++){const e=ev[i],p=ev[i-1];if(!e.a||p.s==null||e.s==null||p.s==e.s)continue;const f=e.m-OS[p.s];if(f>=0&&f<=MAXF&&Math.abs(f-p.f)<=(e.a=='s'?12:5)){e.s=p.s;e.f=f;}}}
// Melodi içi akor: alt sesleri melodi telinin altındaki tellere, melodi perdesine yakın yerleştir
function fingerChords(ev){ev.forEach(e=>{if(!e.ch||e.s==null)return;const used=new Set([e.s]),cf=[];
 for(const m of [...e.ch].sort((x,y)=>y-x)){let best=null,bs=1e9;for(let st=e.s-1;st>=0;st--){if(used.has(st))continue;const f=m-OS[st];if(f<0||f>MAXF)continue;const sc=Math.abs(f-e.f)+(e.s-st)*0.3;if((f==0||Math.abs(f-e.f)<=4)&&sc<bs){bs=sc;best={s:st,f}}}
  if(best){used.add(best.s);cf.push(best);}}
 if(cf.length)e.cf=cf;});}

// Ölçünün rahat okunması için gereken genişlik: en sık iki nota arası tabda ~13 birim (hızlı geçişte ölçü genişler)
function barNeed(notes,k){const a=k*16,ts=notes.filter(e=>e.t>=a&&e.t<a+16).map(e=>e.t);let g=4;for(let i=1;i<ts.length;i++)g=Math.min(g,ts[i]-ts[i-1]);
 return Math.min(420,Math.max(180,Math.ceil(13*16/Math.max(0.25,g)+12)));}
// Satırlara böl: her satır yaklaşık "bars" normal ölçü genişliğinde; yoğun ölçüler daha az ölçüyle satır doldurur
function scoreRows(notes,nb,bars,o){let html='';for(let k=0;k<nb;){let n=0,bw=180;
  while(k+n<nb&&n<bars){const w=Math.max(bw,barNeed(notes,k+n));if(n&&w*(n+1)>180*bars)break;bw=w;n++;}
  if(k+n<nb)bw=Math.max(bw,180*bars/n); // satırı doldur
  html+=scoreRow(notes,k,n,Object.assign({},o,{bw})).svg;k+=n;}
 return html;}

// Bir satır: k0. ölçüden n ölçü. o: {kind:'bass'|'mel', K, chords:(beat)=>akor|null, bars:barsPerRow}
function scoreRow(notes,k0,n,o){
 const BW=o.bw||180,L=34,W=L+Math.max(BW*n,180*o.bars)+4,bass=o.kind=='bass',STR=bass?BASS_OS:OS,ns=STR.length,flats=useFlats(o.K),NM=flats?NFLAT:NSHARP;
 const pb=bass?18:30,base=96,yOf=p=>base-(p-pb)*4,tab0=bass?140:136,tsp=11,H=tab0+(ns-1)*tsp+10;
 let s='';const end=L+BW*n;
 // cetvel bandı (akor adları + ölçü numaraları): tıkla = konum, sürükle = döngü (transport.js)
 s+=`<rect class="rul" x="${L}" y="0" width="${BW*n}" height="${base-30}"><title>Tıkla: buraya git · sürükle: döngü seç · çift tık: döngüyü kaldır</title></rect>`;
 // porte
 for(let j=0;j<5;j++)s+=`<line x1="2" y1="${base-j*8}" x2="${end}" y2="${base-j*8}" style="stroke:var(--mute)" stroke-width="0.8"/>`;
 s+=bass?`<text x="3" y="${base-10}" style="fill:var(--ink);font:30px serif">𝄢</text>`:`<text x="1" y="${base+6}" style="fill:var(--ink);font:42px serif">𝄞</text>`;
 s+=`<text x="${bass?9:12}" y="${base+18}" style="fill:var(--mute);font:9px Times New Roman">8</text>`;
 // tab
 for(let j=0;j<ns;j++)s+=`<line x1="2" y1="${tab0+j*tsp}" x2="${end}" y2="${tab0+j*tsp}" style="stroke:var(--mute)" stroke-width="0.7"/>`;
 s+=`<text x="6" y="${tab0+tsp*(ns-1)/2+4}" style="fill:var(--mute);font:700 11px Times New Roman">TAB</text>`;
 for(let k=0;k<=n;k++){const x=L+k*BW;s+=`<line x1="${x}" y1="${base-32}" x2="${x}" y2="${base}" style="stroke:var(--ink)"/><line x1="${x}" y1="${tab0}" x2="${x}" y2="${tab0+(ns-1)*tsp}" style="stroke:var(--ink)"/>`;}
 // ölçü no + akorlar
 for(let k=0;k<n;k++){const bar=k0+k,bx=L+k*BW;s+=`<text x="${bx+2}" y="${base-38}" style="fill:var(--mute);font:10px Times New Roman">${bar+1}</text>`;
  for(let b=0;b<4;b++){const c=o.chords(bar*4+b);if(c)s+=`<text x="${bx+b*BW/4+(b?2:16)}" y="14" style="fill:var(--ink);font:700 13px Times New Roman">${esc(nm(c))}</text>`;}}
 // notalar (t kesirli olabilir: triyole / 32'lik)
 const a=k0*16,z=(k0+n)*16,ev=notes.filter(e=>e.t>=a&&e.t<z).map(e=>{const o={t:e.t,d:Math.max(0.25,Math.min(e.d,z-e.t)),m:e.m};if(e.a)o.a=e.a;if(e.ch)o.ch=e.ch;return o;});
 if(bass)fingerBass(ev);else{const b=recBase(ev);finger(ev,b);fingerLegato(ev);fingerChords(ev);}
 const x16=t=>{const r=t-a,k=Math.min(n-1,Math.floor(r/16));return L+k*BW+(r-k*16)*(BW-12)/16+8;};
 const head=(x,m,filled)=>{const pc=md(m),nm_=NM[pc],li='CDEFGAB'.indexOf(nm_[0]),wm=m+12,oct=Math.floor(wm/12)-1,p=oct*7+li,y=yOf(p);let h='';
  for(let q=pb-2;q>=p;q-=2)h+=`<line x1="${x-7}" y1="${yOf(q)}" x2="${x+7}" y2="${yOf(q)}" style="stroke:var(--mute)"/>`;
  for(let q=pb+10;q<=p;q+=2)h+=`<line x1="${x-7}" y1="${yOf(q)}" x2="${x+7}" y2="${yOf(q)}" style="stroke:var(--mute)"/>`;
  h+=`<ellipse cx="${x}" cy="${y}" rx="4.6" ry="3.3" transform="rotate(-20 ${x} ${y})" style="fill:${filled?'var(--ink)':'none'};stroke:var(--ink)" stroke-width="1.4"/>`;
  if(nm_.length>1)h+=`<text x="${x-10}" y="${y+4}" text-anchor="middle" style="fill:var(--ink);font:12px serif">${nm_[1]=='#'?'♯':'♭'}</text>`;return{h,p,y};};
 const tabNum=(x,st,f)=>{const ty=tab0+(bass?(3-st):(5-st))*tsp;return`<rect x="${x-6}" y="${ty-6}" width="12" height="11" style="fill:var(--card)"/><text x="${x}" y="${ty+4}" text-anchor="middle" style="fill:var(--ink);font:700 11px Times New Roman">${f}</text>`;};
 const trip=new Set();let px=null,pe=null;
 ev.forEach(e=>{if(o.selT!=null&&Math.abs(e.t-o.selT)<1e-3)s+=`<rect class="nsel" x="${x16(e.t)-9}" y="${base-44}" width="18" height="${H-base+40}" rx="4" style="fill:var(--red);opacity:.22"/>`;
  const x=x16(e.t),filled=e.d<8,stem=e.d<16,top=head(x,e.m,filled),up=top.p<pb+4;s+=top.h;let lowY=top.y;
  if(e.ch)e.ch.forEach(m=>{const c=head(x,m,filled);s+=c.h;lowY=Math.max(lowY,c.y);});
  if(Math.abs(e.t*3-Math.round(e.t*3))<0.01&&Math.abs(e.t-Math.round(e.t))>0.01||Math.abs(e.d*3-Math.round(e.d*3))<0.01&&Math.abs(e.d-Math.round(e.d))>0.01&&e.d<4)trip.add(Math.floor(e.t/4));
  if(stem){const y=up?lowY:top.y,sx=up?x+4.2:x-4.2,y2=up?top.y-24:lowY+24;s+=`<line x1="${sx}" y1="${y}" x2="${sx}" y2="${y2}" style="stroke:var(--ink)" stroke-width="1.1"/>`;
   const fl=e.d<0.6?3:e.d<1.2?2:e.d<4?1:0;for(let f=0;f<fl;f++){const fy=y2+(up?f*5:-f*5);s+=`<path d="M${sx} ${fy} q6 ${up?5:-5} 5 ${up?11:-11}" fill="none" style="stroke:var(--ink)" stroke-width="1.2"/>`;}}
  if(e.s!=null&&e.f!=null)s+=tabNum(x,e.s,e.f);
  if(e.cf)e.cf.forEach(c=>{s+=tabNum(x,c.s,c.f);});
  // hammer / pull / slide: tabda iki nota arasında işaret
  if(e.a&&pe&&px!=null&&x>px){const mx=(px+x)/2,ty=tab0-5,lb=e.a=='s'?(e.m>pe.m?'/':'\\'):e.a;
   s+=`<path d="M${px+2} ${tab0-2} Q${mx} ${tab0-11} ${x-2} ${tab0-2}" fill="none" style="stroke:var(--mute)" stroke-width="0.9"/><text x="${mx}" y="${ty-4}" text-anchor="middle" style="fill:var(--ink);font:italic 700 10px Times New Roman">${lb}</text>`;}
  px=x;pe=e;});
 // triyole işareti: vuruşun üstünde küçük 3
 trip.forEach(bt=>{const x=x16(bt*4+2);s+=`<text x="${x}" y="${base-36}" text-anchor="middle" style="fill:var(--mute);font:italic 10px Times New Roman">3</text>`;});
 s+=`<line class="ph" x1="0" y1="4" x2="0" y2="${H-4}" style="stroke:var(--red);stroke-width:2;visibility:hidden"/><line class="phh" x1="0" y1="4" x2="0" y2="${H-4}" style="visibility:hidden"/>`;
 return{svg:`<svg viewBox="0 0 ${W} ${H}" data-k0="${k0}" data-n="${n}" data-l="${L}" data-bw="${BW}" data-base="${base}" data-pb="${pb}" role="img" aria-label="${k0+1}–${k0+n}. ölçü ${bass?'bas':'melodi'} notası ve tabı">${s}</svg>`,L,BW};}
