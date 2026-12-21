const ST={
 mix:{n:'Caz (karışık)',k:'Bebop, Coltrane, Martino…',d:'Hepsi bir arada: bebop arpejleri ve üst yapılar, hızlı 16’lık inişler, sekizlik triole, Coltrane 1-2-3-5 kalıbı, Martino minör dönüşümü, dörtlüler, slide, blues lick, Wes oktavları ve kromatik yaklaşım. Her “Yeni fikirler”de farklı bir kombinasyon. Tab’ın altındaki P satırı sol el parmaklarını gösterir (1 işaret … 4 serçe, 0 boş tel, * pozisyon kaydır).',swing:true},
 benson:{n:'George Benson',k:'Bebop',d:'Hiç durmayan sekizlikler; vuruş başlarına akor sesleri düşer. Hedef notayı enclosure ile sarar, kromatik yaklaşırsın, cümleyi oktavla ya da uzun bir guide tone ile bitirirsin.',swing:true},
 miles:{n:'Miles Davis',k:'Modal, cool',d:'Az nota, çok boşluk. 9’u ve 11’i uzat, küçük bir motifi akordan akora taşı. Orta register, sakin; söylediğin kadar susman da önemli.',swing:true},
 acid:{n:'Acid jazz',k:'Funk groove',d:'16’lıklarla senkoplu, tekrar eden pentatonik riff. Riff akorla birlikte kayar, ikinci tekrarda b7–9’a çıkarak cevap verir. Düz (swing’siz) çal, kısa ve vurgulu.',swing:false},
 blues:{n:'Blues',k:'Soru–cevap',d:'Bir soru sor, bir cevap ver. b3’ten 3’e çekerek gir (h = hammer-on), b5’ten geç, sonunda uzun bir notayla nefes al.',swing:true}
};
const ROLEC={root:['#c1121f','#ffffff'],guide:['#0b4f8a','#ffffff'],color:['#f2c14e','#3d2b00'],blue:['#e07a1f','#ffffff']};
let SSTY='mix',SLEN=2,SPOS='auto',SFULL=false,SSEL=0,PH=[],PHKEY='',SHOW=null,PLN=-1,STM=[];
try{let t=localStorage.getItem('akorTon3');if(!t){t=localStorage.getItem('akorTon2');if(t=='swes')t='sarch';} /* eski varsayılan Wes tonu → yeni archtop */ if(t&&TP[t])TONE=t;const s=localStorage.getItem('akorStil');if(ST[s])SSTY=s;}catch(e){}
const RN={pick:a=>a[Math.floor(Math.random()*a.length)],p:x=>Math.random()<x};
function evs(){const o=[];for(let j=0;j<total();j++){const c=gi(j);if(c)o.push({i:j,c});}return o;}
function songBeats(){let l=-1;for(let j=0;j<total();j++)if(gi(j))l=j;return l<0?0:((l>>2)+1)*4;}
function chordAtBeat(j){const L=songBeats();if(!L)return null;const jj=((j%L)+L)%L;let c=gi(jj);if(c)return c;const p=prevOf(jj);if(p)return p.c;let l=null;for(let k=0;k<L;k++)if(gi(k))l=gi(k);return l;}
function styleScale(c,st){const f=fam(c);
 if(st=='benson')return f=='dom'?[0,2,4,5,7,9,10,11]:f=='maj'?[0,2,4,5,7,8,9,11]:f=='min'?[0,2,3,4,5,7,9,10]:Q[c.q].s;
 if(st=='acid')return f=='min'?[0,2,3,5,7,10]:f=='dom'?[0,2,4,7,9,10]:f=='maj'?[0,2,4,7,9]:[0,3,5,6,10];
 if(st=='blues')return f=='dom'?[0,3,4,5,6,7,10]:f=='min'?[0,3,5,6,7,10]:f=='maj'?[0,2,3,4,7,9]:[0,3,5,6,10];
 return f=='min'?[0,2,3,5,7,9,10]:f=='maj'?[0,2,4,6,7,9,11]:Q[c.q].s;}
function guideOf(c){const iv=Q[c.q].iv;return [md(iv[1]),md(iv[3]!=null?iv[3]:iv[2])];}
function role(c,x,st){const iv=Q[c.q].iv.map(md),f=fam(c);if(x==0)return 'root';
 if(guideOf(c).includes(x))return 'guide';
 if(st=='blues'&&((f=='dom'&&x==3)||x==6))return 'blue';
 if(x==7&&iv.includes(7))return 'fifth';
 const cols={maj:[2,6,9],min:[2,5,9],dom:[2,9,1,3,6,8],hd:[2,5,8],dim:[2,5,8,11]}[f];
 if(cols.includes(x))return 'color';
 if(iv.includes(x))return 'tone';
 if((f=='maj'||(f=='dom'&&!/sus/.test(c.q)))&&x==5)return 'avoid';
 return 'scale';}
function ivName(c,x){const f=fam(c);return ['R','b9','9',(f=='min'||f=='hd'||f=='dim')?'b3':'#9','3',(/sus/.test(c.q)?'4':'11'),(f=='hd'||f=='dim')?'b5':'#11','5',f=='maj'?'#5':'b13',f=='dim'?'bb7':(c.q=='6'||c.q=='m6'||c.q=='6/9'||c.q=='m6/9'?'6':'13'),'b7','7'][x];}
function shownPcs(c){return [...new Set([...styleScale(c,SSTY),...Q[c.q].iv.map(md)])];}
function posBase(c){const fr=getF(c),p=fr.filter(x=>x!=null&&x>0);return p.length?Math.min(...p):1;}
function near(pc,r,m0,lo,hi){let best=null;for(let x=lo-6;x<=hi+6;x++){if(md(x-r)!=pc)continue;const pen=x<lo||x>hi?24:0;if(best==null||Math.abs(x-m0)+pen<best.s)best={x,s:Math.abs(x-m0)+pen};}return best?best.x:m0;}
function up(m,sc,r){let x=m+1;while(!sc.includes(md(x-r)))x++;return x}
function dn(m,sc,r){let x=m-1;while(!sc.includes(md(x-r)))x--;return x}
function upTo(m,set,r){let x=m+1;while(!set.includes(md(x-r)))x++;return x}

function genBenson(CH,b){const ev=[],dev=[],nb=CH.length/4,lo=OS[1]+Math.max(0,b-1)+3,hi=OS[5]+b+4;let m=null,lastK='';
 for(let h=0;h<nb*2;h++){const t=h*8,c=CH[h*2],last=h==nb*2-1,first=h==0,r=c.r,iv=Q[c.q].iv,sc=styleScale(c,'benson'),ct=[...new Set(iv.map(md))],[third,sev]=guideOf(c);
  if(m==null)m=near(third,r,Math.round((lo+hi)/2)-3,lo,hi);
  let k=last?'end':RN.pick(first?['arp','enc','run']:['arp','run','enc','run','oct']);
  if(k==lastK&&!last)k=k=='run'?'arp':'run';if(k=='oct'&&dev.includes('Benson oktavları'))k='enc';lastK=k;
  if(k=='arp'){let x=near(third,r,m-3,lo,hi);const s=[x];for(let q=0;q<3;q++){x=upTo(x,[...ct,2],r);s.push(x);}s.forEach((y,q)=>ev.push({t:t+q*2,d:2,m:y}));m=s[3];dev.push('arpej 3-5-7-9');}
  else if(k=='run'){let x=near(RN.pick([sev,2,0]),r,m+3,lo,hi);const s=[x];for(let q=0;q<3;q++){x=dn(x,sc,r);s.push(x);}s.forEach((y,q)=>ev.push({t:t+q*2,d:2,m:y}));m=x;dev.push('bebop dizisiyle iniş');}
  else if(k=='enc'){const st=near(RN.pick([7,0]),r,m,lo,hi),tg=near(third,r,st+2,lo,hi);ev.push({t,d:2,m:st},{t:t+2,d:1,m:up(tg,sc,r)},{t:t+3,d:1,m:tg-1},{t:t+4,d:2,m:tg});const x=up(tg,sc,r);ev.push({t:t+6,d:2,m:x});m=x;dev.push('enclosure (3’e)');}
  else if(k=='oct'){const a=near(2,r,m-12,OS[0]+b,OS[3]+b+3),dnT=(x,set)=>{let y=x-1;while(!set.includes(md(y-r)))y--;return y},bb=dnT(a,ct),cc=dnT(bb,ct);[[0,3,a],[3,1,bb],[4,4,cc]].forEach(([o,d,y])=>ev.push({t:t+o,d,m:y,oct:1}));m=cc+12;dev.push('Benson oktavları');}
  else{const tg=near(RN.pick([third,2,third]),r,m,lo,hi);ev.push({t,d:1,m:up(tg,sc,r)},{t:t+1,d:1,m:tg-1},{t:t+2,d:6,m:tg,oct:(RN.p(0.35)&&tg<=OS[3]+b+4)?1:0});m=tg;dev.push('enclosure ile uzun bitiş');}}
 for(let k=1;k<ev.length;k++){const e=ev[k],p=ev[k-1];if(e.t%8==0&&e.t>0&&p.t+p.d==e.t&&!p.oct&&!e.oct&&e.m!=null){const a=CH[e.t/4-1],c=CH[e.t/4];if(nm(a)!=nm(c)&&RN.p(0.7)){p.m=e.m+(RN.p(0.5)?-1:1);if(!dev.includes('kromatik yaklaşım'))dev.push('kromatik yaklaşım');}}}
 if(ev[0]&&!ev[0].oct&&RN.p(0.6)){ev[0]={t:0,d:2,m:null};dev.unshift('“ve”den giriş');}
 return{ev,dev};}
function genMiles(CH,b){const ev=[],nb=CH.length/4,lo=OS[2]+Math.max(0,b-1),hi=OS[4]+b+4,T=['r4 n6 n2 r4','r2 n2 n2 n8 r2','r6 n2 n4 r4','r2 n4 n2 n8'];
 const c0=CH[0],f0=fam(c0),sp=RN.pick(f0=='min'?[2,5,3]:f0=='dom'?[2,9,4]:f0=='maj'?[2,6,4]:[2,5]),steps=RN.pick([[0,-1,-2],[0,1,0],[0,-2,-1],[0,0,-1],[0,1,-1]]);
 let m=null,mot=null;
 for(let k=0;k<nb;k++){const c=CH[k*4],r=c.r,sc=styleScale(c,'miles'),last=k==nb-1;
  const tpl=(last?RN.pick(['n10 r6','r2 n2 n12','r4 n12']):k==0?T[1]:RN.pick(T)).split(' ');let t=k*16,i=0;
  const pcStart=last?RN.pick([2,7]):md(sp+(k%2?0:0));let x=near(pcStart,r,m==null?Math.round((lo+hi)/2):m,lo,hi);
  tpl.forEach(tok=>{const d=+tok.slice(1);if(tok[0]=='r'){ev.push({t,d,m:null});}else{let y=x;const st=steps[i%steps.length];if(i>0){y=ev.filter(e=>e.m!=null).slice(-1)[0].m;const ds=st-steps[(i-1)%steps.length];for(let q=0;q<Math.abs(ds);q++)y=ds>0?up(y,sc,r):dn(y,sc,r);if(ds==0&&RN.p(0.3))y=up(y,sc,r);}ev.push({t,d,m:y});i++;m=y;}t+=d;});}
 return{ev,dev:['boşluk bırakma','motif ('+['9','11','b3','13','3','#11'][[2,5,3,9,4,6].indexOf(sp)]+'’den)','motifi akora göre taşıma','uzun bitiş']};}
function genAcid(CH,b){const ev=[],nb=CH.length/4,M=[[1,0,1,1,0,1,0,1,1,0,0,1,0,1,0,0],[1,0,0,1,0,0,1,0,1,0,1,1,0,1,0,0],[1,0,1,0,0,1,1,0,1,0,0,1,1,0,1,0]],mask=RN.pick(M),deg=RN.pick([[0,2,3,2,4,3,1,0],[0,0,2,3,4,3,2,1],[4,3,2,0,2,3,0,1]]),lo=OS[1]+Math.max(0,b-2),hi=OS[3]+b+4;
 for(let k=0;k<nb;k++){let h=0;const hits=mask.map((v,i)=>v?i:-1).filter(i=>i>=0);
  hits.forEach((t16,hi_)=>{const c=CH[k*4+(t16>>2)],sc=styleScale(c,'acid').slice().sort((a,b)=>a-b),rootM=near(0,c.r,OS[2]+b,lo,hi);
   let d=deg[h%deg.length];if(k%2==1&&hi_>=hits.length-3)d=sc.length-1+(hi_-(hits.length-3));
   const m=rootM+sc[d%sc.length]+12*Math.floor(d/sc.length);const nx=hits[hi_+1]!=null?hits[hi_+1]:16;ev.push({t:k*16+t16,d:Math.min(2,nx-t16),m});h++;});}
 return{ev,dev:['16’lık senkop riff','riff akorla kayar','2. tekrarda b7–9 cevabı']};}
function genBlues(CH,b){const L=[[[0,1,3],[1,3,4,1],[4,2,7],[6,2,10],[8,2,12],[10,2,10],[12,4,7]],[[2,2,10],[4,2,7],[6,2,6],[8,2,5],[10,2,3],[12,4,0]],[[0,1,5],[1,3,6,1],[4,2,7],[6,2,3],[8,8,0]],[[0,2,12],[2,2,10],[4,1,7],[5,3,10],[8,2,7],[10,6,5]]];
 const ev=[],nb=CH.length/4,lo=OS[1]+Math.max(0,b-2),hi=OS[5]+b+4,call=RN.pick([0,2,3]);
 for(let k=0;k<nb;k++){const c=CH[k*4],f=fam(c),mn=f=='min'||f=='hd'||f=='dim',rootM=near(0,c.r,OS[2]+b+1,lo,hi-12);const pat=k==nb-1&&nb>1?L[1]:(k%2==0?L[call]:L[1]);
  let pt=0;pat.forEach(([t,d,x,h])=>{if(mn&&x==4){x=3;h=0;}if(t>pt)ev.push({t:k*16+pt,d:t-pt,m:null});ev.push({t:k*16+t,d,m:rootM+x,h:h?1:0});pt=t+d;});if(pt<16)ev.push({t:k*16+pt,d:16-pt,m:null});}
 return{ev,dev:['soru–cevap','b3→3 çekiş (hammer-on)','b5 geçişi','uzun nefes']};}
function dnT(x,set,r){let y=x-1;while(!set.includes(md(y-r)))y--;return y}
function chromAppr(ev,CH,dev){for(let k=1;k<ev.length;k++){const e=ev[k],p=ev[k-1];if(Number.isInteger(e.t)&&e.t%8==0&&e.t>0&&Math.abs(p.t+p.d-e.t)<0.01&&p.d<=2&&!p.oct&&!e.oct&&e.m!=null&&p.m!=null){const a=CH[e.t/4-1],c=CH[e.t/4];if(a&&c&&nm(a)!=nm(c)&&RN.p(0.6)){p.m=e.m+(RN.p(0.5)?-1:1);if(!dev.includes('kromatik yaklaşım'))dev.push('kromatik yaklaşım');}}}}
function genMix(CH,b){const ev=[],dev=[],nb=CH.length/4;let bb=b,lo=OS[1]+Math.max(0,b-1)+3,hi=OS[5]+b+4,m=null,prevK='',used={};
 for(let h=0;h<nb*2;h++){if(h>0&&h<nb*2-1&&RN.p(0.3)){const nb2=Math.max(1,Math.min(14,bb+(bb>=10?-5:bb<=3?5:(RN.p(0.5)?5:-5))));if(nb2!=bb){bb=nb2;lo=OS[1]+Math.max(0,bb-1)+3;hi=OS[5]+bb+4;m=null;if(!dev.includes('pozisyon kaydırma'))dev.push('pozisyon kaydırma');}}const t=h*8,c=CH[h*2],r=c.r,f=fam(c),iv=Q[c.q].iv,sc=styleScale(c,'benson'),ms=styleScale(c,'miles'),ct=[...new Set(iv.map(md))],[third,sev]=guideOf(c),last=h==nb*2-1;
  if(m==null)m=near(third,r,Math.round((lo+hi)/2)-2,lo,hi);
  let opts=['arp','run','enc','fast','coltrane','trip','chrom','quartal','breath','slide'];
  if(f=='dom')opts.push('martino','blues','oct');if(!(f=='min'||/sus/.test(c.q)))opts=opts.filter(x=>x!='quartal');
  opts=opts.filter(x=>x!=prevK&&(used[x]||0)<2);if(h==0)opts=opts.filter(x=>x!='breath');
  const k=last?RN.pick(['endA','endB']):RN.pick(opts);prevK=k;used[k]=(used[k]||0)+1;
  const add=(o,d,y,x)=>{const e={t:t+o,d,m:y,b:bb};if(x)Object.assign(e,x);ev.push(e);return y;};
  if(k=='arp'){let x=near(third,r,m-3,lo,hi);const s=[x];for(let q=0;q<3;q++){x=upTo(x,[...ct,2],r);s.push(x);}s.forEach((y,q)=>add(q*2,2,y));m=s[3];dev.push(f=='dom'?'3’ten m7b5 arpeji (üst yapı)':f=='maj'?'3’ten m7 arpeji (üst yapı)':'b3’ten maj7 arpeji (üst yapı)');}
  else if(k=='run'){let x=near(RN.pick([sev,2]),r,m+3,lo,hi);for(let q=0;q<4;q++){add(q*2,2,x);if(q<3)x=dn(x,sc,r);}m=x;dev.push('bebop dizisiyle iniş');}
  else if(k=='enc'){const st=near(RN.pick([7,0]),r,m,lo,hi),tg=near(third,r,st+2,lo,hi);add(0,2,st);add(2,1,up(tg,sc,r));add(3,1,tg-1);add(4,2,tg);m=add(6,2,up(tg,sc,r));dev.push('enclosure (3’e)');}
  else if(k=='fast'){let x=near(RN.pick([sev,2,0]),r,m+5,lo,hi);for(let q=0;q<8;q++){add(q,1,x);if(q<7)x=dn(x,sc,r);}m=x;dev.push('hızlı 16’lık bebop inişi');}
  else if(k=='coltrane'){const g=st=>{const a=[st];let x=st;[1,1,2].forEach(s=>{for(let q=0;q<s;q++)x=up(x,ms,r);a.push(x);});return a;};const s1=g(near(0,r,m-3,lo,hi)),s2=g(near(RN.pick([third,7]),r,s1[3]-4,lo,hi));[...s1,...s2].forEach((y,q)=>add(q,1,y));m=s2[3];dev.push('Coltrane 1-2-3-5 kalıbı (16’lık)');}
  else if(k=='trip'){const a=near(2,r,m+2,lo,hi),b2=dnT(a,ct,r),c2=dnT(b2,ct,r),d2=dnT(c2,ct,r);add(0,4/3,a);add(4/3,4/3,b2);add(8/3,4/3,c2);add(4,2,d2);m=add(6,2,up(d2,sc,r));dev.push('sekizlik triole arpej');}
  else if(k=='chrom'){const x=near(RN.pick([0,7,sev]),r,m+2,lo,hi);for(let q=0;q<4;q++)add(q,1,x-q);const tg=near(third,r,x-4,lo,hi);add(4,2,tg);m=add(6,2,up(tg,sc,r));dev.push('kromatik 16’lık iniş');}
  else if(k=='martino'){let x=near(7,r,m-2,lo,hi);const s=[x],set=[7,10,2,5];for(let q=0;q<3;q++){x=upTo(x,set,r);s.push(x);}add(0,2,s[0]);add(2,2,s[1]);add(4,1,s[2]);add(5,1,s[3]);m=add(6,2,s[2]);dev.push('Martino: V7 üstünde ii m7 düşün');}
  else if(k=='quartal'){const x=near(0,r,m-5,lo,hi);[0,5,10,15].forEach((iv_,q)=>add(q*2,2,x+iv_));m=x+15;dev.push('dörtlü (quartal) arpej');}
  else if(k=='breath'){add(0,4,null);const tg=near(third,r,m,lo,hi);add(4,1,up(tg,sc,r));add(5,1,tg-1);m=add(6,2,tg);dev.push('nefes + çevreleme');}
  else if(k=='slide'){const tg=near(RN.pick([third,2]),r,m,lo,hi);add(0,4,tg,{sl:1});const x=dn(tg,sc,r);add(4,2,x);m=add(6,2,dn(x,sc,r));dev.push('slide ile vurgu');}
  else if(k=='blues'){const R0=near(0,r,m-5,lo,hi-12);[[0,1,3],[1,1,4,1],[2,2,7],[4,2,10],[6,2,7]].forEach(([o,d,x,hh])=>add(o,d,R0+x,hh?{h:1}:null));m=R0+7;dev.push('blues lick (b3→3)');}
  else if(k=='oct'){const a=near(2,r,m-12,OS[0]+b,OS[3]+b+3),bb=dnT(a,ct,r),cc=dnT(bb,ct,r);add(0,3,a,{oct:1});add(3,1,bb,{oct:1});add(4,4,cc,{oct:1});m=cc+12;dev.push('Wes oktavları');}
  else if(k=='endA'){const tg=near(RN.pick([third,2]),r,m,lo,hi);add(0,1,up(tg,sc,r));add(1,1,tg-1);add(2,6,tg);m=tg;dev.push('enclosure ile uzun bitiş');}
  else{const a=near(2,r,m,lo,hi),x2=up(a,ms,r),x3=up(x2,ms,r);add(0,4/3,x3);add(4/3,4/3,x2);add(8/3,4/3,a+1);add(4,4,a);m=a;dev.push('triole ile 9’a uzun bitiş');}}
 chromAppr(ev,CH,dev);
 if(ev[0]&&!ev[0].oct&&ev[0].m!=null&&ev[0].d==2&&RN.p(0.5)){ev[0]={t:0,d:2,m:null};dev.unshift('“ve”den giriş');}
 return{ev,dev};}
function lhFinger(ev,b){let P=Math.max(1,b),pb=null;ev.forEach(e=>{if(e.m==null)return;if(e.b!=null&&e.b!==pb){if(pb!=null&&Math.abs(e.b-P)>2){P=Math.max(1,e.b);e.shift=1;}pb=e.b;}if(e.f==0){e.lf=0;return}if(e.f<P-1||e.f>P+4){P=Math.max(1,e.f-1);e.shift=1;}const d=e.f-P;e.lf=d<=0?1:Math.min(4,d+1);});}

function articulate(ev,st){let p=null;ev.forEach((e,i)=>{if(e.m==null){p=null;return}
 if(e.h){e.bd=1;e.h=0;const q=ev[i-1];if(q&&q.m!=null&&q.d<=1&&q.s==e.s)q.m=null;}
 if(e.sl&&e.slFrom==null)e.slFrom=e.m-2;
 if(p&&p.s==e.s&&Math.abs(p.t+p.d-e.t)<0.05&&!e.oct&&!e.sl&&!e.bd){const df=e.f-p.f;
  if(Math.abs(df)>=3&&Math.abs(df)<=7&&st!='acid'&&st!='blues'){e.sl=1;e.slFrom=p.m;}else if(df!=0&&Math.abs(e.m-p.m)<=2&&e.d<=1.5&&!p.leg){e.leg=df>0?'h':'p';}}
 p=e;});return ev.filter(e=>!(e.m==null&&e.d<=0));}
function velOf(ev,i){const e=ev[i];let v=0.5;if(Number.isInteger(e.t)&&e.t%4==0)v*=1.12;else if(Number.isInteger(e.t)&&e.t%2==0)v*=0.93;else v*=0.82;
 const grp=ev.filter(x=>x.m!=null&&Math.floor(x.t/8)==Math.floor(e.t/8));if(grp.length>1&&e.m==Math.max(...grp.map(x=>x.m)))v*=1.1;
 const n=ev.slice(i+1).find(x=>x.m!=null);if(n&&Math.abs(n.m-e.m)==1&&Number.isInteger(n.t)&&n.t%4==0&&e.d<=2)v*=0.85;
 if(!n)v*=1.06;if(e.leg)v*=0.85;return v;}

const GEN={mix:genMix,benson:genBenson,miles:genMiles,acid:genAcid,blues:genBlues};
function finger(ev,b0){let ps=3;ev.forEach(e=>{if(e.m==null)return;let best=null,bs=1e9;const b=e.b!=null?e.b:b0;
 for(let s=0;s<6;s++){if(e.oct&&s>3)continue;const f=e.m-OS[s];if(f<0||f>MAXF)continue;const inW=f>=b-1&&f<=b+4,sc=(inW?0:5+Math.min(Math.abs(f-(b-1)),Math.abs(f-(b+4)))*2)+Math.abs(s-ps)*0.7+Math.abs(f-(b+1.5))*0.12;if(sc<bs){bs=sc;best={s,f}}}
 if(!best){e.m=null;return}e.s=best.s;e.f=best.f;ps=e.s;if(e.oct){const s2=e.s+2;e.o={s:s2,f:e.f+((e.s==2||e.s==3)?3:2)};}});}
function phraseCtx(){const E=evs()[SSEL];if(!E)return null;const sb=E.i>>2,CH=[];for(let k=0;k<SLEN*4;k++)CH.push(chordAtBeat(sb*4+k));return{E,sb,CH,b:SPOS=='auto'?Math.max(1,posBase(E.c)):+SPOS};}
function posList(X){if(SPOS!='auto')return[X.b,X.b,X.b];const p0=X.b,c=[p0,p0+5,p0+9,p0-5,12,7,14,3].filter(x=>x>=1&&x<=14);const u=[...new Set(c)];const r=u.slice(1).sort(()=>Math.random()-0.5);return[u[0],r[0]||u[0],r[1]||u[0]];}
function genPhrases(){const X=phraseCtx();if(!X){PH=[];return}PH=[];const ps=posList(X);
 for(let k=0;k<3;k++){const b=ps[k],g=GEN[SSTY](X.CH,b);finger(g.ev,b);g.ev=articulate(g.ev,SSTY);lhFinger(g.ev,b);
  const fs=g.ev.filter(e=>e.m!=null).map(e=>e.f);PH.push({t:(k+1)+'. versiyon · '+ST[SSTY].n+' · '+(fs.length?Math.min(...fs)+'–'+Math.max(...fs)+'. perde':''),why:[...new Set(g.dev)].join(' → '),ev:g.ev,CH:X.CH,b,sb:X.sb});}
 if(typeof recPhrase=='function'){const r=recPhrase(X.sb,SLEN);if(r)PH.push(r);}}
function tabR(ph){const nb=ph.CH.length/4,rows=['e','B','G','D','A','E'].map(x=>[x+'|']),ch=['  '],cnt=['  '],fg=['P '];
 for(let k=0;k<nb;k++){const seg=Array.from({length:6},()=>Array(48).fill('-')),cl=Array(48).fill(' '),ct=Array(48).fill(' '),fr=Array(48).fill(' ');
  for(let q=0;q<16;q++){if(q%4==0)ct[q*3]=String(q/4+1);if(q%4==2)ct[q*3]='&';}
  let lastN='';for(let j=0;j<4;j++){const c=ph.CH[k*4+j],n=nm(c);if(n!=lastN||j==0){if(!(k>0&&j==0&&n==nm(ph.CH[k*4-1])))n.split('').forEach((x,z)=>{if(j*12+z<48)cl[j*12+z]=x});lastN=n;}}
  ph.ev.forEach(e=>{if(e.m==null||e.t<k*16-0.01||e.t>=k*16+16-0.01)return;const col=Math.round((e.t-k*16)*3),put=(s,f)=>{String(f).split('').forEach((x,z)=>{if(col+z<48)seg[5-s][col+z]=x});};put(e.s,e.f);if(e.o)put(e.o.s,e.o.f);
   if(col>0){const mk=e.bd?'b':e.leg?e.leg:e.sl?((e.slFrom!=null&&e.slFrom>e.m)?'\\':'/'):e.h?'h':'';if(mk)seg[5-e.s][col-1]=mk;}if(e.lf!=null&&col<48){fr[col]=String(e.lf);if(e.shift&&col+1<48)fr[col+1]='*';}
   if(e.t%1!==0&&Math.abs((e.t*3)%4)>0.01&&col<48&&ct[col]==' ')ct[col]='3';});
  for(let r=0;r<6;r++)rows[r].push(seg[r].join('')+'|');ch.push(cl.join('')+' ');cnt.push(ct.join('')+' ');fg.push(fr.join('')+' ');}
 return [ch.join(''),...rows.map(r=>r.join('')),cnt.join(''),fg.join('')].join('\n');}
function boardSVG(c,b,o){o=o||{};const full=!!o.full,lo=o.lo!=null?o.lo:full?0:Math.max(0,b-2),hi=o.hi!=null?o.hi:full?MAXF:lo+7,nf=hi-lo+1,L=26,FW=full?42:(o.mini?44:46),W=L+nf*FW+4,top=o.mini?16:26,SP=o.mini?18:22,H=top+SP*5+(o.mini?14:22);
 const X=f=>L+(f-lo+0.5)*FW,Y=s=>top+(5-s)*SP;let s='';
 if(full&&!o.path)s+=`<rect x="${L+(Math.max(lo,b-1)-lo)*FW}" y="${top-12}" width="${6*FW}" height="${SP*5+24}" rx="8" style="fill:var(--bluebg)"/>`;
 [3,5,7,9,12,15].forEach(f=>{if(f<lo||f>hi||f==0)return;const x=X(f);if(f==12)s+=`<circle cx="${x}" cy="${Y(4)+SP/2}" r="4" style="fill:var(--line)"/><circle cx="${x}" cy="${Y(1)+SP/2}" r="4" style="fill:var(--line)"/>`;else s+=`<circle cx="${x}" cy="${Y(2)+SP/2}" r="4" style="fill:var(--line)"/>`;});
 for(let f=lo;f<=hi;f++){const xr=L+(f-lo+1)*FW;s+=`<line x1="${xr}" y1="${top}" x2="${xr}" y2="${Y(0)}" style="stroke:var(--mute)" stroke-width="${f==0?5:1}"/>`;if(f>0&&!o.mini)s+=`<text x="${X(f)}" y="${Y(0)+18}" text-anchor="middle" style="fill:var(--mute);font:11px Times New Roman">${f}</text>`;}
 if(lo>0)s+=`<line x1="${L}" y1="${top}" x2="${L}" y2="${Y(0)}" style="stroke:var(--mute)"/>`;
 for(let q=0;q<6;q++)s+=`<line x1="${L}" y1="${Y(q)}" x2="${W-4}" y2="${Y(q)}" style="stroke:var(--mute)" stroke-width="${0.6+q*0.25}"/><text x="${L-8}" y="${Y(q)+4}" text-anchor="end" style="fill:var(--mute);font:11px Times New Roman">${'EADGBe'[q]}</text>`;
 if(o.mini&&lo>0)s+=`<text x="${X(lo)}" y="${H-2}" text-anchor="middle" style="fill:var(--mute);font:10px Times New Roman">${lo}</text>`;
 const dim=!!o.path&&!o.mini;
 if(o.pcs)for(let q=0;q<6;q++)for(let f=lo;f<=hi;f++){const m=OS[q]+f,x=md(m-c.r);if(!o.pcs.includes(x))continue;const rl=role(c,x,SSTY),cx=X(f),cy=Y(q),inW=f>=b-1&&f<=b+4,op=(full&&!inW?0.45:1)*(dim?0.35:1),lab=esc(ivName(c,x));
  if(ROLEC[rl])s+=`<g opacity="${op}"><circle cx="${cx}" cy="${cy}" r="10" fill="${ROLEC[rl][0]}"/><text x="${cx}" y="${cy+3.5}" text-anchor="middle" style="fill:${ROLEC[rl][1]};font:600 9.5px Times New Roman">${lab}</text></g>`;
  else if(rl=='fifth'||rl=='tone')s+=`<g opacity="${op}"><circle cx="${cx}" cy="${cy}" r="9.5" style="fill:var(--card);stroke:var(--ink)" stroke-width="1.4"/><text x="${cx}" y="${cy+3.5}" text-anchor="middle" style="fill:var(--ink);font:600 9.5px Times New Roman">${lab}</text></g>`;
  else if(rl=='avoid')s+=`<g opacity="${op}"><circle cx="${cx}" cy="${cy}" r="8" fill="none" style="stroke:var(--red)" stroke-dasharray="2 2"/><text x="${cx}" y="${cy+3}" text-anchor="middle" style="fill:var(--red);font:9px Times New Roman">${lab}</text></g>`;
  else s+=`<g opacity="${op}"><circle cx="${cx}" cy="${cy}" r="7.5" fill="none" style="stroke:var(--mute)"/><text x="${cx}" y="${cy+3}" text-anchor="middle" style="fill:var(--mute);font:8.5px Times New Roman">${lab}</text></g>`;}
 if(o.path){const pts=o.path.filter(e=>e.m!=null&&e.f>=lo&&e.f<=hi);if(pts.length){s+=`<polyline points="${pts.map(e=>X(e.f)+','+Y(e.s)).join(' ')}" fill="none" style="stroke:var(--blue)" stroke-width="2" stroke-linejoin="round" opacity="0.6"/>`;
  const seen={};pts.forEach((e,k)=>{const key=e.s+':'+e.f;const first=!seen[key];seen[key]=1;const cx=X(e.f),cy=Y(e.s),isS=k==0,isE=k==pts.length-1;
   if(e.o)s+=`<circle cx="${X(e.o.f)}" cy="${Y(e.o.s)}" r="7" style="fill:var(--blue)" opacity="0.55"/>`;
   if(first||isE)s+=`<circle cx="${cx}" cy="${cy}" r="${o.mini?7:8}" style="fill:${isS?'#2e8b57':isE?'var(--red)':'var(--blue)'}"/>${o.mini?'':`<text x="${cx}" y="${cy+3}" text-anchor="middle" style="fill:#fff;font:600 8.5px Times New Roman">${k+1}</text>`}`;});
  if(o.cur!=null&&o.path[o.cur]&&o.path[o.cur].m!=null){const e=o.path[o.cur];if(e.f>=lo&&e.f<=hi)s+=`<circle cx="${X(e.f)}" cy="${Y(e.s)}" r="13" fill="none" style="stroke:var(--red)" stroke-width="3"/>`;}}}
 return `<svg viewBox="0 0 ${W} ${H}" ${full?`width="${W}"`:'width="100%"'} role="img" aria-label="Gitar sapı">${s}</svg>`;}
function renderSolo(){const E=evs();$('stitle').textContent=song().title;
 $('styles').innerHTML=Object.keys(ST).map(k=>`<button data-st="${k}" class="${k==SSTY?'on':''}"><b>${esc(ST[k].n)}</b><i>${esc(ST[k].k)}</i></button>`).join('');
 $('stydesc').textContent=ST[SSTY].d;
 if(!E.length){$('strip').innerHTML='<div class="sub">Bu şarkıda henüz akor yok. Akorlar sekmesinden ekle ya da menüden bir standart aç.</div>';$('board').innerHTML='';$('phr').innerHTML='';$('sumry').textContent='';if(typeof renderRec=='function')renderRec();return}
 if(SSEL>=E.length)SSEL=0;
 $('strip').innerHTML=E.map((e,k)=>`<button data-k="${k}" class="${k==SSEL?'on':''}"><i>${(e.i>>2)+1}.${(e.i&3)+1}</i><b>${esc(nm(e.c))}</b></button>`).join('');
 const X=phraseCtx(),key=[CUR,SSEL,SSTY,SLEN,SPOS,JSON.stringify(X.CH.map(nm))].join('|');if(key!=PHKEY){genPhrases();PHKEY=key;SHOW=null;}
 $('spos').innerHTML=['auto',1,3,5,7,8,10,12,15].map(v=>`<option value="${v}">${v=='auto'?'Otomatik: sapın farklı yerleri':v+'. perde'}</option>`).join('');$('spos').value=SPOS;
 const c=X.E.c,pcs=shownPcs(c);$('boardh').textContent=nm(c)+' üstünde ne basabilirsin';
 const by={};pcs.forEach(x=>{const rl=role(c,x,SSTY);(by[rl]=by[rl]||[]).push(nn(c.r+x)+' ('+ivName(c,x)+')');});
 const nmR={root:'Kök',guide:'Guide tone (mavi): uzun notalar için en güvenli',color:'Caz renkleri (sarı): üstüne basınca “caz” duyulur',blue:'Blues notaları (turuncu)',fifth:'5’li: nötr',tone:'Akor sesi',scale:'Geçiş notaları: vuruş arasında kullan',avoid:'Kaçın (kesik çizgi): uzatırsan akorla sürtüşür'};
 $('sumry').innerHTML=['root','guide','color','blue','fifth','tone','scale','avoid'].filter(k=>by[k]).map(k=>`<div><b>${esc(nmR[k].split(':')[0])}</b>${nmR[k].includes(':')?'<span class="sub">: '+esc(nmR[k].split(':')[1])+'</span>':''} · ${esc(by[k].join(', '))}</div>`).join('');
 renderBoard();
 $('phsub').textContent=(X.sb+1)+'. ölçüden itibaren '+SLEN+' ölçü · '+[...new Set(X.CH.map(nm))].join(' → ')+' · pozisyon '+X.b+'. perde';
 $('phr').innerHTML=PH.map((p,k)=>p.rec?'':phCard(p,k)).join('');renderPHQ();if(typeof renderRec=='function')renderRec();}
// Kartlardaki ▶ çalan fikirde ■ olur
function renderPHQ(){const pl=soloPlaying();document.querySelectorAll('[data-pp]').forEach(b=>{const on=pl&&SHOW===+b.dataset.pp;b.textContent=on?'■ Durdur':'▶ Akorlarla çal';b.classList.toggle('on',on);});}
let SOLOEND=0;const soloPlaying=()=>STM.length>0&&performance.now()<SOLOEND;
function phCard(p,k){return `<div class="phc"><div class="phh"><b>${esc(p.t)}</b><span class="sub">${esc(p.why)}</span></div><div class="mini">${boardSVG(p.CH[0],p.b,Object.assign({path:p.ev,mini:1},spanOf(p)))}</div><pre>${esc(tabR(p))}</pre><div class="bar" style="margin-top:4px"><button data-pp="${k}">▶ Akorlarla çal</button><button data-ps="${k}">Sapta göster</button></div></div>`;}
function spanOf(p){const fs=p.ev.filter(e=>e.m!=null).flatMap(e=>e.o?[e.f,e.o.f]:[e.f]);if(!fs.length)return{};let lo=Math.max(0,Math.min(...fs)-1),hi=Math.min(MAXF,Math.max(...fs)+1);while(hi-lo<7){if(lo>0)lo--;else hi++;}return{lo,hi};}
function renderBoard(){const X=phraseCtx();if(!X)return;const c=X.E.c,ph=SHOW!=null?PH[SHOW]:null,sp=ph&&!SFULL?spanOf(ph):{};
 $('board').innerHTML=boardSVG(c,ph?ph.b:X.b,Object.assign({full:SFULL,pcs:shownPcs(c),path:ph?ph.ev:null,cur:PLN>=0?PLN:null},sp));
 $('board').classList.toggle('full',SFULL);$('sview').textContent=SFULL?'Pozisyonu yakından göster':'Tüm sapı göster';$('sclear').hidden=SHOW==null;}
function stopSolo(){STM.forEach(clearTimeout);STM=[];SOLOEND=0;if(ctx)hush(ctx.currentTime);PLN=-1;}
function playPhrase(k){stopSolo();if(!ensureCtx())return;const ph=PH[k];if(!ph)return;SHOW=k;renderBoard();renderPHQ&&renderPHQ();const bpm=+$('bpm').value,sx=60/bpm/4,bd=4*sx,sw=ph.swing!=null?ph.swing:ST[SSTY].swing,swr=bpm<=150?0.67:0.6,cnt=true,t0=ctx.currentTime+0.15+(cnt?4*bd:0);
 band(ph.CH,t0,bd,{swing:sw,soloing:true,count:cnt});
 ph.ev.forEach((e,idx)=>{if(e.m==null)return;let t=e.t;if(sw&&Number.isInteger(t)&&t%4==2)t+=swr*4-2;const when=t0+t*sx,dur=Math.max(0.07,(e.d-(sw&&Number.isInteger(e.t)&&e.t%4==0&&e.d==2?-(swr*4-2):0))*sx*0.97);
  const o={s:e.s,f:e.f,leg:!!e.leg,slideFrom:e.sl?(e.slFrom!=null?e.slFrom:e.m-2):null,bend:e.bd?1:0};note(e.m,when,velOf(ph.ev,idx),dur,o);if(e.o)note(OS[e.o.s]+e.o.f,when,velOf(ph.ev,idx)*0.75,dur,{s:e.o.s,f:e.o.f,vib:false});
  STM.push(setTimeout(()=>{PLN=idx;renderBoard();},Math.max(0,(when-ctx.currentTime)*1000)));});
 const endMs=(t0-ctx.currentTime+ph.CH.length*bd)*1000+300;SOLOEND=performance.now()+endMs;
 STM.push(setTimeout(()=>{PLN=-1;renderBoard();},endMs));}

async function askSoloAI(){if(!SAMPLE)return;const X=phraseCtx();if(!X)return;const b=$('sask');b.disabled=true;$('saskmsg').textContent='Claude yazıyor…';
 const bars=[];for(let k=0;k<SLEN;k++)bars.push('| '+X.CH.slice(k*4,k*4+4).map(nm).join(' ')+' |');
 const prompt=TEACH+'\nTarz: '+ST[SSTY].n+' ('+ST[SSTY].k+'). Tarzın özeti: '+ST[SSTY].d+'\nTon: '+N[K().t]+' '+MN[K().m]+'. Tempo '+$('bpm').value+' bpm, 4/4.\nAkorlar (her ölçü 4 vuruş, her vuruşta çalan akor): '+bars.join(' ')+'\n'+
 'Gitar standart akort. Solo '+Math.max(0,X.b-1)+'–'+(X.b+4)+'. perdeler arasında (gerekirse 2 perde dışına çıkabilir), çalınabilir parmaklamayla.\n'+SLEN+' ölçülük, ritmi ve boşluğu olan, bu tarzı gerçekten çağrıştıran bir solo cümlesi yaz. Zaman 16’lık birimle: t=0 ilk ölçünün 1. vuruşu, her ölçü 16 birim, toplam '+(SLEN*16)+' birim. Uzun notalar ve suslar (nota yazmadığın yerler) serbest.\n'+
 'Tel: 1 = ince e, 6 = kalın E. Yalnızca şu JSON’u döndür: {"ad":"kısa başlık","neden":"Türkçe, en fazla 30 kelime: hangi teknikler, neden bu notalar","notalar":[{"t":0,"sure":2,"tel":2,"perde":8}]}';
 try{const v=await askJSON(prompt);const ev=(v&&Array.isArray(v.notalar)?v.notalar:[]).slice(0,48).map(x=>({t:Math.round(+x.t),d:Math.max(1,Math.min(16,Math.round(+x.sure||2))),s:6-Math.round(+x.tel),f:Math.round(+x.perde)})).filter(e=>e.t>=0&&e.t<SLEN*16&&e.s>=0&&e.s<=5&&e.f>=0&&e.f<=MAXF).sort((a,b)=>a.t-b.t);
  ev.forEach(e=>e.m=OS[e.s]+e.f);if(ev.length<4)throw {code:'bad'};lhFinger(ev,X.b);
  PH.push({t:'Claude · '+String(v.ad||ST[SSTY].n).slice(0,40),why:String(v.neden||'').slice(0,240),ev,CH:X.CH,b:X.b,sb:X.sb});$('phr').insertAdjacentHTML('beforeend',phCard(PH[PH.length-1],PH.length-1));renderPHQ();$('saskmsg').textContent='';}
 catch(e){const code=e&&e.code;if(code=='not_granted'){$('sask').hidden=true;$('saskmsg').textContent='';}else $('saskmsg').textContent=code=='rate_limited'?'Biraz yoğun, birazdan tekrar dene.':'Solo alınamadı, tekrar dene.';}
 finally{b.disabled=false;}}
function route(){const hs=location.hash,pg=hs=='#solo'?'S':hs=='#kilavuz'?'G':hs=='#transkript'?'T':'A';stopSolo();if(typeof gstop=='function'&&GTM)gstop();if(typeof synthStop=='function')synthStop();if(typeof RESUME!='undefined')RESUME=null;
 ['A','S','G','T'].forEach(x=>{$('page'+x).hidden=x!=pg;$('tab'+x).classList.toggle('on',x==pg);$('tab'+x).setAttribute('aria-selected',String(x==pg));$('go'+x).classList.toggle('on',x==pg);});
 const t=pg=='T';$('title').hidden=t;$('pgname').hidden=!t;document.querySelector('.songbar').hidden=t;
 if(pg=='S')renderSolo();if(pg=='G')renderGuide();if(typeof trRoute=='function')trRoute(t);if(typeof syncListen=='function')syncListen();renderDrawer();}
window.addEventListener('hashchange',route);
$('tabA').onclick=()=>{location.hash='akorlar';};$('tabS').onclick=()=>{location.hash='solo';};$('tabG').onclick=()=>{location.hash='kilavuz';};$('goG').onclick=()=>{location.hash='kilavuz';closeDrawer();};
$('goA').onclick=()=>{location.hash='akorlar';closeDrawer();};$('tabT').onclick=()=>{location.hash='transkript';};$('goT').onclick=()=>{location.hash='transkript';closeDrawer();};$('goS').onclick=()=>{location.hash='solo';closeDrawer();};
$('gosolo').onclick=()=>{const E=evs(),k=E.findIndex(e=>e.i==SEL);if(k>=0)SSEL=k;location.hash='solo';window.scrollTo(0,0);};
$('styles').onclick=e=>{const b=e.target.closest('[data-st]');if(!b)return;SSTY=b.dataset.st;try{localStorage.setItem('akorStil',SSTY)}catch(x){}stopSolo();renderSolo();};
$('strip').onclick=e=>{const b=e.target.closest('[data-k]');if(!b)return;SSEL=+b.dataset.k;stopSolo();renderSolo();const E=evs()[SSEL];if(E)strum(getF(E.c));};
$('slen').onchange=()=>{SLEN=+$('slen').value;renderSolo();};
$('spos').onchange=()=>{SPOS=$('spos').value;renderSolo();};
$('sview').onclick=()=>{SFULL=!SFULL;renderBoard();};
$('sclear').onclick=()=>{SHOW=null;stopSolo();renderBoard();};
$('regen').onclick=()=>{genPhrases();SHOW=null;stopSolo();renderSolo();PHKEY=PHKEY;};
$('phr').onclick=e=>{const p=e.target.closest('[data-pp]'),s=e.target.closest('[data-ps]');if(p){const k=+p.dataset.pp;if(soloPlaying()&&SHOW===k){stopSolo();renderBoard();}else{tbStopAll();playPhrase(k);}renderPHQ();}if(s){SHOW=+s.dataset.ps;PLN=-1;renderBoard();$('board').scrollIntoView({behavior:'smooth',block:'center'});}};
$('sask').onclick=askSoloAI;
$('tone3').onchange=()=>setTone($('tone3').value);
{const e=$('theme');if(e){e.value=document.documentElement.dataset.theme||'';e.onchange=()=>{const v=e.value;if(v)document.documentElement.dataset.theme=v;else delete document.documentElement.dataset.theme;try{v?localStorage.setItem('akorTema',v):localStorage.removeItem('akorTema')}catch(x){}};}}
setTone(TONE);

