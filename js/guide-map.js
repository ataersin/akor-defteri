const KB=['light-dark(#e7f5ec,#173324)','light-dark(#e6eff7,#16283a)','light-dark(#fdf0e6,#3a2a17)','light-dark(#f0ecfd,#262040)','light-dark(#fbeaf0,#3a1a26)','light-dark(#eef3d9,#2a3317)'];
const RC={ev:['var(--ev)','var(--evbg)'],hz:['var(--hz)','var(--hzbg)'],gr:['var(--gr)','var(--grbg)'],rk:['var(--rk)','var(--rkbg)']};
function roleOf(A,k){const r=A.rl[k],c=A.ev[k].c,lk=A.lk[k],f=fam(c);
 if(r=='ii')return 'hz';if(r=='V'||r=='subV'||r=='bd')return 'gr';if(r=='I')return 'ev';if(r=='dim'||f=='dim')return 'rk';
 const j=dia(c,lk.m,lk.t);if(j>=0){const d=DIA[lk.m][j][0];if(lk.m=='maj'?[0,9,4].includes(d):[0,3].includes(d))return 'ev';if([2,5].includes(d)||(lk.m=='min'&&d==8))return 'hz';return 'gr';}
 return f=='dom'?'gr':'rk';}
function keyName(k){return nn(k.t)+' '+MN[k.m];}
function stepText(type,chs,t,m,A,k0){const T=nn(t)+' '+MN[m],mo=(c,q)=>MODEL[modeShort(c,A.lk[k0+q],A.rl[k0+q])];
 const pl=c=>nn(c.r+Q[c.q].iv[1]);
 if(type=='ii–V–I'||type=='ii–V'){const [a,b,c]=chs,res=type=='ii–V–I';
  return{ne:res?`${T} tonuna ii–V–I ile gidiyoruz: ${nm(a)} yolu hazırlar, ${nm(b)} gerilim kurar, ${nm(c)} eve vardırır.`:`${nm(a)}–${nm(b)}, ${T} tonunun ii–V’si. Ama ${nn(t)} gelmiyor: kulak eve varmayı bekliyor, parça başka yöne sapıyor.`,
   ku:res?`Çözülmeyi duyduğun an: ${nm(b)} akorunun 7’si (${nn(b.r+10)}) yarım ses inip ${nm(c)} akorunun 3’üne (${pl(c)}) gider.${m=='min'?' Minör ii–V’deki b9 ('+nn(b.r+1)+') Hicaz rengini verir.':''}`:`Bu “yarım kalan” ii–V caz parçalarına hareket katar; çoğunlukla bir sonraki ii–V’ye ya da yeni bir tona kapı açar.`,
   ca:chs.map((x,q)=>nm(x)+': '+mo(x,q)).join(' · ')+(res?`. Hedefe gelirken ${nm(c)} akorunun 3’üne (${pl(c)}) bas.`:'.')};}
 if(type=='V–I'){const [a,b]=chs;return{ne:`Tek adımda eve: ${nm(a)} dominantı ${nm(b)} akoruna çözülüyor.`,ku:`${nm(a)} içindeki tritone (${pl(a)} ve ${nn(a.r+10)}) gerilim yaratır, ${nm(b)} gelince rahatlar.`,ca:`${nm(a)}: ${mo(a,0)} · ${nm(b)}: ${mo(b,1)}.`};}
 if(type.startsWith('V7→V7')){const [a,b]=chs;return{ne:`Dominant zinciri: ${nm(a)} çözülüyor ama vardığı ${nm(b)} de yine bir dominant. Gerilim bir akordan ötekine taşınıyor.`,ku:`3’lüler yarım ses yarım ses iner: ${pl(a)} → ${nn(b.r+10)}. Bu iniş zincirin kulaktaki izi.`,ca:`Her birinde Miksolidyen; 3’lüyü ve 7’liyi hedefle.`};}
 if(type.startsWith('subV')){const [a,b]=chs;return{ne:`${nm(a)}, aslında ${nn(b.r+7)}7’nin yerine geçen tritone sub. Bas yarım ses inerek ${nm(b)} akoruna kayıyor.`,ku:`${nm(a)} ile ${nn(b.r+7)}7 aynı iki gerilim notasını paylaşır (${pl(a)} ve ${nn(a.r+10)}). Bu yüzden yer değiştirebilirler; kulağa kaygan, kromatik bir iniş gelir.`,ca:`${nm(a)}: Lidyen dominant; #11 (${nn(a.r+6)}) çok yakışır.`};}
 if(type.startsWith('backdoor')){const [a,b]=chs;return{ne:`Arka kapı: ${nm(a)} (bVII7) ${nm(b)} akoruna alttan geliyor.`,ku:`Normal V–I’den daha yumuşak, “eve yan kapıdan girmek” gibi. Genelde önünde bir iv m7 olur.`,ca:`${nm(a)}: Lidyen dominant · ${nm(b)}: İyonyen.`};}
 if(type.startsWith('geçiş')){const [a,b]=chs;return{ne:`Geçiş akoru: ${nm(a)} bası yarım ses yükselterek ${nm(b)} akoruna bağlar.`,ku:`dim7 aslında köksüz bir 7b9; ${nm(b)} akorunun dominantı gibi davranır.`,ca:`${nm(a)}: tam-yarım azaltılmış dizi. Kısa geçer, 3 perde arayla aynı şekli kaydırabilirsin.`};}
 return{ne:'',ku:'',ca:''};}
function buildSteps(A){const st=[];let k=0;const cads=A.cad.slice().sort((a,b)=>a.k0-b.k0);
 while(k<A.ev.length){const cd=cads.find(c=>c.k0==k);
  if(cd){st.push({k0:cd.k0,k1:cd.k1,type:cd.type,t:cd.t,m:cd.m});k=cd.k1+(cd.type=='ii–V'?1:1);if(cd.type=='V–I'||cd.type.startsWith('subV')||cd.type.startsWith('backdoor')||cd.type.startsWith('geçiş')||cd.type.startsWith('V7'))k=cd.k1;if(k<=cd.k0)k=cd.k0+1;continue;}
  let q=k;while(q+1<A.ev.length&&nm(A.ev[q+1].c)==nm(A.ev[k].c)&&!cads.find(c=>c.k0==q+1))q++;
  const bars=((A.ev[q+1]?A.ev[q+1].i:A.bars.length*4)-A.ev[k].i)/4;
  st.push({k0:k,k1:q,type:bars>=3?'modal':'tek',t:A.lk[k].t,m:A.lk[k].m,bars});k=q+1;}
 const seen={},out=[];st.forEach(s=>{const key=A.ev.slice(s.k0,s.k1+1).map(e=>nm(e.c)).join('-')+s.type;const b0=(A.ev[s.k0].i>>2)+1,b1=(A.ev[s.k1].i>>2)+1;
  if(seen[key]){seen[key].at.push(b0);return}s.at=[b0];s.b0=b0;s.b1=b1;seen[key]=s;out.push(s);});return out;}
function renderGuide2(){const A=GA,keys=[],kix=k=>{const s=k.t+k.m;let i=keys.indexOf(s);if(i<0){keys.push(s);i=keys.length-1;}return i%KB.length;};
 const idx={};A.ev.forEach((e,k)=>idx[e.i]=k);const secs=secLetters(STDF[GSEL]);let html='',prevK=null;
 for(let b=0;b<A.bars.length;b++){let blocks='',j=0;const bar=A.bars[b];let kBar=null;
  while(j<4){let c=bar[j],k;if(c){k=idx[b*4+j];}else{let q=b*4+j;while(q>=0&&idx[q]==null)q--;k=q>=0?idx[q]:0;c=A.ev[k].c;}
   let w=1;while(j+w<4&&!bar[j+w])w++;const rl=roleOf(A,k),col=RC[rl],cont=!bar[j];kBar=kBar||A.lk[k];
   blocks+=`<div class="blk" data-k="${k}" style="flex-grow:${w};flex-basis:0;border-color:${col[0]};background:${col[1]};${cont?'opacity:.55':''}"><span class="n" style="color:${col[0]}">${esc(cont?'%':nm(c))}</span><span class="r">${esc(cont?'':roman(c,A.lk[k]))}</span></div>`;j+=w;}
  const lk=kBar,ks=lk.t+lk.m,ch=ks!==prevK;prevK=ks;
  html+=`<div class="gb"><div class="gbn">${secs[b]?`<b>${secs[b]}</b>`:''}${b+1}</div><div class="gbc">${blocks}</div><div class="gk" style="background:${KB[kix(lk)]}">${ch?esc(keyName(lk)):''}</div></div>`;}
 $('gmap').innerHTML=html;
 const S=buildSteps(A);let last=null,sh='';
 S.forEach((s,si)=>{const lk=A.lk[s.k0],kk=lk.t+lk.m;if(kk!==last){sh+=`<div class="kc">${last?'Ton değişiyor → ':'Başlangıç tonu: '}${esc(keyName(lk))}</div>`;last=kk;}
  const chs=A.ev.slice(s.k0,s.k1+1).map(e=>e.c);let tx,ty,tc;
  if(s.type=='modal'){const c=chs[0];tx={ne:`${s.bars} ölçü boyunca tek akor: ${nm(c)}. Burada akorlar yol almıyor; bir “alan” var.`,ku:`Gerilim–çözülme yerine renk ve groove. Dinleyici, senin dizinin içinde ne yaptığını duyar.`,ca:`${nm(c)}: ${MODEL[modeShort(c,lk,A.rl[s.k0])]} dizisi. Küçük bir motif kur, onu kaydırarak ve ritmini değiştirerek geliştir.`};ty='Modal alan';tc='rk';}
  else if(s.type=='tek'){const c=chs[0],rl=roleOf(A,s.k0);tx={ne:`${nm(c)}: ${N[0]?'':''}${roman(c,lk)}. ${rl=='ev'?'Dinlenme noktası.':rl=='hz'?'Hazırlık: bir sonraki adımın kapısı.':rl=='gr'?'Gerilim: bir yere çekiyor.':'Tonun dışından gelen bir renk.'}`,ku:rl=='rk'?`Bu akor ${keyName(lk)} tonunun içinde değil; o yüzden kulağa “başka bir ışık” gibi gelir.`:`${keyName(lk)} tonunun kendi akoru; tanıdık ve sağlam duyulur.`,ca:`${nm(c)}: ${MODEL[modeShort(c,lk,A.rl[s.k0])]}.`};ty=rl=='ev'?'Ev':rl=='hz'?'Hazırlık':rl=='gr'?'Gerilim':'Renk';tc=rl;}
  else{tx=stepText(s.type,chs,s.t,s.m,A,s.k0);ty=s.type.split(' (')[0]+' → '+nn(s.t)+(s.m=='min'?'m':'');tc=s.type.startsWith('ii–V–I')||s.type=='V–I'?'ev':s.type=='ii–V'?'hz':s.type.startsWith('subV')||s.type.startsWith('backdoor')?'rk':'gr';}
  const at=s.at.length>1?' · parçada '+s.at.length+' kez ('+s.at.slice(0,6).join(', ')+'. ölçüler)':'';
  sh+=`<div class="stp" id="st${si}" data-k0="${s.k0}" data-k1="${s.k1}"><div class="hd"><span class="ty" style="color:${RC[tc][0]};background:${RC[tc][1]}">${esc(ty)}</span><span class="sub">${s.b0==s.b1?s.b0+'. ölçü':s.b0+'–'+s.b1+'. ölçü'}${esc(at)}</span></div>
  <div class="chs">${chs.map((c,q)=>{if(q>0&&nm(chs[q-1])==nm(c))return '';const r=RC[roleOf(A,s.k0+q)];return `<span style="color:${r[0]};background:${r[1]};border-color:${r[0]}">${esc(nm(c))}</span>`}).join('')}</div>
  <p><i>Ne oluyor:</i> ${esc(tx.ne)}</p><p><i>Kulağına:</i> ${esc(tx.ku)}</p><p><i>Ne çalacaksın:</i> ${esc(tx.ca)}</p>
  <button data-ps="${s.k0}:${s.k1}">▶ Bu kısmı çal</button></div>`;});
 $('gsteps').innerHTML=sh;}
$('gmap').onclick=e=>{const b=e.target.closest('.blk');if(!b)return;const k=+b.dataset.k,c=GA.ev[k].c;strum(getF(c));document.querySelectorAll('.blk.on').forEach(x=>x.classList.remove('on'));b.classList.add('on');
 const st=[...document.querySelectorAll('.stp')].find(x=>k>=+x.dataset.k0&&k<=+x.dataset.k1);if(st)st.scrollIntoView({behavior:'smooth',block:'center'});};
// “▶ Bu kısmı çal”: o kısım üst çubuktaki katmanlarla çalar; ⏸ / boşluk durdurur
$('gsteps').onclick=e=>{const b=e.target.closest('[data-ps]');if(!b)return;const [k0,k1]=b.dataset.ps.split(':').map(Number),i0=GA.ev[k0].i&~3,nx=GA.ev[k1+1],i1=nx?Math.max(nx.i,(GA.ev[k1].i&~3)+4):GA.bars.length*4;
 tbStopAll();GPOS=i0;gplay(i0,{to:i1});};
