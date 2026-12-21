function box(fr){const p=fr.filter(x=>x>0),mx=p.length?Math.max(...p):0,mn=p.length?Math.min(...p):1,b=mx<=4?1:mn;let s='';
 for(let i=0;i<6;i++)s+=`<line x1="${25+i*20}" y1="34" x2="${25+i*20}" y2="174" style="stroke:var(--mute)"/>`;
 for(let j=0;j<6;j++)s+=`<line x1="25" y1="${34+j*28}" x2="125" y2="${34+j*28}" style="stroke:var(--mute)" stroke-width="${j==0&&b==1?4:1}"/>`;
 if(b>1)s+=`<text x="16" y="52" text-anchor="end" style="fill:var(--mute);font:13px Times New Roman">${b}</text>`;
 fr.forEach((v,i)=>{const x=25+i*20;
  if(v==null)s+=`<text x="${x}" y="26" text-anchor="middle" style="fill:var(--mute);font:14px Times New Roman">×</text>`;
  else if(v==0)s+=`<circle cx="${x}" cy="21" r="5" fill="none" style="stroke:var(--mute)"/>`;
  else s+=`<circle cx="${x}" cy="${34+(v-b+0.5)*28}" r="8" style="fill:var(--ink)"/>`;});
 return s;}

const gi=i=>{const b=B()[i>>2];return b?b[i&3]:null};
function si(i,c){while(B().length<=(i>>2))B().push(EB());B()[i>>2][i&3]=c;}
const total=()=>B().length*4;
function prevOf(i){for(let j=i-1;j>=0;j--)if(gi(j))return{i:j,c:gi(j)};return null}
function nextOf(i){for(let j=i+1;j<total();j++)if(gi(j))return{i:j,c:gi(j)};return null}
function firstOf(){for(let j=0;j<total();j++)if(gi(j))return{i:j,c:gi(j)};return null}
function tidy(){const b=B();if(!b.length)b.push(EB());if(b[b.length-1].some(Boolean))b.push(EB());
 while(b.length>1&&!b[b.length-1].some(Boolean)&&!b[b.length-2].some(Boolean))b.pop();if(SEL>=total())SEL=total()-1;if(SEL<0)SEL=0;}
const where=i=>(Math.floor(i/4)+1)+'. ölçü, '+(i%4+1)+'. vuruş';
function cleanC(c){if(!c||!Q[c.q]||N[md(+c.r)]==null)return null;const o={r:md(+c.r),q:c.q};
 if(Array.isArray(c.f)&&c.f.length==6)o.f=c.f.map(x=>x==null?null:Math.max(0,Math.min(MAXF,Math.round(+x))));return o}
function cleanSolo(a){if(!Array.isArray(a))return null;const o=[];for(const e of a.slice(0,20000)){const t=Math.round(+e.t),d=Math.round(+e.d),m=Math.round(+e.m);if(t>=0&&t<6400&&d>=1&&d<=16&&m>=OS[0]&&m<=OS[5]+MAXF)o.push({t,d,m});}return o.length?o.sort((x,y)=>x.t-y.t):null}
// Notalar {t,d,m} (16'lık; kesirli olabilir: triyole, 32'lik) + isteğe bağlı a:'h'|'p'|'s' (hammer/pull/slide), ch:[alt sesler] (melodi içi akor)
const r3=x=>Math.round(x*1000)/1000;
function cleanNotes(a,lo,hi){if(!Array.isArray(a))return null;const o=[];for(const e of a.slice(0,20000)){const t=r3(+e.t),d=Math.min(64,r3(+e.d)),m=Math.round(+e.m);if(!(t>=0&&t<6400&&d>=0.25&&m>=lo&&m<=hi))continue;
  const n={t,d,m};if(e.v!=null&&+e.v>=0&&+e.v<=1)n.v=Math.round(+e.v*100)/100;if(e.o!=null&&Math.abs(+e.o)<2)n.o=Math.round(+e.o*100)/100;if(+e.l>0&&+e.l<=64)n.l=Math.round(+e.l*100)/100;if(e.a==='h'||e.a==='p'||e.a==='s')n.a=e.a;if(Array.isArray(e.ch)){const ch=e.ch.map(x=>Math.round(+x)).filter(x=>x>=lo&&x<m).slice(0,4);if(ch.length)n.ch=ch;}o.push(n);}
 return o.length?o.sort((x,y)=>x.t-y.t):null}
function fromDoc(id,v){const s={id,title:String(v.title||'Adsız').slice(0,80),K:{t:md(+(v.K&&v.K.t)||0),m:v.K&&v.K.m=='maj'?'maj':'min'},B:[],updated:+v.updated||0};
 const so=cleanSolo(v.solo);if(so)s.solo=so;const ml=cleanNotes(v.mel,24,100),bs=cleanNotes(v.bass,16,72);if(ml)s.mel=ml;if(bs)s.bass=bs;if(+v.bpm>=40&&+v.bpm<=260)s.bpm=Math.round(+v.bpm);if(v.src&&typeof v.src=='object'){const r=v.src;s.src={file:String(r.file||'').slice(0,120),stem:String(r.stem||'').slice(0,20)};if(+r.tv>0&&+r.tv<100)s.src.tv=+r.tv;
  if(/^[0-9a-f]{12}$/.test(r.id))s.src.id=r.id;if(typeof r.audio=='string'&&/^\/api\/audio\/[0-9a-f]{12}$/.test(r.audio))s.src.audio=r.audio;
  if(Array.isArray(r.beats)){const b=r.beats.slice(0,6400).map(Number);if(b.every(isFinite))s.src.beats=b;}}
 if(Array.isArray(v.ev)){const nb=Math.max(1,Math.min(400,+v.nb||1));for(let k=0;k<nb;k++)s.B.push(EB());
  v.ev.forEach(e=>{const c=cleanC(e),i=Math.floor(+e.i);if(c&&i>=0&&i<1600){while(s.B.length<=(i>>2))s.B.push(EB());s.B[i>>2][i&3]=c;}});}
 else if(Array.isArray(v.P))s.B=v.P.map(cleanC).filter(Boolean).map(c=>[c,null,null,null]);
 if(!s.B.length)s.B.push(EB());return s;}
function toDoc(s){const ev=[];s.B.forEach((b,k)=>b.forEach((c,j)=>{if(c){const e={i:k*4+j,r:c.r,q:c.q};if(c.f)e.f=c.f;ev.push(e)}}));
 const o={id:s.id,title:s.title,K:{t:s.K.t,m:s.K.m},ev,nb:s.B.length,updated:s.updated,v:3};if(s.solo)o.solo=s.solo;if(s.mel)o.mel=s.mel;if(s.bass)o.bass=s.bass;if(s.bpm)o.bpm=s.bpm;if(s.src)o.src=s.src;return o;}

function staffRow(k0,n,lastRow){
 const W=400,H=166,L=54,bw=(W-L-4)/BPR,ww=bw/4,yOf=p=>102-(p-30)*4,fs=BPR==2?14:11;let s='',btns='';
 for(let k=0;k<n;k++)for(let j=0;j<4;j++){const i=(k0+k)*4+j,x=L+k*bw+j*ww;
  if(i==SEL)s+=`<rect x="${x+1}" y="2" width="${ww-2}" height="${H-4}" rx="5" style="fill:var(--redbg)"/>`;
  if(i==MOVE)s+=`<rect x="${x+1}" y="2" width="${ww-2}" height="${H-4}" rx="5" fill="none" style="stroke:var(--red)" stroke-dasharray="4 3" stroke-width="1.5"/>`;
  if(i==PLAY)s+=`<rect x="${x+1}" y="2" width="${ww-2}" height="${H-4}" rx="5" fill="none" style="stroke:var(--blue)" stroke-width="2.5"/>`;}
 const end=L+bw*n;
 for(let j=0;j<5;j++)s+=`<line x1="2" y1="${70+j*8}" x2="${end}" y2="${70+j*8}" style="stroke:var(--mute)" stroke-width="0.8"/>`;
 s+=`<text x="2" y="108" style="fill:var(--ink);font:44px serif">𝄞</text><line x1="2" y1="70" x2="2" y2="102" style="stroke:var(--ink)"/>`;
 if(k0==0)s+=`<text x="42" y="85" text-anchor="middle" style="fill:var(--ink);font:700 17px serif">4</text><text x="42" y="101" text-anchor="middle" style="fill:var(--ink);font:700 17px serif">4</text>`;
 for(let k=0;k<n;k++){const bx=L+k*bw,bar=k0+k;
  s+=`<text x="${bx+2}" y="64" style="fill:var(--mute);font:10px Times New Roman">${bar+1}</text>`;
  for(let j=0;j<4;j++){const i=bar*4+j,x0=bx+j*ww,cx=x0+ww/2,c=gi(i);
   if(!c)s+=`<line x1="${cx-4}" y1="90" x2="${cx+4}" y2="82" style="stroke:var(--mute)" stroke-width="2.5" stroke-linecap="round"/>`;
   else{s+=`<text x="${x0+2}" y="22" style="fill:${i==SEL?'var(--red)':'var(--ink)'};font:700 ${fs}px Times New Roman,serif">${esc(nm(c))}</text><text x="${x0+2}" y="38" style="fill:var(--mute);font:11px Times New Roman">${esc(roman(c))}</text>`;
    const fr=getF(c),ms=[...new Set(fr.map((v,q)=>v==null?null:OS[q]+v+12).filter(x=>x!=null))].sort((a,b)=>a-b);
    let pp=-99,psh=false,ai=0;
    ms.forEach(m=>{const nn=N[md(m)],li='CDEFGAB'.indexOf(nn[0]),acc=nn[1]||'',p=(Math.floor(m/12)-1)*7+li,y=yOf(p);
     const sh=(p-pp<=1)&&!psh,x=cx-2+(sh?9:0);pp=p;psh=sh;
     for(let q=28;q>=p;q-=2)s+=`<line x1="${x-8}" y1="${yOf(q)}" x2="${x+8}" y2="${yOf(q)}" style="stroke:var(--mute)"/>`;
     for(let q=40;q<=p;q+=2)s+=`<line x1="${x-8}" y1="${yOf(q)}" x2="${x+8}" y2="${yOf(q)}" style="stroke:var(--mute)"/>`;
     s+=`<ellipse cx="${x}" cy="${y}" rx="5" ry="3.5" transform="rotate(-20 ${x} ${y})" fill="none" style="stroke:var(--ink)" stroke-width="1.6"/>`;
     if(acc){const ax=cx-13-(ai%2)*7;ai++;s+=`<text x="${ax}" y="${y+4}" text-anchor="middle" style="fill:var(--ink);font:12px serif">${acc=='#'?'♯':'♭'}</text>`;}});
    const r=Math.min(9,ww/6.8),gap=2*r+3;
    [['del','−','var(--card)','var(--line)','var(--ink)',-gap],['sw','⇄','var(--bluebg)','var(--blue)','var(--blue)',0],['dup','+','var(--redbg)','var(--red)','var(--red)',gap]].forEach(([k,g,fl,st,tx,dx])=>{btns+=`<g class="btn" data-${k}="${i}"><circle cx="${cx+dx}" cy="152" r="${r}" style="fill:${fl};stroke:${st}"/><text x="${cx+dx}" y="${152+r*0.42}" text-anchor="middle" style="fill:${tx};font:600 ${r*1.3}px Times New Roman;pointer-events:none">${g}</text></g>`;});}
   s+=`<rect class="hit" data-i="${i}" x="${x0}" y="0" width="${ww}" height="${H-26}" fill="transparent"/>`;}
  s+=`<line x1="${bx+bw}" y1="70" x2="${bx+bw}" y2="102" style="stroke:var(--ink)" stroke-width="${lastRow&&k==n-1?3:1}"/>`;}
 return `<svg viewBox="0 0 400 ${H}" role="img" aria-label="Ölçü ${k0+1}–${k0+n}">${s}${btns}</svg>`;}
function renderSheet(){tidy();const nb=B().length,rows=[];
 for(let k=0;k<nb;k+=BPR)rows.push(staffRow(k,Math.min(BPR,nb-k),k+BPR>=nb));$('sheet').innerHTML=rows.join('');}

function sug(c){const r=c.r,f=fam(c),t=K().t,m=K().m,g=[];const it=itm;
 let a=[];
 if(f=='min')a.push(it([[r+5,'13']],'Bu akoru ii gibi kullan: ii → V'),it([[r+5,'9sus4']],'Askıda kal: çözülmeyen, modal his'));
 if(f=='hd')a.push(it([[r+5,'7b9']],'iiø → V7b9: minör ii–V'),it([[r+5,'7alt']],'Daha karanlık: altere dominant'));
 if(f=='dom'){const x1=it([[r+5,'maj9']],'V → I: majör çözülüş'),x2=it([[r+5,'m9']],'V → i: minör çözülüş');if(m=='min')a.push(x2,x1);else a.push(x1,x2);
  a.push(it([[r+2,'m7']],'Aldatmaca: V → vi'),it([[r+1,'maj7']],'Aldatmaca: V → bVI (Hicaz salınımı)'));}
 if(f=='maj')a.push(it([[r+5,'maj7#11']],'I → IV: dörtlüye açıl, Lidyen renk'),it([[r+9,'m9']],'I → vi: relatif minöre'),it([[r+2,'m9']],'I → ii: döngüye gir'));
 if(f=='dim')a.push(it([[r+1,'m9']],'dim7 yarım ses yukarı çözülür'),it([[r+1,'maj7']],'Majöre de çözülebilir'));
 g.push({t:'Doğal devam (5’li çember)',d:'Caz armonisinin çoğu, kökün dörtlü yukarı (beşli aşağı) gitmesiyle ilerler.',it:a});
 a=[];
 if(f=='min')a.push(it([[r+5,'13'],[r+10,'maj9']],'Majör ii–V–I: bu akor yeni bir tonun ii’si olur'),it([[r+5,'7b9'],[r+10,'m6/9']],'Minör renkli çözülüş'));
 if(f=='hd')a.push(it([[r+5,'7b9'],[r+10,'m6/9']],'Minör ii–V–i'));
 if(f=='maj'||f=='dom')a.push(it([[r+2,'m9'],[r+7,'13'],[r,c.q]],'ii–V ile bu akoru tonik yap'));
 g.push({t:'ii–V–I kur',d:'Herhangi bir akoru ii yapıp yeni bir tona kısa bir yolculuk yapabilirsin.',it:a});
 a=[];
 if(f=='dom')a.push(it([[r+6,'13']],'Tritone sub: aynı 3. ve 7. sesler, bas yarım ses kayar'),it([[r+6,'7#11']],'Tritone sub, Lidyen dominant rengiyle'));
 DIA[m].slice(0,4).forEach(([i],j)=>{const tg={r:md(t+i),q:DQ[m][j]};a.push(it([[tg.r+1,'7'],[tg.r,tg.q]],'Yarım ses üstten '+nm(tg)+' akoruna in'));});
 g.push({t:'Tritone sub ve yarım ses yaklaşım',d:'Bir hedefe yarım ses üstündeki dominantla gelmek, ii–V’nin en caz versiyonu.',it:a});
 a=[it([[r+1,c.q]],'Aynı şekli 1 perde yukarı kaydır'),it([[r-1,c.q]],'Aynı şekli 1 perde aşağı kaydır'),it([[r-1,'7#9']],'Yarım ses aşağıda dominant: senin Dm9 → C#7#9 hamlen'),it([[r+3,c.q]],'3 perde yukarı: aynı renk, yeni yer')];
 g.push({t:'Kromatik kaydırma',d:'Aynı akor şeklini perde perde kaydırmak (planing). Teoriden çok kulak işi; iç sesler paralel kayar.',it:a});
 a=[];
 if(f=='min')a.push(it([[r,'m(maj7)'],[r,'m7'],[r,'m6']],'My Funny Valentine klişesi: iç ses yarım yarım iner'),it([[r,'m(maj7)'],[r,'m7'],[r,'m6'],[r+5,'7']],'Klişe → IV7: Doryen çıkış'));
 if(f=='maj')a.push(it([[r,'6'],[r,'7'],[r+5,'maj7']],'I → I6 → I7 → IV: dörtlüye yürü'),it([[r,'maj7'],[r,'7#5'],[r,'6'],[r,'7']],'Yukarı çıkan klişe: 5’li yarım ses tırmanır'));
 if(a.length)g.push({t:'Line cliché',d:'Akor aynı kalır, içindeki tek bir ses yarım yarım yürür. En ucuz ve en etkili hüzün.',it:a});
 a=m=='maj'?[it([[t+5,'m7']],'iv m7: majörün içine minör hüzün'),it([[t+8,'maj7']],'bVI maj7: sinematik renk'),it([[t+10,'7']],'bVII7: “backdoor” dominant, I’e çözülür'),it([[t+3,'maj7']],'bIII maj7'),it([[t+2,'m7b5']],'iiø: minör ii–V ile majöre gel')]
 :[it([[t+5,'7']],'IV7: Doryen renk, hüzünlü ama aydınlık'),it([[t,'maj9']],'Pikardi: minör parçayı majörde bitir'),it([[t+1,'maj7']],'bII maj7: Napoliten / Frijyen renk'),it([[t+5,'m6']],'iv m6: melodik minör rengi')];
 g.push({t:'Ödünç akorlar (modal interchange)',d:'Paralel tondan akor ödünç almak: aynı kök, öteki modun rengi.',it:a});
 a=m=='min'?[it([[t,'m9'],[t+10,'6'],[t+8,'maj7'],[t+7,'7b9']],'Endülüs inişi: i → bVII → bVI → V'),it([[t+7,'7b9'],[t+8,'maj7'],[t+7,'7b9']],'Hicaz salınımı: V ile bVI arasında gidip gel')]
 :[it([[t,'7b9'],[t+1,'maj7'],[t,'7b9']],'Tonikte Hicaz: I7b9 ile bII arası')];
 if(f=='dom')a.push(it([[r,'7b9'],[r+1,'maj7']],'Bu dominanta Hicaz rengi ver'));
 g.push({t:'Hicaz ve Endülüs',d:'Türkü ve flamenko köprüsü: dominanttaki b9, Hicaz’ın artık ikilisini (b2 → 3) duyurur.',it:a});
 a=DIA[m].map(([i],j)=>it([[t+i,DQ[m][j]]],ROLE[m][j])).filter(x=>!(x.seq[0].r==r&&Q[x.seq[0].q].f==f));
 g.push({t:'Tonun kendi akorları',d:N[t]+' '+MN[m]+' tonunun 7 akoru'+(m=='min'?' (V harmonik minörden).':'.'),it:a});
 a=[];
 ['maj','min'].forEach(mm=>{for(let k=0;k<12;k++){if(k==t&&mm==m)continue;if(dia(c,mm,k)<0)continue;
  const kk={t:k,m:mm},rn=roman(c,kk),seq=mm=='maj'?[[k+7,'13'],[k,'maj9']]:[[k+7,'7b9'],[k,'m9']];
  const x=it(seq,N[k]+' '+MN[mm]+' tonunda '+rn+': V–I ile geç, ton değişsin');x.key=kk;x.lab=N[k]+' '+MN[mm]+' ('+rn+')';a.push(x);}});
 g.push({t:'Pivot: bu akor başka hangi tonlarda var',d:'Bir akor birden çok tonun içinde yaşar; onu kapı gibi kullanıp yeni tona geçersin (modülasyon).',it:a,pv:1});
 return g;}
function approach(n){const r=n.r,f=fam(n),mi=f=='min'||f=='hd';
 return [itm([[r+7,mi?'7b9':'13']],'Dominant: '+nm(n)+' akoruna 5’li yukarıdan çeker'),
  itm(mi?[[r+2,'m7b5'],[r+7,'7b9']]:[[r+2,'m9'],[r+7,'13']],(mi?'Minör':'Majör')+' ii–V ile '+nm(n)+' akoruna gel'),
  itm([[r+1,'7#11']],'Tritone sub: yarım ses üstten '+nm(n)+' akoruna iner'),
  itm([[r-1,'dim7']],'Yarım ses alttan dim7: kromatik çıkış'),
  itm([[r+1,n.q]],'Aynı şekil yarım ses üstten kayarak gelir'),
  itm([[r+7,'9sus4'],[r+7,'7b9']],'Sus → b9: gerilimi uzat, sonra bırak'),
  itm([[r+3,'7']],'Backdoor: bVII7 alttan, yumuşak bir gelişle'),
  itm([[r+5,mi?'m6':'maj7']],'Dörtlüden gel: plagal (“amin”) kadans')];}
function subs(c){const r=c.r,f=fam(c),k=K(),g=[];
 g.push({t:'Aynı akor, farklı renk',d:'Kök ve görev aynı kalır; sadece üst sesler değişir. En güvenli değişiklik.',it:FAMQ[f].filter(q=>q!=c.q).map(q=>itm([[r,q]],Q[q].d))});
 let a=[];
 if(f=='dom'){a.push(itm([[r+6,'13']],'Tritone sub: aynı 3. ve 7. ses, bas yarım ses kayarak iner'),itm([[r+1,'dim7']],'dim7 ikamesi: köksüz '+nm(c)+'b9 gibi tınlar'),itm([[r+7,'m7'],[r,c.q]],'ii–V’ye böl: önüne kendi ii’sini koy'),itm([[r-2,'7']],'Backdoor: aynı hedefe bVII7 ile alttan gel'),itm([[r,'7b9'],[r+6,'7#11']],'Gerilimi ikiye böl: önce b9, sonra tritone'));}
 if(f=='maj'){a.push(itm([[r+4,'m7']],'iii: toniğin 3 notası ortak, daha hüzünlü'),itm([[r+9,'m9']],'vi: relatif minör, aynı aile'),itm([[r+6,'m7b5']],'#ivø: Lidyen tonik, ii–V yerine çok caz'),itm([[r,'6/9']],'6/9: kapanışta en caz renk'));}
 if(f=='min'){a.push(itm([[r+3,'6']],'Göreli majör 6: notalar neredeyse aynı, ışık açılır'),itm([[r+8,'maj7']],'bVI maj7: aynı hüzün, daha sinematik'),itm([[r+5,'7']],'IV7: Doryen, bluesy'),itm([[r+5,'13'],[r,'m9']],'Kendi dominantını önüne ekle'));}
 if(f=='hd')a.push(itm([[r+3,'m6']],'iv m6: Bm7b5 ile Dm6 aynı notalar'),itm([[r-4,'9']],'Köksüz dominant 9: aynı notalar, daha parlak'),itm([[r,'m7']],'m7: gerilimi yumuşat'));
 if(f=='dim')a.push(itm([[r-4,'7b9']],'Köksüz 7b9: dim7 aslında bir dominant'),itm([[r+3,'dim7']],'Simetrik: 3 perde yukarı aynı akor'));
 g.push({t:'Fonksiyonel ikameler',d:'Aynı görevi yapan başka akorlar: dinleyici yolun aynı olduğunu hisseder ama manzara değişir.',it:a});
 const j=dia(c,k.m,k.t);if(j>=0){const om=k.m=='maj'?'min':'maj',oi=DIA[om].findIndex(([d])=>md(k.t+d)==r);
  if(oi>=0&&DIA[om][oi][1]!=f)g.push({t:'Paralel tondan aynı derece',d:'Aynı kök, öteki modun rengi: modal interchange.',it:[itm([[r,DQ[om][oi]]],'Paralel '+MN[om]+'dan ödünç')]});}
 g.push({t:'Kromatik',d:'Aynı şekli kaydır: hedefe kayarak gelirsin.',it:[itm([[r+1,c.q]],'Yarım ses yukarı kaydır'),itm([[r-1,c.q]],'Yarım ses aşağı kaydır')]});
 return g;}
function tag(x,t,w){return Object.assign({},x,{tg:t,why:w||x.why});}
function picksSlot(i){const p=prevOf(i),n=nextOf(i),F=firstOf(),out=[];
 if(n){const ap=approach(n.c);out.push(tag(ap[0],'Güvenli'),tag(ap[2],'Renkli'),tag(ap[1],'İki adımda bağlan'));}
 else if(p){const sg=sug(p.c),a=sg[0].it[0];out.push(tag(a,'Güvenli'));
  const hic=sg.find(g=>g.t.startsWith('Hicaz')).it[0],og=sg.find(g=>g.t.startsWith('Ödünç')).it.find(x=>x.seq[0].r!=a.seq[0].r);
  out.push(tag(fam(p.c)=='dom'?(sg[0].it.find(x=>x.why.includes('bVI'))||hic):(og||hic),'Renkli'));
  if(F&&F.i<i){const ap=approach(F.c);out.push(tag(ap[1],'Başa dön','ii–V ile şarkının ilk akoru '+nm(F.c)+' tekrar gelir: döngü kapanır'));}
  const pv=sg[sg.length-1].it[0];if(pv)out.push(tag(pv,'Yeni kapı'));}
 else{const t=K().t,m=K().m;out.push(tag(itm([[t,DQ[m][0]]],'Tonikten başla'),'Güvenli'),tag(m=='min'?itm([[t+8,'maj7']],'bVI ile rüya gibi başla'):itm([[t+5,'maj7#11']],'IV ile açık, Lidyen başla'),'Renkli'),tag(itm([[t+2,m=='min'?'m7b5':'m9'],[t+7,m=='min'?'7b9':'13']],'ii–V ile başla: tonik ilk ölçünün sonunda gelir'),'Caz girişi'));}
 return out.slice(0,4);}
function picksChord(i,c){const g=subs(c),out=[],fn=g[1].it,ext=g[0].it,F=firstOf(),n=nextOf(i);
 if(fn[0])out.push(tag(fn[0],'Güvenli ikame'));
 const best=ext.find(x=>['13','m9','maj9','7b9','6/9','m11'].includes(x.seq[0].q))||ext[0];if(best)out.push(tag(best,'Renk'));
 if(fn[1])out.push(tag(fn[1],'Sürpriz'));
 if(n&&out.length<4)out.push(tag(approach(n.c)[2],'Sonrakine kay','Bu akoru '+nm(n.c)+' akorunun tritone sub’ı yap: yarım ses kayarak bağlanır'));
 if(!n&&F&&F.i<i){out.push(tag(approach(F.c)[0],'Başa dön','Son akoru '+nm(F.c)+' akorunun dominantı yap: şarkı başa bağlanır'));}
 return out.slice(0,4);}
function rowHTML(x,g,i,pv){const L=x.seq[x.seq.length-1];
 return `<div class="row${pv?' pvt':''}"><button class="pv" data-g="${g}" data-x="${i}">${x.tg?`<span class="tg">${esc(x.tg)}</span>`:''}<b>${esc(x.lab?x.lab:x.seq.map(nm).join(' → '))}</b><i>${esc((x.lab?x.seq.map(nm).join(' → ')+' · ':'')+x.why)}</i>${x.tg||x.ai?`<em>${esc(x.next||hint(L))}</em>`:''}</button><button class="ad" data-g="${g}" data-x="${i}" aria-label="Seçili vuruşa koy">+</button></div>`;}
function getItem(g,x){return g=='q'?QP[x]:g=='a'?AI[x]:(G[+g]?G[+g].it[x]:null);}

function renderSel(){const i=SEL,c=gi(i),p=prevOf(i),n=nextOf(i);
 if(!c)MODE='slot';
 $('where').innerHTML=`<span class="mode">${MODE=='chord'?'Akoru değiştir':'Boş vuruş'}</span><br>`+esc(where(i))+' <span>'+esc((p?'· önceki: '+nm(p.c)+' ':'')+(n?'· sonraki: '+nm(n.c):''))+'</span>';
 $('move').hidden=!c;$('move').textContent=MOVE!=null?'Taşımayı iptal et':'Taşı';
 if(c){$('selbox').style.display='';const fr=getF(c),d=Q[c.q];
  $('box').innerHTML=box(fr);$('sn').textContent=nm(c);$('sr').textContent=roman(c)+' · '+N[K().t]+' '+MN[K().m];$('sf').textContent=func(c)+'. '+hint(c);
  const vs=voicings(c),cur=fr.join(',');
  $('pos').innerHTML=vs.map((v,k)=>`<button data-v="${k}" class="${v.join(',')==cur?'on':''}">${esc(posL(v))}<small>${v.map(x=>x==null?'x':x).join(' ')}</small></button>`).join('');
  $('ss').textContent='Melodi dizisi: '+d.sn+'. Mavi olanlar 3. ve 7. ses (guide tone): melodinin uzun notaları için en güvenli yer.';
  const gt=[d.iv[1],d.iv[3]!=null?d.iv[3]:d.iv[2]].map(md);$('sc').innerHTML=d.s.map(x=>`<span class="${gt.includes(md(x))?'g':''}">${nn(c.r+x)}</span>`).join('');
}
 else{$('selbox').style.display='none';}
 if(MODE=='chord'&&c){G=subs(c);QP=picksChord(i,c);$('pickh').textContent='Hocanın önerileri: '+nm(c)+' yerine';$('allh').textContent='Yerine ne koyabilirsin';$('allsub').textContent='Satıra dokun: dinle. + ile bu akorun yerine koy. Birden çok akorlu öneriler 2’şer vuruş arayla yerleşir, sonraki akorun üstüne yazmaz.';}
 else{G=[];if(n)G.push({t:'Sonraki akora bağlan: '+nm(n.c),d:'Hedef '+where(n.i)+'. Ona dominantla, ii–V ile ya da kromatik olarak yaklaş.',it:approach(n.c)});
  if(p)sug(p.c).forEach(x=>G.push(Object.assign({},x,{t:'Önceki ('+nm(p.c)+') → '+x.t})));
  else G.push({t:'Tonun akorları',d:N[K().t]+' '+MN[K().m]+' tonunun 7 akoru: başlangıç için en doğal seçenekler.',it:DIA[K().m].map(([d],j)=>itm([[K().t+d,DQ[K().m][j]]],ROLE[K().m][j]))});
  QP=picksSlot(i);$('pickh').textContent='Hocanın önerileri: bu vuruşa ne gelsin';$('allh').textContent='Tüm yollar';$('allsub').textContent='Satıra dokun: dinle. + ile seçili vuruşa koy. Birden çok akorlu öneriler 2’şer vuruş arayla yerleşir, sonraki akorun üstüne yazmaz.';}
 $('quick').innerHTML=QP.map((x,k)=>rowHTML(x,'q',k)).join('');
 $('sug').innerHTML=G.map((g,gi_)=>!g.it.length?'':`<div class="grp"><h2>${esc(g.t)}</h2><p>${esc(g.d)}</p>${g.it.map((x,ii)=>rowHTML(x,gi_,ii,g.pv)).join('')}</div>`).join('');
 AI=[];$('ai').innerHTML='';$('aiout').textContent='';}
function render(){const s=song();$('title').value=s.title;$('kt').value=s.K.t;$('km').value=s.K.m;renderSheet();renderSel();if(typeof syncListen=='function')syncListen();renderDrawer();}
function renderDrawer(){
 $('mysongs').innerHTML=Object.values(SONGS).sort((a,b)=>b.updated-a.updated).map(s=>{const n=s.B.flat().filter(Boolean).length;return `<button data-song="${esc(s.id)}" class="${s.id==CUR?'on':''}"><b>${esc(s.title||'Adsız')}</b><i>${esc(N[s.K.t]+' '+MN[s.K.m]+' · '+n+' akor')}</i></button>`}).join('');
 $('stds').innerHTML=STD.map((x,k)=>{const t=parseInt(x[1]),m=x[1].replace(/\d+/,''),nb=x[2].split('|').length,mine=stdCopy(k);return `<button data-std="${k}" class="${location.hash=='#kilavuz'&&k==GSEL?'on':''}"><b>${esc(x[0])}</b><i>${esc(N[t]+' '+MN[m]+' · '+nb+' ölçü'+(mine?' · ✓ Şarkılarımda':''))}</i></button>`}).join('');
 if(typeof renderLib=='function')renderLib();}
function openDrawer(){renderDrawer();$('drawer').hidden=false;$('close').focus();}
function closeDrawer(){$('drawer').hidden=true;$('menu').focus();}

function msg(s){$('msg').textContent=s;clearTimeout(msg.t);msg.t=setTimeout(()=>$('msg').textContent='',4000);}
function snap(){U.push(JSON.stringify({d:toDoc(song()),S:SEL}));if(U.length>60)U.shift();}
function local(){try{const o={};for(const k in SONGS)o[k]=toDoc(SONGS[k]);localStorage.setItem('akorDefteri3',JSON.stringify({songs:o,cur:CUR}))}catch(e){}}
function dirty(){song().updated=Date.now();tidy();local();$('saved').textContent=DB?'Kaydediliyor…':'Bu cihazda kaydedildi';clearTimeout(dbt);const s=song();dbt=setTimeout(()=>push(s),900);}
async function push(s){if(!DB||!s)return;if(writing){again=s;return}writing=true;
 try{await DB.doc('songs/'+s.id).set(toDoc(s));$('saved').textContent='Kaydedildi · tüm cihazlarında';}
 catch(e){$('saved').textContent=e&&e.code=='quota_exceeded'?'Bulut dolu: bu cihazda kaydedildi':'Bu cihazda kaydedildi';}
 writing=false;if(again){const a=again;again=null;push(a);}}
function newSong(title,Bs,K0){const s={id:uid(),title,K:K0||{t:9,m:'min'},B:Bs||[EB()],updated:Date.now()};SONGS[s.id]=s;return s;}
function placeSeq(T,seq){const n=nextOf(T),len=seq.length,room=n?n.i-T:1e9;let sp=room>=2*len?2:(room>=len?1:0);
 if(!sp){si(T,{r:seq[0].r,q:seq[0].q});return T}
 seq.forEach((c,k)=>si(T+k*sp,{r:c.r,q:c.q}));return T+(len-1)*sp;}

try{const d=JSON.parse(localStorage.getItem('akorDefteri3'));if(d&&d.songs)for(const k in d.songs)SONGS[k]=fromDoc(k,d.songs[k]);if(d&&d.cur in SONGS)CUR=d.cur;}catch(e){}
if(!Object.keys(SONGS).length){try{const d=JSON.parse(localStorage.getItem('akorDefteri2'));if(d&&d.songs)for(const k in d.songs)SONGS[k]=fromDoc(k,d.songs[k]);if(d&&d.cur in SONGS)CUR=d.cur;}catch(e){}}
if(!Object.keys(SONGS).length)CUR=newSong('Yiğidim Aslanım (caz)',parseChart(START)).id;
if(!CUR)CUR=Object.keys(SONGS)[0];

$('kt').innerHTML=N.map((n,i)=>`<option value="${i}">${n}</option>`).join('');
$('ar').innerHTML=N.map((n,i)=>`<option value="${i}">${n}</option>`).join('');
$('aq').innerHTML=Object.keys(Q).map(q=>`<option value="${esc(q)}">${esc(Q[q].l)}</option>`).join('');
$('menu').onclick=openDrawer;$('close').onclick=closeDrawer;$('shade').onclick=closeDrawer;
document.addEventListener('keydown',e=>{if(e.key=='Escape'&&!$('drawer').hidden)closeDrawer();});
function useBpm(s){if(s&&s.bpm){$('bpm').value=Math.max(50,Math.min(200,s.bpm));$('bpmv').textContent=$('bpm').value+' bpm';}}
$('mysongs').onclick=e=>{const b=e.target.closest('button');if(!b)return;CUR=b.dataset.song;useBpm(song());SEL=0;SSEL=0;MODE='slot';MOVE=null;U=[];local();render();if(location.hash=='#transkript')location.hash='akorlar';else route();closeDrawer();};
// Standart: dokun → Kılavuz; “+ Şarkılarıma” → sana ait kopya (varsa var olanı açar)
const stdCopy=k=>Object.values(SONGS).find(s=>s.title==STD[k][0]+' · benim versiyonum');
function stdOpenCopy(k){const x=STD[k],t=parseInt(x[1]),m=x[1].replace(/\d+/,''),had=stdCopy(k);
 CUR=(had||newSong(x[0]+' · benim versiyonum',parseChart(x[2]),{t,m})).id;SEL=0;SSEL=0;MODE='chord';MOVE=null;U=[];if(had){local();}else dirty();render();return had;}
$('stds').onclick=e=>{const b=e.target.closest('[data-std]');
 if(b){GSEL=+b.dataset.std;if(location.hash=='#kilavuz')route();else location.hash='kilavuz';renderDrawer();closeDrawer();window.scrollTo(0,0);}};
$('title').oninput=()=>{song().title=$('title').value.slice(0,80);dirty();};
$('newsong').onclick=()=>{CUR=newSong('Yeni şarkı '+(Object.keys(SONGS).length+1)).id;SEL=0;MODE='slot';MOVE=null;U=[];dirty();render();closeDrawer();$('title').focus();$('title').select();};
$('delsong').onclick=()=>{const b=$('delsong');if(b.dataset.ok!='1'){b.dataset.ok='1';b.textContent='Emin misin? Tekrar bas';setTimeout(()=>{b.dataset.ok='';b.textContent='Bu şarkıyı sil'},4000);return}
 b.dataset.ok='';b.textContent='Bu şarkıyı sil';const id=CUR;delete SONGS[id];if(DB)DB.doc('songs/'+id).set({id,deleted:true,updated:Date.now(),v:3}).catch(()=>{});
 if(!Object.keys(SONGS).length)newSong('Yeni şarkı 1');CUR=Object.values(SONGS).sort((a,b)=>b.updated-a.updated)[0].id;SEL=0;U=[];local();render();renderDrawer();msg('Şarkı silindi');};
$('kt').onchange=()=>{snap();K().t=+$('kt').value;dirty();render()};
$('km').onchange=()=>{snap();K().m=$('km').value;dirty();render()};
function dupAt(i){const c=gi(i);if(!c)return;snap();const n=nextOf(i),lim=n?n.i:1e9;let j=-1;
 if(i%4<2&&i+2<lim&&!gi(i+2)&&((i+2)>>2)==(i>>2))j=i+2;else if(i+1<lim&&!gi(i+1))j=i+1;
 if(j<0){const nb=(i>>2)+1;B().splice(nb,0,EB());j=nb*4;}
 si(j,JSON.parse(JSON.stringify(c)));SEL=j;MODE='chord';dirty();render();strum(getF(c));msg(nm(c)+' kopyalandı → '+where(j)+'. ⇄ ile değiştirebilirsin.');}
function tapSlot(i,mode){if(MOVE!=null){if(i!=MOVE){snap();const c=gi(MOVE);si(MOVE,null);si(i,c);SEL=i;MOVE=null;MODE='chord';dirty();render();msg('Taşındı: '+where(i));strum(getF(c));}else{MOVE=null;render();}return}
 SEL=i;const c=gi(i);MODE=c?'chord':'slot';render();if(c)strum(getF(c));if(mode=='plus')$('panel').scrollIntoView({behavior:'smooth',block:'start'});}
$('sheet').onclick=e=>{if(dragged){dragged=false;return}
 const d=e.target.closest('[data-del]');if(d){const i=+d.dataset.del;if(!gi(i))return;snap();const c=gi(i);si(i,null);SEL=i;MODE='slot';dirty();render();msg(nm(c)+' silindi. Geri al ile dönebilirsin.');return}
 const w=e.target.closest('[data-sw]');if(w){tapSlot(+w.dataset.sw,'plus');return}
 const p=e.target.closest('[data-dup]');if(p){dupAt(+p.dataset.dup);return}
 const h=e.target.closest('.hit');if(h)tapSlot(+h.dataset.i);};
$('sheet').addEventListener('pointerdown',e=>{if(e.pointerType!='mouse')return;const h=e.target.closest('.hit');if(h&&gi(+h.dataset.i))dragFrom=+h.dataset.i;});
document.addEventListener('pointerup',e=>{if(dragFrom==null)return;const el=document.elementFromPoint(e.clientX,e.clientY),h=el&&el.closest&&el.closest('.hit');
 const from=dragFrom;dragFrom=null;if(h&&+h.dataset.i!=from){dragged=true;MOVE=from;tapSlot(+h.dataset.i);}});
$('nextslot').onclick=()=>{let j=SEL+1;while(j<total()&&(gi(j)||j%2))j++;if(j>=total()){B().push(EB());j=Math.min(j,total()-1);}SEL=j;MODE='slot';MOVE=null;render();};
$('move').onclick=()=>{MOVE=MOVE!=null?null:SEL;render();if(MOVE!=null)msg('Şimdi akorun gideceği vuruşa dokun');};
$('addbar').onclick=()=>{snap();B().splice(SEL>>2,0,EB());SEL=(SEL>>2)*4;MODE='slot';dirty();render();msg('Boş ölçü eklendi');};
$('delbar').onclick=()=>{if(B().length<2)return;snap();B().splice(SEL>>2,1);SEL=Math.min((SEL>>2)*4,total()-1);dirty();render();msg('Ölçü silindi. Geri al ile dönebilirsin.');};
$('pone').onclick=()=>{const c=gi(SEL);if(c)strum(getF(c));};
$('pos').onclick=e=>{const b=e.target.closest('button');if(!b)return;const c=gi(SEL);if(!c)return;const v=voicings(c)[+b.dataset.v];if(!v)return;snap();c.f=v;dirty();render();strum(v);};
function onPick(e){const b=e.target.closest('button');if(!b||b.dataset.g==null)return;const x=getItem(b.dataset.g,+b.dataset.x);if(!x)return;
 if(b.classList.contains('pv')){playSeq(x.seq);return}
 snap();const T=SEL,last=placeSeq(T,x.seq);SEL=last;MOVE=null;MODE='chord';
 if(x.key){song().K={t:x.key.t,m:x.key.m};msg('Ton değişti: '+N[x.key.t]+' '+MN[x.key.m]);}else msg(x.seq.map(nm).join(' → ')+' → '+where(T));
 dirty();render();strum(getF(gi(SEL)));}
$('sug').onclick=onPick;$('quick').onclick=onPick;$('ai').onclick=onPick;
$('add').onclick=()=>{snap();const c={r:+$('ar').value,q:$('aq').value};si(SEL,c);MODE='chord';dirty();render();strum(getF(c));};
$('undo').onclick=()=>{const u=U.pop();if(!u){msg('Geri alınacak bir şey yok');return}const d=JSON.parse(u);SONGS[d.d.id]=fromDoc(d.d.id,d.d);CUR=d.d.id;SEL=d.S;MOVE=null;dirty();render();};
function chart(mark){const b=B().slice();while(b.length>1&&!b[b.length-1].some(Boolean))b.pop();
 return b.map((bar,k)=>'| '+bar.map((c,j)=>{const i=k*4+j;return (i===mark?'[*]':'')+(c?nm(c):'/')}).join(' ')+' ').join('')+'|'+(mark!=null&&mark>=b.length*4?' [*]':'');}
$('copy').onclick=()=>{const txt=song().title+'\nTon: '+N[K().t]+' '+MN[K().m]+' · 4/4 (/ = akor devam)\n'+chart(null);
 try{navigator.clipboard.writeText(txt).then(()=>msg('Kopyalandı. Sohbete yapıştırabilirsin.'),()=>msg(txt))}catch(e){msg(txt)}};
function stop(){clearInterval(timer);clearTimeout(timer);timer=null;PLAY=-1;if(ctx)hush(ctx.currentTime);renderSheet();}
$('bpm').oninput=()=>{$('bpmv').textContent=$('bpm').value+' bpm'};
// Akorları çal (yalnızca gitar; başta 4 vuruş sayım). from: başlanacak vuruş
function playA(from,nc){stop();if(!ensureCtx())return;let lastC=-1;for(let j=0;j<total();j++)if(gi(j))lastC=j;if(lastC<0)return;
 const end=((lastC>>2)+1)*4,bd=60/+$('bpm').value,CHB=[];for(let j=0;j<end;j++){const c=gi(j)||(prevOf(j)&&prevOf(j).c);CHB.push(c||null);}
 const f0=Math.max(0,Math.min(end-1,from||0)),t0=ctx.currentTime+0.15+(nc?0:4)*bd-f0*bd,st={};let sch=f0;
 // uzun şarkıda hepsini birden kurmak sayfayı donduruyordu: çalınan yerin ~2 sn önünü, 4'er vuruş kur
 const pump=()=>{while(sch<end&&(sch==f0||t0+sch*bd<ctx.currentTime+2)){band(CHB,t0,bd,{count:sch==f0&&!nc,from:sch,to:sch+4,st,bass:false,drums:false,cnt0:f0});sch+=4;}};pump();
 const t0ms=performance.now()+(t0-ctx.currentTime)*1000;let i=f0;const step=()=>{if(i>=end){stop();APOS=0;return}PLAY=i;renderSheet();followA(i);i++;pump();};
 timer=setTimeout(function go(){step();if(i<=end)timer=setTimeout(go,Math.max(0,t0ms+i*bd*1000-performance.now()));},Math.max(0,t0ms+f0*bd*1000-performance.now()));}
function followA(i){const r=$('sheet').children[Math.floor(i/4/BPR)];if(r)follow(r);}
const ro=new ResizeObserver(()=>{const w=$('sheet').clientWidth,b=w<620?2:4;if(b!=BPR){BPR=b;renderSheet();}});ro.observe($('sheet'));
BPR=$('sheet').clientWidth<620?2:4;
