const STDF=['A8A8B8C8','A8B8','A8B8','A8A8B8C12','A8B8','A8A8B8A8','A8A8B8A8','A8A8B8A8','A8A8B8A8','A12','A12','A8A8B8A8','A8A8B16A8','A12','A8B8','A4B4C4A4','A8B8A8C8','A8B8A8C8','A8A8','A16A16B16A16'];
const STDN=[
'Bütün parça iki ii–V–I’den oluşur: Bb majöre (Cm7–F7–Bbmaj7) ve relatif minörü G minöre (Am7b5–D7–Gm). Ebmaj7, iki ton arasında köprü olan bVI. Relatif majör–minör arasında gidip gelmeyi öğretir.',
'16 ölçü. C minörde başlar, ortada Db majöre (bII, Napoliten bölge) bir ii–V ile kısa bir modülasyon yapar, minör ii–V ile geri döner.',
'Diatonik 5’li çemberin en temiz örneği: vi–ii–V–I–IV–viiø–III7–vi. Her akor bir öncekinin dörtlü üstü.',
'36 ölçü. Her bölüm dörtlü yukarı giden akorlarla başka bir tona ii–V ile kayar: Ab → C, Eb → G, köprüde G → E. Modülasyonun ders kitabı.',
'16 ölçü minör. i, iv ve minör ii–V; Am6 melodik minör rengi verir. Blues ile Doryen’i karıştırarak doğaçlanır.',
'AABA 32. Karakteristik akor II7#11 (D7#11): Lidyen dominant. Köprü IV’e (F) gider, sonra ii–V ile döner.',
'AABA 32. ii–V’ler bir tam ses yukarı sekanslanır (Dm7–G7, Em7–A7), sonra yarım ses inen ii–V’lerle (Am7–D7, Abm7–Db7) C’ye iner.',
'AABA 32 ballad. I’den IV’e ii–V ile gider (Bbm7–Eb7 → Abmaj7), sonra ivm7–bVII7 (Abm7–Db7, “backdoor”) ile toniğe döner.',
'Modal: 16 ölçü D Doryen, 8 ölçü Eb Doryen (yarım ses yukarı), 8 ölçü yine D Doryen. Akor değil mod düşün; aynı dizide motif geliştir.',
'12 ölçü caz blues: I7–IV7–I7, sonra VI7 üzerinden ii–V’ler ve turnaround. Blues dizisi ile bebop dilini karıştır.',
'12 ölçü minör blues: i–iv–i, sonra bVI7–V7–i. bVI7’den V7’ye yarım ses iniş çok karakteristik.',
'AABA 32 “rhythm changes”. A: I–VI7–ii–V döngüsü hızla döner; köprü III7–VI7–II7–V7 dominant zinciri, her biri 2 ölçü.',
'AABA 40, köprü 16 ölçü. A bölümünde I–II7–ii–bII7 (tritone sub ile toniğe dönüş); köprü uzak bir tona, bII maj7’ye (Gbmaj7) gider.',
'12 ölçü. Cm(maj7)’den F majöre, sonra Eb’e ve Db’ye inen ii–V’ler: tonal merkezler tam ses aşağı kayar.',
'16 ölçü. Aynı ii–V–I üç kez, her seferinde bir tam ses aşağı: D, C, Bb. ii–V–I’yi üç tonda birden çalışmak için ideal.',
'16 ölçü modal funk: F Doryen, Db7 (Lidyen dominant), D Doryen. Az akor, çok groove; acid jazz tarzı için birebir.',
'32 ölçü. Imaj7’den vi’ye minör ii–V (Dm7b5–G7–Cm), IV–bVII7 “backdoor” (Abmaj7–Db7 → Eb) ve klasik ii–V’ler.',
'32 ölçü. IV’ten başlar (Cmaj7), ivm7–bVII7 (Cm7–F7) backdoor ile I’e (G) gelir; ikinci yarıda ii–V zincirleri.',
'C minör line cliché: iç ses C–B–Bb–A diye yarım yarım iner, sonra bVI–iv–iiø–V ile döner.',
'Hicaz rengi: C7b9 üzerinde 12 ölçü askı (F minörün V’i, Frijyen dominant), sonra Fm’e çözülme; köprü F7–Bb7–Eb7–Ab dominant zinciri.'];
const MODEN={maj:['İyon','Dor','Fri','Lid','Mix','Aeol','Lok'],min:['Dor','Lok♮2','İyon','Dor','Hicaz','Lid','Mix']};
const MODEL={'İyon':'İyonyen','Dor':'Doryen','Fri':'Frijyen','Lid':'Lidyen','Mix':'Miksolidyen','Aeol':'Aeolyen','Lok':'Lokriyen','Lok♮2':'Lokriyen ♮2','Hicaz':'Frijyen dominant (Hicaz)','LidDom':'Lidyen dominant','Alt':'Altere','MelMin':'Melodik minör','Dim':'Tam-yarım azaltılmış'};
let GSEL=0,GA=null,GT=null;
function analyze(bars,K0){const ev=[];bars.forEach((b,k)=>b.forEach((c,j)=>{if(c)ev.push({i:k*4+j,c})}));
 const cad=[],lk=ev.map(()=>null),rl=ev.map(()=>null),f=x=>fam(x);
 for(let k=0;k<ev.length;k++){const a=ev[k].c,b=ev[k+1]&&ev[k+1].c,c=ev[k+2]&&ev[k+2].c;if(!b)continue;
  if((f(a)=='min'||f(a)=='hd')&&f(b)=='dom'&&b.r==md(a.r+5)){const res=!!(c&&c.r==md(b.r+5)&&f(c)!='dom'&&f(c)!='dim');const t=md(b.r+5),m=res?((f(c)=='min'||f(c)=='hd')?'min':'maj'):(f(a)=='hd'?'min':'maj');
   cad.push({k0:k,k1:res?k+2:k+1,type:res?'ii–V–I':'ii–V',t,m});lk[k]=lk[k+1]={t,m};rl[k]='ii';rl[k+1]='V';if(res){lk[k+2]={t,m};rl[k+2]='I';k+=1;}continue;}
  if(f(a)=='dom'&&b.r==md(a.r+5)&&f(b)!='dim'){const m=(f(b)=='min'||f(b)=='hd')?'min':'maj';cad.push({k0:k,k1:k+1,type:f(b)=='dom'?'V7→V7 zinciri':'V–I',t:b.r,m});if(!lk[k])lk[k]={t:b.r,m};if(!rl[k])rl[k]='V';continue;}
  if(f(a)=='dom'&&b.r==md(a.r-1)){cad.push({k0:k,k1:k+1,type:'subV (tritone)',t:b.r,m:(f(b)=='min'||f(b)=='hd')?'min':'maj'});rl[k]='subV';continue;}
  if(f(a)=='dom'&&b.r==md(a.r+2)&&f(b)=='maj'){cad.push({k0:k,k1:k+1,type:'backdoor (bVII7)',t:b.r,m:'maj'});rl[k]='bd';continue;}
  if(f(a)=='dim'&&b.r==md(a.r+1)){cad.push({k0:k,k1:k+1,type:'geçiş dim7',t:b.r,m:'maj'});rl[k]='dim';}}
 let cur=K0;for(let k=0;k<ev.length;k++){if(lk[k]){cur=lk[k];continue;}const c=ev[k].c;if(dia(c,cur.m,cur.t)>=0){lk[k]=cur;continue;}
  let nx=null;for(let q=k+1;q<ev.length&&q<k+3;q++)if(lk[q]){nx=lk[q];break;}if(nx&&dia(c,nx.m,nx.t)>=0){lk[k]=nx;continue;}
  if(dia(c,K0.m,K0.t)>=0){lk[k]=K0;continue;}lk[k]=cur;}
 return{ev,cad,lk,rl};}
function modeShort(c,lk,role){if(c.q=='7alt'||c.q=='7#9')return 'Alt';if(c.q=='7#11')return 'LidDom';if(c.q=='m6'||c.q=='m(maj7)')return 'MelMin';if(c.q=='dim7')return 'Dim';
 if(role=='subV'||role=='bd')return 'LidDom';
 if(role=='ii')return fam(c)=='hd'?'Lok♮2':'Dor';if(role=='V')return lk.m=='min'?'Hicaz':'Mix';if(role=='I')return lk.m=='min'?'Dor':'İyon';
 const j=dia(c,lk.m,lk.t);if(j>=0)return MODEN[lk.m][j];
 const f=fam(c);if(f=='dom')return 'Mix';if(f=='hd')return 'Lok♮2';if(f=='min')return 'Dor';if(f=='maj')return 'Lid';return 'Dim';}
function secLetters(form){const out={};let bar=0;(form.match(/[A-Z]\d+/g)||[]).forEach(x=>{out[bar]=x[0];bar+=+x.slice(1);});return out;}
function guideRow(A,bars,k0,n,lastRow,secs){const W=400,H=196,L=54,bw=(W-L-4)/BPR,ww=bw/4,fs=BPR==2?14:11;let s='';const idx={};A.ev.forEach((e,k)=>idx[e.i]=k);
 if(GT!=null){const r0=k0*4;if(GT>=r0&&GT<r0+n*4){const k=GT-r0,x=L+Math.floor(k/4)*bw+(k%4)*ww;s+=`<rect x="${x+1}" y="2" width="${ww-2}" height="${H-4}" rx="5" fill="none" style="stroke:var(--blue)" stroke-width="2.5"/>`;}}
 const end=L+bw*n;for(let j=0;j<5;j++)s+=`<line x1="2" y1="${80+j*8}" x2="${end}" y2="${80+j*8}" style="stroke:var(--mute)" stroke-width="0.8"/>`;
 s+=`<text x="2" y="118" style="fill:var(--ink);font:44px serif">𝄞</text>`;
 if(k0==0)s+=`<text x="42" y="95" text-anchor="middle" style="fill:var(--ink);font:700 17px serif">4</text><text x="42" y="111" text-anchor="middle" style="fill:var(--ink);font:700 17px serif">4</text>`;
 for(let k=0;k<n;k++){const bx=L+k*bw,bar=k0+k;
  if(secs[bar])s+=`<rect x="${bx+2}" y="56" width="16" height="16" rx="3" fill="none" style="stroke:var(--ink)"/><text x="${bx+10}" y="68" text-anchor="middle" style="fill:var(--ink);font:700 12px Times New Roman">${secs[bar]}</text>`;
  s+=`<text x="${bx+(secs[bar]?22:2)}" y="68" style="fill:var(--mute);font:10px Times New Roman">${bar+1}</text>`;
  for(let j=0;j<4;j++){const i=bar*4+j,x0=bx+j*ww,cx=x0+ww/2,c=bars[bar]&&bars[bar][j];
   s+=`<line x1="${cx-4}" y1="100" x2="${cx+4}" y2="92" style="stroke:var(--mute)" stroke-width="2.5" stroke-linecap="round"/>`;
   if(c){const e=idx[i],lk=A.lk[e],pl=e>0?A.lk[e-1]:null;
    if(!pl||pl.t!=lk.t||pl.m!=lk.m)s+=`<text x="${x0+2}" y="14" style="fill:var(--blue);font:600 10px Times New Roman">→ ${esc(nn(lk.t)+(lk.m=='min'?'m':''))}</text>`;
    s+=`<text x="${x0+2}" y="38" style="fill:var(--ink);font:700 ${fs}px Times New Roman,serif">${esc(nm(c))}</text>`;
    s+=`<text x="${x0+2}" y="134" style="fill:var(--red);font:600 11px Times New Roman">${esc(roman(c,lk))}</text><text x="${x0+2}" y="147" style="fill:var(--mute);font:10px Times New Roman">${esc(modeShort(c,lk,A.rl[e]))}</text>`;
    s+=`<rect class="gh" data-gi="${i}" x="${x0}" y="0" width="${ww}" height="150" fill="transparent" style="cursor:pointer"/>`;}}
  s+=`<line x1="${bx+bw}" y1="80" x2="${bx+bw}" y2="112" style="stroke:var(--ink)" stroke-width="${lastRow&&k==n-1?3:1}"/>`;}
 const xOf=i=>{const b=i>>2,j=i&3;return L+(b-k0)*bw+j*ww+4;};
 A.cad.forEach((cd,q)=>{const i0=A.ev[cd.k0].i,i1=A.ev[cd.k1].i,r0=k0*4,r1=(k0+n)*4;if(i0>=r1||i1<r0)return;
  const lv=q%2,y=158+lv*18,x1=i0>=r0?xOf(i0):L,x2=i1<r1?xOf(i1)+18:end-2;
  s+=`<path d="M${x1} ${y-5} V${y} H${x2} V${y-5}" fill="none" style="stroke:var(--blue)" stroke-width="1.5"/>`;
  if(i0>=r0)s+=`<text x="${x1}" y="${y+11}" style="fill:var(--blue);font:600 9.5px Times New Roman">${esc(cd.type.split(' ')[0]+' → '+nn(cd.t)+(cd.m=='min'?'m':''))}</text>`;});
 return `<svg viewBox="0 0 400 ${H}" role="img" aria-label="Kılavuz ölçü ${k0+1}–${k0+n}">${s}</svg>`;}
function renderGuide(){GKEY={t:parseInt(STD[GSEL][1]),m:STD[GSEL][1].replace(/\d+/,'')};try{renderGuide0();}finally{GKEY=null;}}
function renderGuide0(){$('glist').innerHTML=STD.map((x,k)=>`<button data-g="${k}" class="${k==GSEL?'on':''}">${esc(x[0])}</button>`).join('');
 const x=STD[GSEL],K0={t:parseInt(x[1]),m:x[1].replace(/\d+/,'')},bars=parseChart(x[2]);GA=analyze(bars,K0);GA.bars=bars;GA.K0=K0;gLayers();
 $('gtitle').textContent=x[0]+' · '+nn(K0.t)+' '+MN[K0.m]+' · '+STDF[GSEL].replace(/(\d+)/g,'$1 ').trim().replace(/ /g,' ')+' ('+bars.length+' ölçü)';
 $('gintro').textContent=STDN[GSEL];
 const secs=secLetters(STDF[GSEL]),rows=[];for(let k=0;k<bars.length;k+=BPR)rows.push(guideRow(GA,bars,k,Math.min(BPR,bars.length-k),k+BPR>=bars.length,secs));$('gsheet').innerHTML=rows.join('');
 const centers=[];GA.cad.forEach(c=>{const s=nn(c.t)+' '+MN[c.m];if(!centers.includes(s))centers.push(s);});
 const seen={},list=[];GA.cad.forEach(cd=>{const ch=GA.ev.slice(cd.k0,cd.k1+1).map(e=>e.c),key=ch.map(nm).join('-')+cd.type;if(seen[key]){seen[key].n++;return}
  const o={cd,ch,n:1,bar0:(GA.ev[cd.k0].i>>2)+1,bar1:(GA.ev[cd.k1].i>>2)+1};seen[key]=o;list.push(o);});
 const g3=GA.ev.slice(0,16).map(e=>nn(e.c.r+Q[e.c.q].iv[1]));
 renderGuide2();renderGpart();}
let GTM=null;
function gstop(){GTM=null;if(SY&&SY.o.g)synthStop();GT=null;if(!$('pageG').hidden)renderGuide();}
$('glist').onclick=e=>{const b=e.target.closest('[data-g]');if(!b)return;GSEL=+b.dataset.g;GPOS=0;gstop();renderGuide();syncListen();};
$('gsheet').onclick=e=>{const h=e.target.closest('.gh');if(!h)return;const i=+h.dataset.gi,c=GA.bars[i>>2][i&3];if(c)strum(getF(c));};
function gload(){return stdOpenCopy(GSEL);}
$('gopen').onclick=()=>{gstop();const had=gload();location.hash='akorlar';window.scrollTo(0,0);msg(STD[GSEL][0]+(had?': Şarkılarım’daki kopyan açıldı.':' Şarkılarım’a eklendi. Akorlara dokunup değiştirerek kendi versiyonunu yap; Solo’da üzerine çal.'));};

// ---- Katmanlar: Akorlar / Bas (yürüyen bas) / Melodi (kılavuz sesler) — nota + tab
let GV='c';try{GV=localStorage.getItem('akorGV')||'c'}catch(e){}
function gLayers(){if(GA.C)return;const C=[];GA.bars.forEach(b=>b.forEach(c=>C.push(c||null)));GA.C=C;GA.nb=GA.bars.length;GA.bass=walkBass(C);GA.mel=guideLine(C);}
const gBars=()=>$('gpart').clientWidth<620?2:4;
function renderGpart(){if(!GA)return;gLayers();
 $('gseg').querySelectorAll('[data-v]').forEach(b=>{const on=b.dataset.v==GV;b.classList.toggle('on',on);b.setAttribute('aria-selected',String(on));});
 $('ghint').textContent=GV=='c'?'Her kutu bir vuruş. Dokun: akoru dinle. Çift tıkla: oradan çalar.':
  GV=='b'?'Yürüyen bas: akor değişiminde kök, arada 3’lü–5’li–7’li, değişimden hemen önce yarım ses yaklaşma. Üstte nota (bas anahtarı, bir oktav yukarı yazılır), altta 4 telli bas tabı.':
  'Kılavuz-ses melodisi: her akorun 3’lüsü ya da 7’lisi, bir öncekine en yakın olanı. Doğaçlamanın iskeletidir; parçanın kendi bestelenmiş melodisi değil. Üstte nota, altta gitar tabı.';
 const box=$('gpart');box.className='trsheet'+(GV=='c'?'':' score');
 if(GV=='c'){box.innerHTML=chordGrid(GA.C,GA.nb,{now:GT==null?GPOS:GT});tbPaint();return}
 const n=gBars(),o={kind:GV=='b'?'bass':'mel',K:GA.K0,bars:n,chords:j=>GA.C[j]};let html='';
 for(let k=0;k<GA.nb;k+=n)html+=scoreRow(GV=='b'?GA.bass:GA.mel,k,Math.min(n,GA.nb-k),o).svg;box.innerHTML=html;scorePH(box,GT!=null?GT:GPOS);tbPaint();}
$('gseg').onclick=e=>{const b=e.target.closest('[data-v]');if(!b)return;GV=b.dataset.v;try{localStorage.setItem('akorGV',GV)}catch(x){}renderGpart();};
new ResizeObserver(()=>{if(GA&&GV!='c'&&!$('pageG').hidden){const n=gBars();if(n!=gBars.last){gBars.last=n;renderGpart();}}}).observe($('gpart'));
function gMark(j){const box=$('gpart');let el=null;
 if(GV=='c'){box.querySelectorAll('.now').forEach(b=>b.classList.remove('now'));el=j>=0?box.querySelector(`[data-j="${j}"]`):null;if(el)el.classList.add('now');el=el&&el.closest('.trbar');}
 else el=scorePH(box,j);return el;}
function gBeatOf(e){const sv=e.target.closest('svg[data-k0]');if(sv&&GV!='c')return scoreBeatAt(sv,e);const b=e.target.closest('[data-j]');return b?+b.dataset.j:-1;}
// Tek dokunuş: konum oraya (çalıyorsa oradan devam); akor ızgarasında akoru da dinletir
$('gpart').onclick=e=>{if(!GA)return;const j=gBeatOf(e);if(j<0)return;if(tbPlaying()){tbSeek(j);return}
 GPOS=j;gMark(j);if(GV=='c'){const c=fillC(GA.C)[j];if(c)strum(getF(c));}};
// x: {to, count, onDone} — döngü ve “Bu kısmı çal” için
function gplay(from,x){if(!GA)return;x=x||{};gLayers();if(!AU.paused)AU.pause();const bars=GA.bars,secs=secLetters(STDF[GSEL]);
 synthPlay({g:1,C:GA.C,nb:GA.nb,bass:GA.bass,mel:GA.mel,from:from||0,to:x.to,count:x.count,bpm:+$('bpm').value,parts:partsOf('l'),
  onBeat:j=>{GT=j;GPOS=j;GTM=1;if(!$('pageG').hidden&&!TB.drag)follow(gMark(j));
   if($('gsheet').offsetParent){GKEY=GA.K0;const rows=[];for(let k=0;k<bars.length;k+=BPR)rows.push(guideRow(GA,bars,k,Math.min(BPR,bars.length-k),k+BPR>=bars.length,secs));GKEY=null;$('gsheet').innerHTML=rows.join('');}},
  onEnd:fin=>{GT=null;GTM=null;if(fin&&x.onDone){x.onDone();return}gMark(GPOS);}});}
